import React, { useMemo, useState } from 'react';
import {
  Plus,
  CreditCard,
  Landmark,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  DollarSign,
  Sparkles,
  Flame,
  Snowflake,
  AlertTriangle,
  FileSpreadsheet,
  Scissors,
} from 'lucide-react';
import {
  formatCurrency,
  convertCurrency,
  sumCurrencyItems,
  formatDate,
  getTodayISO,
  getCurrencyInfo,
  nextOccurrenceOfDay,
  daysUntilDate,
} from '../utils/currency';
import {
  buildDebtSchedule,
  getSuggestedExtraPayment,
  simulateDebtBoost,
  getDebtStrategies,
} from '../utils/financeMath';
import { downloadDebtICS, downloadAllDebtsICS, buildGoogleCalendarUrl } from '../utils/calendar';
import { exportDebtsCSV } from '../utils/exportExcel';
import { MultiCurrencyValue } from './CurrencyDisplay';

function getDebtStatus(debt) {
  const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
  if (remaining <= 0.005) return { label: 'Pagada', cls: 'badge-income' };

  const diffDays = daysUntilDate(debt.dueDate);
  if (diffDays === null) return { label: 'Activa', cls: 'badge-info' };
  if (diffDays < 0) return { label: `Vencida (${Math.abs(diffDays)}d)`, cls: 'badge-danger' };
  if (diffDays <= 7) return { label: diffDays === 0 ? 'Vence HOY' : `Vence en ${diffDays}d`, cls: 'badge-warning' };
  return { label: 'Al día', cls: 'badge-info' };
}

export default function DebtsView({
  debts,
  settings,
  onAddDebt,
  onUpdateDebt,
  onDeleteDebt,
  onPayDebt,
}) {
  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate } = settings;
  const c1Info = getCurrencyInfo(primaryCurrency);
  const c2Info = getCurrencyInfo(secondaryCurrency);

  const [typeFilter, setTypeFilter] = useState('all'); // all | credit_card | loan
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
  const [payingDebt, setPayingDebt] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [extraSimMap, setExtraSimMap] = useState({});

  const [debtForm, setDebtForm] = useState({
    debtType: 'credit_card',
    name: '',
    creditor: '',
    totalAmount: '',
    paidAmount: '0',
    creditLimit: '',
    currency: primaryCurrency,
    installmentAmount: '',
    interestRate: '0',
    cutOffDay: '15',
    dueDate: getTodayISO(),
    notes: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    currency: primaryCurrency,
    date: getTodayISO(),
    note: '',
    recordAsExpense: true,
    advanceDueDate: true,
  });

  const remainingTotals = useMemo(
    () =>
      sumCurrencyItems(
        debts,
        settings,
        (d) => Math.max(0, Number(d.totalAmount) - Number(d.paidAmount)),
        (d) => d.currency
      ),
    [debts, settings]
  );

  const paidTotals = useMemo(
    () => sumCurrencyItems(debts, settings, (d) => Number(d.paidAmount) || 0, (d) => d.currency),
    [debts, settings]
  );

  const activeDebts = useMemo(
    () => debts.filter((d) => Number(d.totalAmount) - Number(d.paidAmount) > 0.005),
    [debts]
  );

  const strategies = useMemo(() => getDebtStrategies(activeDebts), [activeDebts]);

  const filteredDebts = useMemo(() => {
    if (typeFilter === 'all') return debts;
    return debts.filter((d) => (d.debtType || 'loan') === typeFilter);
  }, [debts, typeFilter]);

  const openCreateDebt = (defaultType = 'credit_card') => {
    setEditingDebt(null);
    setDebtForm({
      debtType: defaultType,
      name: '',
      creditor: '',
      totalAmount: '',
      paidAmount: '0',
      creditLimit: '',
      currency: primaryCurrency,
      installmentAmount: '',
      interestRate: defaultType === 'credit_card' ? '38' : '15',
      cutOffDay: defaultType === 'credit_card' ? '20' : '',
      dueDate: getTodayISO(),
      notes: '',
    });
    setDebtModalOpen(true);
  };

  const openEditDebt = (debt) => {
    setEditingDebt(debt);
    setDebtForm({
      debtType: debt.debtType || 'loan',
      name: debt.name,
      creditor: debt.creditor || '',
      totalAmount: String(debt.totalAmount),
      paidAmount: String(debt.paidAmount || 0),
      creditLimit: debt.creditLimit ? String(debt.creditLimit) : '',
      currency: debt.currency || primaryCurrency,
      installmentAmount: String(debt.installmentAmount || ''),
      interestRate: String(debt.interestRate || 0),
      cutOffDay: debt.cutOffDay ? String(debt.cutOffDay) : '',
      dueDate: debt.dueDate || getTodayISO(),
      notes: debt.notes || '',
    });
    setDebtModalOpen(true);
  };

  const openPayModal = (debt) => {
    const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
    const suggested = debt.installmentAmount ? Math.min(remaining, Number(debt.installmentAmount)) : remaining;
    setPayingDebt(debt);
    setPayForm({
      amount: String(Number(suggested.toFixed(2))),
      currency: debt.currency || primaryCurrency,
      date: getTodayISO(),
      note: `Pago ${debt.name}`,
      recordAsExpense: true,
      advanceDueDate: true,
    });
  };

  const handleDebtSubmit = (e) => {
    e.preventDefault();
    const total = parseFloat(debtForm.totalAmount);
    const paid = parseFloat(debtForm.paidAmount) || 0;
    const installment = parseFloat(debtForm.installmentAmount) || 0;
    if (!debtForm.name.trim() || !total || total <= 0) return;

    const payload = {
      debtType: debtForm.debtType,
      name: debtForm.name.trim(),
      creditor: debtForm.creditor.trim() || 'Sin especificar',
      totalAmount: total,
      paidAmount: Math.min(total, Math.max(0, paid)),
      creditLimit: debtForm.debtType === 'credit_card' ? parseFloat(debtForm.creditLimit) || 0 : 0,
      currency: currencyCount === 1 ? primaryCurrency : debtForm.currency,
      installmentAmount: installment > 0 ? installment : total,
      interestRate: Math.max(0, parseFloat(debtForm.interestRate) || 0),
      cutOffDay:
        debtForm.debtType === 'credit_card' && debtForm.cutOffDay
          ? Math.min(31, Math.max(1, parseInt(debtForm.cutOffDay, 10)))
          : null,
      dueDate: debtForm.dueDate,
      notes: debtForm.notes.trim(),
    };

    if (editingDebt) onUpdateDebt(editingDebt.id, payload);
    else onAddDebt(payload);
    setDebtModalOpen(false);
  };

  const handlePaySubmit = (e) => {
    e.preventDefault();
    if (!payingDebt) return;
    const rawAmount = parseFloat(payForm.amount);
    if (!rawAmount || rawAmount <= 0) return;

    const selectedCur = currencyCount === 1 || !useExchangeRate ? payingDebt.currency : payForm.currency;
    const converted =
      selectedCur === payingDebt.currency
        ? rawAmount
        : convertCurrency(rawAmount, selectedCur, payingDebt.currency, settings);

    onPayDebt(payingDebt.id, {
      originalAmount: rawAmount,
      originalCurrency: selectedCur,
      convertedAmount: Number(converted.toFixed(2)),
      date: payForm.date || getTodayISO(),
      note: payForm.note.trim() || 'Abono a deuda',
      recordAsExpense: payForm.recordAsExpense,
      advanceDueDate: payForm.advanceDueDate,
    });
    setPayingDebt(null);
  };

  const payAmountNum = parseFloat(payForm.amount) || 0;
  const payConverted =
    payingDebt && currencyCount === 2 && useExchangeRate
      ? convertCurrency(payAmountNum, payForm.currency, payingDebt.currency, settings)
      : payAmountNum;

  return (
    <>
      {/* Resumen */}
      <div className="grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Saldo Pendiente Total</span>
            <div className="kpi-icon debt">
              <CreditCard size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={remainingTotals} settings={settings} valueClass="debt" />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Pagado</span>
            <div className="kpi-icon income">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={paidTotals} settings={settings} valueClass="income" />
        </div>

        <div className="kpi-card" style={{ justifyContent: 'space-between' }}>
          <div className="kpi-top">
            <span className="kpi-label">Tarjetas y Préstamos</span>
            <span className="badge badge-warning">{activeDebts.length} activa(s)</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => openCreateDebt('credit_card')}>
              <CreditCard size={14} /> + Tarjeta
            </button>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => openCreateDebt('loan')}>
              <Landmark size={14} /> + Préstamo
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn btn-secondary btn-xs"
              style={{ flex: 1 }}
              onClick={() => downloadAllDebtsICS(debts)}
              title="Importa todas las fechas de pago y corte a iPhone, Windows, Outlook o Google Calendar"
            >
              <CalendarPlus size={13} /> Exportar Calendario (.ics)
            </button>
            <button
              className="btn btn-secondary btn-xs"
              onClick={() => exportDebtsCSV(debts)}
              title="Exportar deudas a Excel / CSV"
            >
              <FileSpreadsheet size={13} /> Excel
            </button>
          </div>
        </div>
      </div>

      {/* Comparador Avalancha vs Bola de Nieve (si hay >= 2 deudas activas) */}
      {strategies && activeDebts.length >= 2 && (
        <div className="card">
          <div className="card-header" style={{ marginBottom: 12 }}>
            <div>
              <div className="card-title">¿Qué deuda te conviene atacar primero?</div>
              <div className="card-sub">
                Dos métodos probados para salir más rápido (función premium incluida gratis)
              </div>
            </div>
          </div>
          <div className="grid-2">
            <div
              style={{
                padding: 14,
                borderRadius: 11,
                border: '1px solid var(--border)',
                background: 'var(--surface-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.9rem', color: 'var(--expense)', marginBottom: 5 }}>
                <Flame size={16} /> Método Avalancha (Ahorra más intereses)
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Abona todo tu dinero extra primero a{' '}
                <strong style={{ color: 'var(--text)' }}>{strategies.avalancheFirst.name}</strong> porque cobra la
                tasa más alta (<strong>{strategies.avalancheFirst.rate}% anual</strong>). Minimiza el dinero que regalas
                al banco en intereses.
              </p>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 11,
                border: '1px solid var(--border)',
                background: 'var(--surface-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.9rem', color: 'var(--info)', marginBottom: 5 }}>
                <Snowflake size={16} /> Método Bola de Nieve (Más motivación)
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Liquida primero <strong style={{ color: 'var(--text)' }}>{strategies.snowballFirst.name}</strong> (saldo:{' '}
                <strong className="tabular">
                  {formatCurrency(strategies.snowballFirst.remaining, strategies.snowballFirst.currency)}
                </strong>
                ). Eliminar una deuda rápido libera cuota y te da impulso psicológico.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filtros por tipo */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="segmented">
          <button className={typeFilter === 'all' ? 'active' : ''} onClick={() => setTypeFilter('all')}>
            Todas ({debts.length})
          </button>
          <button className={typeFilter === 'credit_card' ? 'active' : ''} onClick={() => setTypeFilter('credit_card')}>
            Tarjetas ({debts.filter((d) => d.debtType === 'credit_card').length})
          </button>
          <button className={typeFilter === 'loan' ? 'active' : ''} onClick={() => setTypeFilter('loan')}>
            Préstamos ({debts.filter((d) => (d.debtType || 'loan') === 'loan').length})
          </button>
        </div>
      </div>

      {/* Lista de Deudas */}
      {filteredDebts.length === 0 ? (
        <div className="card empty-state">
          <CreditCard size={40} />
          <p>No tienes tarjetas o préstamos en esta vista. Registra una deuda para calcular intereses, fechas de corte y tu plan de salida rápida.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={() => openCreateDebt('credit_card')}>
              + Agregar Tarjeta
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => openCreateDebt('loan')}>
              + Agregar Préstamo
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredDebts.map((debt) => {
            const isCard = debt.debtType === 'credit_card';
            const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
            const pct = Math.min(100, Math.round((Number(debt.paidAmount) / Math.max(1, Number(debt.totalAmount))) * 100));
            const status = getDebtStatus(debt);
            const isExpanded = expandedId === debt.id;

            const schedule = buildDebtSchedule(debt, 0);
            const defaultExtra = getSuggestedExtraPayment(debt);
            const extraValue = extraSimMap[debt.id] ?? defaultExtra;
            const boost = remaining > 0.005 ? simulateDebtBoost(debt, extraValue) : null;
            const maxExtra = Math.max(defaultExtra * 4, Math.ceil((Number(debt.installmentAmount) || 50) * 1.5), 25);
            const stepExtra = maxExtra >= 1000 ? 50 : maxExtra >= 200 ? 10 : 5;

            const altCur = debt.currency === primaryCurrency ? secondaryCurrency : primaryCurrency;
            const showAlt = currencyCount === 2 && useExchangeRate;
            const altRemaining = showAlt
              ? convertCurrency(remaining, debt.currency, altCur, settings)
              : 0;

            const cardUtilization =
              isCard && Number(debt.creditLimit) > 0
                ? Math.min(100, Math.round((remaining / Number(debt.creditLimit)) * 100))
                : null;

            return (
              <div key={debt.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Cabecera */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {isCard ? <CreditCard size={18} color="var(--debt)" /> : <Landmark size={18} color="var(--info)" />}
                      <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{debt.name}</h3>
                      <span className="badge badge-neutral">{isCard ? 'Tarjeta de Crédito' : 'Préstamo'}</span>
                      {currencyCount === 2 && (
                        <span className={`mini-pill ${debt.currency === secondaryCurrency ? 'c2' : 'c1'}`}>
                          {debt.currency}
                        </span>
                      )}
                      <span className={`badge ${status.cls}`}>{status.label}</span>
                    </div>

                    <div style={{ fontSize: '0.81rem', color: 'var(--text-muted)', marginTop: 5, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <span>Acreedor: <strong style={{ color: 'var(--text)' }}>{debt.creditor || '—'}</strong></span>
                      {isCard && debt.cutOffDay && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Scissors size={13} /> Corte: <strong>Día {debt.cutOffDay}</strong> ({formatDate(nextOccurrenceOfDay(debt.cutOffDay))})
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CalendarClock size={13} /> Fecha límite de pago: <strong style={{ color: 'var(--text)' }}>{formatDate(debt.dueDate)}</strong>
                      </span>
                      <span>
                        Interés anual: <strong style={{ color: Number(debt.interestRate) > 25 ? 'var(--expense)' : 'var(--text)' }}>{debt.interestRate || 0}%</strong>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    {remaining > 0.005 && (
                      <button className="btn btn-primary btn-sm" onClick={() => openPayModal(debt)}>
                        <DollarSign size={14} /> Registrar Pago
                      </button>
                    )}
                    <button className="btn-icon" title="Editar deuda" onClick={() => openEditDebt(debt)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon danger" title="Eliminar deuda" onClick={() => onDeleteDebt(debt.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Indicadores clave */}
                <div
                  className="grid-3"
                  style={{
                    gap: 12,
                    background: 'var(--surface-subtle)',
                    padding: 14,
                    borderRadius: 11,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Saldo restante</div>
                    <div className="tabular" style={{ fontSize: '1.18rem', fontWeight: 800, color: remaining > 0 ? 'var(--debt)' : 'var(--income)' }}>
                      {formatCurrency(remaining, debt.currency)}
                    </div>
                    {showAlt && (
                      <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        ≈ {formatCurrency(altRemaining, altCur)}
                      </div>
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Cuota mensual · Plazo estimado</div>
                    <div className="tabular" style={{ fontSize: '1rem', fontWeight: 700 }}>
                      {formatCurrency(debt.installmentAmount || remaining, debt.currency)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {remaining <= 0.005
                        ? 'Saldada'
                        : schedule.insufficientPayment
                        ? 'Cuota menor al interés mensual'
                        : `${schedule.months} cuota(s) · Libre: ${formatDate(schedule.payoffDate)}`}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Intereses proyectados restantes</div>
                    <div className="tabular" style={{ fontSize: '1rem', fontWeight: 700, color: schedule.totalInterest > 0 ? 'var(--expense)' : 'var(--income)' }}>
                      {schedule.insufficientPayment
                        ? 'Creciendo'
                        : formatCurrency(schedule.totalInterest, debt.currency)}
                    </div>
                    {cardUtilization !== null ? (
                      <div style={{ fontSize: '0.74rem', color: cardUtilization > 30 ? 'var(--debt)' : 'var(--income)' }}>
                        Uso de línea: <strong>{cardUtilization}%</strong> de {formatCurrency(debt.creditLimit, debt.currency)}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        Avance pagado: {pct}%
                      </div>
                    )}
                  </div>
                </div>

                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, background: remaining <= 0.005 ? 'var(--income)' : 'var(--debt)' }}
                  />
                </div>

                {/* Alerta de amortización negativa (cuota no cubre intereses) */}
                {remaining > 0.005 && schedule.insufficientPayment && (
                  <div className="alert-item danger">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={16} />
                      <span>
                        <strong>¡Alerta de intereses!</strong> Tu cuota actual ({formatCurrency(debt.installmentAmount, debt.currency)}) no
                        cubre el interés mensual del {debt.interestRate}%. Sube tu cuota al menos a{' '}
                        <strong>{formatCurrency(schedule.minRequiredPayment, debt.currency)}</strong> para empezar a bajar el saldo.
                      </span>
                    </div>
                  </div>
                )}

                {/* Recomendación + Simulador de abono extra para salir más rápido */}
                {remaining > 0.005 && boost && !schedule.insufficientPayment && (
                  <div className="tip-box">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong>Recomendación para salir rápido:</strong> si sumas{' '}
                        <strong>+{formatCurrency(extraValue, debt.currency)}</strong> a tu cuota mensual (total{' '}
                        <strong>
                          {formatCurrency((Number(debt.installmentAmount) || 0) + extraValue, debt.currency)}/mes
                        </strong>
                        ), terminarías{' '}
                        <strong>
                          {boost.monthsSaved > 0
                            ? `${boost.monthsSaved} mes(es) antes`
                            : 'en el mismo mes'}
                        </strong>
                        {boost.interestSaved > 0 ? (
                          <>
                            {' '}y te ahorrarías <strong>{formatCurrency(boost.interestSaved, debt.currency)} en intereses</strong>
                          </>
                        ) : (
                          ' (libre en ' + boost.boosted.months + ' mes(es))'
                        )}
                        .
                        {boost.boosted.payoffDate && (
                          <span style={{ opacity: 0.9 }}> Nueva fecha libre: {formatDate(boost.boosted.payoffDate)}.</span>
                        )}
                      </div>
                    </div>

                    <div className="sim-row">
                      <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Simular abono extra mensual:</span>
                      <input
                        type="range"
                        className="sim-slider"
                        min={stepExtra}
                        max={maxExtra}
                        step={stepExtra}
                        value={Math.min(maxExtra, extraValue)}
                        onChange={(e) =>
                          setExtraSimMap((prev) => ({ ...prev, [debt.id]: Number(e.target.value) }))
                        }
                      />
                      <span className="tabular" style={{ fontSize: '0.79rem', fontWeight: 700 }}>
                        +{formatCurrency(extraValue, debt.currency)}/mes
                      </span>
                    </div>
                  </div>
                )}

                {debt.notes && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nota: {debt.notes}</div>
                )}

                {/* Acciones de Calendario + Plan de Pagos */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setExpandedId(isExpanded ? null : debt.id)}
                  >
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    {isExpanded
                      ? 'Ocultar tabla de amortización'
                      : `Ver Plan de Pagos (${schedule.rows.length} cuotas) e Historial`}
                  </button>

                  {remaining > 0.005 && debt.dueDate && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <a
                        className="btn btn-secondary btn-xs"
                        href={buildGoogleCalendarUrl(debt, 'payment')}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Agregar recordatorio mensual de pago a Google Calendar"
                      >
                        <CalendarPlus size={13} /> Google Calendar
                      </a>
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => downloadDebtICS(debt, schedule.months || 12)}
                        title="Descargar archivo .ics para iPhone (Apple Calendar), Windows Calendar u Outlook"
                      >
                        <CalendarClock size={13} /> iPhone / Windows (.ics)
                      </button>
                    </div>
                  )}
                </div>

                {/* Tabla desplegable con capital + intereses e historial */}
                {isExpanded && (
                  <div className="grid-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                    <div>
                      <h4 style={{ fontSize: '0.86rem', fontWeight: 700, marginBottom: 8 }}>
                        Amortización estimada (Capital + Intereses)
                      </h4>
                      {schedule.rows.length === 0 ? (
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {schedule.insufficientPayment
                            ? 'Aumenta la cuota mensual para calcular el calendario de pago.'
                            : '¡Esta deuda ya está completamente saldada!'}
                        </p>
                      ) : (
                        <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                          <table>
                            <thead>
                              <tr>
                                <th>#</th>
                                <th>Fecha</th>
                                <th style={{ textAlign: 'right' }}>Capital</th>
                                <th style={{ textAlign: 'right' }}>Interés</th>
                                <th style={{ textAlign: 'right' }}>Saldo</th>
                              </tr>
                            </thead>
                            <tbody>
                              {schedule.rows.map((row) => (
                                <tr key={row.number}>
                                  <td>{row.number}</td>
                                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(row.date)}</td>
                                  <td style={{ textAlign: 'right', fontWeight: 600 }}>
                                    {formatCurrency(row.principal, debt.currency)}
                                  </td>
                                  <td style={{ textAlign: 'right', color: 'var(--expense)' }}>
                                    {formatCurrency(row.interest, debt.currency)}
                                  </td>
                                  <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                                    {formatCurrency(row.balanceAfter, debt.currency)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div>
                      <h4 style={{ fontSize: '0.86rem', fontWeight: 700, marginBottom: 8 }}>
                        Historial de Pagos ({debt.payments?.length || 0})
                      </h4>
                      {!debt.payments || debt.payments.length === 0 ? (
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          Aún no se han registrado abonos.
                        </p>
                      ) : (
                        <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                          <table>
                            <thead>
                              <tr>
                                <th>Fecha</th>
                                <th>Nota</th>
                                <th style={{ textAlign: 'right' }}>Pagado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[...debt.payments].reverse().map((p) => (
                                <tr key={p.id}>
                                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(p.date)}</td>
                                  <td>{p.note}</td>
                                  <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--income)', whiteSpace: 'nowrap' }}>
                                    {formatCurrency(p.originalAmount, p.originalCurrency)}
                                    {p.originalCurrency !== debt.currency && (
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                        ≈ {formatCurrency(p.convertedAmount, debt.currency)}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Tarjeta o Préstamo */}
      {debtModalOpen && (
        <div className="modal-backdrop" onClick={() => setDebtModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingDebt ? 'Editar Deuda' : 'Registrar Tarjeta o Préstamo'}</h3>
              <button className="btn-icon" onClick={() => setDebtModalOpen(false)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handleDebtSubmit}>
              <div className="field">
                <label>Tipo de deuda</label>
                <div className="segmented" style={{ width: '100%' }}>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={debtForm.debtType === 'credit_card' ? 'active' : ''}
                    onClick={() => setDebtForm({ ...debtForm, debtType: 'credit_card' })}
                  >
                    Tarjeta de Crédito
                  </button>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={debtForm.debtType === 'loan' ? 'active' : ''}
                    onClick={() => setDebtForm({ ...debtForm, debtType: 'loan' })}
                  >
                    Préstamo / Financiamiento
                  </button>
                </div>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Nombre</label>
                  <input
                    className="input"
                    required
                    placeholder={
                      debtForm.debtType === 'credit_card'
                        ? 'Ej. Visa Clásica, Mastercard...'
                        : 'Ej. Préstamo personal, Auto...'
                    }
                    value={debtForm.name}
                    onChange={(e) => setDebtForm({ ...debtForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Banco / Acreedor</label>
                  <input
                    className="input"
                    placeholder="Ej. BAC, Lafise, BBVA..."
                    value={debtForm.creditor}
                    onChange={(e) => setDebtForm({ ...debtForm, creditor: e.target.value })}
                  />
                </div>
              </div>

              <div className={currencyCount === 2 ? 'form-row' : ''}>
                {currencyCount === 2 && (
                  <div className="field">
                    <label>Moneda</label>
                    <select
                      className="select"
                      value={debtForm.currency}
                      onChange={(e) => setDebtForm({ ...debtForm, currency: e.target.value })}
                    >
                      <option value={primaryCurrency}>
                        {c1Info.name} ({c1Info.symbol})
                      </option>
                      <option value={secondaryCurrency}>
                        {c2Info.name} ({c2Info.symbol})
                      </option>
                    </select>
                  </div>
                )}
                <div className="field">
                  <label>{debtForm.debtType === 'credit_card' ? 'Saldo actual de la tarjeta' : 'Monto total del préstamo'}</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={debtForm.totalAmount}
                    onChange={(e) => setDebtForm({ ...debtForm, totalAmount: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Monto ya pagado</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={debtForm.paidAmount}
                    onChange={(e) => setDebtForm({ ...debtForm, paidAmount: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Cuota o pago mensual planeado</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="Ej. 200"
                    value={debtForm.installmentAmount}
                    onChange={(e) => setDebtForm({ ...debtForm, installmentAmount: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Tasa de interés anual (%)</label>
                  <input
                    className="input"
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="Ej. 36"
                    value={debtForm.interestRate}
                    onChange={(e) => setDebtForm({ ...debtForm, interestRate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Próxima fecha límite de pago</label>
                  <input
                    className="input"
                    type="date"
                    required
                    value={debtForm.dueDate}
                    onChange={(e) => setDebtForm({ ...debtForm, dueDate: e.target.value })}
                  />
                </div>
              </div>

              {debtForm.debtType === 'credit_card' && (
                <div className="form-row">
                  <div className="field">
                    <label>Día de corte mensual (1–31)</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="31"
                      placeholder="Ej. 20"
                      value={debtForm.cutOffDay}
                      onChange={(e) => setDebtForm({ ...debtForm, cutOffDay: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Límite de crédito (opcional)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Ej. 3000"
                      value={debtForm.creditLimit}
                      onChange={(e) => setDebtForm({ ...debtForm, creditLimit: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="field">
                <label>Notas (opcional)</label>
                <input
                  className="input"
                  placeholder="Ej. Recordar pagar de contado para no generar intereses"
                  value={debtForm.notes}
                  onChange={(e) => setDebtForm({ ...debtForm, notes: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setDebtModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingDebt ? 'Guardar cambios' : 'Guardar deuda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Pago */}
      {payingDebt && (
        <div className="modal-backdrop" onClick={() => setPayingDebt(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Registrar Pago — {payingDebt.name}</h3>
              <button className="btn-icon" onClick={() => setPayingDebt(null)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handlePaySubmit}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Saldo pendiente:{' '}
                <strong className="tabular" style={{ color: 'var(--debt)' }}>
                  {formatCurrency(Math.max(0, payingDebt.totalAmount - payingDebt.paidAmount), payingDebt.currency)}
                </strong>
              </div>

              <div className={currencyCount === 2 && useExchangeRate ? 'form-row' : ''}>
                {currencyCount === 2 && useExchangeRate && (
                  <div className="field">
                    <label>Moneda con la que pagas</label>
                    <select
                      className="select"
                      value={payForm.currency}
                      onChange={(e) => setPayForm({ ...payForm, currency: e.target.value })}
                    >
                      <option value={primaryCurrency}>
                        {c1Info.name} ({c1Info.symbol})
                      </option>
                      <option value={secondaryCurrency}>
                        {c2Info.name} ({c2Info.symbol})
                      </option>
                    </select>
                  </div>
                )}
                <div className="field">
                  <label>Monto del pago</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  />
                </div>
              </div>

              {currencyCount === 2 &&
                useExchangeRate &&
                payAmountNum > 0 &&
                payForm.currency !== payingDebt.currency && (
                  <div className="conversion-preview">
                    Esta deuda está en <strong>{payingDebt.currency}</strong>. Tu pago de{' '}
                    <strong>{formatCurrency(payAmountNum, payForm.currency)}</strong> abonará{' '}
                    <strong>{formatCurrency(payConverted, payingDebt.currency)}</strong>.
                  </div>
                )}

              <div className="form-row">
                <div className="field">
                  <label>Fecha del pago</label>
                  <input
                    className="input"
                    type="date"
                    value={payForm.date}
                    onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Nota</label>
                  <input
                    className="input"
                    value={payForm.note}
                    onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={payForm.recordAsExpense}
                  onChange={(e) => setPayForm({ ...payForm, recordAsExpense: e.target.checked })}
                />
                Registrar también como gasto en “Ingresos y Gastos”
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={payForm.advanceDueDate}
                  onChange={(e) => setPayForm({ ...payForm, advanceDueDate: e.target.checked })}
                />
                Avanzar la próxima fecha límite al mes siguiente
              </label>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setPayingDebt(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirmar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
