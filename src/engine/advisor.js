/**
 * Pure Deterministic Financial Status & Money Advice Engine (ESM, zero React).
 * Evaluates a profile's financial health, recommends exact rupee amounts to Spend vs. Save,
 * and maps the investable monthly budget to concrete options from the profile's
 * investment research database (Student / Newly Married / Family).
 *
 * All rupee arithmetic lives here — never in the AI layer.
 * Educational only — not SEBI-registered investment advice.
 */

import {
  allocate,
  safeToSpend,
  emergencyFund,
  sipProjection,
  formatINR,
} from './finance.js';
import { getInvestmentDatabaseForProfile } from '../data/investmentDatabase.js';

const PROFILE_BENCHMARKS = {
  student: {
    targetSavePct: 25,
    idealRatios: { needs: 0.45, wants: 0.25, invest: 0.30 },
    label: 'Student',
  },
  newly_married: {
    targetSavePct: 30,
    idealRatios: { needs: 0.45, wants: 0.20, invest: 0.35 },
    label: 'Newly Married',
  },
  family: {
    targetSavePct: 30,
    idealRatios: { needs: 0.50, wants: 0.15, invest: 0.35 },
    label: 'Family',
  },
};

/**
 * Helper to look up an option by ID in the active profile's database.
 */
function findDbOption(db, id, fallback) {
  const all = [...(db.options || []), ...(db.childProducts || [])];
  const found = all.find((x) => x.id === id);
  if (!found) return fallback;
  return {
    dbId: found.id,
    name: found.name,
    category: found.productType || fallback.category,
    publishedRate: found.publishedRate ?? null,
    returnFact: found.returnFact || fallback.returnFact,
    minEntry: found.minEntry || fallback.minEntry,
    tenure: found.lockIn || found.tenure || fallback.tenure,
  };
}

/**
 * Distribute an exact rupee total across weighted items so their amounts sum strictly to total.
 */
function distributeRupees(total, weightedItems) {
  const cleanTotal = Math.max(0, Math.round(total));
  const active = weightedItems.filter((item) => item.weight > 0);
  if (cleanTotal === 0 || active.length === 0) {
    return active.map((item) => ({ ...item, monthlyAmount: 0, sharePct: 0 }));
  }

  const weightSum = active.reduce((s, item) => s + item.weight, 0);
  let assigned = 0;

  return active.map((item, idx) => {
    const isLast = idx === active.length - 1;
    const rawAmt = isLast
      ? cleanTotal - assigned
      : Math.round((cleanTotal * item.weight) / weightSum);
    const monthlyAmount = Math.max(0, rawAmt);
    assigned += monthlyAmount;
    const sharePct = Math.round((monthlyAmount / cleanTotal) * 100);
    return {
      ...item,
      monthlyAmount,
      sharePct,
    };
  });
}

/**
 * Build a complete, deterministic Financial Status + Save/Spend + Where-to-Invest plan.
 *
 * @param {object} persona
 */
export function buildFinancialPlan(persona) {
  const profileId =
    persona?.id === 'newly_married' || persona?.id === 'family' ? persona.id : 'student';
  const benchmark = PROFILE_BENCHMARKS[profileId];
  const riskProfile =
    persona?.riskProfile === 'Conservative' || persona?.riskProfile === 'Growth'
      ? persona.riskProfile
      : 'Balanced';

  const alloc = allocate(persona.income, persona);
  const daysLeft = Math.max(1, Number(persona?.daysLeftInMonth) || 15);
  const wantsSpent = Math.max(0, Number(persona?.spentSoFar?.wants) || 0);
  const needsSpent = Math.max(0, Number(persona?.spentSoFar?.needs) || 0);
  const dailySafeToday = safeToSpend({
    wantsBudget: alloc.wants,
    wantsSpent,
    daysLeft,
  });
  const remainingWants = Math.max(0, alloc.wants - wantsSpent);
  const weeklySafeToday = Math.min(remainingWants, dailySafeToday * 7);
  const wantsUsedPct =
    alloc.wants > 0 ? Number(((wantsSpent / alloc.wants) * 100).toFixed(1)) : 100;

  const ef = emergencyFund({
    monthlyNeeds: alloc.needs,
    saved: persona?.emergencyFundSaved ?? 0,
  });

  const fixedBillsTotal = Array.isArray(persona?.fixedExpenses)
    ? persona.fixedExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    : 0;

  const totalSpendMonthly = alloc.needs + alloc.wants;
  const totalSaveMonthly = alloc.sinking + alloc.invest;
  const savingsRatePct =
    alloc.totalIncome > 0
      ? Number(((totalSaveMonthly / alloc.totalIncome) * 100).toFixed(1))
      : 0;
  const spendRatePct =
    alloc.totalIncome > 0
      ? Number(((totalSpendMonthly / alloc.totalIncome) * 100).toFixed(1))
      : 0;

  // -------------------------------------------------------------------------
  // 1. FINANCIAL STATUS SCORE (0 - 100) & 5 HEALTH CHECKS
  // -------------------------------------------------------------------------

  // Pillar 1: Savings & Investing Rate (20 pts)
  const saveScore = Math.min(20, Math.round((savingsRatePct / benchmark.targetSavePct) * 20));
  const saveStatus =
    savingsRatePct >= benchmark.targetSavePct
      ? 'good'
      : savingsRatePct >= benchmark.targetSavePct - 8
      ? 'caution'
      : 'alert';

  // Pillar 2: Emergency Fund (20 pts)
  const efScore = Math.min(20, Math.round((ef.monthsCovered / 6) * 20));
  const efStatus = ef.monthsCovered >= 6 ? 'good' : ef.monthsCovered >= 3 ? 'caution' : 'alert';

  // Pillar 3: Fun & Wants Spending Control (20 pts)
  let wantsScore = 20;
  let wantsStatus = 'good';
  if (wantsUsedPct >= 100) {
    wantsScore = 4;
    wantsStatus = 'alert';
  } else if (wantsUsedPct >= 80) {
    wantsScore = 11;
    wantsStatus = 'caution';
  } else if (wantsUsedPct >= 65) {
    wantsScore = 16;
    wantsStatus = 'good';
  }

  // Pillar 4: Fixed Monthly Bills vs Needs Budget (20 pts)
  const fixedRatio = alloc.needs > 0 ? fixedBillsTotal / alloc.needs : 1;
  let fixedScore = 20;
  let fixedStatus = 'good';
  if (fixedBillsTotal > alloc.needs) {
    fixedScore = 6;
    fixedStatus = 'alert';
  } else if (fixedRatio > 0.85) {
    fixedScore = 14;
    fixedStatus = 'caution';
  }

  // Pillar 5: Yearly Big Bills Readiness (20 pts)
  const goalsScore = alloc.feasible ? 20 : 8;
  const goalsStatus = alloc.feasible ? 'good' : 'alert';

  const healthScore = Math.min(
    100,
    Math.max(0, saveScore + efScore + wantsScore + fixedScore + goalsScore)
  );
  const healthLabel =
    healthScore >= 75 ? 'Healthy' : healthScore >= 50 ? 'Needs Attention' : 'Action Needed';
  const healthTone = healthScore >= 75 ? 'good' : healthScore >= 50 ? 'caution' : 'alert';

  const checks = [
    {
      id: 'savings_rate',
      label: 'Monthly Saving & Investing',
      status: saveStatus,
      metric: `${savingsRatePct}% (${formatINR(totalSaveMonthly)}/mo)`,
      target: `Target: ${benchmark.targetSavePct}%+`,
      advice:
        saveStatus === 'good'
          ? `Great job — you set aside ${formatINR(totalSaveMonthly)} every month for yearly goals and investing.`
          : `Try raising total savings by ${formatINR(
              Math.max(
                500,
                Math.round((alloc.totalIncome * benchmark.targetSavePct) / 100) - totalSaveMonthly
              )
            )}/mo to reach the ${benchmark.targetSavePct}% goal.`,
    },
    {
      id: 'emergency_fund',
      label: 'Emergency Backup Cash',
      status: efStatus,
      metric: `${ef.monthsCovered} / 6 months (${formatINR(ef.saved)})`,
      target: `Target: ${formatINR(ef.target)}`,
      advice: ef.isMet
        ? 'Your 6-month emergency backup is complete. You can put 100% of your invest budget into long-term goals.'
        : `You still need ${formatINR(ef.shortfall)} more for a full 6-month safety net. Build this in a Liquid Fund or safe bank deposit first.`,
    },
    {
      id: 'wants_discipline',
      label: 'Fun & Wants Control',
      status: wantsStatus,
      metric: `${wantsUsedPct}% used (${formatINR(wantsSpent)} of ${formatINR(alloc.wants)})`,
      target: `Safe today: ${formatINR(dailySafeToday)}/day`,
      advice:
        wantsStatus === 'alert'
          ? `Your Fun & Wants budget is finished for this month. Pause non-essential spending for the next ${daysLeft} days.`
          : wantsStatus === 'caution'
          ? `You have used ${wantsUsedPct}% of your fun budget. Keep spending under ${formatINR(dailySafeToday)}/day for the next ${daysLeft} days.`
          : `Your fun spending is on track. You can safely spend up to ${formatINR(dailySafeToday)}/day.`,
    },
    {
      id: 'fixed_bills',
      label: 'Fixed Monthly Bills Load',
      status: fixedStatus,
      metric: `${formatINR(fixedBillsTotal)} of ${formatINR(alloc.needs)} Needs`,
      target: `Keep under ${formatINR(alloc.needs)}`,
      advice:
        fixedStatus === 'alert'
          ? `Fixed bills exceed your Needs budget by ${formatINR(fixedBillsTotal - alloc.needs)}/mo. Increase Needs % or trim a recurring bill.`
          : fixedStatus === 'caution'
          ? `Fixed bills take ${Math.round(fixedRatio * 100)}% of your Needs budget, leaving ${formatINR(
              Math.max(0, alloc.needs - fixedBillsTotal)
            )} for daily groceries and transport.`
          : `Fixed bills fit comfortably inside your Needs budget with ${formatINR(
              Math.max(0, alloc.needs - fixedBillsTotal)
            )} left for groceries and daily essentials.`,
    },
    {
      id: 'yearly_goals',
      label: 'Yearly Big Bills Plan',
      status: goalsStatus,
      metric: `${formatINR(alloc.sinking)}/mo (${alloc.sinkingShare}% of income)`,
      target: 'Keep under 35% of income',
      advice: alloc.feasible
        ? `Setting aside ${formatINR(alloc.sinking)}/mo keeps your ${formatINR(alloc.yearlyGoalsTotal)} yearly bills stress-free.`
        : `Yearly bills take ${alloc.sinkingShare}% of your income. Stretch big goals over ${alloc.suggestedStretchMonths} months so daily life stays comfortable.`,
    },
  ];

  // Build plain-English executive summary
  const weakAreas = checks.filter((c) => c.status !== 'good').map((c) => c.label.toLowerCase());
  const headline =
    healthTone === 'good'
      ? `Your ${benchmark.label} finances look solid (${healthScore}/100).`
      : healthTone === 'caution'
      ? `Your ${benchmark.label} budget is steady (${healthScore}/100), with a few things to tighten.`
      : `Your ${benchmark.label} budget needs quick fixes (${healthScore}/100).`;

  const summary =
    weakAreas.length === 0
      ? `You save ${savingsRatePct}% of income (${formatINR(totalSaveMonthly)}/mo), cover 6+ months of emergencies, and keep spending under control.`
      : `You currently save ${savingsRatePct}% (${formatINR(totalSaveMonthly)}/mo) and can spend ${formatINR(
          dailySafeToday
        )}/day safely. Focus next on: ${weakAreas.slice(0, 2).join(' and ')}.`;

  // -------------------------------------------------------------------------
  // 2. HOW MUCH TO SAVE & HOW MUCH TO SPEND GUIDE
  // -------------------------------------------------------------------------

  // Recommend an emergency top-up slice inside the monthly invest budget if emergency fund < 6 months
  let emergencyTopUp = 0;
  if (ef.shortfall > 0 && alloc.invest > 0) {
    const efShare = ef.monthsCovered < 2 ? 0.5 : ef.monthsCovered < 4 ? 0.35 : 0.25;
    emergencyTopUp = Math.min(ef.shortfall, Math.round(alloc.invest * efShare));
  }
  const longTermInvest = Math.max(0, alloc.invest - emergencyTopUp);
  const monthsToFullEmergency =
    ef.shortfall <= 0
      ? 0
      : emergencyTopUp > 0
      ? Math.ceil(ef.shortfall / emergencyTopUp)
      : null;

  // Compute an ideal recommended split that respects actual fixed bills
  const remainderAfterSinking = Math.max(1, alloc.totalIncome - alloc.sinking);
  const minNeedsRatioForFixed = Math.min(
    0.72,
    Math.ceil(((fixedBillsTotal * 1.1) / remainderAfterSinking) * 20) / 20
  );
  const baseIdeal = benchmark.idealRatios;
  let recNeeds = Math.max(baseIdeal.needs, minNeedsRatioForFixed);
  let recWants = baseIdeal.wants;
  let recInvest = Number((1 - recNeeds - recWants).toFixed(2));
  if (recInvest < 0.15) {
    recInvest = 0.15;
    recWants = Math.max(0.1, Number((1 - recNeeds - recInvest).toFixed(2)));
    recNeeds = Number((1 - recWants - recInvest).toFixed(2));
  }

  const recommendedRatios = {
    needs: Number(recNeeds.toFixed(2)),
    wants: Number(recWants.toFixed(2)),
    invest: Number((1 - Number(recNeeds.toFixed(2)) - Number(recWants.toFixed(2))).toFixed(2)),
  };
  const suggestedAlloc = allocate(persona.income, { ...persona, ratios: recommendedRatios });

  const currentRatiosDiff =
    Math.abs((persona?.ratios?.needs || 0) - recommendedRatios.needs) +
    Math.abs((persona?.ratios?.wants || 0) - recommendedRatios.wants) +
    Math.abs((persona?.ratios?.invest || 0) - recommendedRatios.invest);

  const saveSpendGuide = {
    income: alloc.totalIncome,
    // Current live budget breakdown (sums strictly to income)
    spend: {
      totalMonthly: totalSpendMonthly,
      pctOfIncome: spendRatePct,
      needsMonthly: alloc.needs,
      wantsMonthly: alloc.wants,
      needsSpentSoFar: needsSpent,
      wantsSpentSoFar: wantsSpent,
      remainingWants,
      dailySafeToday,
      weeklySafeToday,
      idealDailyWants: Math.round(alloc.wants / 30),
    },
    save: {
      totalMonthly: totalSaveMonthly,
      pctOfIncome: savingsRatePct,
      yearlyBillsMonthly: alloc.sinking,
      emergencyTopUpMonthly: emergencyTopUp,
      longTermInvestMonthly: longTermInvest,
      totalInvestBudget: alloc.invest,
      monthsToFullEmergency,
    },
    recommended: {
      ratios: recommendedRatios,
      alloc: suggestedAlloc,
      totalSpendMonthly: suggestedAlloc.needs + suggestedAlloc.wants,
      totalSaveMonthly: suggestedAlloc.sinking + suggestedAlloc.invest,
      savePct:
        alloc.totalIncome > 0
          ? Number(
              (((suggestedAlloc.sinking + suggestedAlloc.invest) / alloc.totalIncome) * 100).toFixed(
                1
              )
            )
          : 0,
      canApply: currentRatiosDiff >= 0.06,
    },
  };

  // -------------------------------------------------------------------------
  // 3. WHERE TO INVEST & HOW MUCH TO INVEST (Profile-Specific Database Plan)
  // -------------------------------------------------------------------------

  const db = getInvestmentDatabaseForProfile(profileId);
  const childrenCount = Array.isArray(persona?.children) ? persona.children.length : 0;
  const childNames = Array.isArray(persona?.children)
    ? persona.children.map((c) => c.name).filter(Boolean).join(' & ')
    : '';

  const candidatePlan = [];

  // Risk weights for growth vs safety inside longTermInvest
  const riskEquityWeight =
    riskProfile === 'Conservative' ? 0.25 : riskProfile === 'Growth' ? 0.65 : 0.45;
  const riskSafeWeight = Number((1 - riskEquityWeight).toFixed(2));

  if (profileId === 'student') {
    if (emergencyTopUp > 0) {
      const liq = findDbOption(db, 'INV026', {
        dbId: 'INV026',
        name: 'Liquid Fund',
        category: 'Debt mutual fund category',
        publishedRate: null,
        returnFact: 'Market-linked; low volatility',
        minEntry: '₹500/mo',
        tenure: 'Open-ended',
      });
      candidatePlan.push({
        ...liq,
        purpose: 'Emergency Backup',
        weight: emergencyTopUp,
        assumedRate: 6.5,
        why: `Builds your 6-month student safety net (${formatINR(ef.shortfall)} left) with quick withdrawal if needed.`,
      });
    }

    if (longTermInvest > 0) {
      const rd = findDbOption(db, 'INV002', {
        dbId: 'INV002',
        name: 'Post Office Recurring Deposit (5-year RD)',
        category: 'Government small savings',
        publishedRate: 6.7,
        returnFact: '6.7% p.a.',
        minEntry: '₹100/month',
        tenure: '5 years',
      });
      const ppf = findDbOption(db, 'INV008', {
        dbId: 'INV008',
        name: 'Public Provident Fund (PPF)',
        category: 'Government small savings',
        publishedRate: 7.1,
        returnFact: '7.1% p.a.',
        minEntry: '₹500/year',
        tenure: '15 years',
      });
      const nifty = findDbOption(db, 'INV048', {
        dbId: 'INV048',
        name: 'Nifty 50 Index Fund',
        category: 'Index mutual fund category',
        publishedRate: null,
        returnFact: 'Market-linked; tracks India top 50 companies',
        minEntry: '₹500/month SIP',
        tenure: 'Long-term (5+ years)',
      });

      candidatePlan.push({
        ...rd,
        purpose: 'Safe Fixed Saving (Laptop / College Goal)',
        weight: Math.round(longTermInvest * riskSafeWeight * 0.65),
        assumedRate: rd.publishedRate || 6.7,
        why: 'Government-backed fixed rate (6.7% p.a.) starting from just ₹100/month — ideal for steady student savings.',
      });
      candidatePlan.push({
        ...ppf,
        purpose: 'Long-Term Tax-Free Base',
        weight: Math.round(longTermInvest * riskSafeWeight * 0.35),
        assumedRate: ppf.publishedRate || 7.1,
        why: 'Starting a PPF early (7.1% p.a., ₹500/yr min) starts your 15-year compounding clock while in college.',
      });
      candidatePlan.push({
        ...nifty,
        purpose: 'Long-Term Growth Micro-SIP',
        weight: Math.round(longTermInvest * riskEquityWeight),
        assumedRate: 12,
        why: `Simple low-cost market SIP matched to your ${riskProfile} comfort level for 5–10+ year wealth growth.`,
      });
    }
  } else if (profileId === 'newly_married') {
    if (emergencyTopUp > 0) {
      const liq = findDbOption(db, 'CP027', {
        dbId: 'CP027',
        name: 'Liquid Fund',
        category: 'Debt mutual fund',
        publishedRate: null,
        returnFact: 'Market-linked; quick redemption',
        minEntry: '₹500/mo',
        tenure: 'Open-ended',
      });
      candidatePlan.push({
        ...liq,
        purpose: 'Joint Emergency Fund',
        weight: emergencyTopUp,
        assumedRate: 6.5,
        why: `Builds your 6-month couple backup (${formatINR(ef.shortfall)} left). Can be held jointly (Either or Survivor).`,
      });
    }

    if (longTermInvest > 0) {
      const ppf = findDbOption(db, 'CP008', {
        dbId: 'CP008',
        name: 'Public Provident Fund (PPF)',
        category: 'Government small savings',
        publishedRate: 7.1,
        returnFact: '7.1% p.a.',
        minEntry: '₹500/year',
        tenure: '15 years',
      });
      const elss = findDbOption(db, 'CP025', {
        dbId: 'CP025',
        name: 'ELSS Tax Saver Fund',
        category: 'Equity mutual fund',
        publishedRate: null,
        returnFact: 'Market-linked; 3-year lock-in',
        minEntry: '₹500/month SIP',
        tenure: '3-year lock-in',
      });
      const nifty = findDbOption(db, 'CP049', {
        dbId: 'CP049',
        name: 'Nifty 50 Index Mutual Fund',
        category: 'Index mutual fund',
        publishedRate: null,
        returnFact: 'Market-linked',
        minEntry: '₹500/month SIP',
        tenure: 'Long-term',
      });
      const rd = findDbOption(db, 'CP002', {
        dbId: 'CP002',
        name: 'Post Office Recurring Deposit (5-year RD)',
        category: 'Government small savings',
        publishedRate: 6.7,
        returnFact: '6.7% p.a.',
        minEntry: '₹100/month',
        tenure: '5 years',
      });

      candidatePlan.push({
        ...ppf,
        purpose: 'Safe 80C Base (Separate Spouse Accounts)',
        weight: Math.round(longTermInvest * riskSafeWeight * 0.6),
        assumedRate: ppf.publishedRate || 7.1,
        why: '7.1% government-backed rate. Remember: no joint PPF, so each spouse opens an individual account.',
      });
      candidatePlan.push({
        ...rd,
        purpose: 'Medium-Term Joint Goal (Home / Car Deposit)',
        weight: Math.round(longTermInvest * riskSafeWeight * 0.4),
        assumedRate: rd.publishedRate || 6.7,
        why: 'Joint fixed-return savings (6.7% p.a.) for 3–5 year couple goals without stock market ups and downs.',
      });
      candidatePlan.push({
        ...elss,
        purpose: 'Tax-Saving Growth SIP (80C)',
        weight: Math.round(longTermInvest * riskEquityWeight * 0.4),
        assumedRate: 12,
        why: 'Shortest 3-year lock-in among Section 80C options while aiming for long-term equity growth.',
      });
      candidatePlan.push({
        ...nifty,
        purpose: 'Joint Long-Term Wealth SIP',
        weight: Math.round(longTermInvest * riskEquityWeight * 0.6),
        assumedRate: 12,
        why: `Core diversified Nifty 50 SIP sized for your ${riskProfile} comfort level (50/50 split between partners works cleanly).`,
      });
    }
  } else {
    // FAMILY PROFILE (with child-aware allocations!)
    if (emergencyTopUp > 0) {
      const liq = findDbOption(db, 'INV026', {
        dbId: 'INV026',
        name: 'Liquid Fund',
        category: 'Debt mutual fund category',
        publishedRate: null,
        returnFact: 'Market-linked; quick access',
        minEntry: '₹500/mo',
        tenure: 'Open-ended',
      });
      candidatePlan.push({
        ...liq,
        purpose: 'Family Emergency Backup',
        weight: emergencyTopUp,
        assumedRate: 6.5,
        why: `Protects your family with 6 months of expenses (${formatINR(ef.shortfall)} remaining to reach target).`,
      });
    }

    if (longTermInvest > 0) {
      const ppf = findDbOption(db, 'INV008', {
        dbId: 'INV008',
        name: 'Public Provident Fund (PPF)',
        category: 'Government small savings',
        publishedRate: 7.1,
        returnFact: '7.1% p.a.',
        minEntry: '₹500/year',
        tenure: '15 years',
      });
      const ssa = findDbOption(db, 'INV009', {
        dbId: 'INV009',
        name: 'Sukanya Samriddhi Account (SSA)',
        category: 'Government small savings',
        publishedRate: 8.2,
        returnFact: '8.2% p.a.',
        minEntry: '₹250/year',
        tenure: '21 years',
      });
      const childFund = findDbOption(db, 'INV076', {
        dbId: 'INV076',
        name: "Children's Fund (education / future goals)",
        category: "Children's mutual fund category",
        publishedRate: null,
        returnFact: 'Market-linked; 5-yr or age-18 lock-in',
        minEntry: '₹500/month SIP',
        tenure: '5 years or age 18',
      });
      const npsVatsalya = findDbOption(db, 'INV075', {
        dbId: 'INV075',
        name: 'NPS Vatsalya',
        category: 'Pension account',
        publishedRate: null,
        returnFact: 'Market-linked; guardian-operated minor account',
        minEntry: '₹250/year',
        tenure: 'Until age 18',
      });
      const nifty = findDbOption(db, 'INV048', {
        dbId: 'INV048',
        name: 'Nifty 50 Index Fund',
        category: 'Index mutual fund category',
        publishedRate: null,
        returnFact: 'Market-linked',
        minEntry: '₹500/month SIP',
        tenure: 'Long-term',
      });

      const hasKids = childrenCount > 0;
      const kidsLabel = childNames ? `for ${childNames}` : 'for your children';

      if (hasKids) {
        candidatePlan.push({
          ...ssa,
          purpose: 'Child Safe Govt Scheme (SSA / Minor PPF)',
          weight: Math.round(longTermInvest * riskSafeWeight * 0.55),
          assumedRate: ssa.publishedRate || 8.2,
          why: `Highest govt small-savings rate (8.2% for eligible girl child under 10, max 2 girls); if not eligible, put this amount in PPF (7.1%, ₹1.5L guardian cap).`,
        });
        candidatePlan.push({
          ...ppf,
          purpose: 'Parent Retirement & Safety Base',
          weight: Math.round(longTermInvest * riskSafeWeight * 0.45),
          assumedRate: ppf.publishedRate || 7.1,
          why: 'Safe 7.1% tax-free core for parents. Note: parent own + minor PPF share one ₹1.5L yearly cap.',
        });
        candidatePlan.push({
          ...childFund,
          purpose: `Child Higher-Education SIP (${childrenCount} ${childrenCount === 1 ? 'child' : 'children'})`,
          weight: Math.round(longTermInvest * riskEquityWeight * 0.45),
          assumedRate: 11,
          why: `Dedicated college-fund SIP ${kidsLabel} with built-in 5-year / age-18 lock-in discipline (Section 64 tax rules apply).`,
        });
        candidatePlan.push({
          ...npsVatsalya,
          purpose: 'Minor Long-Term Wealth (NPS Vatsalya)',
          weight: Math.round(longTermInvest * riskEquityWeight * 0.2),
          assumedRate: 10,
          why: `Starts a low-entry (₹250/yr min) per-child account ${kidsLabel} that transitions at age 18.`,
        });
        candidatePlan.push({
          ...nifty,
          purpose: 'Family Long-Term Wealth SIP',
          weight: Math.round(longTermInvest * riskEquityWeight * 0.35),
          assumedRate: 12,
          why: `Diversified parent wealth builder matched to your ${riskProfile} comfort level.`,
        });
      } else {
        candidatePlan.push({
          ...ppf,
          purpose: 'Safe Tax-Free Core',
          weight: Math.round(longTermInvest * riskSafeWeight),
          assumedRate: ppf.publishedRate || 7.1,
          why: 'Stable 7.1% government-backed compounding for long-term family security.',
        });
        candidatePlan.push({
          ...nifty,
          purpose: 'Long-Term Family Wealth SIP',
          weight: Math.round(longTermInvest * riskEquityWeight),
          assumedRate: 12,
          why: `Low-cost Nifty 50 Index SIP aligned with your ${riskProfile} comfort level.`,
        });
      }
    }
  }

  const distributedItems = distributeRupees(alloc.invest, candidatePlan).map((item) => {
    const p5 = sipProjection({
      monthly: item.monthlyAmount,
      annualReturn: item.assumedRate,
      years: 5,
    });
    const p10 = sipProjection({
      monthly: item.monthlyAmount,
      annualReturn: item.assumedRate,
      years: 10,
    });
    return {
      dbId: item.dbId,
      name: item.name,
      category: item.category,
      purpose: item.purpose,
      monthlyAmount: item.monthlyAmount,
      sharePct: item.sharePct,
      publishedRate: item.publishedRate,
      assumedRate: item.assumedRate,
      returnFact: item.returnFact,
      minEntry: item.minEntry,
      tenure: item.tenure,
      projected5Y: p5.futureValue,
      projected10Y: p10.futureValue,
      why: item.why,
    };
  });

  const totalProjected5Y = distributedItems.reduce((s, x) => s + x.projected5Y, 0);
  const totalProjected10Y = distributedItems.reduce((s, x) => s + x.projected10Y, 0);

  const sinkingParking = {
    monthlyAmount: alloc.sinking,
    where:
      alloc.sinking > 0
        ? 'Liquid Fund or Bank/Post Office RD (6.7%)'
        : 'No yearly goals set yet',
    why:
      alloc.sinking > 0
        ? `Keep your ${formatINR(alloc.sinking)}/mo yearly-bill savings out of stocks so full cash is ready when fees, festivals, or insurance arrive.`
        : 'Add upcoming yearly bills in the Yearly Bills tab to start setting aside monthly cash automatically.',
  };

  // -------------------------------------------------------------------------
  // 4. TOP PRIORITY ACTION STEPS (3-4 simple everyday English next steps)
  // -------------------------------------------------------------------------
  const actionSteps = [];

  if (wantsStatus === 'alert') {
    actionSteps.push(
      `Stop extra shopping and outings for the remaining ${daysLeft} days — your Fun & Wants budget (${formatINR(alloc.wants)}) is already 100% used.`
    );
  } else if (wantsStatus === 'caution') {
    actionSteps.push(
      `Cap daily fun spending at ${formatINR(dailySafeToday)}/day (${formatINR(weeklySafeToday)}/week) for the next ${daysLeft} days so you don't cross ${formatINR(alloc.wants)}.`
    );
  } else {
    actionSteps.push(
      `Stick to your safe daily spending limit of ${formatINR(dailySafeToday)}/day and keep total monthly spending under ${formatINR(totalSpendMonthly)}.`
    );
  }

  if (fixedStatus === 'alert') {
    actionSteps.push(
      `Your fixed monthly bills (${formatINR(fixedBillsTotal)}) are ${formatINR(
        fixedBillsTotal - alloc.needs
      )} above your Needs budget — trim a bill or apply the suggested split below.`
    );
  }

  if (!ef.isMet && emergencyTopUp > 0) {
    actionSteps.push(
      `Auto-transfer ${formatINR(emergencyTopUp)}/mo into a Liquid Fund until your 6-month emergency cash reaches ${formatINR(ef.target)} (~${monthsToFullEmergency} months).`
    );
  } else if (ef.isMet) {
    actionSteps.push(
      `Your 6-month emergency backup (${formatINR(ef.saved)}) is full — channel all ${formatINR(alloc.invest)}/mo into wealth and long-term goals.`
    );
  }

  if (alloc.sinking > 0) {
    actionSteps.push(
      `Move ${formatINR(alloc.sinking)}/mo on salary/allowance day into a separate RD or Liquid Fund for your ${formatINR(alloc.yearlyGoalsTotal)} yearly bills.`
    );
  }

  if (longTermInvest > 0 && distributedItems.length > 0) {
    const topLongTerm = distributedItems.find((x) => x.purpose !== 'Emergency Backup' && x.purpose !== 'Joint Emergency Fund' && x.purpose !== 'Family Emergency Backup') || distributedItems[0];
    actionSteps.push(
      `Start automating ${formatINR(longTermInvest)}/mo across the ${distributedItems.length} suggested options below (starting with ${topLongTerm.name} at ${formatINR(topLongTerm.monthlyAmount)}/mo).`
    );
  }

  return {
    profileId,
    profileLabel: benchmark.label,
    riskProfile,
    health: {
      score: healthScore,
      label: healthLabel,
      tone: healthTone,
      headline,
      summary,
      checks,
    },
    saveSpendGuide,
    investmentPlan: {
      totalMonthlyInvest: alloc.invest,
      items: distributedItems,
      totalProjected5Y,
      totalProjected10Y,
      sinkingParking,
    },
    actionSteps: actionSteps.slice(0, 4),
  };
}
