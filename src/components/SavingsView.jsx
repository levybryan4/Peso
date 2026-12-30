import React, { useMemo, useState } from 'react';
import {
  Plus,
  PiggyBank,
  ArrowDownToLine,
  Pencil,
  Trash2,
  Calendar,
  Target,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import {
  formatCurrency,
  convertCurrency,
  sumCurrencyItems,
  formatDate,
  getTodayISO,
  getCurrencyInfo,
} from '../utils/currency';
import { simulateSavingsGoal } from '../utils/financeMath';
import { exportSavingsCSV } from '../utils/exportExcel';
import { MultiCurrencyValue } from './CurrencyDisplay';

const GOAL_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];

export default function SavingsView({
  savingsGoals,
  settings,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onContribute,
}) {
  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate } = settings;
  const c1Info = getCurrencyInfo(primaryCurrency);
  const c2Info = getCurrencyInfo(secondaryCurrency);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [contribGoal, setContribGoal] = useState(null);
  const [simWeeklyMap, setSimWeeklyMap] = useState({});

  const [goalForm, setGoalForm] = useState({
    name: '',
    targetAmount: '',
    currentAmount: '0',
    currency: primaryCurrency,
    deadline: '',
    color: GOAL_COLORS[0],
  });

  const [contribForm, setContribForm] = useState({
    type: 'deposit',
    amount: '',
    currency: primaryCurrency,
    date: getTodayISO(),
    note: '',
  });

  const savedTotals = useMemo(
    () => sumCurrencyItems(savingsGoals, settings, (g) => g.currentAmount, (g) => g.currency),
    [savingsGoals, settings]
  );

  const targetTotals = useMemo(
    () => sumCurrencyItems(savingsGoals, settings, (g) => g.targetAmount, (g) => g.currency),
    [savingsGoals, settings]
  );

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalForm({
      name: '',
      targetAmount: '',
      currentAmount: '0',
      currency: primaryCurrency,
      deadline: '',
      color: GOAL_COLORS[savingsGoals.length % GOAL_COLORS.length],
    });
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal) => {
    setEditingGoal(goal);
    setGoalForm({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      currentAmount: String(goal.currentAmount),
      currency: goal.currency || primaryCurrency,
      deadline: goal.deadline || '',
      color: goal.color || GOAL_COLORS[0],
    });
    setGoalModalOpen(true);
  };

  const openContribute = (goal) => {
    setContribGoal(goal);
    setContribForm({
      type: 'deposit',
      amount: '',
      currency: goal.currency || primaryCurrency,
      date: getTodayISO(),
      note: '',
    });
  };

  const handleGoalSubmit = (e) => {
    e.preventDefault();
    const target = parseFloat(goalForm.targetAmount);
    const current = parseFloat(goalForm.currentAmount) || 0;
    if (!goalForm.name.trim() || !target || target <= 0) return;

    const payload = {
      name: goalForm.name.trim(),
      targetAmount: target,
      currentAmount: Math.max(0, current),
      currency: currencyCount === 1 ? primaryCurrency : goalForm.currency,
      deadline: goalForm.deadline,
      color: goalForm.color,
    };

    if (editingGoal) onUpdateGoal(editingGoal.id, payload);
    else onAddGoal(payload);
    setGoalModalOpen(false);
  };

  const handleContribSubmit = (e) => {
    e.preventDefault();
    if (!contribGoal) return;
    const rawAmount = parseFloat(contribForm.amount);
    if (!rawAmount || rawAmount <= 0) return;

    const selectedCur = currencyCount === 1 || !useExchangeRate ? contribGoal.currency : contribForm.currency;
    const converted =
      selectedCur === contribGoal.currency
        ? rawAmount
        : convertCurrency(rawAmount, selectedCur, contribGoal.currency, settings);

    onContribute(contribGoal.id, {
      type: contribForm.type,
      originalAmount: rawAmount,
      originalCurrency: selectedCur,
      convertedAmount: Number(converted.toFixed(2)),
      date: contribForm.date || getTodayISO(),
      note: contribForm.note.trim() || (contribForm.type === 'deposit' ? 'Aporte a meta' : 'Retiro de meta'),
    });
    setContribGoal(null);
  };

  const overallPct =
    targetTotals.totalPrimary > 0
      ? Math.min(100, Math.round((savedTotals.totalPrimary / targetTotals.totalPrimary) * 100))
      : 0;

  const contribAmountNum = parseFloat(contribForm.amount) || 0;
  const contribConverted =
    contribGoal && currencyCount === 2 && useExchangeRate
      ? convertCurrency(contribAmountNum, contribForm.currency, contribGoal.currency, settings)
      : contribAmountNum;

  return (
    <>
      {/* Resumen de Ahorros */}
      <div className="grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Ahorrado</span>
            <div className="kpi-icon savings">
              <PiggyBank size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={savedTotals} settings={settings} valueClass="savings" />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total en Metas</span>
            <div className="kpi-icon balance">
              <Target size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={targetTotals} settings={settings} />
        </div>

        <div className="kpi-card" style={{ justifyContent: 'space-between' }}>
          <div className="kpi-top">
            <span className="kpi-label">Progreso Global</span>
            <span style={{ fontWeight: 800, color: 'var(--savings)' }}>{overallPct}%</span>
          </div>
          <div className="progress-track" style={{ height: 11 }}>
            <div className="progress-fill" style={{ width: `${overallPct}%`, background: 'var(--savings)' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={openCreateGoal}>
              <Plus size={15} /> Nueva Meta
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportSavingsCSV(savingsGoals)}
              title="Exportar metas a Excel/CSV"
            >
              <FileSpreadsheet size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Tarjetas de Metas */}
      {savingsGoals.length === 0 ? (
        <div className="card empty-state">
          <PiggyBank size={40} />
          <p>Aún no tienes metas de ahorro. Crea metas para emergencias, viajes o cambiar de teléfono.</p>
          <button className="btn btn-primary" onClick={openCreateGoal}>
            <Plus size={16} /> Crear Meta
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {savingsGoals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100));
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const altCur = goal.currency === primaryCurrency ? secondaryCurrency : primaryCurrency;
            const showAlt = currencyCount === 2 && useExchangeRate;
            const altCurrent = showAlt
              ? convertCurrency(goal.currentAmount, goal.currency, altCur, settings)
              : 0;

            const baseSim = simulateSavingsGoal(goal, 0);
            const activeWeekly = simWeeklyMap[goal.id] ?? baseSim.suggestedWeekly;
            const sim = simulateSavingsGoal(goal, activeWeekly);
            const maxSlider = Math.max(baseSim.suggestedWeekly * 4, Math.ceil(remaining / 4), 20);
            const stepSlider = maxSlider >= 1000 ? 50 : maxSlider >= 200 ? 10 : 5;

            return (
              <div key={goal.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{goal.name}</h3>
                      {currencyCount === 2 && (
                        <span className={`mini-pill ${goal.currency === secondaryCurrency ? 'c2' : 'c1'}`}>
                          {goal.currency}
                        </span>
                      )}
                      {pct >= 100 && <span className="badge badge-income">¡Meta lograda!</span>}
                    </div>
                    {goal.deadline && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <Calendar size={13} /> Objetivo: {formatDate(goal.deadline)}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn-icon" title="Editar meta" onClick={() => openEditGoal(goal)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon danger" title="Eliminar meta" onClick={() => onDeleteGoal(goal.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                    <div>
                      <span className="tabular" style={{ fontSize: '1.35rem', fontWeight: 800, color: goal.color || 'var(--savings)' }}>
                        {formatCurrency(goal.currentAmount, goal.currency)}
                      </span>
                      {showAlt && (
                        <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                          (≈ {formatCurrency(altCurrent, altCur)})
                        </span>
                      )}
                    </div>
                    <span style={{ fontWeight: 800, fontSize: '0.95rem', color: goal.color || 'var(--savings)' }}>
                      {pct}%
                    </span>
                  </div>

                  <div className="progress-track" style={{ height: 11 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, background: goal.color || 'var(--savings)' }}
                    />
                  </div>

                  <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    <span>Meta: {formatCurrency(goal.targetAmount, goal.currency)}</span>
                    <span>Falta: {formatCurrency(remaining, goal.currency)}</span>
                  </div>
                </div>

                {/* Simulador y recomendación práctica de ahorro semanal */}
                {remaining > 0 && (
                  <div className="tip-box">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        Si ahorras <strong>{formatCurrency(sim.weeklyContribution, goal.currency)} cada semana</strong>, lograrás{' '}
                        <strong>“{goal.name}”</strong> en aprox.{' '}
                        <strong>
                          {sim.monthsNeeded < 1
                            ? `${sim.weeksNeeded} semana(s)`
                            : `${sim.monthsNeeded} meses (${sim.weeksNeeded} sem.)`}
                        </strong>
                        .
                        {sim.neededWeeklyForDeadline && (
                          <div style={{ fontSize: '0.76rem', opacity: 0.9, marginTop: 3 }}>
                            Para llegar a tu fecha objetivo ({formatDate(goal.deadline)}), necesitas aprox.{' '}
                            <strong>{formatCurrency(sim.neededWeeklyForDeadline, goal.currency)}/semana</strong>.
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="sim-row">
                      <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Simular ahorro semanal:</span>
                      <input
                        type="range"
                        className="sim-slider"
                        min={stepSlider}
                        max={maxSlider}
                        step={stepSlider}
                        value={Math.min(maxSlider, activeWeekly)}
                        onChange={(e) =>
                          setSimWeeklyMap((prev) => ({ ...prev, [goal.id]: Number(e.target.value) }))
                        }
                      />
                      <span className="tabular" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                        {formatCurrency(sim.weeklyContribution, goal.currency)}/sem
                      </span>
                    </div>
                  </div>
                )}

                {/* Últimos movimientos */}
                {goal.history && goal.history.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                      Últimos movimientos
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {goal.history.slice(-3).reverse().map((h) => (
                        <div
                          key={h.id}
                          style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.79rem' }}
                        >
                          <span style={{ color: 'var(--text-muted)' }}>
                            {formatDate(h.date)} · {h.note}
                          </span>
                          <span
                            className="tabular"
                            style={{
                              fontWeight: 700,
                              color: h.type === 'withdraw' ? 'var(--expense)' : 'var(--income)',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {h.type === 'withdraw' ? '-' : '+'} {formatCurrency(h.originalAmount, h.originalCurrency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => openContribute(goal)}>
                    <ArrowDownToLine size={16} /> Aportar o Retirar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Meta */}
      {goalModalOpen && (
        <div className="modal-backdrop" onClick={() => setGoalModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingGoal ? 'Editar Meta de Ahorro' : 'Nueva Meta de Ahorro'}</h3>
              <button className="btn-icon" onClick={() => setGoalModalOpen(false)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handleGoalSubmit}>
              <div className="field">
                <label>Nombre de la meta</label>
                <input
                  className="input"
                  required
                  placeholder="Ej. Cambiar de teléfono, Fondo de emergencia, Viaje..."
                  value={goalForm.name}
                  onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                />
              </div>

              <div className={currencyCount === 2 ? 'form-row' : ''}>
                {currencyCount === 2 && (
                  <div className="field">
                    <label>Moneda de la meta</label>
                    <select
                      className="select"
                      value={goalForm.currency}
                      onChange={(e) => setGoalForm({ ...goalForm, currency: e.target.value })}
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
                  <label>Monto objetivo</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="0.00"
                    value={goalForm.targetAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, targetAmount: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Ahorro actual</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={goalForm.currentAmount}
                    onChange={(e) => setGoalForm({ ...goalForm, currentAmount: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Fecha objetivo (opcional)</label>
                  <input
                    className="input"
                    type="date"
                    value={goalForm.deadline}
                    onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Color</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  {GOAL_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setGoalForm({ ...goalForm, color: c })}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: c,
                        border: goalForm.color === c ? '3px solid var(--text)' : '2px solid transparent',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setGoalModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingGoal ? 'Guardar cambios' : 'Crear meta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Aportar / Retirar */}
      {contribGoal && (
        <div className="modal-backdrop" onClick={() => setContribGoal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Movimiento en “{contribGoal.name}”</h3>
              <button className="btn-icon" onClick={() => setContribGoal(null)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handleContribSubmit}>
              <div className="segmented" style={{ width: '100%' }}>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={contribForm.type === 'deposit' ? 'active' : ''}
                  onClick={() => setContribForm({ ...contribForm, type: 'deposit' })}
                >
                  Aportar ahorro
                </button>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={contribForm.type === 'withdraw' ? 'active' : ''}
                  onClick={() => setContribForm({ ...contribForm, type: 'withdraw' })}
                >
                  Retirar
                </button>
              </div>

              <div className={currencyCount === 2 && useExchangeRate ? 'form-row' : ''}>
                {currencyCount === 2 && useExchangeRate && (
                  <div className="field">
                    <label>Moneda del movimiento</label>
                    <select
                      className="select"
                      value={contribForm.currency}
                      onChange={(e) => setContribForm({ ...contribForm, currency: e.target.value })}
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
                  <label>Monto</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={contribForm.amount}
                    onChange={(e) => setContribForm({ ...contribForm, amount: e.target.value })}
                  />
                </div>
              </div>

              {currencyCount === 2 &&
                useExchangeRate &&
                contribAmountNum > 0 &&
                contribForm.currency !== contribGoal.currency && (
                  <div className="conversion-preview">
                    Esta meta está en <strong>{contribGoal.currency}</strong>. Tu movimiento de{' '}
                    <strong>{formatCurrency(contribAmountNum, contribForm.currency)}</strong> se convertirá a{' '}
                    <strong>{formatCurrency(contribConverted, contribGoal.currency)}</strong>.
                  </div>
                )}

              <div className="form-row">
                <div className="field">
                  <label>Fecha</label>
                  <input
                    className="input"
                    type="date"
                    value={contribForm.date}
                    onChange={(e) => setContribForm({ ...contribForm, date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Nota (opcional)</label>
                  <input
                    className="input"
                    placeholder="Ej. Ahorro semanal"
                    value={contribForm.note}
                    onChange={(e) => setContribForm({ ...contribForm, note: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setContribGoal(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
