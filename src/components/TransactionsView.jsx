import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ArrowUpCircle,
  ArrowDownCircle,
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
import { exportTransactionsCSV } from '../utils/exportExcel';
import { MultiCurrencyValue } from './CurrencyDisplay';

export default function TransactionsView({
  transactions,
  incomeCategories,
  expenseCategories,
  settings,
  selectedMonth,
  onAdd,
  onUpdate,
  onDelete,
  onAddCategory,
  externalModalOpen,
  onCloseExternalModal,
}) {
  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate } = settings;
  const c1Info = getCurrencyInfo(primaryCurrency);
  const c2Info = getCurrencyInfo(secondaryCurrency);

  const [typeFilter, setTypeFilter] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editingTx, setEditingTx] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');

  const isModalVisible = modalOpen || externalModalOpen;

  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    currency: primaryCurrency,
    category: expenseCategories[0] || 'Otros gastos',
    description: '',
    date: getTodayISO(),
  });

  const openCreate = (defaultType = 'expense') => {
    setEditingTx(null);
    setNewCatInput('');
    setForm({
      type: defaultType,
      amount: '',
      currency: primaryCurrency,
      category: defaultType === 'income' ? incomeCategories[0] : expenseCategories[0],
      description: '',
      date: getTodayISO(),
    });
    setModalOpen(true);
  };

  const openEdit = (tx) => {
    setEditingTx(tx);
    setNewCatInput('');
    setForm({
      type: tx.type,
      amount: String(tx.amount),
      currency: tx.currency || primaryCurrency,
      category: tx.category,
      description: tx.description || '',
      date: tx.date || getTodayISO(),
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingTx(null);
    if (onCloseExternalModal) onCloseExternalModal();
  };

  const handleTypeChange = (newType) => {
    const cats = newType === 'income' ? incomeCategories : expenseCategories;
    setForm((prev) => ({
      ...prev,
      type: newType,
      category: cats.includes(prev.category) ? prev.category : cats[0],
    }));
  };

  const handleQuickAddCategory = () => {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    onAddCategory(form.type, trimmed);
    setForm((prev) => ({ ...prev, category: trimmed }));
    setNewCatInput('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (!numericAmount || numericAmount <= 0) return;

    const payload = {
      type: form.type,
      amount: numericAmount,
      currency: currencyCount === 1 ? primaryCurrency : form.currency,
      category: form.category,
      description: form.description.trim() || form.category,
      date: form.date || getTodayISO(),
    };

    if (editingTx) onUpdate(editingTx.id, payload);
    else onAdd(payload);
    closeModal();
  };

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (selectedMonth !== 'ALL' && (!tx.date || !tx.date.startsWith(selectedMonth))) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (currencyCount === 2 && currencyFilter !== 'ALL' && tx.currency !== currencyFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const match =
            (tx.description || '').toLowerCase().includes(q) ||
            (tx.category || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [transactions, selectedMonth, typeFilter, currencyFilter, currencyCount, search]);

  const incomeTotals = useMemo(
    () => sumCurrencyItems(filtered.filter((t) => t.type === 'income'), settings),
    [filtered, settings]
  );

  const expenseTotals = useMemo(
    () => sumCurrencyItems(filtered.filter((t) => t.type === 'expense'), settings),
    [filtered, settings]
  );

  const categories = form.type === 'income' ? incomeCategories : expenseCategories;
  const parsedAmount = parseFloat(form.amount) || 0;
  const otherCurrency = form.currency === primaryCurrency ? secondaryCurrency : primaryCurrency;
  const showConversion = currencyCount === 2 && useExchangeRate && parsedAmount > 0;
  const convertedPreview = showConversion
    ? convertCurrency(parsedAmount, form.currency, otherCurrency, settings)
    : 0;

  return (
    <>
      {/* Resumen rápido */}
      <div className="grid-2">
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div className="kpi-label" style={{ marginBottom: 4 }}>Ingresos filtrados</div>
            <MultiCurrencyValue totals={incomeTotals} settings={settings} valueClass="income" />
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => openCreate('income')}>
            <ArrowUpCircle size={15} /> + Ingreso
          </button>
        </div>

        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div className="kpi-label" style={{ marginBottom: 4 }}>Gastos filtrados</div>
            <MultiCurrencyValue totals={expenseTotals} settings={settings} valueClass="expense" />
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => openCreate('expense')}>
            <ArrowDownCircle size={15} color="var(--expense)" /> + Gasto
          </button>
        </div>
      </div>

      {/* Filtros y Tabla */}
      <div className="card">
        <div className="card-header">
          <div className="filter-bar">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 32, width: 215 }}
                placeholder="Buscar descripción o categoría..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="segmented">
              <button className={typeFilter === 'all' ? 'active' : ''} onClick={() => setTypeFilter('all')}>
                Todos
              </button>
              <button className={typeFilter === 'income' ? 'active' : ''} onClick={() => setTypeFilter('income')}>
                Ingresos
              </button>
              <button className={typeFilter === 'expense' ? 'active' : ''} onClick={() => setTypeFilter('expense')}>
                Gastos
              </button>
            </div>

            {currencyCount === 2 && (
              <div className="segmented">
                <button className={currencyFilter === 'ALL' ? 'active' : ''} onClick={() => setCurrencyFilter('ALL')}>
                  {c1Info.symbol} + {c2Info.symbol}
                </button>
                <button
                  className={currencyFilter === primaryCurrency ? 'active' : ''}
                  onClick={() => setCurrencyFilter(primaryCurrency)}
                >
                  {primaryCurrency}
                </button>
                <button
                  className={currencyFilter === secondaryCurrency ? 'active' : ''}
                  onClick={() => setCurrencyFilter(secondaryCurrency)}
                >
                  {secondaryCurrency}
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportTransactionsCSV(filtered)}
              title="Descargar los movimientos filtrados para abrir en Excel"
            >
              <FileSpreadsheet size={15} /> Excel / CSV
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => openCreate('expense')}>
              <Plus size={15} /> Nuevo Movimiento
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>No se encontraron movimientos con los filtros actuales.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th>Categoría</th>
                  <th style={{ textAlign: 'right' }}>Monto</th>
                  {currencyCount === 2 && useExchangeRate && <th style={{ textAlign: 'right' }}>Equivalente</th>}
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const altCur = tx.currency === primaryCurrency ? secondaryCurrency : primaryCurrency;
                  const altAmt =
                    currencyCount === 2 && useExchangeRate
                      ? convertCurrency(tx.amount, tx.currency, altCur, settings)
                      : 0;
                  return (
                    <tr key={tx.id}>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{formatDate(tx.date)}</td>
                      <td>
                        <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                          {tx.type === 'income' ? 'Ingreso' : 'Gasto'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{tx.description}</td>
                      <td>{tx.category}</td>
                      <td
                        className="tabular"
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: tx.type === 'income' ? 'var(--income)' : 'var(--expense)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount, tx.currency)}
                      </td>
                      {currencyCount === 2 && useExchangeRate && (
                        <td
                          className="tabular"
                          style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                        >
                          ≈ {formatCurrency(altAmt, altCur)}
                        </td>
                      )}
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button className="btn-icon" title="Editar" onClick={() => openEdit(tx)}>
                            <Pencil size={14} />
                          </button>
                          <button className="btn-icon danger" title="Eliminar" onClick={() => onDelete(tx.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Movimiento */}
      {isModalVisible && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingTx ? 'Editar Movimiento' : 'Registrar Movimiento'}</h3>
              <button className="btn-icon" onClick={closeModal}>✕</button>
            </div>

            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="field">
                <label>Tipo de movimiento</label>
                <div className="segmented" style={{ width: '100%' }}>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={form.type === 'income' ? 'active' : ''}
                    onClick={() => handleTypeChange('income')}
                  >
                    Ingreso
                  </button>
                  <button
                    type="button"
                    style={{ flex: 1 }}
                    className={form.type === 'expense' ? 'active' : ''}
                    onClick={() => handleTypeChange('expense')}
                  >
                    Gasto
                  </button>
                </div>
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
                  <label>Monto ({getCurrencyInfo(currencyCount === 1 ? primaryCurrency : form.currency).symbol})</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  />
                </div>
              </div>

              {showConversion && (
                <div className="conversion-preview">
                  Equivalente al tipo de cambio ({settings.exchangeRate}):{' '}
                  <strong>{formatCurrency(convertedPreview, otherCurrency)}</strong>
                </div>
              )}

              <div className="form-row">
                <div className="field">
                  <label>Categoría</label>
                  <select
                    className="select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Fecha</label>
                  <input
                    className="input"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>
              </div>

              {/* Agregar categoría personalizada al vuelo */}
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  style={{ flex: 1, fontSize: '0.8rem', padding: '7px 10px' }}
                  placeholder="¿Falta una categoría? Escríbela y agrégala..."
                  value={newCatInput}
                  onChange={(e) => setNewCatInput(e.target.value)}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleQuickAddCategory}>
                  + Categoría
                </button>
              </div>

              <div className="field">
                <label>Descripción / Nota</label>
                <input
                  className="input"
                  type="text"
                  placeholder="Ej. Supermercado, salario, alquiler..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingTx ? 'Guardar cambios' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
