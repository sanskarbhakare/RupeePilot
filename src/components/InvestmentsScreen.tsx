import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ShieldAlert, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { INVESTMENT_BUCKETS, RISK_ALLOCATIONS } from '../data/personas.js';
import { formatINR, formatINRCompact, sipProjectionTable } from '../engine/finance.js';
import { InvestmentDatabasePanel } from './InvestmentDatabasePanel';
import { InfoTip } from './InfoTip';

const RISK_OPTIONS: Array<'Conservative' | 'Balanced' | 'Growth'> = [
  'Conservative',
  'Balanced',
  'Growth',
];

const RETURN_RATES = [8, 10.5, 12, 14];

function SipTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-[#171B1F] border border-white/[0.12] rounded-lg px-4 py-3 shadow-xl min-w-[200px]">
      <div className="text-xs font-semibold text-white mb-2">After {label}</div>
      <div className="space-y-1 text-xs">
        <div className="flex justify-between gap-4">
          <span className="text-[#9AA5B4]">Money You Put In</span>
          <span className="font-mono tabular-nums text-white">{formatINR(row.invested)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[#00D084]">Estimated Growth</span>
          <span className="font-mono tabular-nums text-[#00D084]">{formatINR(row.gains)}</span>
        </div>
        <div className="flex justify-between gap-4 pt-1.5 border-t border-white/[0.08]">
          <span className="text-white font-medium">Total Value</span>
          <span className="font-mono tabular-nums font-semibold text-white">
            {formatINR(row.futureValue)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function InvestmentsScreen() {
  const {
    persona,
    allocations,
    emergencyFundStatus,
    updateRiskProfile,
    updateEmergencySaved,
    openCopilotWithQuestion,
  } = useFinance();

  const riskMap = RISK_ALLOCATIONS as Record<
    string,
    { label: string; shortLabel?: string; expectedReturn: number; summary: string; weights: Record<string, number> }
  >;
  const riskConfig = riskMap[persona.riskProfile] || riskMap.Balanced;

  const [sipMonthly, setSipMonthly] = useState<number>(Math.max(500, allocations.invest));
  const [annualReturn, setAnnualReturn] = useState<number>(riskConfig.expectedReturn);
  const [editingEf, setEditingEf] = useState(false);
  const [efDraft, setEfDraft] = useState(String(persona.emergencyFundSaved));
  const [expandedBuckets, setExpandedBuckets] = useState<Record<string, boolean>>({});

  const toggleBucketDetails = (id: string) => {
    setExpandedBuckets((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    setSipMonthly(Math.max(500, Math.round(allocations.invest / 100) * 100));
  }, [persona.id, allocations.invest]);

  useEffect(() => {
    const cfg = riskMap[persona.riskProfile] || riskMap.Balanced;
    setAnnualReturn(cfg.expectedReturn);
  }, [persona.riskProfile]);

  useEffect(() => {
    setEfDraft(String(persona.emergencyFundSaved));
    setEditingEf(false);
  }, [persona.id, persona.emergencyFundSaved]);

  const sipRows = useMemo(
    () =>
      sipProjectionTable({ monthly: sipMonthly, annualReturn }).map((row) => ({
        ...row,
        label: `${row.years} ${row.years === 1 ? 'Year' : 'Years'}`,
      })),
    [sipMonthly, annualReturn]
  );

  const handleSaveEf = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(efDraft.replace(/,/g, '').trim());
    if (Number.isFinite(val) && val >= 0) {
      updateEmergencySaved(val);
      setEditingEf(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Header & Risk Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#8B95A5]">
            {persona.name} · {formatINR(allocations.invest)}/mo Budget
          </div>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Save &amp; Invest
            </h1>
            <InfoTip
              label="Save and invest info"
              text="Indian savings categories matched to your comfort level."
            />
          </div>
        </div>

        {/* Risk Profile Selector */}
        <div className="flex flex-col items-start lg:items-end gap-1.5">
          <span className="text-xs text-[#8B95A5]">Comfort Level</span>
          <div
            role="group"
            aria-label="Risk Profile Selector"
            className="flex items-center p-1 bg-[#121517] border border-white/[0.08] rounded-lg"
          >
            {RISK_OPTIONS.map((opt) => {
              const active = persona.riskProfile === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateRiskProfile(opt)}
                  className={`rp-btn px-4 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Grounding + Educational Notice (one line) */}
      <div className="bg-[#121517] border border-white/[0.1] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA5B4]">
        <span className="text-[#C2CBD6]">Numbers calculated in code, not by AI.</span>
        <span>Educational guidance, not investment advice.</span>
      </div>

      {/* Emergency Fund Progress Section */}
      <div className="rp-card bg-[#121517] border border-white/[0.08] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {emergencyFundStatus.isMet ? (
              <ShieldCheck className="w-5 h-5 text-[#00D084] shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <h2 className="text-base font-semibold text-white">Emergency Fund</h2>
            <InfoTip
              label="Emergency fund target info"
              text={`6 months of needs (${formatINR(emergencyFundStatus.monthlyNeeds)} × 6 = ${formatINR(emergencyFundStatus.target)}).`}
            />
          </div>

          <div className="flex items-center gap-3">
            {editingEf ? (
              <form onSubmit={handleSaveEf} className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={efDraft}
                  onChange={(e) => setEfDraft(e.target.value)}
                  aria-label="Saved emergency cash"
                  className="w-32 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#0B0D11] border border-[#00D084] rounded-md text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rp-btn px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Save Cash
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEf(false)}
                  className="px-2 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingEf(true)}
                className="rp-btn px-3 py-1.5 text-xs font-medium text-[#D8DEE6] bg-[#1A1F24] hover:bg-[#232A31] rounded-lg cursor-pointer"
              >
                Edit Cash
              </button>
            )}
            <button
              type="button"
              onClick={() => openCopilotWithQuestion('Is my emergency fund enough right now?')}
              className="text-xs font-medium text-[#00D084] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ask Co-Pilot
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-white">
              {formatINR(emergencyFundStatus.saved)}
            </div>
            <div className="mt-0.5 text-xs text-[#8B95A5]">Saved</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#00D084]">
              {emergencyFundStatus.monthsCovered} mos
            </div>
            <div className="mt-0.5 text-xs text-[#8B95A5]">Covered (of 6)</div>
          </div>
          <div>
            <div className="font-mono tabular-nums text-2xl font-bold text-white">
              {emergencyFundStatus.shortfall > 0 ? formatINR(emergencyFundStatus.shortfall) : 'Target Met'}
            </div>
            <div className="mt-0.5 text-xs text-[#8B95A5]">Shortfall</div>
          </div>
        </div>

        {/* Single-label progress bar */}
        <div className="mt-4">
          <div className="text-xs text-[#9AA5B4] mb-1.5 font-mono tabular-nums">
            {formatINR(emergencyFundStatus.saved)} / {formatINR(emergencyFundStatus.target)} ·{' '}
            {emergencyFundStatus.progressPct}%
          </div>
          <div className="h-2.5 w-full bg-[#0B0D11] rounded-full overflow-hidden">
            <div
              className={`rp-progress-fill h-full rounded-full ${
                emergencyFundStatus.isMet ? 'bg-[#00D084]' : 'bg-amber-400'
              }`}
              style={{ width: `${emergencyFundStatus.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category-Only Asset Bucket Cards */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">
              {riskConfig.label} Investing Guide
            </h2>
            <InfoTip label="Risk split details" text={riskConfig.summary} />
          </div>
          <span className="text-[11px] font-mono text-[#8B95A5] bg-[#121517] border border-white/[0.08] rounded-md px-2.5 py-1">
            Rates as of 28 Nov 2026
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {INVESTMENT_BUCKETS.map((bucket) => {
            const weight = riskConfig.weights[bucket.id] || 0;
            const monthlyAmount = Math.round((allocations.invest * weight) / 100);
            const isExpanded = !!expandedBuckets[bucket.id];
            return (
              <div
                key={bucket.id}
                className="rp-card bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono tabular-nums text-2xl font-bold text-[#00D084]">
                      {weight}%
                    </span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-white">
                      {formatINR(monthlyAmount)}/mo
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 bg-[#0B0D11] rounded-full overflow-hidden">
                    <div
                      className="rp-progress-fill h-full bg-[#00D084] rounded-full"
                      style={{ width: `${weight}%` }}
                    />
                  </div>

                  <h3 className="mt-3.5 text-sm font-semibold text-white">{bucket.name}</h3>
                  <p className="mt-1 text-xs text-[#9AA5B4] truncate">
                    {bucket.indicativeRange} · {bucket.horizon}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => toggleBucketDetails(bucket.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#00D084] hover:underline cursor-pointer"
                  >
                    <span>{isExpanded ? 'Hide details' : 'Learn more'}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-1.5 text-[11px] text-[#8B95A5]">
                      <p className="text-[#C2CBD6] leading-relaxed">{bucket.description}</p>
                      <div className="text-[#7E8898]">{bucket.taxNote}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive SIP Growth Calculator */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">SIP Simulator</h2>
            <InfoTip
              label="SIP simulator info"
              text="Project monthly savings over 1, 3, 5, and 10 years."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#8B95A5] mr-1">Return</span>
            {RETURN_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setAnnualReturn(rate)}
                className={`rp-btn px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md cursor-pointer ${
                  annualReturn === rate
                    ? 'bg-[#00D084] text-[#07140E] font-semibold'
                    : 'bg-[#0B0D11] text-[#9AA5B4] hover:text-white border border-white/[0.08]'
                }`}
              >
                {rate}%
              </button>
            ))}
          </div>
        </div>

        {/* Monthly SIP Slider + Editable Exact Input */}
        <div className="bg-[#0B0D11] border border-white/[0.06] rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <label htmlFor="sip-slider" className="text-xs font-medium text-[#C2CBD6]">
              Monthly SIP
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm text-[#8B95A5]">₹</span>
                <input
                  type="number"
                  min={500}
                  max={500000}
                  step={500}
                  value={sipMonthly}
                  onChange={(e) => setSipMonthly(Math.max(0, Number(e.target.value) || 0))}
                  aria-label="Monthly SIP amount"
                  className="w-28 px-2.5 py-1 text-sm font-mono tabular-nums font-semibold bg-[#121517] border border-white/[0.12] rounded-md text-[#00D084] focus:outline-none focus:border-[#00D084]"
                />
                <span className="text-xs text-[#8B95A5]">/mo</span>
              </div>
              <button
                type="button"
                onClick={() => setSipMonthly(Math.max(500, allocations.invest))}
                className="text-xs text-[#00D084] hover:underline cursor-pointer"
              >
                Use Budget
              </button>
            </div>
          </div>

          <input
            id="sip-slider"
            type="range"
            min={500}
            max={60000}
            step={500}
            value={Math.min(60000, sipMonthly)}
            onChange={(e) => setSipMonthly(Number(e.target.value))}
            className="w-full accent-[#00D084] cursor-pointer"
          />

          <div className="mt-1.5 flex justify-between font-mono tabular-nums text-[11px] text-[#6E7887]">
            <span>₹500</span>
            <span>₹15,000</span>
            <span>₹30,000</span>
            <span>₹45,000</span>
            <span>₹60,000</span>
          </div>
        </div>

        {/* Minimal 1 / 3 / 5 / 10 Year Hero Numbers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {sipRows.map((row) => (
            <div
              key={row.years}
              className="rp-card bg-[#0B0D11] border border-white/[0.06] rounded-lg p-4"
            >
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#00D084]">
                {formatINR(row.futureValue)}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#8B95A5]">
                <span className="font-semibold text-white">{row.years}Y</span>
                <span className="font-mono tabular-nums">+{formatINRCompact(row.gains)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Chart + Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sipRows} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8B95A5', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fill: '#8B95A5', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={74}
                />
                <Tooltip content={<SipTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="invested" stackId="sip" fill="#334155" radius={[0, 0, 4, 4]} maxBarSize={48} />
                <Bar dataKey="gains" stackId="sip" fill="#00D084" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-6 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-[#8B95A5]">
                  <th className="py-2.5 pr-3 font-medium">Horizon</th>
                  <th className="py-2.5 px-3 font-medium text-right">Invested</th>
                  <th className="py-2.5 px-3 font-medium text-right">Growth</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {sipRows.map((row) => (
                  <tr key={row.years} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 font-medium text-white">{row.years}Y</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#C2CBD6]">
                      {formatINR(row.invested)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#00D084]">
                      +{formatINR(row.gains)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-white">
                      {formatINR(row.futureValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Full Profile-Specific Investment Research Database */}
      <InvestmentDatabasePanel />
    </div>
  );
}
