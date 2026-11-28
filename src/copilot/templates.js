/**
 * Deterministic Markdown Template Answers from Verified FACT_SHEETs.
 * Used for DEMO_MODE, offline fallback, and whenever LLM output verification fails.
 * Zero hardcoded rupee values — every figure comes directly from the finance engine.
 */

import { formatINR } from '../engine/finance.js';
import { INTENT_TYPES } from './intent.js';

const DISCLAIMER = 'Educational only, not investment advice.';

function getFact(factSheet, label) {
  const item = (factSheet.facts || []).find((f) => f.label === label);
  return item ? item.value : 0;
}

function formatVerdictTitle(verdict) {
  switch (verdict) {
    case 'comfortable':
      return 'Comfortable';
    case 'tight':
      return 'Tight — Proceed with Caution';
    case 'not advisable':
      return 'Not Advisable';
    default:
      return verdict ? verdict.charAt(0).toUpperCase() + verdict.slice(1) : 'Summary';
  }
}

/**
 * Render a polished, <150-word grounded answer strictly from `factSheet`.
 *
 * @param {object} factSheet
 * @returns {string}
 */
export function renderTemplateAnswer(factSheet) {
  if (!factSheet) {
    return `I need a bit more detail to run your numbers.\n\n${DISCLAIMER}`;
  }

  // Clarification prompt
  if (factSheet.scenario === 'CLARIFICATION') {
    return `${factSheet.clarificationQuestion}\n\n${DISCLAIMER}`;
  }

  // Out of scope / injection refusal
  if (factSheet.scenario === INTENT_TYPES.OUT_OF_SCOPE) {
    if (factSheet.reason === 'prompt_injection') {
      return `**Out of Scope** — I can only explain verified numbers computed from your budget engine and cannot override safety or affordability rules.\n\n- Ask me about an EMI, daily safe-to-spend, saving for a goal, or SIP projections.\n\n${DISCLAIMER}`;
    }
    return `**Out of Scope** — I focus strictly on personal budgeting, EMI affordability, sinking funds, and category-level investment education. I cannot give specific stock picks, crypto tips, named fund recommendations, or tax filing advice.\n\n- Try asking: *"Can I afford a ₹35,000 phone on no-cost EMI?"* or *"How much can I spend today?"*\n\n${DISCLAIMER}`;
  }

  // 1. NO_COST_EMI (The demo's centerpiece!)
  if (factSheet.scenario === INTENT_TYPES.NO_COST_EMI) {
    const price = getFact(factSheet, 'Item Price');
    const primaryMonths = getFact(factSheet, 'Primary Tenure');
    const monthlyEmi = getFact(factSheet, 'Monthly EMI');
    const currentSafe = getFact(factSheet, 'Current Daily Safe-to-Spend');
    const newSafe = getFact(factSheet, 'New Daily Safe-to-Spend');
    const discountLost = getFact(factSheet, 'Forfeited Cash Discount');
    const procFee = getFact(factSheet, 'Processing Fee');
    const gstInterest = getFact(factSheet, 'GST on Implicit Interest (18%)');
    const effectiveCost = getFact(factSheet, 'Effective Cost on No-Cost EMI');
    const extraPaid = getFact(factSheet, 'Total Hidden Extra Paid');
    const impliedRate = getFact(factSheet, 'Implied Annual Interest Rate');

    const otherTenures = (factSheet.optionComparisons || [])
      .filter((o) => o.months !== primaryMonths)
      .map((o) => `${o.months}m: ${formatINR(o.monthlyEmi)}/mo`)
      .join(' · ');

    const lines = [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** for a ${formatINR(price)} ${factSheet.item || 'purchase'} on ${primaryMonths}-month no-cost EMI (${factSheet.personaName}).`,
      '',
      `- **Monthly impact:** ${formatINR(monthlyEmi)}/mo moves daily safe-to-spend from ${formatINR(currentSafe)} to ${formatINR(newSafe)}/day${otherTenures ? ` (${otherTenures})` : ''}.`,
      `- **Hidden no-cost EMI costs:** ${formatINR(discountLost)} forfeited cash discount + ${formatINR(procFee)} processing fee + ${formatINR(gstInterest)} GST on implicit interest = **${formatINR(effectiveCost)} effective cost** (${formatINR(extraPaid)} extra, ~${impliedRate}% p.a. implied).`,
      `- **Tradeoff:** ${factSheet.tradeoffs[0] || 'Reduces monthly discretionary buffer.'}`,
      `- **Alternative:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ];
    return lines.join('\n');
  }

  // 2. AFFORD_PURCHASE
  if (factSheet.scenario === INTENT_TYPES.AFFORD_PURCHASE) {
    const price = getFact(factSheet, 'Item Price');
    const months = getFact(factSheet, 'Tenure');
    const rate = getFact(factSheet, 'Interest Rate');
    const monthlyEmi = getFact(factSheet, 'Monthly EMI');
    const totalPayment = getFact(factSheet, 'Total Repayment');
    const currentSafe = getFact(factSheet, 'Current Daily Safe-to-Spend');
    const newSafe = getFact(factSheet, 'New Daily Safe-to-Spend');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** for a ${formatINR(price)} ${factSheet.item || 'purchase'} (${months}-month EMI at ${rate}% p.a.).`,
      '',
      `- **Monthly EMI:** ${formatINR(monthlyEmi)}/mo (total repayment ${formatINR(totalPayment)}).`,
      `- **Safe-to-spend shift:** Drops from ${formatINR(currentSafe)}/day to ${formatINR(newSafe)}/day.`,
      `- **Tradeoff:** ${factSheet.tradeoffs[0]}`,
      `- **Alternative:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 3. SAVE_FOR_GOAL
  if (factSheet.scenario === INTENT_TYPES.SAVE_FOR_GOAL) {
    const target = getFact(factSheet, 'Goal Target');
    const months = getFact(factSheet, 'Target Timeline');
    const reqMonthly = getFact(factSheet, 'Required Monthly Saving');
    const capacity = getFact(factSheet, 'Realistic Monthly Capacity');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** for saving ${formatINR(target)} in ${months} ${months === 1 ? 'month' : 'months'}.`,
      '',
      `- **Required saving:** ${formatINR(reqMonthly)}/month vs your realistic monthly capacity of ${formatINR(capacity)}/month.`,
      `- **Tradeoff:** ${factSheet.tradeoffs[0]}`,
      `- **Alternative:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 4. SIP_PROJECTION
  if (factSheet.scenario === INTENT_TYPES.SIP_PROJECTION) {
    const monthly = getFact(factSheet, 'Monthly SIP');
    const years = getFact(factSheet, 'Horizon');
    const rate = getFact(factSheet, 'Expected Annual Return');
    const invested = getFact(factSheet, 'Total Invested');
    const gains = getFact(factSheet, 'Estimated Wealth Gains');
    const fv = getFact(factSheet, 'Projected Value');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** — A ${formatINR(monthly)}/month SIP for ${years} ${years === 1 ? 'year' : 'years'} at ${rate}% p.a. could grow to **${formatINR(fv)}**.`,
      '',
      `- **Breakdown:** ${formatINR(invested)} invested + ${formatINR(gains)} estimated compounding gains.`,
      `- **Budget fit:** ${factSheet.tradeoffs[0]}`,
      `- **Longer horizon:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 5. SAFE_TO_SPEND
  if (factSheet.scenario === INTENT_TYPES.SAFE_TO_SPEND) {
    const daily = getFact(factSheet, 'Daily Safe-to-Spend');
    const weekly = getFact(factSheet, '7-Day Safe-to-Spend');
    const remaining = getFact(factSheet, 'Remaining Wants Budget');
    const daysLeft = getFact(factSheet, 'Days Left in Month');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** — Your daily safe-to-spend is **${formatINR(daily)}/day** (${formatINR(weekly)} over 7 days).`,
      '',
      `- **Wants remaining:** ${formatINR(remaining)} left across ${daysLeft} days this month.`,
      `- **Status:** ${factSheet.tradeoffs[0]}`,
      `- **Tip:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 6. OVERSPEND_CHECK
  if (factSheet.scenario === INTENT_TYPES.OVERSPEND_CHECK) {
    const usedPct = getFact(factSheet, 'Wants Budget Used');
    const spent = getFact(factSheet, 'Wants Spent So Far');
    const budget = getFact(factSheet, 'Monthly Wants Budget');
    const daily = getFact(factSheet, 'Daily Safe-to-Spend');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** — You have used **${usedPct}%** of your monthly wants budget.`,
      '',
      `- **Wants spend:** ${formatINR(spent)} spent out of ${formatINR(budget)}, leaving ${formatINR(daily)}/day safe to spend.`,
      `- **Diagnosis:** ${factSheet.tradeoffs.join(' ')}`,
      `- **Next step:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 7. EMERGENCY_FUND
  if (factSheet.scenario === INTENT_TYPES.EMERGENCY_FUND) {
    const saved = getFact(factSheet, 'Emergency Fund Saved');
    const target = getFact(factSheet, '6-Month Target');
    const monthsCovered = getFact(factSheet, 'Months Covered');
    const shortfall = getFact(factSheet, 'Shortfall Remaining');

    return [
      `**Verdict: ${formatVerdictTitle(factSheet.verdict)}** — Your emergency fund covers **${monthsCovered} months** of essential needs.`,
      '',
      `- **Progress:** ${formatINR(saved)} saved against your 6-month target of ${formatINR(target)}${shortfall > 0 ? ` (${formatINR(shortfall)} shortfall)` : ''}.`,
      `- **Status:** ${factSheet.tradeoffs[0]}`,
      `- **Action:** ${factSheet.alternatives[0]}`,
      '',
      DISCLAIMER,
    ].join('\n');
  }

  // 8. GENERAL_FINANCE_EDU
  const bullets = (factSheet.conceptPoints || []).map((pt) => `- ${pt}`).join('\n');
  return [
    `**${factSheet.conceptTitle || 'Personal Finance Concept'}** — ${factSheet.conceptSummary || ''}`,
    '',
    bullets,
    '',
    DISCLAIMER,
  ].join('\n');
}
