import { daysUntilDate, formatCurrency, nextOccurrenceOfDay, convertCurrency } from './currency.js';
import { computeReceivableMetrics } from './receivablesMath.js';

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Envía notificación compatible tanto con Escritorio / iOS Safari como con Android Chrome PWA
 * (Android Chrome requiere ServiceWorkerRegistration.showNotification cuando hay SW activo).
 */
export async function sendBrowserNotification(title, body) {
  if (!isNotificationSupported() || window.Notification.permission !== 'granted') return false;
  const options = {
    body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    vibrate: [120, 60, 120],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fallback al constructor estándar
  }

  try {
    new window.Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * Construye alertas financieras activas:
 * - Deudas vencidas o próximas a vencer (<= 5 días)
 * - Fechas de corte de tarjetas próximas (<= 3 días)
 * - Cobros atrasados o próximos a cobrar (<= 5 días)
 * - Presupuestos del mes cerca del límite (>= 85%) o excedidos (>= 100%)
 */
export function buildFinancialAlerts({ debts, receivables, budgets, transactions, currentMonth, settings }) {
  const alerts = [];

  // 1. Deudas propias
  for (const debt of debts || []) {
    const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
    if (remaining <= 0.005) continue;

    if (debt.dueDate) {
      const diff = daysUntilDate(debt.dueDate);
      const quota = Math.min(remaining, Number(debt.installmentAmount) || remaining);
      if (diff !== null && diff < 0) {
        alerts.push({
          id: `overdue-${debt.id}`,
          severity: 'danger',
          title: `Pago vencido: ${debt.name}`,
          message: `Venció hace ${Math.abs(diff)} día(s). Cuota pendiente: ${formatCurrency(
            quota,
            debt.currency
          )}.`,
          targetTab: 'debts',
        });
      } else if (diff !== null && diff <= 5) {
        alerts.push({
          id: `due-${debt.id}`,
          severity: 'warning',
          title: `Pago próximo: ${debt.name}`,
          message:
            diff === 0
              ? `Vence HOY (${formatCurrency(quota, debt.currency)}).`
              : `Vence en ${diff} día(s) (${formatCurrency(quota, debt.currency)}).`,
          targetTab: 'debts',
        });
      }
    }

    if (debt.debtType === 'credit_card' && debt.cutOffDay) {
      const cutDate = nextOccurrenceOfDay(debt.cutOffDay);
      const diffCut = daysUntilDate(cutDate);
      if (diffCut !== null && diffCut >= 0 && diffCut <= 3) {
        alerts.push({
          id: `cutoff-${debt.id}`,
          severity: 'info',
          title: `Corte de tarjeta: ${debt.name}`,
          message:
            diffCut === 0
              ? 'Hoy es tu fecha de corte. Evita compras no planificadas antes del cierre.'
              : `Tu fecha de corte es en ${diffCut} día(s) (día ${debt.cutOffDay}).`,
          targetTab: 'debts',
        });
      }
    }
  }

  // 2. Cobros (cuentas por cobrar: atrasados o próximos)
  for (const rec of receivables || []) {
    const m = computeReceivableMetrics(rec);
    if (m.isPaid) continue;
    const quota = Math.min(m.remaining, m.suggestedInstallment);
    if (m.isOverdue) {
      alerts.push({
        id: `rec-overdue-${rec.id}`,
        severity: 'danger',
        title: `Cobro atrasado: ${rec.debtorName}`,
        message: `Lleva ${m.daysOverdue} día(s) de atraso. Cuota pendiente: ${formatCurrency(
          quota,
          rec.currency
        )}.`,
        targetTab: 'receivables',
      });
    } else if (m.isDueSoon) {
      alerts.push({
        id: `rec-due-${rec.id}`,
        severity: 'warning',
        title: `Recordatorio de cobro: ${rec.debtorName}`,
        message:
          m.daysUntilDue === 0
            ? `Te toca cobrar HOY (${formatCurrency(quota, rec.currency)}).`
            : `Cobro en ${m.daysUntilDue} día(s) (${formatCurrency(quota, rec.currency)}).`,
        targetTab: 'receivables',
      });
    }
  }

  // 3. Presupuestos del mes actual
  const monthExpenses = (transactions || []).filter(
    (t) => t.type === 'expense' && t.date && t.date.startsWith(currentMonth)
  );

  for (const b of budgets || []) {
    const spent = monthExpenses
      .filter((t) => t.category === b.category)
      .reduce((acc, t) => {
        if (t.currency === b.currency) return acc + Number(t.amount || 0);
        if (settings?.useExchangeRate && settings?.currencyCount === 2) {
          return acc + convertCurrency(t.amount, t.currency, b.currency, settings);
        }
        return acc;
      }, 0);

    const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
    if (pct >= 100) {
      alerts.push({
        id: `budget-over-${b.id}`,
        severity: 'danger',
        title: `Presupuesto excedido: ${b.category}`,
        message: `Llevas ${formatCurrency(spent, b.currency)} de ${formatCurrency(
          b.limit,
          b.currency
        )} (${pct}%).`,
        targetTab: 'budgets',
      });
    } else if (pct >= 85) {
      alerts.push({
        id: `budget-warn-${b.id}`,
        severity: 'warning',
        title: `Cerca del límite: ${b.category}`,
        message: `Has usado el ${pct}% (${formatCurrency(spent, b.currency)} / ${formatCurrency(
          b.limit,
          b.currency
        )}).`,
        targetTab: 'budgets',
      });
    }
  }

  return alerts;
}
