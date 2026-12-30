import { daysUntilDate, formatCurrency, formatDate, getTodayISO } from './currency.js';

export const ITEM_PRESETS = [
  'Celular / Smartphone',
  'PC / Laptop',
  'Consola de videojuegos',
  'Televisor / Electrónica',
  'Electrodoméstico',
  'Moto / Vehículo',
  'Ropa / Calzado',
  'Otro artículo',
];

export const FREQUENCY_LABELS = {
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
  single: 'Pago único',
};

/**
 * Calcula los meses equivalentes de un plan de cobro para aplicar tasas mensuales o anuales.
 */
export function getEquivalentMonths(frequency, installmentsCount, startDate, dueDate) {
  const count = Math.max(1, Number(installmentsCount) || 1);
  if (frequency === 'monthly') return count;
  if (frequency === 'biweekly') return count / 2;
  if (frequency === 'weekly') return count / 4;

  // Pago único: diferencia en meses entre fecha de inicio y vencimiento (mínimo 1 mes)
  if (startDate && dueDate) {
    const s = new Date(`${startDate}T00:00:00`);
    const e = new Date(`${dueDate}T00:00:00`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e > s) {
      const diffDays = (e - s) / (1000 * 60 * 60 * 24);
      return Math.max(1, Number((diffDays / 30).toFixed(2)));
    }
  }
  return 1;
}

/**
 * Avanza una fecha ISO según la frecuencia de cobro, evitando desbordamiento
 * de fin de mes (ej. 30 ene + 1 mes = 28 feb, no 2 mar).
 */
export function advanceDateByFrequency(dateStr, frequency = 'monthly', steps = 1) {
  if (!dateStr) return getTodayISO();
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;

  if (frequency === 'weekly' || frequency === 'biweekly') {
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + (frequency === 'weekly' ? 7 : 15) * steps);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  }

  // Mensual / anual: fijar al último día válido del mes destino si el día no existe (ej. 30/31 en feb)
  const targetMonthIndex = m - 1 + steps;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);

  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

/**
 * Calcula todos los totales financieros de un cobro (cuenta por cobrar):
 * - Capital invertido (dinero prestado o costo del artículo)
 * - Precio / monto base financiado (descontando prima/adelanto si hubo)
 * - Intereses generados (0 si es fijo, o % mensual / % anual)
 * - Total a cobrar, cobrado hasta ahora y saldo pendiente
 * - Ganancia neta real (cobrado - capital) y ganancia total proyectada
 * - Estado de puntualidad (al día, próximo, atrasado, pagado)
 */
export function computeReceivableMetrics(rec) {
  const isItem = rec.category === 'item';
  // Monto base de la operación (monto prestado o precio de venta del artículo)
  const baseAmount = Math.max(0, Number(rec.principalAmount) || 0);
  // Capital real invertido por el usuario (en efectivo = monto prestado; en artículo = costo si lo indica, o precio base)
  const capitalInvested =
    isItem && Number(rec.itemCost) > 0 ? Number(rec.itemCost) : baseAmount;

  const downPayment = Math.min(baseAmount, Math.max(0, Number(rec.downPayment) || 0));
  const financedBase = Math.max(0, baseAmount - downPayment);

  const interestType = rec.interestType || 'none'; // 'none' | 'monthly' | 'annual'
  const interestRate = Math.max(0, Number(rec.interestRate) || 0);
  const frequency = rec.frequency || 'monthly';
  const installmentsCount = Math.max(1, Number(rec.installmentsCount) || 1);

  const equivalentMonths = getEquivalentMonths(
    frequency,
    installmentsCount,
    rec.startDate,
    rec.nextDueDate
  );

  let monthlyRate = 0;
  if (interestType === 'monthly') monthlyRate = interestRate / 100;
  else if (interestType === 'annual') monthlyRate = interestRate / 100 / 12;

  const interestTotal =
    interestType === 'none' || monthlyRate <= 0
      ? 0
      : Number((financedBase * monthlyRate * equivalentMonths).toFixed(2));

  // Total acordado a cobrar (incluye prima/adelanto + capital financiado + intereses)
  const totalToCollect = Number((baseAmount + interestTotal).toFixed(2));

  // Suma real de cobros registrados (incluye prima si se registró en payments o como downPayment)
  const paymentsSum = (rec.payments || []).reduce(
    (acc, p) => acc + (Number(p.convertedAmount ?? p.originalAmount) || 0),
    0
  );
  const collected = Number((downPayment + paymentsSum).toFixed(2));
  const remaining = Number(Math.max(0, totalToCollect - collected).toFixed(2));

  // Cuota esperada
  const suggestedInstallment =
    Number(rec.installmentAmount) > 0
      ? Number(rec.installmentAmount)
      : Number(((financedBase + interestTotal) / installmentsCount).toFixed(2));

  // Ganancia proyectada al cobrar todo = Total a cobrar - Capital invertido
  // (incluye tanto el margen comercial de un artículo como los intereses)
  const projectedProfit = Number((totalToCollect - capitalInvested).toFixed(2));

  // Ganancia neta YA realizada restando el capital invertido
  const netBalanceVsCapital = Number((collected - capitalInvested).toFixed(2));
  const realizedProfit = Number(Math.max(0, netBalanceVsCapital).toFixed(2));
  const capitalRecovered = Number(Math.min(collected, capitalInvested).toFixed(2));
  const capitalPending = Number(Math.max(0, capitalInvested - collected).toFixed(2));

  const pctPaid =
    totalToCollect > 0 ? Math.min(100, Math.round((collected / totalToCollect) * 100)) : 100;

  // Estado y días de atraso
  const isPaid = remaining <= 0.005;
  const daysUntilDue = isPaid ? null : daysUntilDate(rec.nextDueDate);
  const isOverdue = !isPaid && daysUntilDue !== null && daysUntilDue < 0;
  const daysOverdue = isOverdue ? Math.abs(daysUntilDue) : 0;
  const isDueSoon = !isPaid && daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= 5;

  // Historial de puntualidad en pagos previos
  const payments = rec.payments || [];
  const latePaymentsCount = payments.filter((p) => p.wasLate === true).length;
  const onTimePaymentsCount = payments.filter((p) => p.wasLate === false).length;

  let statusKey = 'on_time';
  let statusLabel = 'Al día';
  let statusBadge = 'badge-info';

  if (isPaid) {
    statusKey = 'paid';
    statusLabel = 'Cobrado';
    statusBadge = 'badge-income';
  } else if (isOverdue) {
    statusKey = 'overdue';
    statusLabel = `Atrasado (${daysOverdue}d)`;
    statusBadge = 'badge-danger';
  } else if (isDueSoon) {
    statusKey = 'due_soon';
    statusLabel = daysUntilDue === 0 ? 'Cobra HOY' : `Vence en ${daysUntilDue}d`;
    statusBadge = 'badge-warning';
  }

  // Clasificación de puntualidad del deudor para esta cuenta
  let punctuality = 'on_time'; // 'on_time' | 'late' | 'non_payer'
  if (isOverdue && payments.length === 0 && daysOverdue >= 7) {
    punctuality = 'non_payer';
  } else if (isOverdue || latePaymentsCount > 0) {
    punctuality = 'late';
  } else {
    punctuality = 'on_time';
  }

  return {
    baseAmount,
    capitalInvested,
    downPayment,
    financedBase,
    interestType,
    interestRate,
    monthlyRate,
    equivalentMonths,
    interestTotal,
    totalToCollect,
    collected,
    remaining,
    suggestedInstallment,
    projectedProfit,
    netBalanceVsCapital,
    realizedProfit,
    capitalRecovered,
    capitalPending,
    pctPaid,
    isPaid,
    daysUntilDue,
    isOverdue,
    daysOverdue,
    isDueSoon,
    statusKey,
    statusLabel,
    statusBadge,
    latePaymentsCount,
    onTimePaymentsCount,
    punctuality,
  };
}

/**
 * Construye el resumen por cliente/persona para la tabla de cumplimiento:
 * Quién paga a tiempo, quién se atrasa o no paga, capital, saldo y ganancia neta.
 */
export function buildClientComplianceTable(receivables) {
  const map = new Map();

  for (const rec of receivables || []) {
    const key = (rec.debtorName || 'Sin nombre').trim().toLowerCase();
    const m = computeReceivableMetrics(rec);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: rec.debtorName || 'Sin nombre',
        phone: rec.debtorPhone || '',
        currency: rec.currency,
        currencies: new Set([rec.currency]),
        recordsCount: 0,
        activeCount: 0,
        overdueCount: 0,
        maxDaysOverdue: 0,
        onTimePayments: 0,
        latePayments: 0,
        totalPayments: 0,
        capitalInvested: 0,
        collected: 0,
        remaining: 0,
        projectedProfit: 0,
        realizedProfit: 0,
        categories: new Set(),
        nextDueDate: null,
      });
    }
    const row = map.get(key);
    row.recordsCount += 1;
    if (!row.phone && rec.debtorPhone) row.phone = rec.debtorPhone;
    row.currencies.add(rec.currency);
    row.categories.add(rec.category === 'item' ? 'Artículo' : 'Efectivo');
    if (!m.isPaid) {
      row.activeCount += 1;
      if (rec.nextDueDate && (!row.nextDueDate || rec.nextDueDate < row.nextDueDate)) {
        row.nextDueDate = rec.nextDueDate;
      }
    }
    if (m.isOverdue) {
      row.overdueCount += 1;
      row.maxDaysOverdue = Math.max(row.maxDaysOverdue, m.daysOverdue);
    }
    row.onTimePayments += m.onTimePaymentsCount;
    row.latePayments += m.latePaymentsCount;
    row.totalPayments += (rec.payments || []).length;

    // Solo sumar directo si coincide moneda primaria de la fila (si tiene múltiples, mostramos badge)
    if (rec.currency === row.currency) {
      row.capitalInvested += m.capitalInvested;
      row.collected += m.collected;
      row.remaining += m.remaining;
      row.projectedProfit += m.projectedProfit;
      row.realizedProfit += m.realizedProfit;
    }
  }

  return Array.from(map.values())
    .map((r) => {
      let tier = 'on_time';
      let tierLabel = 'Paga a tiempo';
      let tierBadge = 'badge-income';

      if (r.overdueCount > 0 && r.totalPayments === 0 && r.maxDaysOverdue >= 7) {
        tier = 'non_payer';
        tierLabel = 'No paga / Mora';
        tierBadge = 'badge-danger';
      } else if (r.overdueCount > 0) {
        tier = 'overdue';
        tierLabel = `Atrasado (${r.maxDaysOverdue}d)`;
        tierBadge = 'badge-danger';
      } else if (r.latePayments > 0) {
        tier = 'irregular';
        tierLabel = 'Pagos con retraso';
        tierBadge = 'badge-warning';
      } else if (r.activeCount === 0) {
        tier = 'completed';
        tierLabel = 'Excelente (Saldado)';
        tierBadge = 'badge-income';
      }

      return {
        ...r,
        categoriesList: Array.from(r.categories),
        hasMultipleCurrencies: r.currencies.size > 1,
        tier,
        tierLabel,
        tierBadge,
      };
    })
    .sort((a, b) => {
      const rank = { non_payer: 0, overdue: 1, irregular: 2, on_time: 3, completed: 4 };
      return (rank[a.tier] ?? 5) - (rank[b.tier] ?? 5) || b.remaining - a.remaining;
    });
}

/**
 * Construye enlace de WhatsApp para enviar recordatorio amable de cobro.
 * Funciona en Android, iPhone y PC sin configuraciones ni API keys.
 */
export function buildWhatsAppReminderUrl(rec) {
  const m = computeReceivableMetrics(rec);
  const cleanPhone = String(rec.debtorPhone || '').replace(/[^\d]/g, '');
  const concept =
    rec.category === 'item'
      ? `${rec.itemName || 'artículo al crédito'}`
      : `préstamo personal`;

  const quota = Math.min(m.remaining, m.suggestedInstallment);
  const statusText = m.isOverdue
    ? `tiene un atraso de ${m.daysOverdue} día(s) (venció el ${formatDate(rec.nextDueDate)})`
    : `tiene fecha de pago el ${formatDate(rec.nextDueDate)}`;

  const msg =
    `Hola ${rec.debtorName}, te escribo un recordatorio cordial sobre tu ${concept}. ` +
    `Tu cuota de ${formatCurrency(quota, rec.currency)} ${statusText}. ` +
    `Saldo pendiente actual: ${formatCurrency(m.remaining, rec.currency)}. ¡Gracias!`;

  const base = cleanPhone ? `https://wa.me/${cleanPhone}` : `https://wa.me/`;
  return `${base}?text=${encodeURIComponent(msg)}`;
}

/**
 * Construye enlace de WhatsApp para enviar comprobante/recibo después de recibir un abono.
 */
export function buildWhatsAppReceiptUrl(rec, payment) {
  const m = computeReceivableMetrics(rec);
  const cleanPhone = String(rec.debtorPhone || '').replace(/[^\d]/g, '');
  const concept = rec.category === 'item' ? rec.itemName || 'artículo al crédito' : 'préstamo';
  const msg =
    `Hola ${rec.debtorName}, confirmo tu abono de ${formatCurrency(
      payment.originalAmount,
      payment.originalCurrency
    )} recibido el ${formatDate(payment.date)} por concepto de ${concept}. ` +
    `Nuevo saldo pendiente: ${formatCurrency(m.remaining, rec.currency)}. ¡Muchas gracias!`;

  const base = cleanPhone ? `https://wa.me/${cleanPhone}` : `https://wa.me/`;
  return `${base}?text=${encodeURIComponent(msg)}`;
}
