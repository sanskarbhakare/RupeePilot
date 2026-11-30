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
import { ShieldAlert, ShieldCheck, Info } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { INVESTMENT_BUCKETS, RISK_ALLOCATIONS } from '../data/personas.js';
import { formatINR, formatINRCompact, sipProjectionTable } from '../engine/finance.js';
import { InvestmentDatabasePanel } from './InvestmentDatabasePanel';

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
    <div className="space-y-8">
      {/* Header & Risk Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="text-xs text-[#8B95A5]">
            {persona.name} · Monthly Save & Invest Budget {formatINR(allocations.invest)}
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Where to Save & Invest
          </h1>
          <p className="mt-1 text-sm text-[#8B95A5]">
            Simple Indian savings and investment categories matched to your comfort level — no brand names.
          </p>
        </div>

        {/* Risk Profile Selector */}
        <div className="flex flex-col items-start lg:items-end gap-1.5">
          <span className="text-xs text-[#8B95A5]">Choose Your Comfort Level</span>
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
                  className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Prominent Educational Disclaimer */}
      <div className="bg-[#121517] border border-white/[0.1] rounded-xl px-5 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#C2CBD6]">
        <Info className="w-4 h-4 text-[#00D084] shrink-0 mt-0.5" />
        <span>
          <strong className="text-white">For learning only — not SEBI-registered investment advice.</strong>{' '}
          Includes your {persona.name} investment options database (official Govt/RBI rates + general fund categories) for educational comparison. Always read current scheme documents before investing.
        </span>
      </div>

      {/* Emergency Fund Progress Section */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {emergencyFundStatus.isMet ? (
              <ShieldCheck className="w-5 h-5 text-[#00D084] shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <h2 className="text-base font-semibold text-white">
                Emergency Cash Goal (6 Months of Needs)
              </h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Safe backup target: {formatINR(emergencyFundStatus.monthlyNeeds)} × 6 months ={' '}
                <span className="font-mono tabular-nums text-[#E6ECF2]">
                  {formatINR(emergencyFundStatus.target)}
                </span>
              </p>
            </div>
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
                  className="w-32 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#0B0D11] border border-[#00D084] rounded-md text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Save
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
                className="px-3 py-1.5 text-xs font-medium text-[#D8DEE6] bg-[#1A1F24] hover:bg-[#232A31] rounded-lg cursor-pointer"
              >
                Edit Saved Cash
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
            <div className="text-xs text-[#8B95A5]">Saved Right Now</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
              {formatINR(emergencyFundStatus.saved)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8B95A5]">Months Covered</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#00D084]">
              {emergencyFundStatus.monthsCovered}{' '}
              <span className="text-sm font-sans font-normal text-[#8B95A5]">/ 6.0 months</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8B95A5]">Still Needed</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
              {emergencyFundStatus.shortfall > 0 ? formatINR(emergencyFundStatus.shortfall) : 'Goal Reached'}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-[#8B95A5] mb-1.5">
            <span>Progress toward 6 months</span>
            <span className="font-mono tabular-nums text-white">{emergencyFundStatus.progressPct}%</span>
          </div>
          <div className="h-2.5 w-full bg-[#0B0D11] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                emergencyFundStatus.isMet ? 'bg-[#00D084]' : 'bg-amber-400'
              }`}
              style={{ width: `${emergencyFundStatus.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category-Only Asset Bucket Cards */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-semibold text-white">
            Suggested {riskConfig.label} Split
          </h2>
          <p className="text-xs text-[#8B95A5]">{riskConfig.summary}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {INVESTMENT_BUCKETS.map((bucket) => {
            const weight = riskConfig.weights[bucket.id] || 0;
            const monthlyAmount = Math.round((allocations.invest * weight) / 100);
            return (
              <div
                key={bucket.id}
                className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-[#8B95A5]">{bucket.category}</div>
                  <h3 className="mt-1 text-base font-semibold text-white">{bucket.name}</h3>

                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="font-mono tabular-nums text-xl font-bold text-[#00D084]">
                      {weight}%
                    </span>
                    <span className="font-mono tabular-nums text-sm font-medium text-white">
                      {formatINR(monthlyAmount)}/mo
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 bg-[#0B0D11] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#00D084] rounded-full transition-all duration-200"
                      style={{ width: `${weight}%` }}
                    />
                  </div>

                  <p className="mt-3.5 text-xs text-[#9AA5B4] leading-relaxed">
                    {bucket.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06] space-y-1 text-[11px] text-[#8B95A5]">
                  <div>
                    Best for: <span className="text-[#D8DEE6]">{bucket.horizon}</span>
                  </div>
                  <div>
                    Typical return:{' '}
                    <span className="font-mono tabular-nums text-[#D8DEE6]">{bucket.indicativeRange}</span>
                  </div>
                  <div className="text-[#7E8898] pt-1">{bucket.taxNote}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive SIP Growth Calculator */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Monthly SIP Growth Calculator</h2>
            <p className="text-xs text-[#8B95A5] mt-0.5">
              See how your monthly savings can grow in 1, 3, 5, and 10 years
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#8B95A5] mr-1">Expected Yearly Return:</span>
            {RETURN_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setAnnualReturn(rate)}
                className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-colors cursor-pointer ${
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
              Monthly SIP Amount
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
                  aria-label="Exact monthly SIP amount"
                  className="w-28 px-2.5 py-1 text-sm font-mono tabular-nums font-semibold bg-[#121517] border border-white/[0.12] rounded-md text-[#00D084] focus:outline-none focus:border-[#00D084]"
                />
                <span className="text-xs text-[#8B95A5]">/mo</span>
              </div>
              <button
                type="button"
                onClick={() => setSipMonthly(Math.max(500, allocations.invest))}
                className="text-xs text-[#8B95A5] hover:text-white underline cursor-pointer"
              >
                Use My Budget ({formatINR(allocations.invest)})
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

        {/* Chart + Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 h-[250px]">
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
                  <th className="py-2.5 pr-3 font-medium">Time</th>
                  <th className="py-2.5 px-3 font-medium text-right">You Put In</th>
                  <th className="py-2.5 px-3 font-medium text-right">Est. Growth</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {sipRows.map((row) => (
                  <tr key={row.years} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 font-medium text-white">{row.label}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#C2CBD6]">
                      {formatINR(row.invested)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#00D084]">
                      +{formatINR(row.gains)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-white">
                      {formatINR(row.futureValue)}
                      {row.futureValue >= 1e5 && (
                        <span className="block text-[11px] font-normal text-[#8B95A5]">
                          {formatINRCompact(row.futureValue)}
                        </span>
                      )}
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
