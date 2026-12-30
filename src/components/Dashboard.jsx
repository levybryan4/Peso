import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  CreditCard,
  Plus,
  CalendarClock,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Bell,
  PieChart as PieIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  convertCurrency,
  formatCurrency,
  formatCompactCurrency,
  sumCurrencyItems,
  getShortMonthLabel,
  formatDate,
  getCurrentMonthKey,
  getCurrencyInfo,
} from '../utils/currency';
import { getCategoryColor } from '../utils/storage';
import { getRandomQuote } from '../utils/quotes';
import { MultiCurrencyValue } from './CurrencyDisplay';

export default function Dashboard({
  transactions,
  savingsGoals,
  debts,
  budgets,
  alerts,
  settings,
  selectedMonth,
  onNavigate,
  onOpenNewTx,
}) {
  // Frase célebre aleatoria cada vez que se abre el Dashboard
  const [quoteState, setQuoteState] = useState(() => getRandomQuote());

  const { primaryCurrency, secondaryCurrency, currencyCount, useExchangeRate, displayMode } = settings;
  const chartCurrency =
    currencyCount === 2 && displayMode === 'SECONDARY' ? secondaryCurrency : primaryCurrency;
  const chartCurInfo = getCurrencyInfo(chartCurrency);

  const filteredTx = useMemo(() => {
    if (selectedMonth === 'ALL') return transactions;
    return transactions.filter((t) => t.date && t.date.startsWith(selectedMonth));
  }, [transactions, selectedMonth]);

  const incomeTotals = useMemo(
    () => sumCurrencyItems(filteredTx.filter((t) => t.type === 'income'), settings),
    [filteredTx, settings]
  );

  const expenseTotals = useMemo(
    () => sumCurrencyItems(filteredTx.filter((t) => t.type === 'expense'), settings),
    [filteredTx, settings]
  );

  const balanceTotals = useMemo(
    () => ({
      primary: incomeTotals.primary - expenseTotals.primary,
      secondary: incomeTotals.secondary - expenseTotals.secondary,
      other: incomeTotals.other - expenseTotals.other,
      totalPrimary: incomeTotals.totalPrimary - expenseTotals.totalPrimary,
      totalSecondary: incomeTotals.totalSecondary - expenseTotals.totalSecondary,
      primaryCode: incomeTotals.primaryCode,
      secondaryCode: incomeTotals.secondaryCode,
      useRate: incomeTotals.useRate,
    }),
    [incomeTotals, expenseTotals]
  );

  const savingsTotals = useMemo(
    () => sumCurrencyItems(savingsGoals, settings, (g) => g.currentAmount, (g) => g.currency),
    [savingsGoals, settings]
  );

  const debtsTotals = useMemo(
    () =>
      sumCurrencyItems(
        debts,
        settings,
        (d) => Math.max(0, Number(d.totalAmount) - Number(d.paidAmount)),
        (d) => d.currency
      ),
    [debts, settings]
  );

  // Gráfica de últimos 6 meses: Ingresos vs Gastos
  const monthlyChartData = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ key, label: getShortMonthLabel(key), ingresos: 0, gastos: 0 });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    for (const tx of transactions) {
      if (!tx.date) continue;
      const key = tx.date.slice(0, 7);
      const bucket = map.get(key);
      if (!bucket) continue;
      let val = 0;
      if (tx.currency === chartCurrency) {
        val = Number(tx.amount) || 0;
      } else if (currencyCount === 2 && useExchangeRate) {
        val = convertCurrency(tx.amount, tx.currency, chartCurrency, settings);
      } else {
        continue;
      }
      if (tx.type === 'income') bucket.ingresos += val;
      else bucket.gastos += val;
    }

    return months.map((m) => ({
      ...m,
      ingresos: Number(m.ingresos.toFixed(2)),
      gastos: Number(m.gastos.toFixed(2)),
    }));
  }, [transactions, chartCurrency, currencyCount, useExchangeRate, settings]);

  // Gastos por categoría
  const expenseByCategory = useMemo(() => {
    const map = new Map();
    for (const tx of filteredTx) {
      if (tx.type !== 'expense') continue;
      let val = 0;
      if (tx.currency === chartCurrency) {
        val = Number(tx.amount) || 0;
      } else if (currencyCount === 2 && useExchangeRate) {
        val = convertCurrency(tx.amount, tx.currency, chartCurrency, settings);
      } else {
        continue;
      }
      map.set(tx.category, (map.get(tx.category) || 0) + val);
    }
    return Array.from(map.entries())
      .map(([name, value], idx) => ({
        name,
        value: Number(value.toFixed(2)),
        color: getCategoryColor(name, idx),
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTx, chartCurrency, currencyCount, useExchangeRate, settings]);

  // Progreso de presupuestos del mes seleccionado (o mes actual si 'ALL')
  const budgetMonth = selectedMonth === 'ALL' ? getCurrentMonthKey() : selectedMonth;
  const budgetSummary = useMemo(() => {
    const monthExp = transactions.filter(
      (t) => t.type === 'expense' && t.date && t.date.startsWith(budgetMonth)
    );
    return budgets.slice(0, 4).map((b) => {
      const spent = monthExp
        .filter((t) => t.category === b.category)
        .reduce((acc, t) => {
          if (t.currency === b.currency) return acc + Number(t.amount || 0);
          if (currencyCount === 2 && useExchangeRate) {
            return acc + convertCurrency(t.amount, t.currency, b.currency, settings);
          }
          return acc;
        }, 0);
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      return { ...b, spent, pct };
    });
  }, [budgets, transactions, budgetMonth, currencyCount, useExchangeRate, settings]);

  const upcomingDebts = useMemo(() => {
    return debts
      .filter((d) => Number(d.totalAmount) - Number(d.paidAmount) > 0.005)
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
      .slice(0, 4);
  }, [debts]);

  const recentTx = useMemo(() => {
    return [...filteredTx]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);
  }, [filteredTx]);

  const chartNote =
    currencyCount === 2 && !useExchangeRate
      ? `Mostrando solo movimientos en ${chartCurInfo.code} (sin conversión)`
      : currencyCount === 2 && useExchangeRate
      ? `Consolidado en ${chartCurInfo.name} (${chartCurInfo.symbol}) · Tasa ${settings.exchangeRate}`
      : `En ${chartCurInfo.name} (${chartCurInfo.symbol})`;

  return (
    <>
      {/* Frase célebre financiera sutil y semitransparente (desactivable en Ajustes) */}
      {settings.showQuotes !== false && (
        <div className="quote-banner">
          <div className="quote-text">
            “{quoteState.quote.text}”
            <span className="quote-author">— {quoteState.quote.author}</span>
          </div>
          <button
            className="quote-refresh"
            title="Cambiar frase"
            onClick={() => setQuoteState((prev) => getRandomQuote(prev.index))}
          >
            <RefreshCw size={13} />
          </button>
        </div>
      )}

      {/* Centro de alertas inteligentes */}
      {alerts.length > 0 && (
        <div className="alert-strip">
          {alerts.slice(0, 3).map((a) => (
            <div key={a.id} className={`alert-item ${a.severity}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                {a.severity === 'info' ? <Bell size={16} /> : <AlertTriangle size={16} />}
                <span>
                  <strong>{a.title}:</strong> {a.message}
                </span>
              </div>
              <button
                className="btn btn-secondary btn-xs"
                onClick={() => onNavigate(a.targetTab)}
              >
                Revisar
              </button>
            </div>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Balance del período</span>
            <div className="kpi-icon balance">
              <Wallet size={18} />
            </div>
          </div>
          <MultiCurrencyValue
            totals={balanceTotals}
            settings={settings}
            valueClass={balanceTotals.totalPrimary >= 0 ? 'income' : 'expense'}
          />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Ingresos</span>
            <div className="kpi-icon income">
              <TrendingUp size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={incomeTotals} settings={settings} valueClass="income" />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Gastos</span>
            <div className="kpi-icon expense">
              <TrendingDown size={18} />
            </div>
          </div>
          <MultiCurrencyValue totals={expenseTotals} settings={settings} valueClass="expense" />
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Ahorros / Deudas</span>
            <div className="kpi-icon savings">
              <PiggyBank size={18} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>Ahorrado:</span>
              <span className="tabular" style={{ fontWeight: 800, color: 'var(--savings)', fontSize: '1.02rem' }}>
                {formatCurrency(
                  chartCurrency === secondaryCurrency ? savingsTotals.totalSecondary : savingsTotals.totalPrimary,
                  chartCurrency
                )}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>Deudas:</span>
              <span className="tabular" style={{ fontWeight: 800, color: 'var(--debt)', fontSize: '1.02rem' }}>
                {formatCurrency(
                  chartCurrency === secondaryCurrency ? debtsTotals.totalSecondary : debtsTotals.totalPrimary,
                  chartCurrency
                )}
              </span>
            </div>
            <div className="kpi-breakdown" style={{ marginTop: 2 }}>
              <span>{savingsGoals.length} metas · {upcomingDebts.length} deudas activas</span>
            </div>
          </div>
        </div>
      </div>

      {/* Gráficas */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Ingresos vs Gastos (6 meses)</div>
              <div className="card-sub">{chartNote}</div>
            </div>
          </div>
          <div style={{ width: '100%', height: 265 }}>
            <ResponsiveContainer>
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--chart-axis)' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v, chartCurrency)}
                  tick={{ fontSize: 12, fill: 'var(--chart-axis)' }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value, chartCurrency)}
                  contentStyle={{
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-lg)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="ingresos" name="Ingresos" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="gastos" name="Gastos" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Gastos por Categoría</div>
              <div className="card-sub">{chartNote}</div>
            </div>
          </div>
          {expenseByCategory.length === 0 ? (
            <div className="empty-state" style={{ height: 265, justifyContent: 'center' }}>
              <p>No hay gastos registrados en este período.</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 265 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={expenseByCategory}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {expenseByCategory.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCurrency(value, chartCurrency)}
                    contentStyle={{
                      background: 'var(--surface)',
                      color: 'var(--text)',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Presupuestos, Metas y Próximos Pagos */}
      <div className="grid-3">
        {/* Presupuestos */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Presupuestos del Mes</div>
              <div className="card-sub">Control por categoría</div>
            </div>
            <button className="btn btn-secondary btn-xs" onClick={() => onNavigate('budgets')}>
              Ver <ArrowRight size={13} />
            </button>
          </div>
          {budgetSummary.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <PieIcon size={24} />
              <p style={{ fontSize: '0.82rem' }}>Aún no configuras presupuestos.</p>
              <button className="btn btn-primary btn-xs" onClick={() => onNavigate('budgets')}>
                Crear presupuesto
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {budgetSummary.map((b) => {
                const barColor =
                  b.pct >= 100 ? 'var(--danger)' : b.pct >= 80 ? 'var(--debt)' : 'var(--income)';
                return (
                  <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem' }}>
                      <span style={{ fontWeight: 600 }}>{b.category}</span>
                      <span className="tabular" style={{ fontWeight: 700, color: barColor }}>
                        {b.pct}%
                      </span>
                    </div>
                    <div className="progress-track" style={{ height: 8 }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, b.pct)}%`, background: barColor }}
                      />
                    </div>
                    <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      <span>{formatCurrency(b.spent, b.currency)}</span>
                      <span>Límite: {formatCurrency(b.limit, b.currency)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Metas de Ahorro */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Metas de Ahorro</div>
              <div className="card-sub">Tu avance actual</div>
            </div>
            <button className="btn btn-secondary btn-xs" onClick={() => onNavigate('savings')}>
              Ver <ArrowRight size={13} />
            </button>
          </div>
          {savingsGoals.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <p style={{ fontSize: '0.82rem' }}>Sin metas creadas todavía.</p>
              <button className="btn btn-primary btn-xs" onClick={() => onNavigate('savings')}>
                Nueva meta
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {savingsGoals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100));
                return (
                  <div key={goal.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.83rem' }}>
                      <span style={{ fontWeight: 600 }}>{goal.name}</span>
                      <span style={{ fontWeight: 700, color: goal.color || 'var(--savings)' }}>{pct}%</span>
                    </div>
                    <div className="progress-track" style={{ height: 8 }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, background: goal.color || 'var(--savings)' }}
                      />
                    </div>
                    <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      <span>{formatCurrency(goal.currentAmount, goal.currency)}</span>
                      <span>Meta: {formatCurrency(goal.targetAmount, goal.currency)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Próximos Pagos de Deudas */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Próximos Pagos</div>
              <div className="card-sub">Tarjetas y préstamos</div>
            </div>
            <button className="btn btn-secondary btn-xs" onClick={() => onNavigate('debts')}>
              Plan <ArrowRight size={13} />
            </button>
          </div>
          {upcomingDebts.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <p style={{ fontSize: '0.82rem' }}>¡Libre de deudas pendientes!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {upcomingDebts.map((debt) => {
                const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
                return (
                  <div
                    key={debt.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--surface-subtle)',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <CreditCard size={14} color="var(--debt)" />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {debt.name}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                        <CalendarClock size={12} />
                        Pago: {formatDate(debt.dueDate)}
                        {debt.debtType === 'credit_card' && debt.cutOffDay && (
                          <span>· Corte día {debt.cutOffDay}</span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="tabular" style={{ fontWeight: 700, color: 'var(--debt)', fontSize: '0.86rem' }}>
                        {formatCurrency(Math.min(remaining, debt.installmentAmount || remaining), debt.currency)}
                      </div>
                      {Number(debt.interestRate) > 0 && (
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                          {debt.interestRate}% anual
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Últimos movimientos */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Últimos Movimientos</div>
            <div className="card-sub">Registro más reciente del período</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={onOpenNewTx}>
              <Plus size={15} /> Nuevo
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('transactions')}>
              Ver todos
            </button>
          </div>
        </div>
        {recentTx.length === 0 ? (
          <div className="empty-state">
            <p>No hay movimientos en este período.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Descripción</th>
                  <th>Categoría</th>
                  {currencyCount === 2 && <th>Moneda</th>}
                  <th style={{ textAlign: 'right' }}>Monto</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.map((tx) => (
                  <tr key={tx.id}>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{formatDate(tx.date)}</td>
                    <td style={{ fontWeight: 500 }}>{tx.description || tx.category}</td>
                    <td>
                      <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                        {tx.category}
                      </span>
                    </td>
                    {currencyCount === 2 && (
                      <td>
                        <span className={`mini-pill ${tx.currency === secondaryCurrency ? 'c2' : 'c1'}`}>
                          {tx.currency}
                        </span>
                      </td>
                    )}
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
