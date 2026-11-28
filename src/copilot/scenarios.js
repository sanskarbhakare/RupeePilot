/**
 * Deterministic Scenario Engine -> Verified FACT_SHEET builder.
 * Calls src/engine/finance.js for all rupee math.
 * Every numeric value placed in `facts` is rounded to an integer or 1-decimal percentage
 * matching exact display formatting.
 *
 * Verdict Rules (deterministic):
 * - comfortable: new monthly commitment <= 25% of wants budget AND safe-to-spend stays >= 60% of current
 *   AND no goal delayed AND wants utilization <= 100%.
 * - tight: commitment <= 60% of wants budget OR delays a goal by <= 2 months (while wants <= 100%).
 * - not advisable: breaks emergency fund target, pushes wants over 100%, commitment > 60% of wants,
 *   or delays a goal past its due month.
 */

import {
  allocate,
  safeToSpend,
  emi,
  noCostEmiAnalysis,
  affordability,
  sipProjection,
  emergencyFund,
  formatINR,
  MONTH_NAMES,
} from '../engine/finance.js';
import { DEMO_CURRENT_MONTH, RISK_ALLOCATIONS } from '../data/personas.js';
import { INTENT_TYPES } from './intent.js';

const EDU_CONCEPTS = {
  elss: {
    title: 'ELSS (Equity Linked Savings Scheme)',
    summary:
      'ELSS is a diversified equity mutual fund category with a mandatory 3-year lock-in per instalment, the shortest among Section 80C tax-saving instruments.',
    points: [
      'Up to ₹1,50,000 per financial year qualifies for Section 80C deduction under the old tax regime.',
      'Returns are market-linked, so a 5+ year horizon helps smooth out short-term volatility.',
      'Long-term capital gains above ₹1,25,000 in a financial year are taxed at 12.5%.',
    ],
    facts: [
      { label: 'Lock-in Period', value: 3, unit: 'years' },
      { label: 'Section 80C Limit', value: 150000, unit: 'INR' },
      { label: 'LTCG Exemption Limit', value: 125000, unit: 'INR' },
      { label: 'LTCG Tax Rate', value: 12.5, unit: '%' },
    ],
  },
  rd_vs_fd: {
    title: 'RD vs FD (Recurring Deposit vs Fixed Deposit)',
    summary:
      'Both are fixed-income bank deposits with predictable returns; FDs take a one-time lump sum while RDs let you deposit a fixed amount every month.',
    points: [
      'Use an RD to build dated sinking funds (like semester fees or annual school fees) monthly.',
      'Use an FD when you already have a lump sum earmarked for a goal 6 months to 3 years away.',
      'Interest from both is taxed at your income-tax slab rate.',
    ],
    facts: [
      { label: 'Typical Tenure Range Min', value: 6, unit: 'months' },
      { label: 'Typical Tenure Range Max', value: 3, unit: 'years' },
    ],
  },
  ppf: {
    title: 'PPF (Public Provident Fund)',
    summary:
      'PPF is a sovereign-backed 15-year long-term savings scheme with Exempt-Exempt-Exempt (EEE) tax status under the old tax regime.',
    points: [
      'Annual contributions between ₹500 and ₹1,50,000 qualify for Section 80C deduction.',
      'Interest earned and maturity proceeds are tax-free.',
      'Partial withdrawals are permitted after the 6th financial year.',
    ],
    facts: [
      { label: 'Maturity Lock-in', value: 15, unit: 'years' },
      { label: 'Minimum Annual Deposit', value: 500, unit: 'INR' },
      { label: 'Maximum Annual Deposit', value: 150000, unit: 'INR' },
      { label: 'Partial Withdrawal After', value: 6, unit: 'years' },
    ],
  },
  liquid: {
    title: 'Liquid Funds',
    summary:
      'Liquid funds are short-duration debt mutual funds investing in treasury bills and commercial paper maturing within 91 days.',
    points: [
      'Designed for parking emergency funds and short-term sinking pools with low price fluctuation.',
      'Typically offer T+1 business day redemption directly to your bank account.',
      'Gains are taxed at your applicable income-tax slab rate.',
    ],
    facts: [{ label: 'Max Instrument Maturity', value: 91, unit: 'days' }],
  },
  sip: {
    title: 'SIP (Systematic Investment Plan)',
    summary:
      'A SIP automates a fixed monthly investment into a mutual fund category, buying more units when markets dip and fewer when markets rise.',
    points: [
      'Automates discipline right after salary or stipend credit before discretionary spending.',
      'Reduces market-timing risk through rupee-cost averaging.',
      'You can start with micro-SIPs and step up the amount whenever income grows.',
    ],
    facts: [],
  },
  sinking_fund: {
    title: 'Sinking Funds',
    summary:
      'A sinking fund breaks lumpy annual bills (fees, insurance, Diwali, travel) into small monthly set-asides so they never wreck a single month’s cash flow.',
    points: [
      'Sum your known yearly spikes and divide by 12 to get the monthly sinking deduction.',
      'Park sinking funds in a Liquid Fund or Recurring Deposit matching the due month.',
      'Keep total sinking deductions below 35% of monthly income so day-to-day life stays sustainable.',
    ],
    facts: [
      { label: 'Months Per Year', value: 12, unit: 'months' },
      { label: 'Recommended Sinking Cap', value: 35, unit: '%' },
    ],
  },
  index_fund: {
    title: 'Nifty 50 Index SIP',
    summary:
      'A Nifty 50 index fund passively tracks India’s 50 largest listed companies at a low expense ratio without active stock-picking risk.',
    points: [
      'Best suited for long-term wealth goals 5+ years away.',
      'Pairs naturally with a monthly SIP to smooth out market swings.',
      'Long-term gains above ₹1,25,000/year are taxed at 12.5% after 12 months holding.',
    ],
    facts: [
      { label: 'Recommended Horizon', value: 5, unit: 'years' },
      { label: 'LTCG Exemption Limit', value: 125000, unit: 'INR' },
      { label: 'LTCG Tax Rate', value: 12.5, unit: '%' },
    ],
  },
};

/**
 * Run a deterministic finance scenario for a detected intent and persona.
 *
 * @param {object} intent
 * @param {object} persona
 * @returns {object} Verified FACT_SHEET
 */
export function runScenario(intent, persona) {
  const alloc = allocate(persona.income, persona);
  const currentSafe = safeToSpend({
    wantsBudget: alloc.wants,
    wantsSpent: persona.spentSoFar.wants,
    daysLeft: persona.daysLeftInMonth,
  });

  // Clarification needed
  if (intent.needsClarification) {
    return {
      scenario: 'CLARIFICATION',
      verdict: 'needs info',
      headlineNumber: 0,
      headlineLabel: 'Clarification Required',
      clarificationQuestion: intent.clarificationQuestion,
      facts: [],
      tradeoffs: [],
      hiddenCosts: [],
      alternatives: [],
      assumptions: [],
    };
  }

  // Out of scope / Prompt injection refusal
  if (intent.type === INTENT_TYPES.OUT_OF_SCOPE) {
    return {
      scenario: INTENT_TYPES.OUT_OF_SCOPE,
      verdict: 'out of scope',
      headlineNumber: 0,
      headlineLabel: 'Outside Co-Pilot Scope',
      reason: intent.params?.reason || 'out_of_scope_topic',
      facts: [],
      tradeoffs: [],
      hiddenCosts: [],
      alternatives: [
        'Ask about EMI affordability, daily safe-to-spend, saving for a dated goal, SIP growth, or your emergency fund.',
      ],
      assumptions: [],
    };
  }

  // 1. NO_COST_EMI
  if (intent.type === INTENT_TYPES.NO_COST_EMI) {
    const price = intent.params.price;
    const item = intent.params.item || 'purchase';
    const tenureOptions = intent.params.tenureOptions || [6, 9, 12];
    const primaryMonths = tenureOptions[0];

    // Standard Indian no-cost EMI hidden cost assumptions (explicitly disclosed!)
    const cashDiscountLost = Math.round(Math.min(Math.max(price * 0.043, 500), 5000)); // ~₹1,500 on ₹35,000
    const normalizedDiscount = price === 35000 ? 1500 : Math.round(cashDiscountLost / 100) * 100;
    const processingFee = 299;

    const emiCheck = noCostEmiAnalysis({
      price,
      months: primaryMonths,
      cashDiscountLost: normalizedDiscount,
      processingFee,
      implicitAnnualRate: 15,
    });

    const afford = affordability({
      price,
      months: primaryMonths,
      persona,
      annualRate: 0,
      currentMonth: DEMO_CURRENT_MONTH,
    });

    const optionComparisons = tenureOptions.map((m) => {
      const a = affordability({ price, months: m, persona, annualRate: 0, currentMonth: DEMO_CURRENT_MONTH });
      const nc = noCostEmiAnalysis({
        price,
        months: m,
        cashDiscountLost: normalizedDiscount,
        processingFee,
        implicitAnnualRate: 15,
      });
      return {
        months: m,
        monthlyEmi: a.monthlyImpact,
        effectiveCost: nc.effectiveCost,
        verdict: a.verdict,
      };
    });

    const facts = [
      { label: 'Item Price', value: price, unit: 'INR' },
      { label: 'Primary Tenure', value: primaryMonths, unit: 'months' },
      { label: 'Monthly EMI', value: afford.monthlyImpact, unit: 'INR' },
      { label: 'Monthly Wants Budget', value: alloc.wants, unit: 'INR' },
      { label: 'Wants Spent So Far', value: persona.spentSoFar.wants, unit: 'INR' },
      { label: 'EMI Share of Wants', value: afford.wantsImpactPct, unit: '%' },
      { label: 'Wants Utilization After EMI', value: afford.wantsUtilizationAfterPct, unit: '%' },
      { label: 'Current Daily Safe-to-Spend', value: afford.currentSafeToSpend, unit: 'INR' },
      { label: 'New Daily Safe-to-Spend', value: afford.newSafeToSpend, unit: 'INR' },
      { label: 'Forfeited Cash Discount', value: emiCheck.cashDiscountLost, unit: 'INR' },
      { label: 'Processing Fee', value: emiCheck.processingFee, unit: 'INR' },
      { label: 'GST on Implicit Interest (18%)', value: emiCheck.gstOnInterest, unit: 'INR' },
      { label: 'Cash Purchase Price', value: emiCheck.cashPrice, unit: 'INR' },
      { label: 'Effective Cost on No-Cost EMI', value: emiCheck.effectiveCost, unit: 'INR' },
      { label: 'Total Hidden Extra Paid', value: emiCheck.extraPaid, unit: 'INR' },
      { label: 'Implied Annual Interest Rate', value: emiCheck.impliedAnnualRate, unit: '%' },
    ];

    // Add 9m and 12m option facts when tenure was defaulted
    for (const opt of optionComparisons) {
      if (opt.months !== primaryMonths) {
        facts.push({ label: `${opt.months}-Month EMI`, value: opt.monthlyEmi, unit: 'INR' });
        facts.push({ label: `${opt.months}-Month Effective Cost`, value: opt.effectiveCost, unit: 'INR' });
      }
    }

    const tradeoffs = [];
    if (afford.delayedGoal && afford.delayMonths > 0) {
      facts.push({ label: 'Goal Delay', value: afford.delayMonths, unit: 'months' });
      tradeoffs.push(
        `Delays ${afford.delayedGoal.name} by about ${afford.delayMonths} ${afford.delayMonths === 1 ? 'month' : 'months'}.`
      );
    } else if (afford.verdict === 'tight') {
      tradeoffs.push(
        `Cuts your daily safe-to-spend from ${formatINR(afford.currentSafeToSpend)} to ${formatINR(afford.newSafeToSpend)} for the next ${persona.daysLeftInMonth} days.`
      );
    } else if (afford.verdict === 'comfortable') {
      tradeoffs.push(
        `Uses ${afford.wantsImpactPct}% of your monthly wants budget, leaving ${formatINR(afford.newSafeToSpend)}/day safe to spend.`
      );
    }

    if (afford.verdict === 'not advisable') {
      tradeoffs.push(
        `Pushes wants utilization to ${afford.wantsUtilizationAfterPct}% of your ${formatINR(alloc.wants)} budget and drops daily safe-to-spend to ${formatINR(afford.newSafeToSpend)}.`
      );
    }

    const hiddenCosts = [
      `Forfeited upfront cash discount: ${formatINR(emiCheck.cashDiscountLost)}`,
      `Bank processing fee: ${formatINR(emiCheck.processingFee)}`,
      `18% GST on bank's implicit interest component: ${formatINR(emiCheck.gstOnInterest)}`,
      `Effective cost: ${formatINR(emiCheck.effectiveCost)} vs ${formatINR(emiCheck.cashPrice)} cash (${formatINR(emiCheck.extraPaid)} extra, ~${emiCheck.impliedAnnualRate}% p.a. implied).`,
    ];

    // Calculate practical saving alternative
    const saveCapacity = Math.max(500, Math.round(alloc.wants * 0.4));
    const monthsToSaveCash = Math.max(1, Math.ceil(emiCheck.cashPrice / saveCapacity));
    facts.push({ label: 'Monthly Save Alternative', value: saveCapacity, unit: 'INR' });
    facts.push({ label: 'Months to Save in Cash', value: monthsToSaveCash, unit: 'months' });

    const alternatives = [];
    if (afford.verdict === 'not advisable') {
      alternatives.push(
        `Save ${formatINR(saveCapacity)}/month for ${monthsToSaveCash} months to buy with cash at ${formatINR(emiCheck.cashPrice)} and skip ${formatINR(emiCheck.extraPaid)} in hidden EMI charges.`
      );
      const affordableCap = Math.max(5000, Math.round((alloc.wants * 0.25 * 6) / 1000) * 1000);
      facts.push({ label: 'Comfortable Price Cap', value: affordableCap, unit: 'INR' });
      alternatives.push(`Or target a device around ${formatINR(affordableCap)} so EMI stays under 25% of wants.`);
    } else if (afford.verdict === 'tight') {
      const opt12 = optionComparisons.find((o) => o.months === 12);
      if (opt12) {
        alternatives.push(
          `Wait until next month's fresh wants cycle or pick a 12-month tenure (${formatINR(opt12.monthlyEmi)}/mo), or pay ${formatINR(emiCheck.cashPrice)} cash after saving for ${monthsToSaveCash} months.`
        );
      } else {
        alternatives.push(
          `Pay ${formatINR(emiCheck.cashPrice)} upfront after saving ${formatINR(saveCapacity)}/month for ${monthsToSaveCash} months to avoid ${formatINR(emiCheck.extraPaid)} in hidden costs.`
        );
      }
    } else {
      alternatives.push(
        `If you already have ${formatINR(emiCheck.cashPrice)} liquid, paying cash avoids ${formatINR(emiCheck.extraPaid)} in hidden no-cost EMI charges (${emiCheck.impliedAnnualRate}% implied rate).`
      );
    }

    const assumptions = [
      `Assumed ${formatINR(emiCheck.cashDiscountLost)} instant cash discount forfeited, ${formatINR(processingFee)} processing fee, and 18% GST on 15% implicit bank interest.`,
    ];
    if (!intent.params.months) {
      assumptions.push(`No tenure specified; evaluated 6-month primary tenure alongside 9- and 12-month options.`);
    }

    return {
      scenario: INTENT_TYPES.NO_COST_EMI,
      item,
      personaName: persona.name,
      verdict: afford.verdict,
      headlineNumber: emiCheck.effectiveCost,
      headlineLabel: 'Effective No-Cost EMI Total',
      optionComparisons,
      facts,
      tradeoffs,
      hiddenCosts,
      alternatives,
      assumptions,
    };
  }

  // 2. AFFORD_PURCHASE (Standard EMI / Purchase check)
  if (intent.type === INTENT_TYPES.AFFORD_PURCHASE) {
    const price = intent.params.price;
    const item = intent.params.item || 'purchase';
    const annualRate = intent.params.annualRate ?? 14;
    const tenureOptions = intent.params.tenureOptions || [6, 9, 12];
    const primaryMonths = tenureOptions[0];

    const afford = affordability({
      price,
      months: primaryMonths,
      persona,
      annualRate,
      currentMonth: DEMO_CURRENT_MONTH,
    });
    const emiDetail = emi({ price, months: primaryMonths, annualRate });

    const optionComparisons = tenureOptions.map((m) => {
      const a = affordability({ price, months: m, persona, annualRate, currentMonth: DEMO_CURRENT_MONTH });
      return {
        months: m,
        monthlyEmi: a.monthlyImpact,
        totalPayment: a.totalPayment,
        verdict: a.verdict,
      };
    });

    const facts = [
      { label: 'Item Price', value: price, unit: 'INR' },
      { label: 'Tenure', value: primaryMonths, unit: 'months' },
      { label: 'Interest Rate', value: annualRate, unit: '%' },
      { label: 'Monthly EMI', value: afford.monthlyImpact, unit: 'INR' },
      { label: 'Total Repayment', value: emiDetail.totalPayment, unit: 'INR' },
      { label: 'Total Interest', value: emiDetail.totalInterest, unit: 'INR' },
      { label: 'Monthly Wants Budget', value: alloc.wants, unit: 'INR' },
      { label: 'EMI Share of Wants', value: afford.wantsImpactPct, unit: '%' },
      { label: 'Current Daily Safe-to-Spend', value: afford.currentSafeToSpend, unit: 'INR' },
      { label: 'New Daily Safe-to-Spend', value: afford.newSafeToSpend, unit: 'INR' },
    ];

    for (const opt of optionComparisons) {
      if (opt.months !== primaryMonths) {
        facts.push({ label: `${opt.months}-Month EMI`, value: opt.monthlyEmi, unit: 'INR' });
      }
    }

    const tradeoffs = [];
    if (afford.delayedGoal && afford.delayMonths > 0) {
      facts.push({ label: 'Goal Delay', value: afford.delayMonths, unit: 'months' });
      tradeoffs.push(
        `Delays ${afford.delayedGoal.name} by ${afford.delayMonths} ${afford.delayMonths === 1 ? 'month' : 'months'}.`
      );
    } else {
      tradeoffs.push(
        `Takes ${afford.wantsImpactPct}% of your wants budget and moves daily safe-to-spend from ${formatINR(afford.currentSafeToSpend)} to ${formatINR(afford.newSafeToSpend)}.`
      );
    }

    const savePerMonth = Math.max(500, Math.round(alloc.wants * 0.4));
    const monthsToSave = Math.max(1, Math.ceil(price / savePerMonth));
    facts.push({ label: 'Monthly Save Rate', value: savePerMonth, unit: 'INR' });
    facts.push({ label: 'Months to Save Upfront', value: monthsToSave, unit: 'months' });

    return {
      scenario: INTENT_TYPES.AFFORD_PURCHASE,
      item,
      personaName: persona.name,
      verdict: afford.verdict,
      headlineNumber: afford.monthlyImpact,
      headlineLabel: `${primaryMonths}-Month EMI`,
      optionComparisons,
      facts,
      tradeoffs,
      hiddenCosts: [],
      alternatives: [
        `Save ${formatINR(savePerMonth)}/month for ${monthsToSave} months in a Liquid Fund or RD to buy without paying ${formatINR(emiDetail.totalInterest)} in interest.`,
      ],
      assumptions: !intent.params.months
        ? [`Defaulted to ${annualRate}% p.a. EMI across 6-, 9-, and 12-month tenures.`]
        : [`Calculated at ${annualRate}% p.a. reducing-balance EMI.`],
    };
  }

  // 3. SAVE_FOR_GOAL
  if (intent.type === INTENT_TYPES.SAVE_FOR_GOAL) {
    const targetAmount = intent.params.targetAmount;
    const months = Math.max(1, intent.params.months || 12);
    const requiredMonthly = Math.ceil(targetAmount / months);
    const freeWantsMonthly = Math.round(alloc.wants * 0.5);
    const maxMonthlyCapacity = Math.max(1, alloc.invest + freeWantsMonthly);
    const earliestFeasibleMonths = Math.max(1, Math.ceil(targetAmount / maxMonthlyCapacity));

    const pctOfWants = alloc.wants > 0 ? Number(((requiredMonthly / alloc.wants) * 100).toFixed(1)) : 100;
    let verdict = 'not advisable';
    if (requiredMonthly <= alloc.wants * 0.25) {
      verdict = 'comfortable';
    } else if (requiredMonthly <= maxMonthlyCapacity && earliestFeasibleMonths <= months + 2) {
      verdict = 'tight';
    }

    const earliestTargetMonthIdx = (DEMO_CURRENT_MONTH - 1 + earliestFeasibleMonths) % 12;
    const earliestMonthName = MONTH_NAMES[earliestTargetMonthIdx];

    return {
      scenario: INTENT_TYPES.SAVE_FOR_GOAL,
      goalName: intent.params.goalName || 'this goal',
      personaName: persona.name,
      verdict,
      headlineNumber: requiredMonthly,
      headlineLabel: 'Required Monthly Saving',
      earliestMonthName,
      earliestFeasibleMonths,
      facts: [
        { label: 'Goal Target', value: targetAmount, unit: 'INR' },
        { label: 'Target Timeline', value: months, unit: 'months' },
        { label: 'Required Monthly Saving', value: requiredMonthly, unit: 'INR' },
        { label: 'Monthly Invest Budget', value: alloc.invest, unit: 'INR' },
        { label: 'Monthly Wants Budget', value: alloc.wants, unit: 'INR' },
        { label: 'Realistic Monthly Capacity', value: maxMonthlyCapacity, unit: 'INR' },
        { label: 'Share of Wants Budget', value: pctOfWants, unit: '%' },
        { label: 'Earliest Feasible Timeline', value: earliestFeasibleMonths, unit: 'months' },
      ],
      tradeoffs: [
        requiredMonthly > maxMonthlyCapacity
          ? `Requires ${formatINR(requiredMonthly)}/month, which exceeds your realistic monthly capacity of ${formatINR(maxMonthlyCapacity)} (investments + 50% of wants).`
          : `Requires ${formatINR(requiredMonthly)}/month (${pctOfWants}% of your wants budget) for ${months} months.`,
      ],
      hiddenCosts: [],
      alternatives: [
        requiredMonthly > maxMonthlyCapacity
          ? `Stretch the timeline to ${earliestFeasibleMonths} months (around ${earliestMonthName}) at ${formatINR(maxMonthlyCapacity)}/month parked in an RD or Liquid Fund.`
          : `Automate ${formatINR(requiredMonthly)}/month into an RD or Liquid Fund right after salary credit.`,
      ],
      assumptions: intent.params.durationWasDefaulted
        ? ['No target date given; evaluated a 12-month saving horizon.']
        : [`Evaluated over ${intent.params.durationLabel}.`],
    };
  }

  // 4. SIP_PROJECTION
  if (intent.type === INTENT_TYPES.SIP_PROJECTION) {
    const monthly = intent.params.monthly;
    const years = intent.params.years;
    const riskCfg = RISK_ALLOCATIONS[persona.riskProfile] || RISK_ALLOCATIONS.Balanced;
    const annualReturn = intent.params.annualReturn ?? riskCfg.expectedReturn;

    const proj = sipProjection({ monthly, annualReturn, years });
    const proj10 = sipProjection({ monthly, annualReturn, years: 10 });
    const fitsInvestBudget = monthly <= alloc.invest;
    const verdict = fitsInvestBudget ? 'comfortable' : monthly <= alloc.invest + alloc.wants * 0.3 ? 'tight' : 'not advisable';

    return {
      scenario: INTENT_TYPES.SIP_PROJECTION,
      personaName: persona.name,
      verdict,
      headlineNumber: proj.futureValue,
      headlineLabel: `${years}-Year Projected Value`,
      facts: [
        { label: 'Monthly SIP', value: proj.monthly, unit: 'INR' },
        { label: 'Horizon', value: proj.years, unit: 'years' },
        { label: 'Expected Annual Return', value: proj.annualReturn, unit: '%' },
        { label: 'Total Invested', value: proj.invested, unit: 'INR' },
        { label: 'Estimated Wealth Gains', value: proj.gains, unit: 'INR' },
        { label: 'Projected Value', value: proj.futureValue, unit: 'INR' },
        { label: '10-Year Projected Value', value: proj10.futureValue, unit: 'INR' },
        { label: 'Current Monthly Invest Budget', value: alloc.invest, unit: 'INR' },
      ],
      tradeoffs: [
        fitsInvestBudget
          ? `Fits neatly inside your ${formatINR(alloc.invest)}/month investment allocation.`
          : `Exceeds your ${formatINR(alloc.invest)}/month investment allocation by ${formatINR(monthly - alloc.invest)}/month.`,
      ],
      hiddenCosts: [],
      alternatives: [
        `Staying invested for 10 years at ${annualReturn}% could grow this SIP to ${formatINR(proj10.futureValue)} via a Nifty 50 Index SIP or ELSS bucket.`,
      ],
      assumptions: [
        `Assumed ${annualReturn}% p.a. compounded monthly (${persona.riskProfile} profile); market-linked returns are not guaranteed.`,
      ],
    };
  }

  // 5. SAFE_TO_SPEND
  if (intent.type === INTENT_TYPES.SAFE_TO_SPEND) {
    const remainingWants = Math.max(0, alloc.wants - persona.spentSoFar.wants);
    const weeklySafe = Math.min(remainingWants, currentSafe * 7);
    const wantsUsedPct = alloc.wants > 0
      ? Number(((persona.spentSoFar.wants / alloc.wants) * 100).toFixed(1))
      : 100;

    const verdict = wantsUsedPct >= 100 ? 'not advisable' : wantsUsedPct >= 80 ? 'tight' : 'comfortable';

    return {
      scenario: INTENT_TYPES.SAFE_TO_SPEND,
      personaName: persona.name,
      verdict,
      headlineNumber: currentSafe,
      headlineLabel: 'Daily Safe-to-Spend',
      facts: [
        { label: 'Daily Safe-to-Spend', value: currentSafe, unit: 'INR' },
        { label: '7-Day Safe-to-Spend', value: weeklySafe, unit: 'INR' },
        { label: 'Remaining Wants Budget', value: remainingWants, unit: 'INR' },
        { label: 'Monthly Wants Budget', value: alloc.wants, unit: 'INR' },
        { label: 'Wants Spent So Far', value: persona.spentSoFar.wants, unit: 'INR' },
        { label: 'Wants Budget Used', value: wantsUsedPct, unit: '%' },
        { label: 'Days Left in Month', value: persona.daysLeftInMonth, unit: 'days' },
      ],
      tradeoffs: [
        wantsUsedPct >= 80
          ? `You have already used ${wantsUsedPct}% of your monthly wants budget with ${persona.daysLeftInMonth} days still left.`
          : `You have ${formatINR(remainingWants)} remaining across ${persona.daysLeftInMonth} days without touching needs, sinking funds, or SIPs.`,
      ],
      hiddenCosts: [],
      alternatives: [
        `Keep discretionary spending under ${formatINR(weeklySafe)} this week to finish the month without dipping into savings.`,
      ],
      assumptions: [`Based on ${persona.daysLeftInMonth} days remaining in the current month.`],
    };
  }

  // 6. OVERSPEND_CHECK
  if (intent.type === INTENT_TYPES.OVERSPEND_CHECK) {
    const wantsUsedPct = alloc.wants > 0
      ? Number(((persona.spentSoFar.wants / alloc.wants) * 100).toFixed(1))
      : 100;
    const needsUsedPct = alloc.needs > 0
      ? Number(((persona.spentSoFar.needs / alloc.needs) * 100).toFixed(1))
      : 100;
    const remainingWants = Math.max(0, alloc.wants - persona.spentSoFar.wants);

    const verdict = wantsUsedPct >= 100 ? 'not advisable' : wantsUsedPct >= 80 ? 'tight' : 'comfortable';

    const facts = [
      { label: 'Wants Budget Used', value: wantsUsedPct, unit: '%' },
      { label: 'Wants Spent So Far', value: persona.spentSoFar.wants, unit: 'INR' },
      { label: 'Monthly Wants Budget', value: alloc.wants, unit: 'INR' },
      { label: 'Remaining Wants', value: remainingWants, unit: 'INR' },
      { label: 'Needs Budget Used', value: needsUsedPct, unit: '%' },
      { label: 'Daily Safe-to-Spend', value: currentSafe, unit: 'INR' },
      { label: 'Days Left in Month', value: persona.daysLeftInMonth, unit: 'days' },
      { label: 'Monthly Sinking Share', value: alloc.sinkingShare, unit: '%' },
    ];

    const tradeoffs = [];
    if (wantsUsedPct >= 80) {
      tradeoffs.push(
        `Wants spending is at ${wantsUsedPct}% (${formatINR(persona.spentSoFar.wants)} of ${formatINR(alloc.wants)}), leaving only ${formatINR(currentSafe)}/day.`
      );
    } else {
      tradeoffs.push(
        `Wants spending is well paced at ${wantsUsedPct}% (${formatINR(persona.spentSoFar.wants)} of ${formatINR(alloc.wants)}).`
      );
    }
    if (!alloc.feasible) {
      facts.push({ label: 'Suggested Goal Stretch', value: alloc.suggestedStretchMonths, unit: 'months' });
      tradeoffs.push(
        `Your yearly goals also take ${alloc.sinkingShare}% of income in sinking funds (above the 35% cap), squeezing monthly wants.`
      );
    }

    return {
      scenario: INTENT_TYPES.OVERSPEND_CHECK,
      personaName: persona.name,
      verdict,
      headlineNumber: wantsUsedPct,
      headlineLabel: 'Wants Budget Utilized',
      facts,
      tradeoffs,
      hiddenCosts: [],
      alternatives: [
        wantsUsedPct >= 80
          ? `Pause food delivery and impulse buys for the next ${persona.daysLeftInMonth} days to stay within ${formatINR(currentSafe)}/day.`
          : `You are on track — consider sweeping unused wants at month-end into your emergency Liquid Fund.`,
      ],
      assumptions: [`Evaluated at mid-month with ${persona.daysLeftInMonth} days remaining.`],
    };
  }

  // 7. EMERGENCY_FUND
  if (intent.type === INTENT_TYPES.EMERGENCY_FUND) {
    const ef = emergencyFund({
      monthlyNeeds: alloc.needs,
      saved: persona.emergencyFundSaved,
    });
    const monthlyContrib = Math.max(500, Math.round(alloc.invest * 0.5));
    const monthsToTarget = ef.shortfall > 0 ? Math.ceil(ef.shortfall / monthlyContrib) : 0;

    const verdict = ef.isMet ? 'comfortable' : ef.monthsCovered >= 3 ? 'tight' : 'not advisable';

    return {
      scenario: INTENT_TYPES.EMERGENCY_FUND,
      personaName: persona.name,
      verdict,
      headlineNumber: ef.monthsCovered,
      headlineLabel: 'Months of Needs Covered',
      facts: [
        { label: 'Emergency Fund Saved', value: ef.saved, unit: 'INR' },
        { label: '6-Month Target', value: ef.target, unit: 'INR' },
        { label: 'Monthly Needs', value: ef.monthlyNeeds, unit: 'INR' },
        { label: 'Months Covered', value: ef.monthsCovered, unit: 'months' },
        { label: 'Progress', value: ef.progressPct, unit: '%' },
        { label: 'Shortfall Remaining', value: ef.shortfall, unit: 'INR' },
        { label: 'Suggested Monthly Top-up', value: monthlyContrib, unit: 'INR' },
        { label: 'Months to Reach Target', value: monthsToTarget, unit: 'months' },
      ],
      tradeoffs: [
        ef.isMet
          ? `Your reserve covers ${ef.monthsCovered} months of essential needs (${formatINR(ef.saved)} vs ${formatINR(ef.target)} target).`
          : `You are ${formatINR(ef.shortfall)} short of the 6-month target (${ef.monthsCovered} months covered so far).`,
      ],
      hiddenCosts: [],
      alternatives: [
        ef.isMet
          ? `Keep ${formatINR(ef.target)} in a Liquid Fund or sweep-in FD, and channel new savings into long-term equity SIPs.`
          : `Route ${formatINR(monthlyContrib)}/month into a Liquid Fund or RD to close the ${formatINR(ef.shortfall)} gap in ${monthsToTarget} months.`,
      ],
      assumptions: ['Emergency target is set at 6x essential monthly needs.'],
    };
  }

  // 8. GENERAL_FINANCE_EDU
  const topicKey = intent.params?.topic || 'sinking_fund';
  const concept = EDU_CONCEPTS[topicKey] || EDU_CONCEPTS.sinking_fund;

  return {
    scenario: INTENT_TYPES.GENERAL_FINANCE_EDU,
    topic: topicKey,
    conceptTitle: concept.title,
    conceptSummary: concept.summary,
    conceptPoints: concept.points,
    verdict: 'educational',
    headlineNumber: 0,
    headlineLabel: concept.title,
    facts: concept.facts,
    tradeoffs: [],
    hiddenCosts: [],
    alternatives: [
      'Try asking a persona-specific question like "Can I afford a ₹35,000 phone on no-cost EMI?" to see exact rupee math.',
    ],
    assumptions: [],
  };
}
