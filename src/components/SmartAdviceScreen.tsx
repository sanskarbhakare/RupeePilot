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
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { buildFinancialPlan } from '../engine/advisor.js';
import { formatINR, formatINRCompact } from '../engine/finance.js';
import { InfoTip } from './InfoTip';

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

function conciseCheckAction(check: any): string {
  if (check.id === 'savings_rate') {
    return check.status === 'good'
      ? `Saving ${check.metric} meets target.`
      : `Increase saving rate toward ${check.target.replace('Target: ', '')}.`;
  }
  if (check.id === 'emergency_fund') {
    return check.status === 'good'
      ? 'Six-month emergency backup is complete.'
      : `Build backup toward ${check.target.replace('Target: ', '')} in Liquid Fund.`;
  }
  if (check.id === 'wants_discipline') {
    return check.status === 'alert'
      ? 'Pause non-essential wants spending this month.'
      : `Stay under ${check.target.replace('Safe today: ', '')}.`;
  }
  if (check.id === 'fixed_bills') {
    return check.status === 'alert'
      ? 'Fixed bills exceed Needs; trim or adjust split.'
      : 'Fixed bills fit inside your Needs budget.';
  }
  return check.status === 'good'
    ? 'Annual bills fit comfortably under 35% cap.'
    : 'Yearly bills exceed 35%; stretch due dates.';
}

function conciseStep(step: string): string {
  const words = step.split(/\s+/);
  if (words.length <= 12) return step;
  return `${words.slice(0, 11).join(' ').replace(/[.,—-]+$/, '')}.`;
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
  const [showAllChecks, setShowAllChecks] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const plan = useMemo(() => buildFinancialPlan(persona), [persona]);
  const { health, saveSpendGuide, investmentPlan, actionSteps } = plan;

  const prioritizedChecks = useMemo(() => {
    const rank: Record<string, number> = { alert: 0, caution: 1, good: 2 };
    return [...health.checks].sort(
      (a: any, b: any) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2)
    );
  }, [health.checks]);

  const visibleChecks = showAllChecks ? prioritizedChecks : prioritizedChecks.slice(0, 3);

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

  const toggleItemDetails = (key: string) => {
    setExpandedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="text-xs text-[#00D084] font-medium">
            {persona.name} · {formatINR(persona.income)}/mo
          </div>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Financial Health &amp; Plan
            </h1>
            <InfoTip
              label="Money plan info"
              text="Rupee targets built in code from your live income, bills, and savings."
            />
          </div>
        </div>

        {/* Comfort Level Selector */}
        <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
          <span className="text-xs text-[#8B95A5]">Comfort Level</span>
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
                  className={`rp-btn px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* One-line Trust & Disclaimer Strip */}
      <div className="bg-[#121517] border border-white/[0.1] rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C2CBD6]">
        <span>Numbers calculated in code, not by AI.</span>
        <span className="text-[#8B95A5]">Educational guidance, not investment advice.</span>
      </div>

      {/* SECTION 1: Score + Top 3 Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Score Summary Card */}
        <div className="lg:col-span-5 bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className={`font-mono tabular-nums text-4xl font-bold leading-none ${scoreColor}`}>
                {health.score}
                <span className="text-base text-[#8B95A5] font-normal">/100</span>
              </div>
              <div className={`mt-1.5 text-sm font-semibold ${scoreColor}`}>{health.label}</div>
            </div>
            <InfoTip label="Health score summary" text={health.summary} />
          </div>

          <div className="h-2.5 w-full bg-[#0B0D11] rounded-full overflow-hidden">
            <div
              className={`rp-progress-fill h-full rounded-full ${scoreBarColor}`}
              style={{ width: `${health.score}%` }}
            />
          </div>

          {/* Priority Action Checklist (Top 3) */}
          <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="w-4 h-4 text-[#00D084]" />
              <span>Priority Actions</span>
            </div>
            <ol className="space-y-2">
              {actionSteps.slice(0, 3).map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs text-[#D8DEE6]">
                  <span className="font-mono tabular-nums text-[11px] font-bold text-[#00D084] bg-[#0B0D11] border border-white/[0.08] w-5 h-5 rounded flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{conciseStep(step)}</span>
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
            className="rp-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer"
          >
            <MessageSquareText className="w-4 h-4" />
            <span>Ask Co-Pilot</span>
          </button>
        </div>

        {/* Right: Top 3 Recommendations + Show More */}
        <div className="lg:col-span-7 bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-white">Key Recommendations</h2>
              <InfoTip
                label="Checks info"
                text="Live checks across savings rate, backup cash, wants speed, fixed bills, and yearly goals."
              />
            </div>
            {prioritizedChecks.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllChecks((v) => !v)}
                className="rp-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#00D084] hover:bg-white/[0.05] rounded-md cursor-pointer"
              >
                <span>{showAllChecks ? 'Show less' : `Show more (${prioritizedChecks.length - 3})`}</span>
                {showAllChecks ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          <div className="divide-y divide-white/[0.06]">
            {visibleChecks.map((check: any) => (
              <div key={check.id} className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3">
                <StatusIcon status={check.status as 'good' | 'caution' | 'alert'} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-white">{check.label}</span>
                      <InfoTip label={`${check.label} details`} text={`${check.advice} (${check.target})`} />
                    </div>
                    <span className="font-mono tabular-nums text-xs text-[#E6ECF2]">
                      {check.metric}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9AA5B4]">{conciseCheckAction(check)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: Spend vs Save */}
      <section className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Spend vs Save</h2>
            <InfoTip
              label="Spend vs save info"
              text={`Targets calculated from ${formatINR(saveSpendGuide.income)} monthly income.`}
            />
          </div>

          {saveSpendGuide.recommended.canApply && (
            <div className="flex items-center gap-3">
              {appliedSplitMsg && (
                <span className="text-xs font-medium text-[#00D084]">Applied</span>
              )}
              <button
                type="button"
                onClick={handleApplyRecommendedSplit}
                className="rp-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <span>
                  Apply Split ({Math.round(saveSpendGuide.recommended.ratios.needs * 100)}/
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
              Spend:{' '}
              <strong className="font-mono tabular-nums text-white">
                {formatINR(saveSpendGuide.spend.totalMonthly)}
              </strong>{' '}
              ({saveSpendGuide.spend.pctOfIncome}%)
            </span>
            <span className="text-[#00D084]">
              Save &amp; Invest:{' '}
              <strong className="font-mono tabular-nums">
                {formatINR(saveSpendGuide.save.totalMonthly)}
              </strong>{' '}
              ({saveSpendGuide.save.pctOfIncome}%)
            </span>
          </div>
          <div className="h-3 w-full bg-[#0B0D11] rounded-full overflow-hidden flex">
            <div
              className="rp-progress-fill h-full bg-[#3B82F6]"
              style={{
                width: `${(saveSpendGuide.spend.needsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Needs: ${formatINR(saveSpendGuide.spend.needsMonthly)}`}
            />
            <div
              className="rp-progress-fill h-full bg-[#F59E0B]"
              style={{
                width: `${(saveSpendGuide.spend.wantsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Wants: ${formatINR(saveSpendGuide.spend.wantsMonthly)}`}
            />
            <div
              className="rp-progress-fill h-full bg-[#A855F7]"
              style={{
                width: `${(saveSpendGuide.save.yearlyBillsMonthly / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Yearly Bills: ${formatINR(saveSpendGuide.save.yearlyBillsMonthly)}`}
            />
            <div
              className="rp-progress-fill h-full bg-[#00D084]"
              style={{
                width: `${(saveSpendGuide.save.totalInvestBudget / Math.max(1, saveSpendGuide.income)) * 100}%`,
              }}
              title={`Invest: ${formatINR(saveSpendGuide.save.totalInvestBudget)}`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#8B95A5]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" />
              Needs {formatINR(saveSpendGuide.spend.needsMonthly)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              Wants {formatINR(saveSpendGuide.spend.wantsMonthly)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#A855F7]" />
              Yearly Bills {formatINR(saveSpendGuide.save.yearlyBillsMonthly)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00D084]" />
              Invest {formatINR(saveSpendGuide.save.totalInvestBudget)}
            </span>
          </div>
        </div>

        {/* Two Side-by-Side Clear Cards: Spend vs Save */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* SPEND CARD */}
          <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-semibold text-white">Monthly Spend</h3>
              </div>
              <span className="font-mono tabular-nums text-lg font-bold text-white">
                {formatINR(saveSpendGuide.spend.totalMonthly)}/mo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="font-mono tabular-nums text-xl font-bold text-[#00D084]">
                  {formatINR(saveSpendGuide.spend.dailySafeToday)}
                </div>
                <div className="text-[11px] text-[#8B95A5] mt-1">
                  Daily limit · {persona.daysLeftInMonth}d
                </div>
              </div>
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="font-mono tabular-nums text-xl font-bold text-white">
                  {formatINR(saveSpendGuide.spend.weeklySafeToday)}
                </div>
                <div className="text-[11px] text-[#8B95A5] mt-1">
                  Weekly limit · {formatINR(saveSpendGuide.spend.remainingWants)} left
                </div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">Needs</span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.spend.needsMonthly)}/mo
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">Wants</span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.spend.wantsMonthly)}/mo
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">Ideal Spend Cap</span>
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
                <h3 className="text-base font-semibold text-white">Monthly Save</h3>
              </div>
              <span className="font-mono tabular-nums text-lg font-bold text-[#00D084]">
                {formatINR(saveSpendGuide.save.totalMonthly)}/mo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="font-mono tabular-nums text-xl font-bold text-[#00D084]">
                  {formatINR(saveSpendGuide.save.totalInvestBudget)}
                </div>
                <div className="text-[11px] text-[#8B95A5] mt-1">Invest &amp; backup / mo</div>
              </div>
              <div className="bg-[#121517] border border-white/[0.06] rounded-lg p-3.5">
                <div className="font-mono tabular-nums text-xl font-bold text-white">
                  {formatINR(saveSpendGuide.save.yearlyBillsMonthly)}
                </div>
                <div className="text-[11px] text-[#8B95A5] mt-1">Yearly bills / mo</div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">
                  Emergency Top-Up{' '}
                  {saveSpendGuide.save.monthsToFullEmergency
                    ? `(~${saveSpendGuide.save.monthsToFullEmergency}m)`
                    : '(Done)'}
                </span>
                <span className="font-mono tabular-nums font-medium text-white">
                  {formatINR(saveSpendGuide.save.emergencyTopUpMonthly)}/mo
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">Long-Term Invest</span>
                <span className="font-mono tabular-nums font-medium text-[#00D084]">
                  {formatINR(saveSpendGuide.save.longTermInvestMonthly)}/mo
                </span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#9AA5B4]">Ideal Save Target</span>
                <span className="font-mono tabular-nums text-[#00D084]">
                  {formatINR(saveSpendGuide.recommended.totalSaveMonthly)}/mo (
                  {saveSpendGuide.recommended.savePct}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Monthly Investment Plan */}
      <section className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#00D084] font-medium">
              <TrendingUp className="w-4 h-4" />
              <span>
                {persona.name} · {persona.riskProfile} · Rates as of 28 Nov 2026
              </span>
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-bold text-white">
              Monthly Investment Plan ({formatINR(investmentPlan.totalMonthlyInvest)}/mo)
            </h2>
          </div>

          <div className="flex items-center gap-4 text-right">
            <div>
              <div className="text-[11px] text-[#8B95A5]">5Y Est.</div>
              <div className="font-mono tabular-nums text-base font-bold text-white">
                {formatINR(investmentPlan.totalProjected5Y)}
              </div>
            </div>
            <div className="pl-4 border-l border-white/[0.08]">
              <div className="text-[11px] text-[#8B95A5]">10Y Est.</div>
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

        {/* Monthly Investment Cards */}
        <div className="space-y-3">
          {investmentPlan.items.map((item: any) => {
            const key = `${item.dbId}-${item.purpose}`;
            const isExpanded = !!expandedItems[key];

            return (
              <div
                key={key}
                className="rp-card bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-[#00D084] font-semibold">{item.dbId}</span>
                      <span className="text-white/20">·</span>
                      <span className="text-[#C2CBD6] font-medium">{item.purpose}</span>
                    </div>

                    <h3 className="text-base font-semibold text-white">{item.name}</h3>
                    <div className="text-xs text-[#8B95A5]">
                      {item.publishedRate !== null
                        ? `${item.publishedRate}% p.a. (official fixed)`
                        : `~${item.assumedRate}% illustrative`}
                    </div>
                  </div>

                  {/* Right: Monthly ₹ + 5Y/10Y + Learn more + Ask Co-Pilot */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/[0.06] shrink-0">
                    <div className="text-left lg:text-right">
                      <div className="font-mono tabular-nums text-2xl font-bold text-[#00D084]">
                        {formatINR(item.monthlyAmount)}
                        <span className="text-xs font-sans font-normal text-[#8B95A5]">/mo</span>
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-[#8B95A5]">
                        {item.sharePct}% share
                      </div>
                    </div>

                    <div className="text-left lg:text-right pl-4 border-l border-white/[0.08] space-y-1">
                      <div className="text-[11px] text-[#8B95A5]">
                        5Y{' '}
                        <span className="font-mono tabular-nums text-white font-medium">
                          {formatINR(item.projected5Y)}
                        </span>
                        <span className="mx-1.5">·</span>
                        10Y{' '}
                        <span className="font-mono tabular-nums text-[#00D084] font-semibold">
                          {formatINR(item.projected10Y)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 pt-0.5">
                        <button
                          type="button"
                          onClick={() => toggleItemDetails(key)}
                          className="text-[11px] font-medium text-[#C2CBD6] hover:text-white cursor-pointer"
                        >
                          {isExpanded ? 'Hide details' : 'Learn more'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openCopilotWithQuestion(
                              `Should I put ${formatINR(item.monthlyAmount)}/month into ${item.name} (${item.dbId}) for ${item.purpose}? Explain clearly.`
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00D084] hover:underline cursor-pointer"
                        >
                          <MessageSquareText className="w-3 h-3" />
                          <span>Ask Co-Pilot</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-white/[0.06] text-xs text-[#9AA5B4] space-y-1.5">
                    <p>{item.why}</p>
                    <div className="flex flex-wrap gap-4 text-[11px] text-[#8B95A5]">
                      <span>Category: {item.category}</span>
                      <span>Min: {item.minEntry}</span>
                      <span>Tenure: {item.tenure}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Yearly Bills Sinking Fund Parking Note */}
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#A855F7] shrink-0" />
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono tabular-nums text-sm font-bold text-white">
                {formatINR(investmentPlan.sinkingParking.monthlyAmount)}/mo
              </span>
              <span className="text-xs text-[#9AA5B4]">
                Yearly-bills fund · {investmentPlan.sinkingParking.where}
              </span>
              <InfoTip
                label="Yearly-bills parking note"
                text={investmentPlan.sinkingParking.why}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveScreen('investments')}
            className="rp-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E6ECF2] bg-[#1A1F24] hover:bg-[#232A31] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse Options</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
