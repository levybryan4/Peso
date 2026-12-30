import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  PiggyBank,
  CreditCard,
  HandCoins,
  Settings,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import PesoLogo from './components/PesoLogo';
import Dashboard from './components/Dashboard';
import TransactionsView from './components/TransactionsView';
import BudgetsView from './components/BudgetsView';
import SavingsView from './components/SavingsView';
import DebtsView from './components/DebtsView';
import ReceivablesView from './components/ReceivablesView';
import SettingsModal from './components/SettingsModal';
import {
  loadAppData,
  saveAppData,
  createSampleData,
  createEmptyData,
  generateId,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
} from './utils/storage';
import { getCurrentMonthKey, getMonthLabel, getCurrencyInfo } from './utils/currency';
import { buildFinancialAlerts, sendBrowserNotification } from './utils/notifications';
import {
  exportTransactionsCSV,
  exportDebtsCSV,
  exportSavingsCSV,
  exportReceivablesCSV,
} from './utils/exportExcel';
import { advanceDateByFrequency, computeReceivableMetrics } from './utils/receivablesMath';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  { id: 'transactions', label: 'Movimientos', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Presupuestos', icon: PieChart },
  { id: 'savings', label: 'Ahorros', icon: PiggyBank },
  { id: 'debts', label: 'Deudas y Tarjetas', icon: CreditCard },
  { id: 'receivables', label: 'Cobros', icon: HandCoins },
];

const THEME_META_COLORS = {
  obsidian: '#0b0e14',
  editorial: '#f7f7f5',
  botanical: '#132a23',
};

export default function App() {
  const [data, setData] = useState(() => loadAppData());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openNewTxModal, setOpenNewTxModal] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  const { settings } = data;
  const c1Info = getCurrencyInfo(settings.primaryCurrency);
  const c2Info = getCurrencyInfo(settings.secondaryCurrency);

  // Persistir en localStorage
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Aplicar tema activo al <html> y actualizar color de barra del navegador móvil
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme || 'obsidian');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLORS[settings.theme] || '#10b981');
    }
  }, [settings.theme]);

  // Capturar evento PWA para instalar en celular / escritorio
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  // Alertas activas (pagos vencidos/próximos, cortes de tarjeta, presupuestos)
  const alerts = useMemo(
    () =>
      buildFinancialAlerts({
        debts: data.debts,
        receivables: data.receivables,
        budgets: data.budgets,
        transactions: data.transactions,
        currentMonth: getCurrentMonthKey(),
        settings,
      }),
    [data.debts, data.receivables, data.budgets, data.transactions, settings]
  );

  // Enviar notificación nativa una vez por sesión si hay alertas urgentes
  useEffect(() => {
    if (!settings.notificationsEnabled || alerts.length === 0) return;
    const key = `mifinanza_notified_${new Date().toISOString().slice(0, 10)}`;
    if (sessionStorage.getItem(key)) return;
    const first = alerts[0];
    sendBrowserNotification(`Peso: ${first.title}`, first.message).then((sent) => {
      if (sent) sessionStorage.setItem(key, '1');
    });
  }, [settings.notificationsEnabled, alerts]);

  const incomeCategories = useMemo(
    () => [...DEFAULT_INCOME_CATEGORIES, ...(data.customIncomeCategories || [])],
    [data.customIncomeCategories]
  );

  const expenseCategories = useMemo(
    () => [...DEFAULT_EXPENSE_CATEGORIES, ...(data.customExpenseCategories || [])],
    [data.customExpenseCategories]
  );

  const monthOptions = useMemo(() => {
    const set = new Set([getCurrentMonthKey()]);
    for (const tx of data.transactions) {
      if (tx.date && tx.date.length >= 7) set.add(tx.date.slice(0, 7));
    }
    return Array.from(set).sort().reverse();
  }, [data.transactions]);

  // Acciones de Configuración
  const updateSettings = (partial) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const addCategory = (type, name) => {
    const clean = name.trim();
    if (!clean) return;
    setData((prev) => {
      if (type === 'income') {
        if (incomeCategories.includes(clean)) return prev;
        return { ...prev, customIncomeCategories: [...(prev.customIncomeCategories || []), clean] };
      }
      if (expenseCategories.includes(clean)) return prev;
      return { ...prev, customExpenseCategories: [...(prev.customExpenseCategories || []), clean] };
    });
  };

  // Transacciones
  const addTransaction = (tx) => {
    setData((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: generateId('tx') }, ...prev.transactions],
    }));
  };

  const updateTransaction = (id, updates) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  };

  const deleteTransaction = (id) => {
    if (!window.confirm('¿Eliminar este movimiento?')) return;
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  // Presupuestos
  const addBudget = (budget) => {
    setData((prev) => ({
      ...prev,
      budgets: [...prev.budgets, { ...budget, id: generateId('bud') }],
    }));
  };

  const updateBudget = (id, updates) => {
    setData((prev) => ({
      ...prev,
      budgets: prev.budgets.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    }));
  };

  const deleteBudget = (id) => {
    if (!window.confirm('¿Eliminar este presupuesto?')) return;
    setData((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
  };

  // Metas de Ahorro
  const addSavingsGoal = (goal) => {
    setData((prev) => ({
      ...prev,
      savingsGoals: [...prev.savingsGoals, { ...goal, id: generateId('sav'), history: [] }],
    }));
  };

  const updateSavingsGoal = (id, updates) => {
    setData((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) => (g.id === id ? { ...g, ...updates } : g)),
    }));
  };

  const deleteSavingsGoal = (id) => {
    if (!window.confirm('¿Eliminar esta meta de ahorro?')) return;
    setData((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.filter((g) => g.id !== id),
    }));
  };

  const contributeToGoal = (id, entry) => {
    setData((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) => {
        if (g.id !== id) return g;
        const delta = entry.type === 'withdraw' ? -entry.convertedAmount : entry.convertedAmount;
        const nextAmount = Math.max(0, Number((Number(g.currentAmount) + delta).toFixed(2)));
        return {
          ...g,
          currentAmount: nextAmount,
          history: [...(g.history || []), { ...entry, id: generateId('sh') }],
        };
      }),
    }));
  };

  // Deudas
  const addDebt = (debt) => {
    setData((prev) => ({
      ...prev,
      debts: [...prev.debts, { ...debt, id: generateId('debt'), payments: [] }],
    }));
  };

  const updateDebt = (id, updates) => {
    setData((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === id ? { ...d, ...updates } : d)),
    }));
  };

  const deleteDebt = (id) => {
    if (!window.confirm('¿Eliminar esta deuda?')) return;
    setData((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== id),
    }));
  };

  const payDebt = (id, payment) => {
    setData((prev) => {
      const targetDebt = prev.debts.find((d) => d.id === id);
      if (!targetDebt) return prev;

      const updatedDebts = prev.debts.map((d) => {
        if (d.id !== id) return d;
        const nextPaid = Math.min(
          Number(d.totalAmount),
          Number((Number(d.paidAmount) + payment.convertedAmount).toFixed(2))
        );

        let nextDueDate = d.dueDate;
        if (payment.advanceDueDate && d.dueDate && nextPaid < Number(d.totalAmount)) {
          nextDueDate = advanceDateByFrequency(d.dueDate, 'monthly', 1);
        }

        return {
          ...d,
          paidAmount: nextPaid,
          dueDate: nextDueDate,
          payments: [
            ...(d.payments || []),
            {
              id: generateId('dp'),
              date: payment.date,
              originalAmount: payment.originalAmount,
              originalCurrency: payment.originalCurrency,
              convertedAmount: payment.convertedAmount,
              note: payment.note,
            },
          ],
        };
      });

      const updatedTransactions = payment.recordAsExpense
        ? [
            {
              id: generateId('tx'),
              type: 'expense',
              amount: payment.originalAmount,
              currency: payment.originalCurrency,
              category: 'Pago de deudas',
              description: payment.note || `Pago ${targetDebt.name}`,
              date: payment.date,
            },
            ...prev.transactions,
          ]
        : prev.transactions;

      return {
        ...prev,
        debts: updatedDebts,
        transactions: updatedTransactions,
      };
    });
  };

  // Cobros (cuentas por cobrar)
  const addReceivable = (rec) => {
    setData((prev) => ({
      ...prev,
      receivables: [{ ...rec, id: generateId('rec'), payments: [] }, ...(prev.receivables || [])],
    }));
  };

  const updateReceivable = (id, updates) => {
    setData((prev) => ({
      ...prev,
      receivables: (prev.receivables || []).map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  };

  const deleteReceivable = (id) => {
    if (!window.confirm('¿Eliminar esta cuenta por cobrar?')) return;
    setData((prev) => ({
      ...prev,
      receivables: (prev.receivables || []).filter((r) => r.id !== id),
    }));
  };

  const collectReceivablePayment = (id, payment) => {
    setData((prev) => {
      const target = (prev.receivables || []).find((r) => r.id === id);
      if (!target) return prev;

      const updatedReceivables = (prev.receivables || []).map((r) => {
        if (r.id !== id) return r;
        const newPayment = {
          id: generateId('rp'),
          date: payment.date,
          dueDateAtPayment: payment.dueDateAtPayment,
          originalAmount: payment.originalAmount,
          originalCurrency: payment.originalCurrency,
          convertedAmount: payment.convertedAmount,
          wasLate: Boolean(payment.wasLate),
          note: payment.note,
        };
        const nextRec = {
          ...r,
          payments: [...(r.payments || []), newPayment],
        };
        const metricsAfter = computeReceivableMetrics(nextRec);
        let nextDueDate = r.nextDueDate;
        if (payment.advanceNextDate && !metricsAfter.isPaid && r.nextDueDate) {
          nextDueDate = advanceDateByFrequency(r.nextDueDate, r.frequency || 'monthly', 1);
        }
        return {
          ...nextRec,
          nextDueDate,
        };
      });

      const updatedTransactions = payment.recordAsIncome
        ? [
            {
              id: generateId('tx'),
              type: 'income',
              amount: payment.originalAmount,
              currency: payment.originalCurrency,
              category: 'Otros ingresos',
              description: payment.note || `Cobro a ${target.debtorName}`,
              date: payment.date,
            },
            ...prev.transactions,
          ]
        : prev.transactions;

      return {
        ...prev,
        receivables: updatedReceivables,
        transactions: updatedTransactions,
      };
    });
  };

  // Respaldo JSON
  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `peso-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (parsed) => {
    setData({
      settings: { ...settings, ...(parsed?.settings || {}) },
      customIncomeCategories: Array.isArray(parsed?.customIncomeCategories)
        ? parsed.customIncomeCategories
        : [],
      customExpenseCategories: Array.isArray(parsed?.customExpenseCategories)
        ? parsed.customExpenseCategories
        : [],
      budgets: Array.isArray(parsed?.budgets) ? parsed.budgets : [],
      transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
      savingsGoals: Array.isArray(parsed?.savingsGoals) ? parsed.savingsGoals : [],
      debts: Array.isArray(parsed?.debts) ? parsed.debts : [],
      receivables: Array.isArray(parsed?.receivables) ? parsed.receivables : [],
    });
  };

  const debtAlertsCount = alerts.filter((a) => a.targetTab === 'debts').length;
  const receivableAlertsCount = alerts.filter((a) => a.targetTab === 'receivables').length;
  const budgetAlertsCount = alerts.filter((a) => a.targetTab === 'budgets').length;
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const brandSubtitle =
    settings.currencyCount === 2
      ? `${c1Info.code} (${c1Info.symbol}) · ${c2Info.code} (${c2Info.symbol})`
      : `${c1Info.name} (${c1Info.symbol})`;

  return (
    <div className="app-shell">
      {/* Sidebar Desktop */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <PesoLogo size={28} />
          </div>
          <div>
            <div className="brand-name">Peso</div>
            <span className="brand-sub">{brandSubtitle}</span>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badgeCount =
              item.id === 'debts'
                ? debtAlertsCount
                : item.id === 'receivables'
                ? receivableAlertsCount
                : item.id === 'budgets'
                ? budgetAlertsCount
                : 0;
            return (
              <button
                key={item.id}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badgeCount > 0 && <span className="nav-badge">{badgeCount}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {settings.currencyCount === 2 && settings.useExchangeRate && (
            <div
              className="rate-card"
              style={{ cursor: 'pointer' }}
              onClick={() => setSettingsOpen(true)}
              title="Clic para editar monedas o tipo de cambio"
            >
              <div className="rate-card-label">
                <span>Tipo de cambio</span>
                <RefreshCw size={11} />
              </div>
              <div className="rate-card-val tabular">
                1 {c2Info.code} = {c1Info.symbol} {settings.exchangeRate}
              </div>
            </div>
          )}

          {installPrompt && (
            <button className="btn btn-primary btn-sm" onClick={handleInstallPWA}>
              <Smartphone size={15} /> Instalar App (PWA)
            </button>
          )}

          <button className="nav-item" onClick={() => setSettingsOpen(true)}>
            <Settings size={18} />
            <span>Ajustes y Monedas</span>
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="topbar-title">{currentNav.label}</h1>
          </div>

          <div className="topbar-controls">
            {(activeTab === 'dashboard' || activeTab === 'transactions' || activeTab === 'budgets') && (
              <select
                className="select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Seleccionar mes"
              >
                {activeTab !== 'budgets' && <option value="ALL">Todos los meses</option>}
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {getMonthLabel(m)}
                  </option>
                ))}
              </select>
            )}

            {/* Selector de vista consolidada solo si usa 2 monedas con conversión */}
            {settings.currencyCount === 2 && settings.useExchangeRate && (
              <div className="segmented" title="Cómo mostrar los totales">
                <button
                  className={settings.displayMode === 'MIXED' ? 'active' : ''}
                  onClick={() => updateSettings({ displayMode: 'MIXED' })}
                >
                  {c1Info.symbol} + {c2Info.symbol}
                </button>
                <button
                  className={settings.displayMode === 'PRIMARY' ? 'active' : ''}
                  onClick={() => updateSettings({ displayMode: 'PRIMARY' })}
                >
                  {c1Info.code}
                </button>
                <button
                  className={settings.displayMode === 'SECONDARY' ? 'active' : ''}
                  onClick={() => updateSettings({ displayMode: 'SECONDARY' })}
                >
                  {c2Info.code}
                </button>
              </div>
            )}

            {/* Selector rápido de los 3 temas */}
            <div className="theme-pills" title="Cambiar estilo visual">
              <button
                className={`theme-pill ${settings.theme === 'editorial' ? 'active' : ''}`}
                onClick={() => updateSettings({ theme: 'editorial' })}
              >
                <span className="theme-dot" style={{ background: '#f7f7f5' }} />
                Editorial
              </button>
              <button
                className={`theme-pill ${settings.theme === 'obsidian' ? 'active' : ''}`}
                onClick={() => updateSettings({ theme: 'obsidian' })}
              >
                <span className="theme-dot" style={{ background: '#10b981' }} />
                Obsidian
              </button>
              <button
                className={`theme-pill ${settings.theme === 'botanical' ? 'active' : ''}`}
                onClick={() => updateSettings({ theme: 'botanical' })}
              >
                <span className="theme-dot" style={{ background: '#c6922d' }} />
                Botanical
              </button>
            </div>

            <button
              className="btn-icon mobile-settings-btn"
              onClick={() => setSettingsOpen(true)}
              title="Ajustes y Monedas"
              aria-label="Abrir ajustes"
            >
              <Settings size={17} />
            </button>
          </div>
        </header>

        <main className="content">
          {activeTab === 'dashboard' && (
            <Dashboard
              transactions={data.transactions}
              savingsGoals={data.savingsGoals}
              debts={data.debts}
              budgets={data.budgets}
              alerts={alerts}
              settings={settings}
              selectedMonth={selectedMonth}
              onNavigate={setActiveTab}
              onOpenNewTx={() => {
                setActiveTab('transactions');
                setOpenNewTxModal(true);
              }}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={data.transactions}
              incomeCategories={incomeCategories}
              expenseCategories={expenseCategories}
              settings={settings}
              selectedMonth={selectedMonth}
              onAdd={addTransaction}
              onUpdate={updateTransaction}
              onDelete={deleteTransaction}
              onAddCategory={addCategory}
              externalModalOpen={openNewTxModal}
              onCloseExternalModal={() => setOpenNewTxModal(false)}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              budgets={data.budgets}
              transactions={data.transactions}
              expenseCategories={expenseCategories}
              settings={settings}
              selectedMonth={selectedMonth}
              onAddBudget={addBudget}
              onUpdateBudget={updateBudget}
              onDeleteBudget={deleteBudget}
              onAddCategory={addCategory}
            />
          )}

          {activeTab === 'savings' && (
            <SavingsView
              savingsGoals={data.savingsGoals}
              settings={settings}
              onAddGoal={addSavingsGoal}
              onUpdateGoal={updateSavingsGoal}
              onDeleteGoal={deleteSavingsGoal}
              onContribute={contributeToGoal}
            />
          )}

          {activeTab === 'debts' && (
            <DebtsView
              debts={data.debts}
              settings={settings}
              onAddDebt={addDebt}
              onUpdateDebt={updateDebt}
              onDeleteDebt={deleteDebt}
              onPayDebt={payDebt}
            />
          )}

          {activeTab === 'receivables' && (
            <ReceivablesView
              receivables={data.receivables || []}
              settings={settings}
              onAddReceivable={addReceivable}
              onUpdateReceivable={updateReceivable}
              onDeleteReceivable={deleteReceivable}
              onCollectPayment={collectReceivablePayment}
            />
          )}
        </main>
      </div>

      {/* Bottom Nav Mobile (Android & iPhone) */}
      <nav className="mobile-nav" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.id === 'debts'
              ? debtAlertsCount
              : item.id === 'receivables'
              ? receivableAlertsCount
              : item.id === 'budgets'
              ? budgetAlertsCount
              : 0;
          return (
            <button
              key={item.id}
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => setActiveTab(item.id)}
            >
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                <Icon size={18} />
                {badgeCount > 0 && <span className="mobile-dot" />}
              </span>
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal Ajustes */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onExportJSON={handleExportJSON}
          onExportTransactionsCSV={() => exportTransactionsCSV(data.transactions)}
          onExportDebtsCSV={() => exportDebtsCSV(data.debts)}
          onExportSavingsCSV={() => exportSavingsCSV(data.savingsGoals)}
          onExportReceivablesCSV={() => exportReceivablesCSV(data.receivables || [])}
          onImportJSON={handleImportJSON}
          onLoadSample={() => setData(createSampleData(settings))}
          onClearAll={() => setData(createEmptyData(settings))}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
