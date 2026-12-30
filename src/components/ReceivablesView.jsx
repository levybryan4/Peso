import React, { useMemo, useState } from 'react';
import {
  Plus,
  HandCoins,
  Smartphone,
  Banknote,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Trash2,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Search,
  MessageCircle,
  Bell,
  FileSpreadsheet,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  formatCurrency,
  convertCurrency,
  sumCurrencyItems,
  formatDate,
  getTodayISO,
  getCurrencyInfo,
} from '../utils/currency';
import {
  ITEM_PRESETS,
  FREQUENCY_LABELS,
  computeReceivableMetrics,
  buildClientComplianceTable,
  buildWhatsAppReminderUrl,
  buildWhatsAppReceiptUrl,
  advanceDateByFrequency,
} from '../utils/receivablesMath';
import { downloadReceivableICS, buildReceivableGoogleCalendarUrl } from '../utils/calendar';
import { sendBrowserNotification, requestNotificationPermission, getNotificationPermission } from '../utils/notifications';
import { exportReceivablesCSV } from '../utils/exportExcel';
import { MultiCurrencyValue } from './CurrencyDisplay';

export default function ReceivablesView({
  receivables,
  settings,
  onAddReceivable,
  onUpdateReceivable,
  onDeleteReceivable,
  onCollectPayment,
}) {
  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate } = settings;
  const c1Info = getCurrencyInfo(primaryCurrency);
  const c2Info = getCurrencyInfo(secondaryCurrency);

  const [categoryFilter, setCategoryFilter] = useState('all'); // all | cash | item
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | overdue | on_time | paid
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [showComplianceTable, setShowComplianceTable] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState(null);
  const [collectingRec, setCollectingRec] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null); // { rec, payment } para ofrecer recibo WhatsApp

  const [form, setForm] = useState({
    debtorName: '',
    debtorPhone: '',
    category: 'cash', // cash | item
    itemName: '',
    reason: '',
    currency: primaryCurrency,
    principalAmount: '',
    itemCost: '',
    downPayment: '0',
    interestType: 'none', // none | monthly | annual
    interestRate: '0',
    frequency: 'monthly', // weekly | biweekly | monthly | single
    installmentsCount: '3',
    installmentAmount: '',
    startDate: getTodayISO(),
    nextDueDate: advanceDateByFrequency(getTodayISO(), 'monthly', 1),
    notes: '',
  });

  const [collectForm, setCollectForm] = useState({
    amount: '',
    currency: primaryCurrency,
    date: getTodayISO(),
    note: '',
    recordAsIncome: true,
    advanceNextDate: true,
  });

  // Enriquecer cada cobro con sus cálculos exactos
  const enriched = useMemo(
    () =>
      (receivables || []).map((rec) => ({
        rec,
        metrics: computeReceivableMetrics(rec),
      })),
    [receivables]
  );

  // KPIs globales multimoneda
  const pendingTotals = useMemo(
    () => sumCurrencyItems(enriched, settings, (x) => x.metrics.remaining, (x) => x.rec.currency),
    [enriched, settings]
  );

  const capitalTotals = useMemo(
    () => sumCurrencyItems(enriched, settings, (x) => x.metrics.capitalInvested, (x) => x.rec.currency),
    [enriched, settings]
  );

  const realizedProfitTotals = useMemo(
    () => sumCurrencyItems(enriched, settings, (x) => x.metrics.realizedProfit, (x) => x.rec.currency),
    [enriched, settings]
  );

  const projectedProfitTotals = useMemo(
    () => sumCurrencyItems(enriched, settings, (x) => x.metrics.projectedProfit, (x) => x.rec.currency),
    [enriched, settings]
  );

  // Contadores de puntualidad
  const overdueCount = enriched.filter((x) => x.metrics.isOverdue).length;
  const onTimeActiveCount = enriched.filter((x) => !x.metrics.isPaid && !x.metrics.isOverdue).length;
  const paidCount = enriched.filter((x) => x.metrics.isPaid).length;

  // Tabla de cumplimiento por persona
  const complianceRows = useMemo(() => buildClientComplianceTable(receivables), [receivables]);

  // Lista filtrada
  const filtered = useMemo(() => {
    return enriched
      .filter(({ rec, metrics }) => {
        if (categoryFilter !== 'all' && rec.category !== categoryFilter) return false;
        if (statusFilter === 'active' && metrics.isPaid) return false;
        if (statusFilter === 'overdue' && !metrics.isOverdue) return false;
        if (statusFilter === 'on_time' && (metrics.isPaid || metrics.isOverdue)) return false;
        if (statusFilter === 'paid' && !metrics.isPaid) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const match =
            (rec.debtorName || '').toLowerCase().includes(q) ||
            (rec.itemName || '').toLowerCase().includes(q) ||
            (rec.reason || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Primero atrasados, luego próximos, luego al día, al final pagados
        const rank = { overdue: 0, due_soon: 1, on_time: 2, paid: 3 };
        const diff = (rank[a.metrics.statusKey] ?? 4) - (rank[b.metrics.statusKey] ?? 4);
        if (diff !== 0) return diff;
        return (a.rec.nextDueDate || '9999-12-31').localeCompare(b.rec.nextDueDate || '9999-12-31');
      });
  }, [enriched, categoryFilter, statusFilter, search]);

  // Vista previa en tiempo real dentro del modal de creación/edición
  const formPreview = useMemo(() => {
    return computeReceivableMetrics({
      category: form.category,
      principalAmount: parseFloat(form.principalAmount) || 0,
      itemCost: parseFloat(form.itemCost) || 0,
      downPayment: parseFloat(form.downPayment) || 0,
      interestType: form.interestType,
      interestRate: parseFloat(form.interestRate) || 0,
      frequency: form.frequency,
      installmentsCount: parseInt(form.installmentsCount, 10) || 1,
      installmentAmount: parseFloat(form.installmentAmount) || 0,
      startDate: form.startDate,
      nextDueDate: form.nextDueDate,
      payments: editingRec?.payments || [],
    });
  }, [form, editingRec]);

  const openCreate = (defaultCategory = 'cash') => {
    setEditingRec(null);
    const today = getTodayISO();
    setForm({
      debtorName: '',
      debtorPhone: '',
      category: defaultCategory,
      itemName: defaultCategory === 'item' ? '' : '',
      reason: '',
      currency: primaryCurrency,
      principalAmount: '',
      itemCost: '',
      downPayment: '0',
      interestType: defaultCategory === 'cash' ? 'monthly' : 'none',
      interestRate: defaultCategory === 'cash' ? '5' : '0',
      frequency: 'monthly',
      installmentsCount: '3',
      installmentAmount: '',
      startDate: today,
      nextDueDate: advanceDateByFrequency(today, 'monthly', 1),
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditingRec(rec);
    setForm({
      debtorName: rec.debtorName || '',
      debtorPhone: rec.debtorPhone || '',
      category: rec.category || 'cash',
      itemName: rec.itemName || '',
      reason: rec.reason || '',
      currency: rec.currency || primaryCurrency,
      principalAmount: String(rec.principalAmount ?? ''),
      itemCost: rec.itemCost ? String(rec.itemCost) : '',
      downPayment: String(rec.downPayment || 0),
      interestType: rec.interestType || 'none',
      interestRate: String(rec.interestRate || 0),
      frequency: rec.frequency || 'monthly',
      installmentsCount: String(rec.installmentsCount || 1),
      installmentAmount: rec.installmentAmount ? String(rec.installmentAmount) : '',
      startDate: rec.startDate || getTodayISO(),
      nextDueDate: rec.nextDueDate || getTodayISO(),
      notes: rec.notes || '',
    });
    setModalOpen(true);
  };

  const openCollectModal = (rec, metrics) => {
    const suggested = Math.min(metrics.remaining, metrics.suggestedInstallment || metrics.remaining);
    setCollectingRec({ rec, metrics });
    setCollectForm({
      amount: String(Number(suggested.toFixed(2))),
      currency: rec.currency || primaryCurrency,
      date: getTodayISO(),
      note: `Cobro a ${rec.debtorName}`,
      recordAsIncome: true,
      advanceNextDate: rec.frequency !== 'single',
    });
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    const principal = parseFloat(form.principalAmount);
    if (!form.debtorName.trim() || !principal || principal <= 0) return;

    const payload = {
      debtorName: form.debtorName.trim(),
      debtorPhone: form.debtorPhone.trim(),
      category: form.category,
      itemName: form.category === 'item' ? form.itemName.trim() || 'Artículo al crédito' : '',
      reason:
        form.reason.trim() ||
        (form.category === 'item'
          ? `Venta al crédito: ${form.itemName.trim() || 'Artículo'}`
          : 'Préstamo en efectivo'),
      currency: currencyCount === 1 ? primaryCurrency : form.currency,
      principalAmount: principal,
      itemCost: form.category === 'item' ? Math.max(0, parseFloat(form.itemCost) || 0) : 0,
      downPayment: Math.min(principal, Math.max(0, parseFloat(form.downPayment) || 0)),
      interestType: form.interestType,
      interestRate: form.interestType === 'none' ? 0 : Math.max(0, parseFloat(form.interestRate) || 0),
      frequency: form.frequency,
      installmentsCount:
        form.frequency === 'single' ? 1 : Math.max(1, parseInt(form.installmentsCount, 10) || 1),
      installmentAmount:
        parseFloat(form.installmentAmount) > 0
          ? parseFloat(form.installmentAmount)
          : formPreview.suggestedInstallment,
      startDate: form.startDate || getTodayISO(),
      nextDueDate: form.nextDueDate || getTodayISO(),
      notes: form.notes.trim(),
    };

    if (editingRec) onUpdateReceivable(editingRec.id, payload);
    else onAddReceivable(payload);
    setModalOpen(false);
  };

  const handleCollectSubmit = (e) => {
    e.preventDefault();
    if (!collectingRec) return;
    const { rec } = collectingRec;
    const rawAmount = parseFloat(collectForm.amount);
    if (!rawAmount || rawAmount <= 0) return;

    const selectedCur = currencyCount === 1 || !useExchangeRate ? rec.currency : collectForm.currency;
    const converted =
      selectedCur === rec.currency
        ? rawAmount
        : convertCurrency(rawAmount, selectedCur, rec.currency, settings);

    const paymentDate = collectForm.date || getTodayISO();
    const wasLate = Boolean(rec.nextDueDate && paymentDate > rec.nextDueDate);

    const paymentEntry = {
      originalAmount: rawAmount,
      originalCurrency: selectedCur,
      convertedAmount: Number(converted.toFixed(2)),
      date: paymentDate,
      dueDateAtPayment: rec.nextDueDate || paymentDate,
      wasLate,
      note: collectForm.note.trim() || `Cobro a ${rec.debtorName}`,
      recordAsIncome: collectForm.recordAsIncome,
      advanceNextDate: collectForm.advanceNextDate,
    };

    onCollectPayment(rec.id, paymentEntry);

    // Preparar banner rápido para enviar recibo por WhatsApp
    const updatedRecForReceipt = {
      ...rec,
      payments: [...(rec.payments || []), paymentEntry],
    };
    setLastReceipt({ rec: updatedRecForReceipt, payment: paymentEntry });
    setCollectingRec(null);
  };

  const handleTriggerNotification = async (rec, metrics) => {
    let perm = getNotificationPermission();
    if (perm === 'default') perm = await requestNotificationPermission();
    const quota = Math.min(metrics.remaining, metrics.suggestedInstallment);
    if (perm === 'granted') {
      await sendBrowserNotification(
        `Recordatorio de cobro: ${rec.debtorName}`,
        `Monto: ${formatCurrency(quota, rec.currency)} · Fecha: ${formatDate(rec.nextDueDate)} (${metrics.statusLabel})`
      );
    } else {
      window.alert(
        `Activa las notificaciones del navegador para recibir alertas de cobro. También puedes enviar recordatorio por WhatsApp o guardarlo en tu calendario.`
      );
    }
  };

  const collectAmountNum = parseFloat(collectForm.amount) || 0;
  const collectConverted =
    collectingRec && currencyCount === 2 && useExchangeRate
      ? convertCurrency(collectAmountNum, collectForm.currency, collectingRec.rec.currency, settings)
      : collectAmountNum;

  const activeCurrency = currencyCount === 1 ? primaryCurrency : form.currency;

  return (
    <>
      {/* Banner rápido de recibo WhatsApp tras registrar un cobro */}
      {lastReceipt && (
        <div className="alert-item info" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={17} />
            <span>
              Cobro registrado a <strong>{lastReceipt.rec.debtorName}</strong> por{' '}
              <strong>{formatCurrency(lastReceipt.payment.originalAmount, lastReceipt.payment.originalCurrency)}</strong>.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <a
              className="btn btn-primary btn-xs"
              href={buildWhatsAppReceiptUrl(lastReceipt.rec, lastReceipt.payment)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={13} /> Enviar recibo WhatsApp
            </a>
            <button className="btn btn-secondary btn-xs" onClick={() => setLastReceipt(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* 4 Tarjetas KPI */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total por Cobrar</span>
            <div className="kpi-icon debt">
              <HandCoins size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={pendingTotals} settings={settings} valueClass="debt" />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Capital Invertido</span>
            <div className="kpi-icon balance">
              <Banknote size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={capitalTotals} settings={settings} />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Ganancia (Restado Capital)</span>
            <div className="kpi-icon income">
              <TrendingUp size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={realizedProfitTotals} settings={settings} valueClass="income" />
          <div className="kpi-breakdown">
            <span>
              Proyectada total:{' '}
              <strong className="tabular" style={{ color: 'var(--income)' }}>
                +{formatCurrency(projectedProfitTotals.totalPrimary, projectedProfitTotals.primaryCode)}
              </strong>
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ justifyContent: 'space-between' }}>
          <div className="kpi-top">
            <span className="kpi-label">Estado de Cartera</span>
            {overdueCount > 0 ? (
              <span className="badge badge-danger">{overdueCount} atrasado(s)</span>
            ) : (
              <span className="badge badge-income">Sin atrasos</span>
            )}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span>Al día: <strong style={{ color: 'var(--text)' }}>{onTimeActiveCount}</strong></span>
            <span>Atrasados: <strong style={{ color: 'var(--danger)' }}>{overdueCount}</strong></span>
            <span>Cobrados: <strong style={{ color: 'var(--income)' }}>{paidCount}</strong></span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-xs" style={{ flex: 1 }} onClick={() => openCreate('cash')}>
              <Banknote size={13} /> + Efectivo
            </button>
            <button className="btn btn-secondary btn-xs" style={{ flex: 1 }} onClick={() => openCreate('item')}>
              <Smartphone size={13} /> + Artículo
            </button>
            <button
              className="btn btn-secondary btn-xs"
              onClick={() => exportReceivablesCSV(receivables)}
              title="Exportar cobros a Excel / CSV"
            >
              <FileSpreadsheet size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Dashboard / Tabla de Cumplimiento: Quién paga a tiempo, quién se atrasa, ganancia neta */}
      {complianceRows.length > 0 && (
        <div className="card">
          <div className="card-header" style={{ marginBottom: showComplianceTable ? 12 : 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="var(--primary)" />
              <div>
                <div className="card-title">Tablero de Cumplimiento y Ganancia por Persona</div>
                <div className="card-sub">
                  Quién paga a tiempo, quién se atrasa o no paga, y dinero ganado restando el capital
                </div>
              </div>
            </div>
            <button
              className="btn btn-secondary btn-xs"
              onClick={() => setShowComplianceTable((v) => !v)}
            >
              {showComplianceTable ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showComplianceTable ? 'Ocultar tabla' : 'Mostrar tabla'}
            </button>
          </div>

          {showComplianceTable && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Categoría</th>
                    <th>Cumplimiento</th>
                    <th style={{ textAlign: 'right' }}>Capital</th>
                    <th style={{ textAlign: 'right' }}>Cobrado</th>
                    <th style={{ textAlign: 'right' }}>Pendiente</th>
                    <th style={{ textAlign: 'right' }}>Ganancia Real / Proy.</th>
                    <th>Próx. Cobro</th>
                  </tr>
                </thead>
                <tbody>
                  {complianceRows.map((row) => (
                    <tr key={row.key}>
                      <td style={{ fontWeight: 600 }}>
                        {row.name}
                        {row.totalPayments > 0 && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                            {row.onTimePayments} a tiempo · {row.latePayments} tarde
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {row.categoriesList.map((cat) => (
                            <span key={cat} className="badge badge-neutral">
                              {cat}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${row.tierBadge}`}>{row.tierLabel}</span>
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatCurrency(row.capitalInvested, row.currency)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatCurrency(row.collected, row.currency)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: row.remaining > 0 ? 'var(--debt)' : 'var(--income)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatCurrency(row.remaining, row.currency)}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: 700, color: row.realizedProfit > 0 ? 'var(--income)' : 'var(--text-muted)' }}>
                          +{formatCurrency(row.realizedProfit, row.currency)}
                        </span>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Proy: +{formatCurrency(row.projectedProfit, row.currency)}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        {row.nextDueDate ? formatDate(row.nextDueDate) : 'Saldado'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Barra de filtros por categoría (Efectivo / Artículo), estado y búsqueda */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="filter-bar">
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, width: 205 }}
              placeholder="Buscar persona o artículo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="segmented">
            <button className={categoryFilter === 'all' ? 'active' : ''} onClick={() => setCategoryFilter('all')}>
              Todos ({enriched.length})
            </button>
            <button className={categoryFilter === 'cash' ? 'active' : ''} onClick={() => setCategoryFilter('cash')}>
              Efectivo ({enriched.filter((x) => x.rec.category === 'cash').length})
            </button>
            <button className={categoryFilter === 'item' ? 'active' : ''} onClick={() => setCategoryFilter('item')}>
              Artículos ({enriched.filter((x) => x.rec.category === 'item').length})
            </button>
          </div>

          <div className="segmented">
            <button className={statusFilter === 'all' ? 'active' : ''} onClick={() => setStatusFilter('all')}>
              Todos
            </button>
            <button className={statusFilter === 'overdue' ? 'active' : ''} onClick={() => setStatusFilter('overdue')}>
              Atrasados ({overdueCount})
            </button>
            <button className={statusFilter === 'on_time' ? 'active' : ''} onClick={() => setStatusFilter('on_time')}>
              Al día ({onTimeActiveCount})
            </button>
            <button className={statusFilter === 'paid' ? 'active' : ''} onClick={() => setStatusFilter('paid')}>
              Cobrados ({paidCount})
            </button>
          </div>
        </div>

        <button className="btn btn-primary btn-sm" onClick={() => openCreate('cash')}>
          <Plus size={15} /> Nuevo Cobro
        </button>
      </div>

      {/* Tarjetas de cada cuenta por cobrar */}
      {filtered.length === 0 ? (
        <div className="card empty-state">
          <HandCoins size={40} />
          <p>No hay cobros que coincidan con este filtro. Registra dinero prestado o un artículo vendido al crédito.</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={() => openCreate('cash')}>
              + Préstamo Efectivo
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => openCreate('item')}>
              + Venta Artículo al Crédito
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {filtered.map(({ rec, metrics }) => {
            const isItem = rec.category === 'item';
            const isExpanded = expandedId === rec.id;
            const interestBadge =
              rec.interestType === 'monthly'
                ? `${rec.interestRate}% mensual`
                : rec.interestType === 'annual'
                ? `${rec.interestRate}% anual`
                : 'Fijo (0% interés)';

            return (
              <div key={rec.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                {/* Cabecera */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {isItem ? <Smartphone size={18} color="var(--savings)" /> : <Banknote size={18} color="var(--income)" />}
                      <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{rec.debtorName}</h3>
                      <span className="badge badge-neutral">
                        {isItem ? `Artículo: ${rec.itemName || 'Crédito'}` : 'Efectivo prestado'}
                      </span>
                      <span className="badge badge-info">{interestBadge}</span>
                      {currencyCount === 2 && (
                        <span className={`mini-pill ${rec.currency === secondaryCurrency ? 'c2' : 'c1'}`}>
                          {rec.currency}
                        </span>
                      )}
                      <span className={`badge ${metrics.statusBadge}`}>{metrics.statusLabel}</span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 5, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <span>Motivo: <strong style={{ color: 'var(--text)' }}>{rec.reason}</strong></span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CalendarClock size={13} /> Próximo cobro:{' '}
                        <strong style={{ color: metrics.isOverdue ? 'var(--danger)' : 'var(--text)' }}>
                          {metrics.isPaid ? 'Completado' : formatDate(rec.nextDueDate)}
                        </strong>
                      </span>
                      <span>Frecuencia: <strong>{FREQUENCY_LABELS[rec.frequency] || 'Mensual'}</strong></span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    {!metrics.isPaid && (
                      <button className="btn btn-primary btn-sm" onClick={() => openCollectModal(rec, metrics)}>
                        <DollarSign size={14} /> Registrar Cobro
                      </button>
                    )}
                    <button className="btn-icon" title="Editar" onClick={() => openEdit(rec)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon danger" title="Eliminar" onClick={() => onDeleteReceivable(rec.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Desglose financiero: Capital vs Cobrado vs Ganancia Neta */}
                <div
                  className="grid-3"
                  style={{
                    gap: 12,
                    background: 'var(--surface-subtle)',
                    padding: 13,
                    borderRadius: 11,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Saldo por cobrar</div>
                    <div className="tabular" style={{ fontSize: '1.16rem', fontWeight: 800, color: metrics.isPaid ? 'var(--income)' : 'var(--debt)' }}>
                      {formatCurrency(metrics.remaining, rec.currency)}
                    </div>
                    <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      Cobrado: {formatCurrency(metrics.collected, rec.currency)} / {formatCurrency(metrics.totalToCollect, rec.currency)} ({metrics.pctPaid}%)
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {isItem && Number(rec.itemCost) > 0 ? 'Costo artículo (Capital) · Cuota' : 'Capital prestado · Cuota'}
                    </div>
                    <div className="tabular" style={{ fontSize: '0.98rem', fontWeight: 700 }}>
                      {formatCurrency(metrics.capitalInvested, rec.currency)}
                      <span style={{ fontWeight: 500, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {' '}· Cuota: {formatCurrency(metrics.suggestedInstallment, rec.currency)}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {metrics.capitalPending > 0
                        ? `Falta recuperar ${formatCurrency(metrics.capitalPending, rec.currency)} de capital`
                        : '✓ 100% de tu capital ya fue recuperado'}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Dinero ganado (Cobrado − Capital)</div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: '1.05rem',
                        fontWeight: 800,
                        color: metrics.realizedProfit > 0 ? 'var(--income)' : 'var(--text-muted)',
                      }}
                    >
                      +{formatCurrency(metrics.realizedProfit, rec.currency)} ganado real
                    </div>
                    <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--income)' }}>
                      Ganancia proyectada total: +{formatCurrency(metrics.projectedProfit, rec.currency)}
                      {metrics.interestTotal > 0 && ` (Int: ${formatCurrency(metrics.interestTotal, rec.currency)})`}
                    </div>
                  </div>
                </div>

                {/* Barra de progreso */}
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${metrics.pctPaid}%`,
                      background: metrics.isPaid ? 'var(--income)' : metrics.isOverdue ? 'var(--danger)' : 'var(--primary)',
                    }}
                  />
                </div>

                {metrics.isOverdue && (
                  <div className="alert-item danger" style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <AlertTriangle size={15} />
                      <span>
                        <strong>Deuda atrasada ({metrics.daysOverdue} día(s)):</strong> venció el{' '}
                        {formatDate(rec.nextDueDate)}. Envía un recordatorio rápido por WhatsApp.
                      </span>
                    </div>
                  </div>
                )}

                {rec.notes && (
                  <div style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>Nota: {rec.notes}</div>
                )}

                {/* Barra inferior: Historial + Recordatorio WhatsApp + Notificación + Calendario */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    className="btn btn-secondary btn-xs"
                    onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                  >
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isExpanded ? 'Ocultar historial' : `Historial de abonos (${rec.payments?.length || 0})`}
                  </button>

                  {!metrics.isPaid && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <a
                        className="btn btn-primary btn-xs"
                        href={buildWhatsAppReminderUrl(rec)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Enviar recordatorio amable de cobro por WhatsApp (Android, iPhone y PC)"
                      >
                        <MessageCircle size={13} /> Cobrar WhatsApp
                      </a>
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => handleTriggerNotification(rec, metrics)}
                        title="Enviar notificación de recordatorio a tu dispositivo"
                      >
                        <Bell size={13} /> Notificar
                      </button>
                      <a
                        className="btn btn-secondary btn-xs"
                        href={buildReceivableGoogleCalendarUrl(rec, metrics)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Agregar recordatorio de cobro a Google Calendar"
                      >
                        <CalendarPlus size={13} /> Google Cal
                      </a>
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => downloadReceivableICS(rec, metrics)}
                        title="Descargar evento .ics para Android, iPhone, Windows u Outlook"
                      >
                        <CalendarClock size={13} /> .ics
                      </button>
                    </div>
                  )}
                </div>

                {/* Historial de abonos */}
                {isExpanded && (
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 8 }}>
                      Abonos recibidos ({rec.payments?.length || 0})
                      {metrics.downPayment > 0 && (
                        <span style={{ fontWeight: 500, color: 'var(--text-muted)', marginLeft: 8 }}>
                          + Prima inicial: {formatCurrency(metrics.downPayment, rec.currency)}
                        </span>
                      )}
                    </h4>
                    {!rec.payments || rec.payments.length === 0 ? (
                      <p style={{ fontSize: '0.81rem', color: 'var(--text-muted)' }}>
                        Aún no has recibido abonos de {rec.debtorName}.
                      </p>
                    ) : (
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>Fecha</th>
                              <th>Puntualidad</th>
                              <th>Nota</th>
                              <th style={{ textAlign: 'right' }}>Monto</th>
                              <th style={{ textAlign: 'right' }}>Recibo</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...rec.payments].reverse().map((p) => (
                              <tr key={p.id}>
                                <td style={{ whiteSpace: 'nowrap' }}>{formatDate(p.date)}</td>
                                <td>
                                  <span className={`badge ${p.wasLate ? 'badge-warning' : 'badge-income'}`}>
                                    {p.wasLate ? 'Pagó tarde' : 'A tiempo'}
                                  </span>
                                </td>
                                <td>{p.note}</td>
                                <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--income)', whiteSpace: 'nowrap' }}>
                                  +{formatCurrency(p.originalAmount, p.originalCurrency)}
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <a
                                    className="btn btn-secondary btn-xs"
                                    href={buildWhatsAppReceiptUrl(rec, p)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <MessageCircle size={12} /> Recibo
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Cobro */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingRec ? 'Editar Cuenta por Cobrar' : 'Nuevo Cobro / Crédito Otorgado'}</h3>
              <button className="btn-icon" onClick={() => setModalOpen(false)}>✕</button>
            </div>

            <form className="form-grid" onSubmit={handleSubmitForm}>
              {/* Categoría: Efectivo prestado vs Artículo al crédito */}
              <div className="field">
                <label>¿Por qué te deben?</label>
                <div className="segmented" style={{ width: '100%' }}>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={form.category === 'cash' ? 'active' : ''}
                    onClick={() => setForm({ ...form, category: 'cash' })}
                  >
                    💵 Efectivo prestado
                  </button>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={form.category === 'item' ? 'active' : ''}
                    onClick={() => setForm({ ...form, category: 'item' })}
                  >
                    📱 Artículo vendido al crédito
                  </button>
                </div>
              </div>

              {/* Datos de la persona */}
              <div className="form-row">
                <div className="field">
                  <label>Nombre de la persona</label>
                  <input
                    className="input"
                    required
                    placeholder="Ej. Carlos Méndez"
                    value={form.debtorName}
                    onChange={(e) => setForm({ ...form, debtorName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>WhatsApp / Teléfono (opcional)</label>
                  <input
                    className="input"
                    type="tel"
                    placeholder="Ej. 50588881234"
                    value={form.debtorPhone}
                    onChange={(e) => setForm({ ...form, debtorPhone: e.target.value })}
                  />
                </div>
              </div>

              {/* Si es artículo: nombre + presets rápidos */}
              {form.category === 'item' && (
                <div className="field">
                  <label>Artículo vendido al crédito</label>
                  <input
                    className="input"
                    required
                    placeholder="Ej. iPhone 14, Laptop HP, PlayStation 5..."
                    value={form.itemName}
                    onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  />
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
                    {ITEM_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => setForm({ ...form, itemName: preset })}
                      >
                        {preset.split(' / ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Moneda y Montos */}
              <div className={currencyCount === 2 ? 'form-row' : ''}>
                {currencyCount === 2 && (
                  <div className="field">
                    <label>Moneda</label>
                    <select
                      className="select"
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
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
                  <label>
                    {form.category === 'item' ? 'Precio de venta al crédito' : 'Monto prestado (Capital)'}
                  </label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={form.principalAmount}
                    onChange={(e) => setForm({ ...form, principalAmount: e.target.value })}
                  />
                </div>
              </div>

              {form.category === 'item' && (
                <div className="form-row">
                  <div className="field">
                    <label>Tu costo / capital invertido (opcional)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Para calcular tu ganancia real"
                      value={form.itemCost}
                      onChange={(e) => setForm({ ...form, itemCost: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Prima / adelanto recibido</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={form.downPayment}
                      onChange={(e) => setForm({ ...form, downPayment: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {/* Interés: Fija vs % Mensual vs % Anual */}
              <div className="form-row">
                <div className="field">
                  <label>Modalidad de interés</label>
                  <select
                    className="select"
                    value={form.interestType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        interestType: e.target.value,
                        interestRate: e.target.value === 'none' ? '0' : form.interestRate === '0' ? '5' : form.interestRate,
                      })
                    }
                  >
                    <option value="none">Deuda fija (Sin intereses)</option>
                    <option value="monthly">Con interés % Mensual</option>
                    <option value="annual">Con interés % Anual</option>
                  </select>
                </div>

                {form.interestType !== 'none' && (
                  <div className="field">
                    <label>Tasa de interés ({form.interestType === 'monthly' ? '% mensual' : '% anual'})</label>
                    <input
                      className="input"
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      placeholder={form.interestType === 'monthly' ? 'Ej. 8' : 'Ej. 24'}
                      value={form.interestRate}
                      onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                    />
                  </div>
                )}
              </div>

              {/* Frecuencia, Cuotas y Fechas */}
              <div className="form-row">
                <div className="field">
                  <label>Frecuencia de cobro</label>
                  <select
                    className="select"
                    value={form.frequency}
                    onChange={(e) => {
                      const nextFreq = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        frequency: nextFreq,
                        nextDueDate: advanceDateByFrequency(prev.startDate || getTodayISO(), nextFreq, 1),
                      }));
                    }}
                  >
                    <option value="weekly">Semanal</option>
                    <option value="biweekly">Quincenal</option>
                    <option value="monthly">Mensual</option>
                    <option value="single">Pago único</option>
                  </select>
                </div>

                {form.frequency !== 'single' && (
                  <div className="field">
                    <label>Número de cuotas</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="120"
                      value={form.installmentsCount}
                      onChange={(e) => setForm({ ...form, installmentsCount: e.target.value })}
                    />
                  </div>
                )}
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Fecha del préstamo / venta</label>
                  <input
                    className="input"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Próxima fecha de cobro</label>
                  <input
                    className="input"
                    type="date"
                    required
                    value={form.nextDueDate}
                    onChange={(e) => setForm({ ...form, nextDueDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Vista previa calculada */}
              {Number(form.principalAmount) > 0 && (
                <div className="tip-box">
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>Resumen proyectado de este cobro:</div>
                  <div className="tabular" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem' }}>
                    <span>Capital: <strong>{formatCurrency(formPreview.capitalInvested, activeCurrency)}</strong></span>
                    <span>Intereses: <strong>{formatCurrency(formPreview.interestTotal, activeCurrency)}</strong></span>
                    <span>Total a cobrar: <strong>{formatCurrency(formPreview.totalToCollect, activeCurrency)}</strong></span>
                    <span>Cuota: <strong>{formatCurrency(formPreview.suggestedInstallment, activeCurrency)}</strong></span>
                    <span>Ganancia neta: <strong>+{formatCurrency(formPreview.projectedProfit, activeCurrency)}</strong></span>
                  </div>
                </div>
              )}

              <div className="field">
                <label>Motivo / Notas (opcional)</label>
                <input
                  className="input"
                  placeholder="Ej. Préstamo para negocio, entregó copia de cédula..."
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingRec ? 'Guardar cambios' : 'Registrar Cobro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Pago Recibido */}
      {collectingRec && (
        <div className="modal-backdrop" onClick={() => setCollectingRec(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Registrar Cobro — {collectingRec.rec.debtorName}</h3>
              <button className="btn-icon" onClick={() => setCollectingRec(null)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handleCollectSubmit}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Saldo pendiente actual:{' '}
                <strong className="tabular" style={{ color: 'var(--debt)' }}>
                  {formatCurrency(collectingRec.metrics.remaining, collectingRec.rec.currency)}
                </strong>
              </div>

              <div className={currencyCount === 2 && useExchangeRate ? 'form-row' : ''}>
                {currencyCount === 2 && useExchangeRate && (
                  <div className="field">
                    <label>Moneda recibida</label>
                    <select
                      className="select"
                      value={collectForm.currency}
                      onChange={(e) => setCollectForm({ ...collectForm, currency: e.target.value })}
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
                  <label>Monto cobrado</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={collectForm.amount}
                    onChange={(e) => setCollectForm({ ...collectForm, amount: e.target.value })}
                  />
                </div>
              </div>

              {currencyCount === 2 &&
                useExchangeRate &&
                collectAmountNum > 0 &&
                collectForm.currency !== collectingRec.rec.currency && (
                  <div className="conversion-preview">
                    Esta cuenta está en <strong>{collectingRec.rec.currency}</strong>. El pago de{' '}
                    <strong>{formatCurrency(collectAmountNum, collectForm.currency)}</strong> descontará{' '}
                    <strong>{formatCurrency(collectConverted, collectingRec.rec.currency)}</strong>.
                  </div>
                )}

              <div className="form-row">
                <div className="field">
                  <label>Fecha del cobro</label>
                  <input
                    className="input"
                    type="date"
                    value={collectForm.date}
                    onChange={(e) => setCollectForm({ ...collectForm, date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Nota</label>
                  <input
                    className="input"
                    value={collectForm.note}
                    onChange={(e) => setCollectForm({ ...collectForm, note: e.target.value })}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={collectForm.recordAsIncome}
                  onChange={(e) => setCollectForm({ ...collectForm, recordAsIncome: e.target.checked })}
                />
                Registrar también este cobro como un Ingreso en “Movimientos”
              </label>

              {collectingRec.rec.frequency !== 'single' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={collectForm.advanceNextDate}
                    onChange={(e) => setCollectForm({ ...collectForm, advanceNextDate: e.target.checked })}
                  />
                  Avanzar automáticamente la próxima fecha de cobro ({FREQUENCY_LABELS[collectingRec.rec.frequency]})
                </label>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setCollectingRec(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirmar Cobro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
