import { formatCurrency, nextOccurrenceOfDay } from './currency.js';

function toICSDate(dateStr) {
  return (dateStr || '').replace(/-/g, '');
}

function addDaysISO(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function escapeICS(text = '') {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildVEvent({ uid, title, description, dateStr, recurringMonthly = true, count = 12 }) {
  const start = toICSDate(dateStr);
  const end = toICSDate(addDaysISO(dateStr, 1));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}@mifinanza.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeICS(title)}`,
    `DESCRIPTION:${escapeICS(description)}`,
  ];

  if (recurringMonthly && count > 1) {
    lines.push(`RRULE:FREQ=MONTHLY;COUNT=${Math.min(60, Math.max(1, count))}`);
  }

  lines.push(
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Recordatorio mañana: ${escapeICS(title)}`,
    'END:VALARM',
    'END:VEVENT'
  );

  return lines.join('\r\n');
}

function triggerDownloadICS(filename, events) {
  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MiFinanza//Control Financiero Personal//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Descarga un archivo .ics (compatible con Apple/iPhone Calendar, Windows Calendar, Outlook y Google Calendar)
 * para una deuda (incluye fecha de pago y, si es tarjeta, también fecha de corte).
 */
export function downloadDebtICS(debt, remainingMonths = 12) {
  const events = [];
  const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
  const quota = Number(debt.installmentAmount) || remaining;

  if (debt.dueDate) {
    events.push(
      buildVEvent({
        uid: `pago-${debt.id}`,
        title: `💳 Pago: ${debt.name} (${formatCurrency(quota, debt.currency)})`,
        description: `Acreedor: ${debt.creditor || 'N/A'}\nCuota estimada: ${formatCurrency(
          quota,
          debt.currency
        )}\nSaldo actual: ${formatCurrency(remaining, debt.currency)}\nTasa anual: ${
          debt.interestRate || 0
        }%\nGenerado por MiFinanza`,
        dateStr: debt.dueDate,
        recurringMonthly: remainingMonths > 1,
        count: remainingMonths,
      })
    );
  }

  if (debt.debtType === 'credit_card' && debt.cutOffDay) {
    const cutDate = nextOccurrenceOfDay(debt.cutOffDay);
    events.push(
      buildVEvent({
        uid: `corte-${debt.id}`,
        title: `✂️ Fecha de corte: ${debt.name}`,
        description: `Día de corte de tu tarjeta ${debt.name} (${debt.creditor || ''}). Revisa tu estado de cuenta y compras antes del cierre.`,
        dateStr: cutDate,
        recurringMonthly: true,
        count: 12,
      })
    );
  }

  if (events.length === 0) return;
  const safeName = (debt.name || 'deuda').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownloadICS(`mifinanza-${safeName}.ics`, events);
}

/**
 * Exporta TODAS las deudas activas (fechas de pago y cortes de tarjetas) en un único archivo .ics.
 */
export function downloadAllDebtsICS(debts) {
  const events = [];
  for (const debt of debts) {
    const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
    if (remaining <= 0.005) continue;
    const quota = Number(debt.installmentAmount) || remaining;
    if (debt.dueDate) {
      events.push(
        buildVEvent({
          uid: `pago-${debt.id}`,
          title: `💳 Pago: ${debt.name} (${formatCurrency(quota, debt.currency)})`,
          description: `Acreedor: ${debt.creditor || 'N/A'}\nCuota: ${formatCurrency(
            quota,
            debt.currency
          )}\nSaldo pendiente: ${formatCurrency(remaining, debt.currency)}`,
          dateStr: debt.dueDate,
          recurringMonthly: true,
          count: 12,
        })
      );
    }
    if (debt.debtType === 'credit_card' && debt.cutOffDay) {
      events.push(
        buildVEvent({
          uid: `corte-${debt.id}`,
          title: `✂️ Corte tarjeta: ${debt.name}`,
          description: `Fecha de corte mensual de ${debt.name}.`,
          dateStr: nextOccurrenceOfDay(debt.cutOffDay),
          recurringMonthly: true,
          count: 12,
        })
      );
    }
  }
  if (events.length === 0) return false;
  triggerDownloadICS(`mifinanza-calendario-pagos.ics`, events);
  return true;
}

/**
 * Genera el enlace directo para agregar el pago de una deuda a Google Calendar en 1 clic.
 */
export function buildGoogleCalendarUrl(debt, kind = 'payment') {
  const isCutOff = kind === 'cutoff' && debt.cutOffDay;
  const dateStr = isCutOff ? nextOccurrenceOfDay(debt.cutOffDay) : debt.dueDate;
  if (!dateStr) return '#';

  const start = toICSDate(dateStr);
  const end = toICSDate(addDaysISO(dateStr, 1));
  const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
  const quota = Number(debt.installmentAmount) || remaining;

  const title = isCutOff
    ? `Corte de tarjeta: ${debt.name}`
    : `Pago ${debt.name} (${formatCurrency(quota, debt.currency)})`;

  const details = isCutOff
    ? `Fecha de corte mensual de tu tarjeta ${debt.name} (${debt.creditor || ''}). Registrado desde MiFinanza.`
    : `Acreedor: ${debt.creditor || 'N/A'} | Cuota: ${formatCurrency(
        quota,
        debt.currency
      )} | Saldo pendiente: ${formatCurrency(remaining, debt.currency)} | Tasa: ${
        debt.interestRate || 0
      }%`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details,
    recur: 'RRULE:FREQ=MONTHLY',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Descarga un archivo .ics (Android/iPhone/Windows/Outlook) para recordar un COBRO pendiente.
 */
export function downloadReceivableICS(rec, metrics) {
  if (!rec?.nextDueDate) return;
  const quota = Math.min(metrics.remaining, metrics.suggestedInstallment || metrics.remaining);
  const concept = rec.category === 'item' ? `Artículo: ${rec.itemName || 'Crédito'}` : 'Préstamo efectivo';
  const freqMap = { weekly: 'WEEKLY', biweekly: 'WEEKLY', monthly: 'MONTHLY' };

  const start = toICSDate(rec.nextDueDate);
  const end = toICSDate(addDaysISO(rec.nextDueDate, 1));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const lines = [
    'BEGIN:VEVENT',
    `UID:cobro-${rec.id}@mifinanza.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeICS(`💰 Cobrar a ${rec.debtorName} (${formatCurrency(quota, rec.currency)})`)}`,
    `DESCRIPTION:${escapeICS(
      `Persona: ${rec.debtorName}\nConcepto: ${concept}\nCuota: ${formatCurrency(
        quota,
        rec.currency
      )}\nSaldo pendiente: ${formatCurrency(metrics.remaining, rec.currency)}\nGenerado por MiFinanza`
    )}`,
  ];

  if (rec.frequency && rec.frequency !== 'single' && freqMap[rec.frequency]) {
    const interval = rec.frequency === 'biweekly' ? ';INTERVAL=2' : '';
    const count = Math.min(60, Math.max(1, Number(rec.installmentsCount) || 12));
    lines.push(`RRULE:FREQ=${freqMap[rec.frequency]}${interval};COUNT=${count}`);
  }

  lines.push(
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Recordatorio de cobro mañana: ${escapeICS(rec.debtorName)}`,
    'END:VALARM',
    'END:VEVENT'
  );

  const safeName = (rec.debtorName || 'cobro').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownloadICS(`mifinanza-cobro-${safeName}.ics`, [lines.join('\r\n')]);
}

/**
 * Enlace directo de Google Calendar para recordar un cobro.
 */
export function buildReceivableGoogleCalendarUrl(rec, metrics) {
  if (!rec?.nextDueDate) return '#';
  const start = toICSDate(rec.nextDueDate);
  const end = toICSDate(addDaysISO(rec.nextDueDate, 1));
  const quota = Math.min(metrics.remaining, metrics.suggestedInstallment || metrics.remaining);
  const concept = rec.category === 'item' ? rec.itemName || 'Artículo al crédito' : 'Préstamo efectivo';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cobrar a ${rec.debtorName} (${formatCurrency(quota, rec.currency)})`,
    dates: `${start}/${end}`,
    details: `Concepto: ${concept} | Cuota: ${formatCurrency(
      quota,
      rec.currency
    )} | Saldo pendiente: ${formatCurrency(metrics.remaining, rec.currency)}`,
  });

  if (rec.frequency === 'monthly') params.set('recur', 'RRULE:FREQ=MONTHLY');
  else if (rec.frequency === 'weekly') params.set('recur', 'RRULE:FREQ=WEEKLY');
  else if (rec.frequency === 'biweekly') params.set('recur', 'RRULE:FREQ=WEEKLY;INTERVAL=2');

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

