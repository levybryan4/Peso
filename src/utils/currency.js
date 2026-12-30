// Catálogo flexible de monedas para usuarios de cualquier país (1 o 2 monedas activas)

export const CURRENCY_CATALOG = [
  { code: 'NIO', symbol: 'C$', name: 'Córdoba nicaragüense', country: 'Nicaragua', locale: 'es-NI', defaultPerUSD: 36.62 },
  { code: 'USD', symbol: '$', name: 'Dólar estadounidense', country: 'Estados Unidos / Internacional', locale: 'en-US', defaultPerUSD: 1 },
  { code: 'MXN', symbol: 'MX$', name: 'Peso mexicano', country: 'México', locale: 'es-MX', defaultPerUSD: 20.1 },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'Unión Europea', locale: 'es-ES', defaultPerUSD: 0.92 },
  { code: 'COP', symbol: 'COP$', name: 'Peso colombiano', country: 'Colombia', locale: 'es-CO', defaultPerUSD: 4200 },
  { code: 'ARS', symbol: 'AR$', name: 'Peso argentino', country: 'Argentina', locale: 'es-AR', defaultPerUSD: 1050 },
  { code: 'PEN', symbol: 'S/', name: 'Sol peruano', country: 'Perú', locale: 'es-PE', defaultPerUSD: 3.75 },
  { code: 'CRC', symbol: '₡', name: 'Colón costarricense', country: 'Costa Rica', locale: 'es-CR', defaultPerUSD: 515 },
  { code: 'GTQ', symbol: 'Q', name: 'Quetzal guatemalteco', country: 'Guatemala', locale: 'es-GT', defaultPerUSD: 7.72 },
  { code: 'HNL', symbol: 'L', name: 'Lempira hondureño', country: 'Honduras', locale: 'es-HN', defaultPerUSD: 25.1 },
  { code: 'DOP', symbol: 'RD$', name: 'Peso dominicano', country: 'República Dominicana', locale: 'es-DO', defaultPerUSD: 60.5 },
  { code: 'CLP', symbol: 'CLP$', name: 'Peso chileno', country: 'Chile', locale: 'es-CL', defaultPerUSD: 960 },
  { code: 'UYU', symbol: '$U', name: 'Peso uruguayo', country: 'Uruguay', locale: 'es-UY', defaultPerUSD: 42 },
  { code: 'BOB', symbol: 'Bs', name: 'Boliviano', country: 'Bolivia', locale: 'es-BO', defaultPerUSD: 6.96 },
  { code: 'PYG', symbol: '₲', name: 'Guaraní paraguayo', country: 'Paraguay', locale: 'es-PY', defaultPerUSD: 7800 },
  { code: 'VES', symbol: 'Bs.D', name: 'Bolívar venezolano', country: 'Venezuela', locale: 'es-VE', defaultPerUSD: 52 },
  { code: 'BRL', symbol: 'R$', name: 'Real brasileño', country: 'Brasil', locale: 'pt-BR', defaultPerUSD: 5.8 },
  { code: 'GBP', symbol: '£', name: 'Libra esterlina', country: 'Reino Unido', locale: 'en-GB', defaultPerUSD: 0.79 },
  { code: 'CAD', symbol: 'CA$', name: 'Dólar canadiense', country: 'Canadá', locale: 'en-CA', defaultPerUSD: 1.4 },
];

export const CURRENCY_MAP = Object.fromEntries(CURRENCY_CATALOG.map((c) => [c.code, c]));

export function getCurrencyInfo(code) {
  return CURRENCY_MAP[code] || { code: code || 'USD', symbol: code || '$', name: code || 'Moneda', locale: 'es-ES', defaultPerUSD: 1 };
}

/**
 * Sugiere una tasa de cambio por defecto: cuántas unidades de primaryCurrency equivalen a 1 secondaryCurrency.
 */
export function suggestExchangeRate(primaryCode, secondaryCode) {
  if (!secondaryCode || primaryCode === secondaryCode) return 1;
  const p = getCurrencyInfo(primaryCode);
  const s = getCurrencyInfo(secondaryCode);
  if (p.defaultPerUSD && s.defaultPerUSD) {
    return Number((p.defaultPerUSD / s.defaultPerUSD).toFixed(4));
  }
  return 1;
}

/**
 * Convierte un monto entre primaryCurrency y secondaryCurrency usando `exchangeRate`
 * (definido como: 1 secondaryCurrency = exchangeRate primaryCurrency).
 */
export function convertCurrency(amount, fromCode, toCode, settings) {
  const num = Number(amount) || 0;
  if (!toCode || fromCode === toCode) return num;
  const primary = settings?.primaryCurrency || 'NIO';
  const secondary = settings?.secondaryCurrency || 'USD';
  const rate = Number(settings?.exchangeRate) > 0 ? Number(settings.exchangeRate) : 1;

  if (fromCode === secondary && toCode === primary) return num * rate;
  if (fromCode === primary && toCode === secondary) return num / rate;

  // Fallback aproximado vía catálogo si hay registros en una moneda distinta a las 2 activas
  const fInfo = getCurrencyInfo(fromCode);
  const tInfo = getCurrencyInfo(toCode);
  if (fInfo.defaultPerUSD && tInfo.defaultPerUSD) {
    return (num / fInfo.defaultPerUSD) * tInfo.defaultPerUSD;
  }
  return num;
}

export function formatCurrency(amount, code = 'USD') {
  const num = Number(amount) || 0;
  const info = getCurrencyInfo(code);
  const absFormatted = Math.abs(num).toLocaleString('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = num < 0 ? '-' : '';
  return `${sign}${info.symbol} ${absFormatted}`;
}

export function formatCompactCurrency(amount, code = 'USD') {
  const num = Number(amount) || 0;
  const info = getCurrencyInfo(code);
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${info.symbol}${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${info.symbol}${(num / 1_000).toFixed(1)}k`;
  return `${info.symbol}${num.toFixed(0)}`;
}

/**
 * Suma ítems respetando la configuración de 1 o 2 monedas y si la conversión está activa.
 * Devuelve: { primary, secondary, other, totalPrimary, totalSecondary, primaryCode, secondaryCode }
 */
export function sumCurrencyItems(
  items,
  settings,
  getAmount = (x) => x.amount,
  getCurrency = (x) => x.currency
) {
  const primaryCode = settings?.primaryCurrency || 'NIO';
  const secondaryCode = settings?.currencyCount === 2 ? settings?.secondaryCurrency || 'USD' : null;
  const useRate = Boolean(settings?.currencyCount === 2 && settings?.useExchangeRate && Number(settings?.exchangeRate) > 0);

  let primary = 0;
  let secondary = 0;
  let other = 0;

  for (const item of items) {
    const val = Number(getAmount(item)) || 0;
    const cur = getCurrency(item) || primaryCode;
    if (cur === primaryCode) {
      primary += val;
    } else if (secondaryCode && cur === secondaryCode) {
      secondary += val;
    } else if (useRate) {
      primary += convertCurrency(val, cur, primaryCode, settings);
    } else {
      other += val;
    }
  }

  const totalPrimary = useRate && secondaryCode
    ? primary + convertCurrency(secondary, secondaryCode, primaryCode, settings)
    : primary;
  const totalSecondary = useRate && secondaryCode
    ? secondary + convertCurrency(primary, primaryCode, secondaryCode, settings)
    : secondary;

  return {
    primary,
    secondary,
    other,
    totalPrimary,
    totalSecondary,
    primaryCode,
    secondaryCode,
    useRate,
  };
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-NI', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'ALL') return 'Todos los meses';
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  const label = date.toLocaleDateString('es-NI', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getShortMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  const label = date.toLocaleDateString('es-NI', { month: 'short' });
  return `${label.charAt(0).toUpperCase() + label.slice(1)} ${String(y).slice(-2)}`;
}

export function daysUntilDate(dateStr) {
  if (!dateStr) return null;
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

export function nextOccurrenceOfDay(dayOfMonth) {
  const day = Math.min(28, Math.max(1, Number(dayOfMonth) || 1));
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth();
  if (now.getDate() > day) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
