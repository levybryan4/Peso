import { getTodayISO } from './currency.js';

/**
 * Calcula tabla de amortización mensual con intereses reales (tarjetas y préstamos).
 * @param {object} debt
 * @param {number} extraMonthlyPayment - abono extra mensual simulado
 */
export function buildDebtSchedule(debt, extraMonthlyPayment = 0) {
  const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
  if (remaining <= 0.005) {
    return {
      rows: [],
      months: 0,
      totalInterest: 0,
      totalPaidFromNow: 0,
      insufficientPayment: false,
      payoffDate: null,
    };
  }

  const annualRate = Math.max(0, Number(debt.interestRate) || 0);
  const monthlyRate = annualRate / 100 / 12;
  const baseInstallment =
    Number(debt.installmentAmount) > 0 ? Number(debt.installmentAmount) : remaining;
  const payment = baseInstallment + Math.max(0, Number(extraMonthlyPayment) || 0);

  const firstMonthInterest = remaining * monthlyRate;
  if (monthlyRate > 0 && payment <= firstMonthInterest + 0.01) {
    return {
      rows: [],
      months: Infinity,
      totalInterest: Infinity,
      totalPaidFromNow: Infinity,
      insufficientPayment: true,
      minRequiredPayment: Number((firstMonthInterest + Math.max(1, remaining * 0.02)).toFixed(2)),
      payoffDate: null,
    };
  }

  let baseDate = debt.dueDate
    ? new Date(`${debt.dueDate}T00:00:00`)
    : new Date(`${getTodayISO()}T00:00:00`);
  if (Number.isNaN(baseDate.getTime())) baseDate = new Date();

  const rows = [];
  let balance = remaining;
  let totalInterest = 0;
  let totalPaidFromNow = 0;
  const maxMonths = 240; // máx 20 años de proyección
  let idx = 1;

  while (balance > 0.005 && idx <= maxMonths) {
    const interest = balance * monthlyRate;
    const totalNeeded = balance + interest;
    const actualPay = Math.min(payment, totalNeeded);
    const principal = Math.max(0, actualPay - interest);
    balance = Math.max(0, balance - principal);

    totalInterest += interest;
    totalPaidFromNow += actualPay;

    const targetMonthIndex = baseDate.getMonth() + (idx - 1);
    const targetYear = baseDate.getFullYear() + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
    const maxDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    const clampedDay = Math.min(baseDate.getDate(), maxDay);
    const dateStr = `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(
      clampedDay
    ).padStart(2, '0')}`;

    rows.push({
      number: idx,
      date: dateStr,
      payment: Number(actualPay.toFixed(2)),
      principal: Number(principal.toFixed(2)),
      interest: Number(interest.toFixed(2)),
      balanceAfter: Number(balance.toFixed(2)),
    });
    idx += 1;
  }

  return {
    rows,
    months: rows.length,
    totalInterest: Number(totalInterest.toFixed(2)),
    totalPaidFromNow: Number(totalPaidFromNow.toFixed(2)),
    insufficientPayment: false,
    payoffDate: rows.length ? rows[rows.length - 1].date : null,
  };
}

/**
 * Calcula un monto extra sugerido amigable para recomendar al usuario en cada deuda.
 */
export function getSuggestedExtraPayment(debt) {
  const installment = Number(debt.installmentAmount) || 0;
  const remaining = Math.max(0, Number(debt.totalAmount) - Number(debt.paidAmount));
  if (remaining <= 0) return 0;
  const raw = Math.max(installment * 0.25, remaining * 0.05);
  if (raw >= 500) return Math.round(raw / 100) * 100;
  if (raw >= 50) return Math.round(raw / 25) * 25;
  return Math.max(5, Math.round(raw / 5) * 5);
}

/**
 * Simula el impacto de abonar `extraAmount` adicional cada mes a una deuda.
 */
export function simulateDebtBoost(debt, extraAmount) {
  const baseline = buildDebtSchedule(debt, 0);
  const boosted = buildDebtSchedule(debt, extraAmount);

  if (baseline.insufficientPayment) {
    return {
      baseline,
      boosted,
      monthsSaved: 0,
      interestSaved: 0,
      fixesNegativeAmortization: !boosted.insufficientPayment,
    };
  }

  return {
    baseline,
    boosted,
    monthsSaved: Math.max(0, baseline.months - boosted.months),
    interestSaved: Number(Math.max(0, baseline.totalInterest - boosted.totalInterest).toFixed(2)),
    fixesNegativeAmortization: false,
  };
}

/**
 * Compara estrategia Bola de Nieve (menor saldo primero) vs Avalancha (mayor tasa primero).
 */
export function getDebtStrategies(activeDebts) {
  if (!activeDebts || activeDebts.length === 0) return null;

  const enriched = activeDebts.map((d) => ({
    ...d,
    remaining: Math.max(0, Number(d.totalAmount) - Number(d.paidAmount)),
    rate: Number(d.interestRate) || 0,
  }));

  const avalancheOrder = [...enriched].sort((a, b) => b.rate - a.rate || a.remaining - b.remaining);
  const snowballOrder = [...enriched].sort((a, b) => a.remaining - b.remaining || b.rate - a.rate);

  return {
    avalancheFirst: avalancheOrder[0],
    avalancheOrder,
    snowballFirst: snowballOrder[0],
    snowballOrder,
  };
}

/**
 * Simulador de ahorro semanal / mensual para una meta de ahorro.
 */
export function simulateSavingsGoal(goal, extraWeekly = 0) {
  const remaining = Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount));
  if (remaining <= 0) {
    return { remaining: 0, weeksNeeded: 0, monthsNeeded: 0, suggestedWeekly: 0, neededWeeklyForDeadline: null };
  }

  // Calcular semanas hasta la fecha límite si existe
  let weeksToDeadline = null;
  let neededWeeklyForDeadline = null;
  if (goal.deadline) {
    const today = new Date(`${getTodayISO()}T00:00:00`);
    const dl = new Date(`${goal.deadline}T00:00:00`);
    const diffDays = Math.ceil((dl - today) / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      weeksToDeadline = Math.max(1, diffDays / 7);
      neededWeeklyForDeadline = Number((remaining / weeksToDeadline).toFixed(2));
    }
  }

  // Sugerencia base amigable (~26 semanas / 6 meses o basada en el monto restante)
  const rawWeekly = remaining / 26;
  let suggestedWeekly = 10;
  if (rawWeekly >= 500) suggestedWeekly = Math.round(rawWeekly / 50) * 50;
  else if (rawWeekly >= 50) suggestedWeekly = Math.round(rawWeekly / 10) * 10;
  else suggestedWeekly = Math.max(5, Math.round(rawWeekly / 5) * 5);

  const weeklyContribution = extraWeekly > 0 ? extraWeekly : suggestedWeekly;
  const weeksNeeded = Math.ceil(remaining / Math.max(0.01, weeklyContribution));
  const monthsNeeded = Number((weeksNeeded / 4.33).toFixed(1));

  return {
    remaining,
    suggestedWeekly,
    weeklyContribution,
    weeksNeeded,
    monthsNeeded,
    weeksToDeadline: weeksToDeadline ? Math.round(weeksToDeadline) : null,
    neededWeeklyForDeadline,
  };
}
