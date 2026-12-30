import { suggestExchangeRate } from './currency.js';

export const STORAGE_KEY = 'mifinanza_ni_data_v1';

export const DEFAULT_INCOME_CATEGORIES = [
  'Salario',
  'Freelance / Negocio',
  'Remesas',
  'Inversiones',
  'Ventas',
  'Otros ingresos',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Alimentación',
  'Vivienda / Alquiler',
  'Servicios (Agua/Luz/Internet)',
  'Transporte / Combustible',
  'Salud',
  'Educación',
  'Entretenimiento',
  'Suscripciones',
  'Compras',
  'Pago de deudas',
  'Otros gastos',
];

export const CATEGORY_COLORS = {
  Alimentación: '#10b981',
  'Vivienda / Alquiler': '#3b82f6',
  'Servicios (Agua/Luz/Internet)': '#06b6d4',
  'Transporte / Combustible': '#f59e0b',
  Salud: '#ef4444',
  Educación: '#8b5cf6',
  Entretenimiento: '#ec4899',
  Suscripciones: '#14b8a6',
  Compras: '#f97316',
  'Pago de deudas': '#6366f1',
  'Otros gastos': '#64748b',
};

export function getCategoryColor(name, idx = 0) {
  if (CATEGORY_COLORS[name]) return CATEGORY_COLORS[name];
  const palette = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#f97316'];
  return palette[idx % palette.length];
}

export function getDefaultSettings() {
  return {
    theme: 'obsidian', // 'editorial' | 'obsidian' | 'botanical'
    currencyCount: 2, // 1 | 2
    primaryCurrency: 'NIO',
    secondaryCurrency: 'USD',
    useExchangeRate: true,
    exchangeRate: 36.62,
    displayMode: 'MIXED', // 'MIXED' | 'PRIMARY' | 'SECONDARY'
    notificationsEnabled: false,
    showQuotes: true,
  };
}

function offsetDate(monthsAgo, day = 10) {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function futureDate(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function pastDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function createSampleData(customSettings = null) {
  const settings = { ...getDefaultSettings(), ...(customSettings || {}) };
  const c1 = settings.primaryCurrency || 'NIO';
  const c2 = settings.currencyCount === 2 ? settings.secondaryCurrency || 'USD' : c1;

  return {
    settings,
    customIncomeCategories: [],
    customExpenseCategories: [],
    budgets: [
      { id: 'bud-1', category: 'Alimentación', limit: 8500, currency: c1 },
      { id: 'bud-2', category: 'Servicios (Agua/Luz/Internet)', limit: 3000, currency: c1 },
      { id: 'bud-3', category: 'Transporte / Combustible', limit: 2500, currency: c1 },
      { id: 'bud-4', category: 'Entretenimiento', limit: 2000, currency: c1 },
    ],
    transactions: [
      {
        id: 'tx-1',
        type: 'income',
        amount: 24500,
        currency: c1,
        category: 'Salario',
        description: 'Salario mensual',
        date: offsetDate(0, 1),
      },
      {
        id: 'tx-2',
        type: 'income',
        amount: 320,
        currency: c2,
        category: 'Freelance / Negocio',
        description: 'Proyecto cliente internacional',
        date: offsetDate(0, 6),
      },
      {
        id: 'tx-3',
        type: 'expense',
        amount: 7250,
        currency: c1,
        category: 'Alimentación',
        description: 'Supermercado y mercado mensual',
        date: offsetDate(0, 4),
      },
      {
        id: 'tx-4',
        type: 'expense',
        amount: 250,
        currency: c2,
        category: 'Vivienda / Alquiler',
        description: 'Alquiler apartamento',
        date: offsetDate(0, 2),
      },
      {
        id: 'tx-5',
        type: 'expense',
        amount: 2450,
        currency: c1,
        category: 'Servicios (Agua/Luz/Internet)',
        description: 'Luz, agua e internet fibra',
        date: offsetDate(0, 8),
      },
      {
        id: 'tx-6',
        type: 'expense',
        amount: 1900,
        currency: c1,
        category: 'Transporte / Combustible',
        description: 'Combustible y transporte',
        date: offsetDate(0, 11),
      },
      {
        id: 'tx-7',
        type: 'income',
        amount: 24500,
        currency: c1,
        category: 'Salario',
        description: 'Salario mensual',
        date: offsetDate(1, 1),
      },
      {
        id: 'tx-8',
        type: 'income',
        amount: 200,
        currency: c2,
        category: 'Remesas',
        description: 'Transferencia familiar',
        date: offsetDate(1, 12),
      },
      {
        id: 'tx-9',
        type: 'expense',
        amount: 250,
        currency: c2,
        category: 'Vivienda / Alquiler',
        description: 'Alquiler apartamento',
        date: offsetDate(1, 2),
      },
      {
        id: 'tx-10',
        type: 'expense',
        amount: 7400,
        currency: c1,
        category: 'Alimentación',
        description: 'Supermercado',
        date: offsetDate(1, 15),
      },
      {
        id: 'tx-11',
        type: 'expense',
        amount: 3100,
        currency: c1,
        category: 'Entretenimiento',
        description: 'Salidas y cine',
        date: offsetDate(1, 20),
      },
      {
        id: 'tx-12',
        type: 'income',
        amount: 23000,
        currency: c1,
        category: 'Salario',
        description: 'Salario mensual',
        date: offsetDate(2, 1),
      },
      {
        id: 'tx-13',
        type: 'income',
        amount: 450,
        currency: c2,
        category: 'Freelance / Negocio',
        description: 'Consultoría web',
        date: offsetDate(2, 14),
      },
      {
        id: 'tx-14',
        type: 'expense',
        amount: 250,
        currency: c2,
        category: 'Vivienda / Alquiler',
        description: 'Alquiler apartamento',
        date: offsetDate(2, 2),
      },
      {
        id: 'tx-15',
        type: 'expense',
        amount: 8100,
        currency: c1,
        category: 'Alimentación',
        description: 'Compras del mes',
        date: offsetDate(2, 10),
      },
    ],
    savingsGoals: [
      {
        id: 'sav-1',
        name: 'Fondo de Emergencia',
        targetAmount: 1500,
        currentAmount: 820,
        currency: c2,
        deadline: futureDate(180),
        color: '#10b981',
        history: [
          {
            id: 'sh-1',
            date: offsetDate(1, 5),
            originalAmount: 500,
            originalCurrency: c2,
            convertedAmount: 500,
            type: 'deposit',
            note: 'Ahorro inicial',
          },
          {
            id: 'sh-2',
            date: offsetDate(0, 7),
            originalAmount: 320,
            originalCurrency: c2,
            convertedAmount: 320,
            type: 'deposit',
            note: 'Aporte mensual',
          },
        ],
      },
      {
        id: 'sav-2',
        name: 'Cambiar de Teléfono',
        targetAmount: 600,
        currentAmount: 240,
        currency: c2,
        deadline: futureDate(180),
        color: '#3b82f6',
        history: [
          {
            id: 'sh-3',
            date: offsetDate(0, 3),
            originalAmount: 240,
            originalCurrency: c2,
            convertedAmount: 240,
            type: 'deposit',
            note: 'Primer ahorro',
          },
        ],
      },
    ],
    debts: [
      {
        id: 'debt-1',
        debtType: 'credit_card',
        name: 'Tarjeta de Crédito Clásica',
        creditor: 'BAC Credomatic',
        totalAmount: 18500,
        paidAmount: 4500,
        creditLimit: 35000,
        currency: c1,
        installmentAmount: 2200,
        interestRate: 42,
        cutOffDay: 20,
        dueDate: futureDate(4),
        notes: 'Pagar más del mínimo para reducir intereses',
        payments: [
          {
            id: 'dp-1',
            date: offsetDate(1, 14),
            originalAmount: 2500,
            originalCurrency: c1,
            convertedAmount: 2500,
            note: 'Pago mensual',
          },
          {
            id: 'dp-2',
            date: offsetDate(0, 10),
            originalAmount: 2000,
            originalCurrency: c1,
            convertedAmount: 2000,
            note: 'Abono quincenal',
          },
        ],
      },
      {
        id: 'debt-2',
        debtType: 'loan',
        name: 'Préstamo Laptop / Equipo',
        creditor: 'Banco / Financiera',
        totalAmount: 1200,
        paidAmount: 300,
        creditLimit: 0,
        currency: c2,
        installmentAmount: 110,
        interestRate: 18,
        cutOffDay: null,
        dueDate: futureDate(11),
        notes: 'Préstamo a 12 meses en dólares',
        payments: [
          {
            id: 'dp-3',
            date: offsetDate(1, 5),
            originalAmount: 150,
            originalCurrency: c2,
            convertedAmount: 150,
            note: 'Cuota 1',
          },
          {
            id: 'dp-4',
            date: offsetDate(0, 5),
            originalAmount: 150,
            originalCurrency: c2,
            convertedAmount: 150,
            note: 'Cuota 2',
          },
        ],
      },
    ],
    receivables: [
      {
        id: 'rec-1',
        debtorName: 'Carlos Méndez',
        debtorPhone: '50588881111',
        category: 'cash', // 'cash' | 'item'
        itemName: '',
        reason: 'Préstamo personal de emergencia',
        currency: c2,
        principalAmount: 300,
        itemCost: 0,
        downPayment: 0,
        interestType: 'monthly', // 'none' | 'monthly' | 'annual'
        interestRate: 8,
        frequency: 'monthly', // 'weekly' | 'biweekly' | 'monthly' | 'single'
        installmentsCount: 3,
        installmentAmount: 124,
        startDate: offsetDate(2, 5),
        nextDueDate: futureDate(6),
        notes: 'Siempre paga puntual los primeros días del mes',
        payments: [
          {
            id: 'rp-1',
            date: offsetDate(1, 5),
            dueDateAtPayment: offsetDate(1, 6),
            originalAmount: 124,
            originalCurrency: c2,
            convertedAmount: 124,
            wasLate: false,
            note: 'Cuota 1 puntual',
          },
          {
            id: 'rp-2',
            date: offsetDate(0, 5),
            dueDateAtPayment: offsetDate(0, 6),
            originalAmount: 124,
            originalCurrency: c2,
            convertedAmount: 124,
            wasLate: false,
            note: 'Cuota 2 puntual',
          },
        ],
      },
      {
        id: 'rec-2',
        debtorName: 'Andrea López',
        debtorPhone: '50588882222',
        category: 'item',
        itemName: 'Celular Samsung Galaxy A55',
        reason: 'Venta de celular al crédito en 4 cuotas',
        currency: c2,
        principalAmount: 340,
        itemCost: 250,
        downPayment: 60,
        interestType: 'none',
        interestRate: 0,
        frequency: 'biweekly',
        installmentsCount: 4,
        installmentAmount: 70,
        startDate: offsetDate(1, 10),
        nextDueDate: futureDate(2),
        notes: 'Entregó prima de $60 al llevarse el teléfono',
        payments: [
          {
            id: 'rp-3',
            date: offsetDate(0, 2),
            dueDateAtPayment: offsetDate(0, 1),
            originalAmount: 70,
            originalCurrency: c2,
            convertedAmount: 70,
            wasLate: true,
            note: 'Cuota 1 (1 día tarde)',
          },
          {
            id: 'rp-4',
            date: offsetDate(0, 15),
            dueDateAtPayment: offsetDate(0, 16),
            originalAmount: 70,
            originalCurrency: c2,
            convertedAmount: 70,
            wasLate: false,
            note: 'Cuota 2 a tiempo',
          },
        ],
      },
      {
        id: 'rec-3',
        debtorName: 'Luis Morales',
        debtorPhone: '50588883333',
        category: 'cash',
        itemName: '',
        reason: 'Préstamo para reparación de moto',
        currency: c1,
        principalAmount: 5000,
        itemCost: 0,
        downPayment: 0,
        interestType: 'monthly',
        interestRate: 10,
        frequency: 'monthly',
        installmentsCount: 2,
        installmentAmount: 3000,
        startDate: pastDate(40),
        nextDueDate: pastDate(9),
        notes: 'Pendiente de confirmar abono atrasado',
        payments: [],
      },
    ],
  };
}

export function createEmptyData(customSettings = null) {
  return {
    settings: { ...getDefaultSettings(), ...(customSettings || {}) },
    customIncomeCategories: [],
    customExpenseCategories: [],
    budgets: [],
    transactions: [],
    savingsGoals: [],
    debts: [],
    receivables: [],
  };
}

function migrateSettings(rawSettings = {}) {
  const def = getDefaultSettings();
  const primaryCurrency = rawSettings.primaryCurrency || 'NIO';
  const secondaryCurrency = rawSettings.secondaryCurrency || 'USD';
  const currencyCount = rawSettings.currencyCount === 1 ? 1 : 2;

  // Migrar displayMode v1 ('NIO'/'USD'/'MIXED') a v2 ('PRIMARY'/'SECONDARY'/'MIXED')
  let displayMode = rawSettings.displayMode || 'MIXED';
  if (displayMode === primaryCurrency) displayMode = 'PRIMARY';
  else if (displayMode === secondaryCurrency) displayMode = 'SECONDARY';
  else if (!['MIXED', 'PRIMARY', 'SECONDARY'].includes(displayMode)) displayMode = 'MIXED';

  return {
    theme: ['editorial', 'obsidian', 'botanical'].includes(rawSettings.theme)
      ? rawSettings.theme
      : def.theme,
    currencyCount,
    primaryCurrency,
    secondaryCurrency,
    useExchangeRate:
      typeof rawSettings.useExchangeRate === 'boolean' ? rawSettings.useExchangeRate : true,
    exchangeRate:
      Number(rawSettings.exchangeRate) > 0
        ? Number(rawSettings.exchangeRate)
        : suggestExchangeRate(primaryCurrency, secondaryCurrency),
    displayMode: currencyCount === 1 ? 'PRIMARY' : displayMode,
    notificationsEnabled: Boolean(rawSettings.notificationsEnabled),
    showQuotes: typeof rawSettings.showQuotes === 'boolean' ? rawSettings.showQuotes : true,
  };
}

export function loadAppData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
      return sample;
    }
    const parsed = JSON.parse(raw);
    const settings = migrateSettings(parsed?.settings);
    const debts = Array.isArray(parsed?.debts)
      ? parsed.debts.map((d) => ({
          debtType: d.debtType || (String(d.name || '').toLowerCase().includes('tarjeta') ? 'credit_card' : 'loan'),
          cutOffDay: d.cutOffDay ?? null,
          creditLimit: Number(d.creditLimit) || 0,
          ...d,
        }))
      : [];

    return {
      settings,
      customIncomeCategories: Array.isArray(parsed?.customIncomeCategories)
        ? parsed.customIncomeCategories
        : [],
      customExpenseCategories: Array.isArray(parsed?.customExpenseCategories)
        ? parsed.customExpenseCategories
        : [],
      budgets: Array.isArray(parsed?.budgets) ? parsed.budgets : [],
      transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
      savingsGoals: Array.isArray(parsed?.savingsGoals) ? parsed.savingsGoals : [],
      debts,
      receivables: Array.isArray(parsed?.receivables) ? parsed.receivables : [],
    };
  } catch {
    return createSampleData();
  }
}

export function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Error guardando en localStorage:', e);
  }
}

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
