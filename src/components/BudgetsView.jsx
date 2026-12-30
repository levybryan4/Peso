import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, CheckCircle2, PieChart } from 'lucide-react';
import {
  formatCurrency,
  convertCurrency,
  sumCurrencyItems,
  getCurrencyInfo,
  getCurrentMonthKey,
  getMonthLabel,
} from '../utils/currency';
import { MultiCurrencyValue } from './CurrencyDisplay';

export default function BudgetsView({
  budgets,
  transactions,
  expenseCategories,
  settings,
  selectedMonth,
  onAddBudget,
  onUpdateBudget,
  onDeleteBudget,
  onAddCategory,
}) {
  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate } = settings;
  const c1Info = getCurrencyInfo(primaryCurrency);
  const c2Info = getCurrencyInfo(secondaryCurrency);

  const activeMonth = selectedMonth === 'ALL' ? getCurrentMonthKey() : selectedMonth;
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [newCat, setNewCat] = useState('');

  const [form, setForm] = useState({
    category: expenseCategories[0] || 'Alimentación',
    limit: '',
    currency: primaryCurrency,
  });

  // Días restantes del mes para sugerencia diaria
  const daysLeftInMonth = useMemo(() => {
    const now = new Date();
    const [y, m] = activeMonth.split('-').map(Number);
    const totalDays = new Date(y, m, 0).getDate();
    if (now.getFullYear() === y && now.getMonth() + 1 === m) {
      return Math.max(1, totalDays - now.getDate() + 1);
    }
    return totalDays;
  }, [activeMonth]);

  const monthExpenses = useMemo(
    () => transactions.filter((t) => t.type === 'expense' && t.date && t.date.startsWith(activeMonth)),
    [transactions, activeMonth]
  );

  const enrichedBudgets = useMemo(() => {
    return budgets.map((b) => {
      const spent = monthExpenses
        .filter((t) => t.category === b.category)
        .reduce((acc, t) => {
          if (t.currency === b.currency) return acc + Number(t.amount || 0);
          if (currencyCount === 2 && useExchangeRate) {
            return acc + convertCurrency(t.amount, t.currency, b.currency, settings);
          }
          return acc;
        }, 0);
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      const remaining = b.limit - spent;
      const dailyAllowance = remaining > 0 ? remaining / daysLeftInMonth : 0;
      return { ...b, spent, pct, remaining, dailyAllowance };
    });
  }, [budgets, monthExpenses, currencyCount, useExchangeRate, settings, daysLeftInMonth]);

  const limitTotals = useMemo(
    () => sumCurrencyItems(enrichedBudgets, settings, (b) => b.limit, (b) => b.currency),
    [enrichedBudgets, settings]
  );

  const spentTotals = useMemo(
    () => sumCurrencyItems(enrichedBudgets, settings, (b) => b.spent, (b) => b.currency),
    [enrichedBudgets, settings]
  );

  const exceededCount = enrichedBudgets.filter((b) => b.pct >= 100).length;

  const openCreate = () => {
    setEditingBudget(null);
    const usedCats = new Set(budgets.map((b) => b.category));
    const firstUnused = expenseCategories.find((c) => !usedCats.has(c)) || expenseCategories[0];
    setForm({ category: firstUnused, limit: '', currency: primaryCurrency });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingBudget(b);
    setForm({ category: b.category, limit: String(b.limit), currency: b.currency });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const limitVal = parseFloat(form.limit);
    if (!limitVal || limitVal <= 0) return;
    const payload = {
      category: form.category,
      limit: limitVal,
      currency: currencyCount === 1 ? primaryCurrency : form.currency,
    };
    if (editingBudget) onUpdateBudget(editingBudget.id, payload);
    else onAddBudget(payload);
    setModalOpen(false);
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    onAddCategory('expense', newCat.trim());
    setNewCat('');
  };

  return (
    <>
      <div className="grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Presupuestado ({getMonthLabel(activeMonth)})</span>
            <div className="kpi-icon balance">
              <PieChart size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={limitTotals} settings={settings} />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Gastado en categorías con límite</span>
            <div className="kpi-icon expense">
              <AlertTriangle size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={spentTotals} settings={settings} valueClass="expense" />
        </div>

        <div className="kpi-card" style={{ justifyContent: 'space-between' }}>
          <div className="kpi-top">
            <span className="kpi-label">Estado del mes</span>
            {exceededCount > 0 ? (
              <span className="badge badge-danger">{exceededCount} excedido(s)</span>
            ) : (
              <span className="badge badge-income">Bajo control</span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Crea límites ilimitados por categoría (gratis, sin suscripción) y recibe alertas antes de pasarte.
          </p>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Nuevo Presupuesto
          </button>
        </div>
      </div>

      {/* Lista de Presupuestos */}
      {enrichedBudgets.length === 0 ? (
        <div className="card empty-state">
          <PieChart size={38} />
          <p>No tienes presupuestos configurados. Define límites mensuales por categoría para controlar tus gastos.</p>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Crear primer presupuesto
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {enrichedBudgets.map((b) => {
            const isOver = b.pct >= 100;
            const isWarn = b.pct >= 80 && b.pct < 100;
            const color = isOver ? 'var(--danger)' : isWarn ? 'var(--debt)' : 'var(--income)';
            return (
              <div key={b.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.02rem', fontWeight: 700 }}>{b.category}</h3>
                      {isOver ? (
                        <span className="badge badge-danger">Excedido ({b.pct}%)</span>
                      ) : isWarn ? (
                        <span className="badge badge-warning">Cerca ({b.pct}%)</span>
                      ) : (
                        <span className="badge badge-income">
                          <CheckCircle2 size={12} /> {b.pct}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn-icon" onClick={() => openEdit(b)} title="Editar">
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon danger" onClick={() => onDeleteBudget(b.id)} title="Eliminar">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color }}>
                    {formatCurrency(b.spent, b.currency)}
                  </span>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    de {formatCurrency(b.limit, b.currency)}
                  </span>
                </div>

                <div className="progress-track" style={{ height: 11 }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(100, b.pct)}%`, background: color }}
                  />
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  {b.remaining >= 0 ? (
                    <>
                      <span>
                        Disponible: <strong style={{ color: 'var(--text)' }}>{formatCurrency(b.remaining, b.currency)}</strong>
                      </span>
                      <span>
                        ≈ <strong>{formatCurrency(b.dailyAllowance, b.currency)}</strong> / día ({daysLeftInMonth}d restantes)
                      </span>
                    </>
                  ) : (
                    <span style={{ color: 'var(--danger)', fontWeight: 600 }}>
                      Te pasaste por {formatCurrency(Math.abs(b.remaining), b.currency)} este mes.
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Agregar categorías personalizadas */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <div className="card-title">Categorías de gastos personalizadas</div>
            <div className="card-sub">Agrega categorías propias sin límites (Mascotas, Gimnasio, Café, etc.)</div>
          </div>
        </div>
        <form onSubmit={handleAddCustomCategory} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Nombre de nueva categoría de gasto..."
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary">
            <Plus size={15} /> Agregar categoría
          </button>
        </form>
      </div>

      {/* Modal Presupuesto */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingBudget ? 'Editar Presupuesto' : 'Nuevo Presupuesto Mensual'}</h3>
              <button className="btn-icon" onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="field">
                <label>Categoría</label>
                <select
                  className="select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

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
                  <label>Límite mensual</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="0.00"
                    value={form.limit}
                    onChange={(e) => setForm({ ...form, limit: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingBudget ? 'Guardar cambios' : 'Crear presupuesto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
