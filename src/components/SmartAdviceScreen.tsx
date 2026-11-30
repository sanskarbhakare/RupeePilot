import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  ArrowRight,
  Wallet,
  PiggyBank,
  TrendingUp,
  MessageSquareText,
  Sparkles,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { buildFinancialPlan } from '../engine/advisor.js';
import { formatINR, formatINRCompact } from '../engine/finance.js';

const RISK_OPTIONS: Array<'Conservative' | 'Balanced' | 'Growth'> = [
  'Conservative',
  'Balanced',
  'Growth',
];

function StatusIcon({ status }: { status: 'good' | 'caution' | 'alert' }) {
  if (status === 'good') {
    return <CheckCircle2 className="w-4 h-4 text-[#00D084] shrink-0 mt-0.5" />;
  }
  if (status === 'caution') {
    return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
  }
  return <OctagonAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />;
}

export function SmartAdviceScreen() {
  const {
    persona,
    updateRatios,
    updateRiskProfile,
    setActiveScreen,
    openCopilotWithQuestion,
  } = useFinance();

  const [appliedSplitMsg, setAppliedSplitMsg] = useState(false);

  const plan = useMemo(() => buildFinancialPlan(persona), [persona]);
  const { health, saveSpendGuide, investmentPlan, actionSteps } = plan;

  const scoreColor =
    health.tone === 'good'
      ? 'text-[#00D084]'
      : health.tone === 'caution'
      ? 'text-amber-400'
      : 'text-red-400';

  const scoreBarColor =
    health.tone === 'good'
      ? 'bg-[#00D084]'
      : health.tone === 'caution'
      ? 'bg-amber-400'
      : 'bg-red-500';

  const handleApplyRecommendedSplit = () => {
    updateRatios(saveSpendGuide.recommended.ratios);
    setAppliedSplitMsg(true);
    setTimeout(() => setAppliedSplitMsg(false), 3000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="text-xs text-[#00D084] font-medium">
            {persona.name} Profile · {persona.profileName} · Monthly Income {formatINR(persona.income)}
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Your Financial Status &amp; Money Plan
          </h1>
          <p className="mt-1 text-sm text-[#8B95A5]">
            Clear rupee suggestions on how much to spend, how much to save, and exactly where to invest based on your live profile.
          </p>
        </div>

        {/* Comfort Level Selector */}
        <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
          <span className="text-xs text-[#8B95A5]">Investment Comfort Level</span>
          <div
            role="group"
            aria-label="Comfort level selector"
            className="flex items-center p-1 bg-[#121517] border border-white/[0.08] rounded-lg"
          >
            {RISK_OPTIONS.map((opt) => {
              const active = persona.riskProfile === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateRiskProfile(opt)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#00D084] text-[#07140E]'
                      : 'text-[#9AA5B4] hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Educational Disclaimer */}
      <div className="bg-[#121517] border border-white/[0.1] rounded-xl px-5 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#C2CBD6]">
        <Info className="w-4 h-4 text-[#00D084] shrink-0 mt-0.5" />
        <span>
          <strong className="text-white">For learning only — not SEBI-registered investment advice.</strong>{' '}
          Every rupee figure below is calculated directly from your live income, bills, savings, and {persona.name} database.
        </span>
      </div>

      {/* SECTION 1: Financial Status Score + 5 Live Health Checks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Score Summary Card */}
        <div className="lg:col-span-5 bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#8B95A5]">Profile Financial Status</div>
              <div className={`mt-1 text-2xl font-bold ${scoreColor}`}>{health.label}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#8B95A5]">Health Score</div>
              <div className={`font-mono tabular-nums text-4xl font-bold leading-none mt-1 ${scoreColor}`}>
                {health.score}
                <span className="text-base text-[#6E7887] font-normal">/100</span>
              </div>
            </div>
          </div>

          <div className="h-2.5 w-full bg-[#0B0D11] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${scoreBarColor}`}
              style={{ width: `${health.score}%` }}
            />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-white">{health.headline}</h2>
            <p className="text-xs text-[#9AA5B4] leading-relaxed">{health.summary}</p>
          </div>

          {/* Priority Action Checklist */}
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="w-4 h-4 text-[#00D084]" />
              <span>Your Top Next Steps</span>
            </div>
            <ol className="space-y-2.5">
              {actionSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs text-[#D8DEE6] leading-relaxed">
                  <span className="font-mono tabular-nums text-[11px] font-bold text-[#00D084] bg-[#0B0D11] border border-white/[0.08] w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <button
            type="button"
            onClick={() =>
              openCopilotWithQuestion(
                `Review my ${persona.name} financial status (${health.score}/100) and explain how I can improve my savings and investments.`
              )
            }
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer"
          >
            <MessageSquareText className="w-4 h-4" />
            <span>Ask Co-Pilot to Review My Financial Status</span>
          </button>
        </div>

        {/* Right: 5 Detailed Health Checks */}
        <div className="lg:col-span-7 bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">5-Point Financial Health Check</h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Live diagnosis of your bills, spending speed, backup cash, and saving rate
              </p>
            </div>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {health.checks.map((check) => (
              <div key={check.id} className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3">
                <StatusIcon status={check.status as 'good' | 'caution' | 'alert'} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{check.label}</span>
                    <span className="font-mono tabular-nums text-xs text-[#E6ECF2]">
                      {check.metric}
                      <span className="text-[#7E8898] font-sans ml-2">({check.target})</span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9AA5B4] leading-relaxed">{check.advice}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: How Much to Spend vs. How Much to Save */}
      <section className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              How Much to Spend vs. How Much to Save
            </h2>
            <p className="text-xs text-[#8B95A5] mt-0.5">
              Exact monthly, weekly, and daily rupee targets built from your {formatINR(saveSpendGuide.income)} income
            </p>
          </div>

          {saveSpendGuide.recommended.canApply && (
            <div className="flex items-center gap-3">
              {appliedSplitMsg && (
                <span className="text-xs font-medium text-[#00D084]">
                  Suggested split applied!
                </span>
              )}
              <button
                type="button"
                onClick={handleApplyRecommendedSplit}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  Apply Recommended Split ({Math.round(saveSpendGuide.recommended.ratios.needs * 100)}/
                  {Math.round(saveSpendGuide.recommended.ratios.wants * 100)}/
                  {Math.round(saveSpendGuide.recommended.ratios.invest * 100)})
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Visual Split Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#D8DEE6]">
              Total Monthly Spending:{' '}
              <strong className="font-mono tabular-nums text-white">
                {formatINR(saveSpendGuide.spend.totalMonthly)}
              </strong>{' '}
              ({saveSpendGuide.spend.pctOfIncome}%)
            </span>
            <span className="text-[#00D084]">
              Total Monthly Saving &amp; Investing:{' '}
              <strong className="font-mono tabular-nums">
                {formatINR(saveSpendGuide.save.totalMonthly)}
              </strong>{' '}
              ({saveSpendGuide.save.pctOfIncome}%)
            </span>
          </div>
          <div className="h-3 w-full bg-[#0B0D11] rounded-full overflow-hidden flex">
            <div
              className="h-full bg-[#3B82F6]"
              style={{
                width: `${(saveSpendGuide.spend.needsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Needs: ${formatINR(saveSpendGuide.spend.needsMonthly)}`}
            />
            <div
              className="h-full bg-[#F59E0B]"
              style={{
                width: `${(saveSpendGuide.spend.wantsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Fun & Wants: ${formatINR(saveSpendGuide.spend.wantsMonthly)}`}
            />
            <div
              className="h-full bg-[#A855F7]"
              style={{
                width: `${(saveSpendGuide.save.yearlyBillsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Yearly Bills Savings: ${formatINR(saveSpendGuide.save.yearlyBillsMonthly)}`}
            />
            <div
              className="h-full bg-[#00D084]"
              style={{
                width: `${(saveSpendGuide.save.totalInvestBudget / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Emergency & Investing: ${formatINR(saveSpendGuide.save.totalInvestBudget)}`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#8B95A5]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" />
              Needs ({formatINR(saveSpendGuide.spend.needsMonthly)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              Fun &amp; Wants ({formatINR(saveSpendGuide.spend.wantsMonthly)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#A855F7]" />
              Yearly Bills Fund ({formatINR(saveSpendGuide.save.yearlyBillsMonthly)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00D084]" />
              Emergency + Invest ({formatINR(saveSpendGuide.save.totalInvestBudget)})
            </span>
          </div>
        </div>

        {/* Two Side-by-Side Clear Cards: Spend Plan vs Save Plan */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* SPEND CARD */}
          <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-semibold text-white">How Much to Spend</h3>
              </div>
              <span className="font-mono tabular-nums text-lg font-bold text-white">
                {formatINR(saveSpendGuide.spend.totalMonthly)}/mo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="text-[11px] text-[#8B95A5]">Safe Daily Spend Today</div>
                <div className="mt-1 font-mono tabular-nums text-xl font-bold text-[#00D084]">
                  {formatINR(saveSpendGuide.spend.dailySafeToday)}
                </div>
                <div className="text-[11px] text-[#7E8898] mt-0.5">
                  for next {persona.daysLeftInMonth} days
                </div>
              </div>
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="text-[11px] text-[#8B95A5]">Safe Weekly Fun Limit</div>
                <div className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                  {formatINR(saveSpendGuide.spend.weeklySafeToday)}
                </div>
                <div className="text-[11px] text-[#7E8898] mt-0.5">
                  {formatINR(saveSpendGuide.spend.remainingWants)} left this month
                </div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">Monthly Essentials &amp; Bills (Needs)</span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.spend.needsMonthly)}/mo
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">Monthly Fun, Eating Out &amp; Shopping (Wants)</span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.spend.wantsMonthly)}/mo
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">Recommended Spending Cap (Ideal Split)</span>
                <span className="font-mono tabular-nums text-[#C2CBD6]">
                  {formatINR(saveSpendGuide.recommended.totalSpendMonthly)}/mo
                </span>
              </div>
            </div>
          </div>

          {/* SAVE & INVEST CARD */}
          <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-[#00D084]" />
                <h3 className="text-base font-semibold text-white">How Much to Save &amp; Invest</h3>
              </div>
              <span className="font-mono tabular-nums text-lg font-bold text-[#00D084]">
                {formatINR(saveSpendGuide.save.totalMonthly)}/mo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="text-[11px] text-[#8B95A5]">Put Into Investing / Backup</div>
                <div className="mt-1 font-mono tabular-nums text-xl font-bold text-[#00D084]">
                  {formatINR(saveSpendGuide.save.totalInvestBudget)}
                </div>
                <div className="text-[11px] text-[#7E8898] mt-0.5">every month</div>
              </div>
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="text-[11px] text-[#8B95A5]">Set Aside for Yearly Bills</div>
                <div className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                  {formatINR(saveSpendGuide.save.yearlyBillsMonthly)}
                </div>
                <div className="text-[11px] text-[#7E8898] mt-0.5">sinking fund</div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">
                  Emergency Backup Top-Up{' '}
                  {saveSpendGuide.save.monthsToFullEmergency
                    ? `(~${saveSpendGuide.save.monthsToFullEmergency} mos to finish)`
                    : '(Goal reached)'}
                </span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.save.emergencyTopUpMonthly)}/mo
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">Long-Term Wealth &amp; Goal Investing</span>
                <span className="font-mono tabular-nums font-medium text-[#00D084]">
                  {formatINR(saveSpendGuide.save.longTermInvestMonthly)}/mo
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#9AA5B4]">Recommended Saving Target (Ideal Split)</span>
                <span className="font-mono tabular-nums text-[#00D084]">
                  {formatINR(saveSpendGuide.recommended.totalSaveMonthly)}/mo (
                  {saveSpendGuide.recommended.savePct}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Where to Invest & Exact Rupee Amounts */}
      <section className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#00D084] font-medium">
              <TrendingUp className="w-4 h-4" />
              <span>
                Tailored to {persona.name} · {persona.riskProfile} Comfort Level
              </span>
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-bold text-white">
              Where to Invest &amp; How Much ({formatINR(investmentPlan.totalMonthlyInvest)}/month)
            </h2>
            <p className="text-xs text-[#8B95A5] mt-0.5">
              Exact rupee-by-rupee monthly plan mapped directly to verified options in your {persona.name} database
            </p>
          </div>

          <div className="flex items-center gap-4 text-right">
            <div>
              <div className="text-[11px] text-[#8B95A5]">Est. 5-Year Value</div>
              <div className="font-mono tabular-nums text-base font-bold text-white">
                {formatINR(investmentPlan.totalProjected5Y)}
              </div>
            </div>
            <div className="pl-4 border-l border-white/[0.08]">
              <div className="text-[11px] text-[#8B95A5]">Est. 10-Year Value</div>
              <div className="font-mono tabular-nums text-base font-bold text-[#00D084]">
                {formatINR(investmentPlan.totalProjected10Y)}
                {investmentPlan.totalProjected10Y >= 1e5 && (
                  <span className="ml-1.5 text-xs font-normal text-[#8B95A5]">
                    ({formatINRCompact(investmentPlan.totalProjected10Y)})
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Investment Breakdown Table / Cards */}
        <div className="space-y-3">
          {investmentPlan.items.map((item: any) => (
            <div
              key={`${item.dbId}-${item.purpose}`}
              className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-[#00D084] font-semibold">{item.dbId}</span>
                  <span className="text-white/20">·</span>
                  <span className="text-[#C2CBD6] font-medium">{item.purpose}</span>
                  <span className="text-white/20">·</span>
                  <span className="text-[#8B95A5]">{item.category}</span>
                </div>

                <h3 className="text-base font-semibold text-white">{item.name}</h3>
                <p className="text-xs text-[#9AA5B4] leading-relaxed">{item.why}</p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[#7E8898]">
                  <span>
                    Rate:{' '}
                    <strong className="font-mono tabular-nums text-[#D8DEE6]">
                      {item.publishedRate !== null
                        ? `${item.publishedRate}% p.a. (official fixed)`
                        : `~${item.assumedRate}% illustrative (market-linked)`}
                    </strong>
                  </span>
                  <span>
                    Min entry: <span className="text-[#C2CBD6]">{item.minEntry}</span>
                  </span>
                  <span>
                    Tenure: <span className="text-[#C2CBD6]">{item.tenure}</span>
                  </span>
                </div>
              </div>

              {/* Right: Exact Monthly ₹ + 5Y/10Y Growth + Ask Co-Pilot */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/[0.06] shrink-0">
                <div className="text-left lg:text-right">
                  <div className="text-[11px] text-[#8B95A5]">Invest Every Month</div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#00D084]">
                    {formatINR(item.monthlyAmount)}
                  </div>
                  <div className="font-mono tabular-nums text-[11px] text-[#8B95A5]">
                    {item.sharePct}% of invest budget
                  </div>
                </div>

                <div className="text-left lg:text-right pl-4 border-l border-white/[0.08] space-y-1">
                  <div className="text-[11px] text-[#8B95A5]">
                    5Y:{' '}
                    <span className="font-mono tabular-nums text-white font-medium">
                      {formatINR(item.projected5Y)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8B95A5]">
                    10Y:{' '}
                    <span className="font-mono tabular-nums text-[#00D084] font-semibold">
                      {formatINR(item.projected10Y)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openCopilotWithQuestion(
                        `Should I put ${formatINR(item.monthlyAmount)}/month into ${item.name} (${item.dbId}) for ${item.purpose}? Explain simply.`
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00D084] hover:underline cursor-pointer pt-0.5"
                  >
                    <MessageSquareText className="w-3 h-3" />
                    <span>Ask Co-Pilot</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Yearly Bills Sinking Fund Parking Note */}
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#A855F7] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-white">
                Where to Park Your Yearly-Bills Savings ({formatINR(investmentPlan.sinkingParking.monthlyAmount)}/mo)
              </div>
              <p className="text-xs text-[#9AA5B4] mt-0.5">
                <strong className="text-[#E6ECF2]">{investmentPlan.sinkingParking.where}:</strong>{' '}
                {investmentPlan.sinkingParking.why}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveScreen('investments')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E6ECF2] bg-[#1A1F24] hover:bg-[#232A31] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse Full {persona.name} Database</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
