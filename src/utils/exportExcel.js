import { getTodayISO } from './currency.js';
import { computeReceivableMetrics, FREQUENCY_LABELS } from './receivablesMath.js';

function escapeCSV(val) {
  const s = String(val ?? '');
  if (/[",\n\r;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCSV(filename, headers, rows) {
  const lines = [headers.map(escapeCSV).join(','), ...rows.map((r) => r.map(escapeCSV).join(','))];
  // BOM UTF-8 (\uFEFF) para que Microsoft Excel reconozca acentos y ñ automáticamente
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTransactionsCSV(transactions) {
  const headers = ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Moneda', 'Monto'];
  const rows = [...transactions]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((tx) => [
      tx.date || '',
      tx.type === 'income' ? 'Ingreso' : 'Gasto',
      tx.category || '',
      tx.description || '',
      tx.currency || '',
      tx.type === 'income' ? Number(tx.amount).toFixed(2) : (-Number(tx.amount)).toFixed(2),
    ]);
  downloadCSV(`mifinanza-movimientos-${getTodayISO()}.csv`, headers, rows);
}

export function exportDebtsCSV(debts) {
  const headers = [
    'Nombre',
    'Tipo',
    'Acreedor',
    'Moneda',
    'Total',
    'Pagado',
    'Saldo Pendiente',
    'Cuota Mensual',
    'Tasa Anual (%)',
    'Día de Corte',
    'Próxima Fecha Pago',
    'Notas',
  ];
  const rows = debts.map((d) => [
    d.name || '',
    d.debtType === 'credit_card' ? 'Tarjeta de Crédito' : 'Préstamo',
    d.creditor || '',
    d.currency || '',
    Number(d.totalAmount || 0).toFixed(2),
    Number(d.paidAmount || 0).toFixed(2),
    Math.max(0, Number(d.totalAmount || 0) - Number(d.paidAmount || 0)).toFixed(2),
    Number(d.installmentAmount || 0).toFixed(2),
    Number(d.interestRate || 0).toFixed(2),
    d.cutOffDay || '',
    d.dueDate || '',
    d.notes || '',
  ]);
  downloadCSV(`mifinanza-deudas-${getTodayISO()}.csv`, headers, rows);
}

export function exportSavingsCSV(goals) {
  const headers = ['Meta', 'Moneda', 'Ahorrado', 'Objetivo', 'Faltante', 'Avance (%)', 'Fecha Objetivo'];
  const rows = goals.map((g) => {
    const cur = Number(g.currentAmount || 0);
    const tgt = Number(g.targetAmount || 1);
    return [
      g.name || '',
      g.currency || '',
      cur.toFixed(2),
      tgt.toFixed(2),
      Math.max(0, tgt - cur).toFixed(2),
      Math.min(100, Math.round((cur / tgt) * 100)),
      g.deadline || '',
    ];
  });
  downloadCSV(`mifinanza-ahorros-${getTodayISO()}.csv`, headers, rows);
}

export function exportReceivablesCSV(receivables) {
  const headers = [
    'Persona',
    'Teléfono',
    'Categoría',
    'Concepto / Artículo',
    'Moneda',
    'Capital Invertido',
    'Tipo Interés',
    'Tasa (%)',
    'Frecuencia',
    'Total a Cobrar',
    'Cobrado',
    'Saldo Pendiente',
    'Ganancia Neta Real (Cobrado - Capital)',
    'Ganancia Proyectada Total',
    'Próxima Fecha Cobro',
    'Estado',
  ];
  const rows = (receivables || []).map((r) => {
    const m = computeReceivableMetrics(r);
    return [
      r.debtorName || '',
      r.debtorPhone || '',
      r.category === 'item' ? 'Artículo al crédito' : 'Efectivo prestado',
      r.category === 'item' ? r.itemName || 'Artículo' : r.reason || 'Préstamo efectivo',
      r.currency || '',
      m.capitalInvested.toFixed(2),
      r.interestType === 'monthly' ? 'Mensual' : r.interestType === 'annual' ? 'Anual' : 'Fija (Sin interés)',
      Number(r.interestRate || 0).toFixed(2),
      FREQUENCY_LABELS[r.frequency] || 'Mensual',
      m.totalToCollect.toFixed(2),
      m.collected.toFixed(2),
      m.remaining.toFixed(2),
      m.realizedProfit.toFixed(2),
      m.projectedProfit.toFixed(2),
      r.nextDueDate || '',
      m.statusLabel,
    ];
  });
  downloadCSV(`mifinanza-cobros-${getTodayISO()}.csv`, headers, rows);
}

