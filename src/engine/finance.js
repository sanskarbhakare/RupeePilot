/**
 * Pure Indian Personal Finance Engine (ESM, zero dependencies).
 * Shared identically between the React frontend and AWS Lambda backend.
 * All rupee arithmetic lives here — the AI layer never computes or invents numbers.
 */

export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Format a numeric value in Indian Rupee notation (e.g., ₹1,20,000).
 * Supports compact Lakh (L) and Crore (Cr) notation when `compact: true`.
 *
 * @param {number} amount
 * @param {{ compact?: boolean, showSign?: boolean }} [options]
 * @returns {string}
 */
export function formatINR(amount, options = {}) {
  const { compact = false, showSign = false } = options;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '₹0';
  }

  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const sign = isNegative ? '-' : showSign && amount > 0 ? '+' : '';

  if (compact) {
    if (abs >= 1e7) {
      const cr = (abs / 1e7).toFixed(2).replace(/\.?0+$/, '');
      return `${sign}₹${cr} Cr`;
    }
    if (abs >= 1e5) {
      const lakh = (abs / 1e5).toFixed(2).replace(/\.?0+$/, '');
      return `${sign}₹${lakh} L`;
    }
  }

  const rounded = Math.round(abs);
  const str = String(rounded);
  if (str.length <= 3) {
    return `${sign}₹${str}`;
  }

  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${groupedRest},${lastThree}`;
}

/**
 * Convenience helper for compact Indian notation (₹1.5 L, ₹1.2 Cr).
 * @param {number} amount
 * @returns {string}
 */
export function formatINRCompact(amount) {
  return formatINR(amount, { compact: true });
}

/**
 * Allocate monthly income into { needs, wants, sinking, invest }.
 * Sinking funds = sum(yearly goals) / 12, taken off the top.
 * Remainder is split by persona.ratios.{ needs, wants, invest }.
 * Guarantees: needs + wants + sinking + invest === Math.round(income).
 * Flags `feasible: false` ("goals unrealistic") if sinking > 35% of income.
 *
 * @param {number} income
 * @param {object} persona
 */
export function allocate(income, persona) {
  const totalIncome = Math.max(0, Math.round(Number(income) || 0));
  const goals = Array.isArray(persona?.goals) ? persona.goals : [];
  const ratios = persona?.ratios || { needs: 0.5, wants: 0.3, invest: 0.2 };

  const yearlyGoalsTotal = goals.reduce((sum, g) => sum + (Number(g.amount) || 0), 0);
  const rawSinking = Math.round(yearlyGoalsTotal / 12);

  const sinkingShare = totalIncome > 0 ? Number(((rawSinking / totalIncome) * 100).toFixed(1)) : 0;
  const maxFeasibleSinking = Math.floor(totalIncome * 0.35);
  const feasible = totalIncome > 0 ? rawSinking <= maxFeasibleSinking : true;

  // Compute suggested stretched timeline (months) so sinking drops to <= 30% of income
  let suggestedStretchMonths = 12;
  if (!feasible && totalIncome > 0) {
    const targetMonthlySinking = Math.max(1, totalIncome * 0.30);
    suggestedStretchMonths = Math.ceil(yearlyGoalsTotal / targetMonthlySinking);
  }

  // Cap sinking at totalIncome to prevent negative buckets, while still reporting true feasibility
  const sinking = Math.min(rawSinking, totalIncome);
  const remainder = Math.max(0, totalIncome - sinking);

  const needs = Math.round(remainder * ratios.needs);
  const wants = Math.round(remainder * ratios.wants);
  // Assign exact residual to invest so the four buckets ALWAYS sum strictly to totalIncome
  const invest = totalIncome - sinking - needs - wants;

  return {
    needs,
    wants,
    sinking,
    invest,
    totalIncome,
    yearlyGoalsTotal,
    rawSinking,
    sinkingShare,
    feasible,
    warning: feasible
      ? null
      : `Goals unrealistic on a 12-month horizon: sinking funds (${formatINR(rawSinking)}/mo) take ${sinkingShare}% of income (above 35% cap). Stretch goals across ${suggestedStretchMonths} months.`,
    suggestedStretchMonths,
  };
}

/**
 * Daily Safe-to-Spend = max(0, wantsBudget - wantsSpent) / daysLeft
 *
 * @param {{ wantsBudget: number, wantsSpent: number, daysLeft: number }} params
 * @returns {number} Rounded whole rupees per day
 */
export function safeToSpend({ wantsBudget, wantsSpent, daysLeft }) {
  const safeDays = Math.max(1, Math.round(Number(daysLeft) || 1));
  const remaining = Math.max(0, (Number(wantsBudget) || 0) - (Number(wantsSpent) || 0));
  return Math.round(remaining / safeDays);
}

/**
 * Generate a 12-month cash-flow plan showing baseline monthly expenses,
 * lumpy yearly spikes in their due month, and the monthly sinking deduction.
 *
 * @param {object} persona
 */
export function yearlyPlan(persona) {
  const alloc = allocate(persona.income, persona);
  const baseline = alloc.needs + alloc.wants;
  const goals = Array.isArray(persona.goals) ? persona.goals : [];

  let runningSinkingPool = 0;

  return MONTH_NAMES.map((monthName, idx) => {
    const month = idx + 1;
    const spikes = goals
      .filter((g) => Number(g.dueMonth) === month)
      .map((g) => ({
        id: g.id,
        name: g.name,
        amount: Math.round(Number(g.amount) || 0),
        priority: g.priority || 'high',
      }));

    const spikesTotal = spikes.reduce((sum, s) => sum + s.amount, 0);
    runningSinkingPool += alloc.sinking - spikesTotal;

    return {
      month,
      monthName,
      baseline,
      spikes,
      spikesTotal,
      sinkingDeduction: alloc.sinking,
      totalOutflow: baseline + spikesTotal,
      netSinkingPool: Math.round(runningSinkingPool),
    };
  });
}

/**
 * Standard EMI formula: E = P * r * (1+r)^n / ((1+r)^n - 1)
 * Cleanly handles 0% annualRate.
 *
 * @param {{ price: number, months: number, annualRate: number }} params
 */
export function emi({ price, months, annualRate = 0 }) {
  const P = Math.max(0, Number(price) || 0);
  const n = Math.max(1, Math.round(Number(months) || 1));
  const rate = Math.max(0, Number(annualRate) || 0);

  if (P === 0) {
    return { monthlyEmi: 0, totalPayment: 0, totalInterest: 0, months: n, annualRate: rate };
  }

  if (rate === 0) {
    const monthlyEmi = Math.round(P / n);
    return {
      monthlyEmi,
      totalPayment: Math.round(P),
      totalInterest: 0,
      months: n,
      annualRate: 0,
    };
  }

  const r = rate / 12 / 100;
  const factor = Math.pow(1 + r, n);
  const rawMonthly = (P * r * factor) / (factor - 1);
  const monthlyEmi = Math.round(rawMonthly);
  const totalPayment = Math.round(rawMonthly * n);
  const totalInterest = Math.max(0, totalPayment - Math.round(P));

  return {
    monthlyEmi,
    totalPayment,
    totalInterest,
    months: n,
    annualRate: rate,
  };
}

/**
 * Analyze hidden costs of an Indian "No-Cost EMI" offer:
 * - Forfeited upfront cash/instant card discount
 * - Bank EMI processing fee (+ 18% GST on fee or stated flat fee)
 * - 18% GST charged monthly on the implicit interest component subvented by the merchant
 *
 * @param {{
 *   price: number,
 *   months: number,
 *   emiAmount?: number,
 *   cashDiscountLost?: number,
 *   processingFee?: number,
 *   implicitAnnualRate?: number,
 *   gstRate?: number
 * }} params
 */
export function noCostEmiAnalysis({
  price,
  months,
  emiAmount,
  cashDiscountLost = 0,
  processingFee = 299,
  implicitAnnualRate = 15,
  gstRate = 0.18,
}) {
  const P = Math.max(0, Number(price) || 0);
  const n = Math.max(1, Math.round(Number(months) || 6));
  const discountLost = Math.max(0, Math.round(Number(cashDiscountLost) || 0));
  const procFee = Math.max(0, Math.round(Number(processingFee) || 0));
  const monthlyEmi = emiAmount ? Math.round(Number(emiAmount)) : Math.round(P / n);

  // In Indian no-cost EMI, the merchant discounts the principal by the interest amount,
  // and the bank still charges 18% GST on that implicit interest component each month.
  const r = (implicitAnnualRate / 12) / 100;
  let implicitInterest = 0;
  if (P > 0 && r > 0) {
    const factor = Math.pow(1 + r, n);
    // Discounted principal P_disc such that EMI(P_disc, r, n) == P / n
    const discountedPrincipal = (P / n) * ((factor - 1) / (r * factor));
    implicitInterest = Math.max(0, P - discountedPrincipal);
  }

  const gstOnInterest = Math.round(implicitInterest * gstRate);
  const totalEmiOutflow = monthlyEmi * n;
  const effectiveCost = Math.round(totalEmiOutflow + procFee + gstOnInterest + discountLost);
  const cashPrice = Math.max(0, Math.round(P - discountLost));
  const extraPaid = Math.max(0, effectiveCost - cashPrice);

  // Approximate annualized implied interest rate on the reducing balance of cashPrice
  // For n monthly instalments, average principal outstanding is cashPrice * (n + 1) / (2n)
  let impliedAnnualRate = 0;
  if (cashPrice > 0 && extraPaid > 0) {
    const avgPrincipal = cashPrice * ((n + 1) / (2 * n));
    const years = n / 12;
    impliedAnnualRate = Number(((extraPaid / (avgPrincipal * years)) * 100).toFixed(1));
  }

  return {
    price: Math.round(P),
    months: n,
    monthlyEmi,
    totalEmiOutflow,
    cashDiscountLost: discountLost,
    processingFee: procFee,
    implicitInterest: Math.round(implicitInterest),
    gstOnInterest,
    cashPrice,
    effectiveCost,
    extraPaid,
    impliedAnnualRate,
  };
}

/**
 * Evaluate affordability of a purchase on EMI for a given persona.
 * Deterministic verdict rules:
 * - not advisable: pushes wants utilization > 100%, monthlyImpact > 60% of wantsBudget,
 *   breaks emergency fund (if funded from savings), or delays an upcoming goal past its due month.
 * - comfortable: monthlyImpact <= 25% of wantsBudget AND newSafeToSpend >= 60% of currentSafeToSpend
 *   AND no goal delayed.
 * - tight: everything in between (monthlyImpact <= 60% of wantsBudget OR safe-to-spend drops > 40%
 *   OR delays a goal by <= 2 months).
 *
 * @param {{ price: number, months?: number, persona: object, annualRate?: number, currentMonth?: number }} params
 */
export function affordability({ price, months = 6, persona, annualRate = 0, currentMonth = 11 }) {
  const alloc = allocate(persona.income, persona);
  const emiResult = emi({ price, months, annualRate });
  const monthlyImpact = emiResult.monthlyEmi;

  const wantsBudget = alloc.wants;
  const wantsSpent = Number(persona.spentSoFar?.wants) || 0;
  const daysLeft = Number(persona.daysLeftInMonth) || 15;

  const currentSafeToSpend = safeToSpend({ wantsBudget, wantsSpent, daysLeft });
  const remainingWantsBefore = Math.max(0, wantsBudget - wantsSpent);
  const remainingWantsAfter = wantsBudget - (wantsSpent + monthlyImpact);
  const newSafeToSpend = safeToSpend({
    wantsBudget,
    wantsSpent: wantsSpent + monthlyImpact,
    daysLeft,
  });

  const wantsImpactPct = wantsBudget > 0
    ? Number(((monthlyImpact / wantsBudget) * 100).toFixed(1))
    : 100;
  const wantsUtilizationAfterPct = wantsBudget > 0
    ? Number((((wantsSpent + monthlyImpact) / wantsBudget) * 100).toFixed(1))
    : 100;
  const safeToSpendRatio = currentSafeToSpend > 0
    ? Number((newSafeToSpend / currentSafeToSpend).toFixed(3))
    : (monthlyImpact === 0 ? 1 : 0);

  // Determine which sinking goal or investment would be delayed if wants cannot absorb it cleanly
  const goals = Array.isArray(persona.goals) ? persona.goals : [];
  const sortedGoals = [...goals].sort((a, b) => {
    const monthsAwayA = ((a.dueMonth - currentMonth + 12) % 12) || 12;
    const monthsAwayB = ((b.dueMonth - currentMonth + 12) % 12) || 12;
    return monthsAwayA - monthsAwayB;
  });

  let delayedGoal = null;
  let delayMonths = 0;
  let delaysPastDueMonth = false;

  if (remainingWantsAfter < 0) {
    const monthlyShortfall = Math.abs(remainingWantsAfter);
    const totalShortfall = monthlyShortfall * months;
    if (sortedGoals.length > 0 && alloc.sinking > 0) {
      delayedGoal = sortedGoals[0];
      delayMonths = Math.max(1, Math.ceil(totalShortfall / alloc.sinking));
      const monthsUntilDue = ((delayedGoal.dueMonth - currentMonth + 12) % 12) || 12;
      if (delayMonths >= monthsUntilDue || delayMonths > 2) {
        delaysPastDueMonth = true;
      }
    } else if (alloc.invest > 0) {
      delayedGoal = { id: 'invest', name: 'Monthly SIP / Investment', amount: alloc.invest * months };
      delayMonths = Math.max(1, Math.ceil(totalShortfall / Math.max(1, alloc.invest)));
    }
  } else if (wantsImpactPct > 25 && alloc.invest > 0 && sortedGoals.length > 0) {
    // Tight budget pressure: highlight nearest discretionary/investment tradeoff
    delayedGoal = sortedGoals[0];
    delayMonths = remainingWantsBefore < monthlyImpact * 1.5 ? 1 : 0;
  }

  // Emergency fund check
  const ef = emergencyFund({
    monthlyNeeds: alloc.needs,
    saved: Number(persona.emergencyFundSaved) || 0,
  });

  // Deterministic verdict assignment
  let verdict = 'tight';
  let reason = '';

  if (
    wantsUtilizationAfterPct > 100 ||
    wantsImpactPct > 60 ||
    delaysPastDueMonth ||
    (remainingWantsAfter < 0 && !ef.isMet)
  ) {
    verdict = 'not advisable';
    if (wantsUtilizationAfterPct > 100) {
      reason = `Adds ${formatINR(monthlyImpact)}/mo, pushing wants to ${wantsUtilizationAfterPct}% of your ${formatINR(wantsBudget)} budget.`;
    } else if (wantsImpactPct > 60) {
      reason = `EMI takes ${wantsImpactPct}% of your monthly wants budget (over the 60% ceiling).`;
    } else {
      reason = `Delays ${delayedGoal?.name || 'an upcoming goal'} past its due timeline.`;
    }
  } else if (wantsImpactPct <= 25 && safeToSpendRatio >= 0.6 && delayMonths === 0) {
    verdict = 'comfortable';
    reason = `EMI is ${wantsImpactPct}% of wants budget and keeps daily safe-to-spend at ${formatINR(newSafeToSpend)}/day.`;
  } else {
    verdict = 'tight';
    reason = `Fits inside wants (${wantsUtilizationAfterPct}% utilized), but cuts daily safe-to-spend from ${formatINR(currentSafeToSpend)} to ${formatINR(newSafeToSpend)}.`;
  }

  return {
    price: Math.round(price),
    months,
    annualRate,
    monthlyImpact,
    totalPayment: emiResult.totalPayment,
    wantsBudget,
    wantsSpent,
    wantsImpactPct,
    wantsUtilizationAfterPct,
    currentSafeToSpend,
    newSafeToSpend,
    safeToSpendRatio,
    delayedGoal,
    delayMonths,
    emergencyFundCoveredMonths: ef.monthsCovered,
    verdict,
    reason,
  };
}

/**
 * SIP Future Value of Annuity Due (investments made at the start of each month).
 * FV = P * [((1 + r)^n - 1) / r] * (1 + r)
 *
 * @param {{ monthly: number, annualReturn: number, years: number }} params
 */
export function sipProjection({ monthly, annualReturn, years }) {
  const P = Math.max(0, Number(monthly) || 0);
  const rate = Math.max(0, Number(annualReturn) || 0);
  const yrs = Math.max(1, Number(years) || 1);
  const n = Math.round(yrs * 12);
  const invested = Math.round(P * n);

  if (P === 0) {
    return { years: yrs, monthly: 0, annualReturn: rate, invested: 0, futureValue: 0, gains: 0 };
  }

  if (rate === 0) {
    return { years: yrs, monthly: Math.round(P), annualReturn: 0, invested, futureValue: invested, gains: 0 };
  }

  const r = rate / 12 / 100;
  const futureValue = Math.round(P * ((Math.pow(1 + r, n) - 1) / r) * (1 + r));
  const gains = Math.max(0, futureValue - invested);

  return {
    years: yrs,
    monthly: Math.round(P),
    annualReturn: rate,
    invested,
    futureValue,
    gains,
  };
}

/**
 * Compute standard 1, 3, 5, and 10-year SIP projection table.
 * @param {{ monthly: number, annualReturn: number }} params
 */
export function sipProjectionTable({ monthly, annualReturn }) {
  return [1, 3, 5, 10].map((years) => sipProjection({ monthly, annualReturn, years }));
}

/**
 * Emergency fund target = 6 x monthly needs.
 *
 * @param {{ monthlyNeeds: number, saved: number }} params
 */
export function emergencyFund({ monthlyNeeds, saved }) {
  const needs = Math.max(0, Math.round(Number(monthlyNeeds) || 0));
  const currentSaved = Math.max(0, Math.round(Number(saved) || 0));
  const target = needs * 6;
  const shortfall = Math.max(0, target - currentSaved);
  const monthsCovered = needs > 0 ? Number((currentSaved / needs).toFixed(1)) : 0;
  const progressPct = target > 0 ? Math.min(100, Number(((currentSaved / target) * 100).toFixed(1))) : 100;

  return {
    monthlyNeeds: needs,
    target,
    saved: currentSaved,
    shortfall,
    monthsCovered,
    progressPct,
    isMet: currentSaved >= target && target > 0,
  };
}
