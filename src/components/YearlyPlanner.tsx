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
            {persona.name} · Plan Big Bills Ahead of Time
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Yearly Bills & Savings Plan
          </h1>
          <p className="mt-1 text-sm text-[#8B95A5]">
            Turn big once-a-year bills (fees, travel, Diwali, insurance) into small monthly savings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCopilotWithQuestion('How does saving a little every month for big yearly bills work?')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#171B1F] hover:bg-[#1E242B] border border-white/[0.08] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquareText className="w-4 h-4 text-[#00D084]" />
          <span>Ask Co-Pilot to Explain</span>
        </button>
      </div>

      {/* Monthly Savings Callout Strip */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <div className="text-xs text-[#8B95A5]">Save Every Month for Yearly Bills</div>
          <div className="mt-1.5 font-mono tabular-nums text-3xl font-bold text-[#00D084]">
            {formatINR(allocations.sinking)}
            <span className="text-sm font-sans font-normal text-[#8B95A5] ml-1">/mo</span>
          </div>
          <p className="mt-1 text-xs text-[#9AA5B4]">
            Set aside first ({allocations.sinkingShare}% of your monthly income).
          </p>
        </div>

        <div className="md:border-l md:border-white/[0.08] md:pl-6">
          <div className="text-xs text-[#8B95A5]">Total Yearly Bills Covered</div>
          <div className="mt-1.5 font-mono tabular-nums text-3xl font-bold text-white">
            {formatINR(allocations.yearlyGoalsTotal)}
          </div>
          <p className="mt-1 text-xs text-[#9AA5B4]">
            {persona.goals.length} planned bills · Biggest month: {peakMonth.monthName} ({formatINR(peakMonth.spikesTotal)}).
          </p>
        </div>

        <div className="md:border-l md:border-white/[0.08] md:pl-6 flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#8B95A5]">Is This Plan Comfortable?</div>
            <div
              className={`mt-1.5 text-lg font-semibold ${
                allocations.feasible ? 'text-[#00D084]' : 'text-amber-400'
              }`}
            >
              {allocations.feasible ? 'Yes — Easy to Handle' : 'Too Heavy (Over 35%)'}
            </div>
          </div>
          <p className="mt-1 text-xs text-[#9AA5B4]">
            {allocations.feasible
              ? 'Your yearly bills fit well without squeezing daily expenses.'
              : `Try spreading these goals over ${allocations.suggestedStretchMonths} months to keep life comfortable.`}
          </p>
        </div>
      </div>

      {!allocations.feasible && (
        <div className="bg-amber-950/30 border border-amber-500/35 rounded-xl px-5 py-3.5 flex items-center gap-3 text-xs sm:text-sm text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Yearly bills currently need {allocations.sinkingShare}% of your monthly income. Lower or spread out a goal below so it stays under 35%.
          </span>
        </div>
      )}

      {/* 12-Month Stacked Bar Chart */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-base font-semibold text-white">12-Month Spending & Big Bills Chart</h2>
            <p className="text-xs text-[#8B95A5] mt-0.5">
              Compare regular monthly costs + big bills against your monthly income ({formatINR(persona.income)})
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#9AA5B4]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2D6CDF]" />
              Regular Costs
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              Big Yearly Bills
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#00D084]" />
              Monthly Income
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

      {/* Editable Upcoming Spikes & Sinking Schedule Window */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="w-5 h-5 text-[#00D084] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Upcoming Spikes & Monthly Savings Schedule
              </h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Add, edit, or delete any yearly bill — the chart and monthly savings update right away.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddGoal((v) => !v);
              setGoalError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg self-start cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Yearly Bill</span>
          </button>
        </div>

        {/* Add New Yearly Bill Inline Form */}
        {showAddGoal && (
          <form
            onSubmit={handleAddGoal}
            className="bg-[#0B0D11] border border-white/[0.1] rounded-lg p-4 space-y-3"
          >
            <div className="text-xs font-medium text-white">Add a Big Yearly Bill or Goal</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Bill name (e.g. Car Insurance)"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
              />
              <select
                value={newMonth}
                onChange={(e) => setNewMonth(e.target.value)}
                aria-label="Due month"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    Due in {m}
                  </option>
                ))}
              </select>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'high' | 'medium' | 'low')}
                aria-label="Priority"
                className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
              >
                <option value="high">Must Pay (High)</option>
                <option value="medium">Important (Medium)</option>
                <option value="low">Flexible (Low)</option>
              </select>
              <input
                type="number"
                min={500}
                required
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="Total Amount (₹)"
                className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
              />
            </div>
            {goalError && <p className="text-xs text-amber-400">{goalError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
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
            No yearly bills added yet. Click &quot;Add Yearly Bill&quot; above to plan fees, travel, or festivals.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-[#8B95A5]">
                  <th className="py-3 pr-4 font-medium">Yearly Bill / Goal</th>
                  <th className="py-3 px-4 font-medium">Due Month</th>
                  <th className="py-3 px-4 font-medium">Priority</th>
                  <th className="py-3 px-4 font-medium text-right">Total Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Save Per Month</th>
                  <th className="py-3 pl-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {sortedUpcomingSpikes.map((spike) => {
                  const isEditing = editingGoalId === spike.id;
                  if (isEditing) {
                    return (
                      <tr key={spike.id} className="bg-[#0B0D11]/80">
                        <td className="py-3 pr-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-[#121517] border border-[#00D084] rounded text-white focus:outline-none"
                          />
                        </td>
                        <td className="py-3 px-2">
                          <select
                            value={editMonth}
                            onChange={(e) => setEditMonth(e.target.value)}
                            className="px-2 py-1.5 text-xs bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                          >
                            {MONTH_NAMES.map((m, idx) => (
                              <option key={m} value={idx + 1}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-2">
                          <select
                            value={editPriority}
                            onChange={(e) =>
                              setEditPriority(e.target.value as 'high' | 'medium' | 'low')
                            }
                            className="px-2 py-1.5 text-xs bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                          >
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                          </select>
                        </td>
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min={100}
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-28 px-2.5 py-1.5 text-xs text-right font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                          />
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-xs text-[#8B95A5]">
                          {formatINR(Math.round((Number(editAmount) || 0) / 12))}/mo
                        </td>
                        <td className="py-3 pl-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => handleSaveEditGoal(e, spike.id)}
                              aria-label="Save yearly bill"
                              className="p-1.5 bg-[#00D084] text-[#07140E] rounded cursor-pointer"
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
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={spike.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 pr-4 font-medium text-white">{spike.name}</td>
                      <td className="py-3.5 px-4 text-[#C2CBD6]">
                        {spike.dueMonthName}{' '}
                        <span className="text-xs text-[#8B95A5]">
                          ({spike.monthsAway} {spike.monthsAway === 1 ? 'mo' : 'mos'} away)
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#9AA5B4] capitalize">
                        {spike.priority || 'high'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white">
                        {formatINR(spike.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#00D084]">
                        {formatINR(spike.monthlySinkingShare)}/mo
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              openCopilotWithQuestion(
                                `How do I save ${formatINR(spike.amount)} for ${spike.name} by ${spike.dueMonthName}?`
                              )
                            }
                            className="text-xs font-medium text-[#00D084] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            Ask Co-Pilot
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
                            className="p-1 text-[#6E7887] hover:text-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGoal(spike.id)}
                            aria-label={`Delete ${spike.name}`}
                            className="p-1 text-[#6E7887] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
