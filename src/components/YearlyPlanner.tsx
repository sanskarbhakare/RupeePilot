import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  CalendarClock,
  MessageSquareText,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatINR, formatINRCompact, MONTH_NAMES } from '../engine/finance.js';
import { DEMO_CURRENT_MONTH } from '../data/personas.js';
import { InfoTip } from './InfoTip';

function YearlyTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-[#171B1F] border border-white/[0.12] rounded-lg px-4 py-3 shadow-xl min-w-[210px]">
      <div className="text-xs font-semibold text-white mb-2">{label} Monthly Plan</div>
      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between gap-4">
          <span className="text-[#9AA5B4]">Regular Spending</span>
          <span className="font-mono tabular-nums text-white">{formatINR(row.baseline)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-amber-400">Big Bills Due</span>
          <span className="font-mono tabular-nums text-amber-300">{formatINR(row.spikesTotal)}</span>
        </div>
        <div className="flex justify-between gap-4 pt-1.5 border-t border-white/[0.08]">
          <span className="text-[#00D084]">Monthly Savings Set Aside</span>
          <span className="font-mono tabular-nums text-[#00D084]">{formatINR(row.sinkingDeduction)}</span>
        </div>
        {row.spikes.length > 0 && (
          <div className="pt-1.5 border-t border-white/[0.08] space-y-1">
            {row.spikes.map((s: any) => (
              <div key={s.id} className="flex justify-between gap-3 text-[11px] text-[#D8DEE6]">
                <span>{s.name}</span>
                <span className="font-mono tabular-nums">{formatINR(s.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function YearlyPlanner() {
  const {
    persona,
    allocations,
    yearlyPlanData,
    addGoal,
    updateGoal,
    deleteGoal,
    openCopilotWithQuestion,
  } = useFinance();

  // Editable Upcoming Spikes / Yearly Bills state
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newMonth, setNewMonth] = useState('6');
  const [newPriority, setNewPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [goalError, setGoalError] = useState<string | null>(null);

  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editMonth, setEditMonth] = useState('6');
  const [editPriority, setEditPriority] = useState<'high' | 'medium' | 'low'>('high');

  const sortedUpcomingSpikes = useMemo(() => {
    return [...persona.goals]
      .map((g: any) => {
        const monthsAway = ((g.dueMonth - DEMO_CURRENT_MONTH + 12) % 12) || 12;
        return {
          ...g,
          dueMonthName: MONTH_NAMES[g.dueMonth - 1],
          monthsAway,
          monthlySinkingShare: Math.round(g.amount / 12),
        };
      })
      .sort((a, b) => a.monthsAway - b.monthsAway);
  }, [persona.goals]);

  const peakMonth = useMemo(() => {
    return yearlyPlanData.reduce(
      (max, curr) => (curr.totalOutflow > max.totalOutflow ? curr : max),
      yearlyPlanData[0]
    );
  }, [yearlyPlanData]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const err = addGoal({
      name: newName,
      amount: Number(newAmount.replace(/,/g, '')),
      dueMonth: Number(newMonth),
      priority: newPriority,
    });
    if (err) {
      setGoalError(err);
      return;
    }
    setGoalError(null);
    setNewName('');
    setNewAmount('');
    setNewMonth('6');
    setNewPriority('high');
    setShowAddGoal(false);
  };

  const handleSaveEditGoal = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const err = updateGoal(id, {
      name: editName,
      amount: Number(editAmount.replace(/,/g, '')),
      dueMonth: Number(editMonth),
      priority: editPriority,
    });
    if (err) {
      setGoalError(err);
      return;
    }
    setGoalError(null);
    setEditingGoalId(null);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#8B95A5]">
            {persona.name} · {persona.goals.length} bills
          </div>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Yearly Bills Planner
            </h1>
            <InfoTip
              label="Yearly bills info"
              text="Splits annual fees, Diwali, and travel into steady monthly savings. Numbers calculated in code, not by AI."
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCopilotWithQuestion('How does saving a little every month for big yearly bills work?')}
          className="rp-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#171B1F] hover:bg-[#1E242B] border border-white/[0.08] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquareText className="w-4 h-4 text-[#00D084]" />
          <span>Ask Co-Pilot</span>
        </button>
      </div>

      {/* Monthly Savings Callout Strip */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#00D084]">
            {formatINR(allocations.sinking)}
            <span className="text-sm font-sans font-normal text-[#8B95A5] ml-1">/ month</span>
          </div>
          <div className="mt-1 text-xs text-[#8B95A5]">
            Monthly Sinking Fund · {allocations.sinkingShare}% of income
          </div>
        </div>

        <div className="md:border-l md:border-white/[0.08] md:pl-6">
          <div className="font-mono tabular-nums text-3xl font-bold text-white">
            {formatINR(allocations.yearlyGoalsTotal)}
          </div>
          <div className="mt-1 text-xs text-[#8B95A5]">
            Yearly Bills Total · Peak {peakMonth.monthName}
          </div>
        </div>

        <div className="md:border-l md:border-white/[0.08] md:pl-6 flex flex-col justify-center">
          <div className="flex items-center gap-2">
            <span
              className={`text-xl font-bold ${
                allocations.feasible ? 'text-[#00D084]' : 'text-amber-400'
              }`}
            >
              {allocations.feasible ? 'Comfortable' : 'Over 35% Cap'}
            </span>
            <InfoTip
              label="Plan status details"
              text={
                allocations.feasible
                  ? 'Annual bills stay under 35% of monthly income.'
                  : `Spread goals over ${allocations.suggestedStretchMonths} months to ease cashflow.`
              }
            />
          </div>
          <div className="mt-1 text-xs text-[#8B95A5]">
            Plan Status · {allocations.sinkingShare}% / 35% limit
          </div>
        </div>
      </div>

      {!allocations.feasible && (
        <div className="bg-amber-950/30 border border-amber-500/35 rounded-xl px-5 py-3 flex items-center gap-3 text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Yearly bills take {allocations.sinkingShare}% of income; stretch to {allocations.suggestedStretchMonths} months.
          </span>
        </div>
      )}

      {/* 12-Month Stacked Bar Chart */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-white">12-Month Cashflow</h2>
            <InfoTip
              label="Chart info"
              text={`Regular monthly costs plus annual spikes vs ${formatINR(persona.income)} income.`}
            />
          </div>
          <div className="flex items-center gap-5 text-xs text-[#9AA5B4]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2D6CDF]" />
              Regular
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              Yearly Bills
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#00D084]" />
              Income
            </span>
          </div>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={yearlyPlanData} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="monthName"
                tick={{ fill: '#8B95A5', fontSize: 12 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatINRCompact(val)}
                tick={{ fill: '#8B95A5', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                width={76}
              />
              <Tooltip content={<YearlyTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <ReferenceLine
                y={persona.income}
                stroke="#00D084"
                strokeDasharray="5 4"
                strokeWidth={1.5}
              />
              <Bar dataKey="baseline" stackId="cashflow" fill="#2D6CDF" radius={[0, 0, 4, 4]} maxBarSize={42} />
              <Bar dataKey="spikesTotal" stackId="cashflow" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Editable Upcoming Spikes & Sinking Schedule Cards */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-[#00D084] shrink-0" />
            <h2 className="text-base font-semibold text-white">
              Upcoming Yearly Bills
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddGoal((v) => !v);
              setGoalError(null);
            }}
            className="rp-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg self-start cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bill</span>
          </button>
        </div>

        {/* Add New Yearly Bill Inline Form */}
        {showAddGoal && (
          <form
            onSubmit={handleAddGoal}
            className="bg-[#0B0D11] border border-white/[0.1] rounded-lg p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Bill name"
                aria-label="Bill Name"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
              />
              <select
                value={newMonth}
                onChange={(e) => setNewMonth(e.target.value)}
                aria-label="Due Month"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'high' | 'medium' | 'low')}
                aria-label="Priority"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <input
                type="number"
                min={500}
                required
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="Yearly ₹"
                aria-label="Yearly Amount"
                className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
              />
            </div>
            {goalError && <p className="text-xs text-amber-400">{goalError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rp-btn px-3.5 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
              >
                Save Bill
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddGoal(false);
                  setGoalError(null);
                }}
                className="px-3 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {goalError && !showAddGoal && <p className="text-xs text-amber-400">{goalError}</p>}

        {sortedUpcomingSpikes.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#8B95A5]">
            No yearly bills yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedUpcomingSpikes.map((spike) => {
              const isEditing = editingGoalId === spike.id;
              const cycleProgressPct = Math.min(
                100,
                Math.max(8, Math.round(((12 - spike.monthsAway + 1) / 12) * 100))
              );

              if (isEditing) {
                return (
                  <form
                    key={spike.id}
                    onSubmit={(e) => handleSaveEditGoal(e, spike.id)}
                    className="bg-[#0B0D11] border border-[#00D084]/45 rounded-xl p-4 space-y-3"
                  >
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      aria-label="Bill Name"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#121517] border border-[#00D084] rounded text-white focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editMonth}
                        onChange={(e) => setEditMonth(e.target.value)}
                        aria-label="Due Month"
                        className="px-2 py-1.5 text-xs bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                      >
                        {MONTH_NAMES.map((m, idx) => (
                          <option key={m} value={idx + 1}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(e.target.value as 'high' | 'medium' | 'low')
                        }
                        aria-label="Priority"
                        className="px-2 py-1.5 text-xs bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="number"
                        min={100}
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        aria-label="Yearly Amount"
                        className="w-32 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                      />
                      <span className="font-mono tabular-nums text-xs text-[#00D084]">
                        {formatINR(Math.round((Number(editAmount) || 0) / 12))} / month
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="submit"
                        aria-label="Save yearly bill"
                        className="rp-btn p-1.5 bg-[#00D084] text-[#07140E] rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoalId(null);
                          setGoalError(null);
                        }}
                        aria-label="Cancel edit"
                        className="p-1.5 text-[#8B95A5] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={spike.id}
                  className="rp-card bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  {/* Name + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{spike.name}</h3>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8B95A5]">
                        <span>{spike.dueMonthName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{spike.priority || 'high'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openCopilotWithQuestion(
                            `How do I save ${formatINR(spike.amount)} for ${spike.name} by ${spike.dueMonthName}?`
                          )
                        }
                        aria-label={`Ask Co-Pilot about ${spike.name}`}
                        title="Ask Co-Pilot"
                        className="p-1.5 text-[#00D084] hover:bg-white/[0.05] rounded cursor-pointer"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoalId(spike.id);
                          setEditName(spike.name);
                          setEditAmount(String(spike.amount));
                          setEditMonth(String(spike.dueMonth));
                          setEditPriority(spike.priority || 'high');
                          setGoalError(null);
                        }}
                        aria-label={`Edit ${spike.name}`}
                        className="p-1.5 text-[#6E7887] hover:text-white rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGoal(spike.id)}
                        aria-label={`Delete ${spike.name}`}
                        className="p-1.5 text-[#6E7887] hover:text-red-400 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Large ₹X / month + Yearly Amount */}
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-mono tabular-nums text-2xl font-bold text-[#00D084]">
                      {formatINR(spike.monthlySinkingShare)}{' '}
                      <span className="text-xs font-sans font-normal text-[#8B95A5]">/ month</span>
                    </div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-[#D8DEE6]">
                      {formatINR(spike.amount)}/yr
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div
                    role="progressbar"
                    aria-label={`${spike.name} cycle readiness`}
                    aria-valuenow={cycleProgressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full bg-[#171B1F] rounded-full overflow-hidden"
                  >
                    <div
                      className="rp-progress-fill h-full bg-[#00D084] rounded-full"
                      style={{ width: `${cycleProgressPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
