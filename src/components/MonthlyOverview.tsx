import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  OctagonAlert,
  Pencil,
  Check,
  X,
  Plus,
  Trash2,
  RotateCcw,
  MessageSquareText,
  Users,
  SlidersHorizontal,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useFinance, ChildEntry } from '../context/FinanceContext';
import { formatINR } from '../engine/finance.js';
import { buildFinancialPlan } from '../engine/advisor.js';

const BUCKET_COLORS = {
  needs: '#3B82F6',
  wants: '#F59E0B',
  sinking: '#A855F7',
  invest: '#00D084',
};

function DonutTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-[#171B1F] border border-white/[0.12] rounded-lg px-3.5 py-2.5 shadow-xl">
      <div className="text-xs font-medium text-[#9AA5B4]">{item.name}</div>
      <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-white">
        {formatINR(item.value)}
        <span className="ml-2 text-xs font-normal text-[#8B95A5]">({item.pct}%)</span>
      </div>
    </div>
  );
}

export function MonthlyOverview() {
  const {
    persona,
    allocations,
    safeToSpendValue,
    wantsUtilizationPct,
    updateIncome,
    updateProfileInfo,
    updateRatios,
    addFixedExpense,
    updateFixedExpense,
    deleteFixedExpense,
    addExpense,
    updateExpense,
    deleteExpense,
    addChild,
    updateChild,
    deleteChild,
    resetActivePersona,
    openCopilotWithQuestion,
    setActiveScreen,
  } = useFinance();

  const financialPlan = React.useMemo(() => buildFinancialPlan(persona), [persona]);

  // Income editor state
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(String(persona.income));
  const [incomeError, setIncomeError] = useState<string | null>(null);

  // Profile & days-left editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileNameDraft, setProfileNameDraft] = useState(persona.profileName || '');
  const [cityDraft, setCityDraft] = useState(persona.city || '');
  const [daysLeftDraft, setDaysLeftDraft] = useState(String(persona.daysLeftInMonth));

  // Budget split ratio editor state
  const [editingSplit, setEditingSplit] = useState(false);
  const [needsPctDraft, setNeedsPctDraft] = useState(String(Math.round(persona.ratios.needs * 100)));
  const [wantsPctDraft, setWantsPctDraft] = useState(String(Math.round(persona.ratios.wants * 100)));
  const [investPctDraft, setInvestPctDraft] = useState(String(Math.round(persona.ratios.invest * 100)));
  const [splitError, setSplitError] = useState<string | null>(null);

  // Quick expense form under Safe-to-Spend
  const [showQuickExpense, setShowQuickExpense] = useState(false);
  const [quickCat, setQuickCat] = useState<'wants' | 'needs'>('wants');
  const [quickAmt, setQuickAmt] = useState('');
  const [quickNote, setQuickNote] = useState('');

  // Editable Fixed Monthly Bills window state
  const [showAddFixed, setShowAddFixed] = useState(false);
  const [newFixedName, setNewFixedName] = useState('');
  const [newFixedAmt, setNewFixedAmt] = useState('');
  const [editingFixedId, setEditingFixedId] = useState<string | null>(null);
  const [editFixedName, setEditFixedName] = useState('');
  const [editFixedAmt, setEditFixedAmt] = useState('');

  // Editable Recent Spending window state
  const [showAddRecent, setShowAddRecent] = useState(false);
  const [newRecentCat, setNewRecentCat] = useState<'wants' | 'needs'>('wants');
  const [newRecentAmt, setNewRecentAmt] = useState('');
  const [newRecentNote, setNewRecentNote] = useState('');
  const [newRecentDate, setNewRecentDate] = useState('2026-11-15');
  const [editingRecentId, setEditingRecentId] = useState<string | null>(null);
  const [editRecentCat, setEditRecentCat] = useState<'wants' | 'needs'>('wants');
  const [editRecentAmt, setEditRecentAmt] = useState('');
  const [editRecentNote, setEditRecentNote] = useState('');
  const [editRecentDate, setEditRecentDate] = useState('2026-11-15');

  // Editable Children Details window state (for Family profile)
  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('8');
  const [childClass, setChildClass] = useState('');
  const [childAnnualFee, setChildAnnualFee] = useState('');
  const [childMonthlyCost, setChildMonthlyCost] = useState('');
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editChildDraft, setEditChildDraft] = useState({
    name: '',
    age: '8',
    schoolClass: '',
    annualFee: '0',
    monthlyCost: '0',
  });

  useEffect(() => {
    setIncomeDraft(String(persona.income));
    setEditingIncome(false);
    setIncomeError(null);
    setProfileNameDraft(persona.profileName || '');
    setCityDraft(persona.city || '');
    setDaysLeftDraft(String(persona.daysLeftInMonth));
    setEditingProfile(false);
    setNeedsPctDraft(String(Math.round(persona.ratios.needs * 100)));
    setWantsPctDraft(String(Math.round(persona.ratios.wants * 100)));
    setInvestPctDraft(String(Math.round(persona.ratios.invest * 100)));
    setEditingSplit(false);
    setSplitError(null);
    setEditingFixedId(null);
    setEditingRecentId(null);
    setEditingChildId(null);
  }, [persona.id, persona.income]);

  const handleSaveIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(incomeDraft.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setIncomeError('Please enter a positive rupee amount.');
      return;
    }
    const minIncome = Math.ceil(allocations.yearlyGoalsTotal / 12);
    if (parsed < minIncome) {
      setIncomeError(`Income must be at least ${formatINR(minIncome)} to cover your yearly bills.`);
      return;
    }
    setIncomeError(null);
    updateIncome(parsed);
    setEditingIncome(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileInfo({
      profileName: profileNameDraft,
      city: cityDraft,
      daysLeftInMonth: Number(daysLeftDraft) || 15,
    });
    setEditingProfile(false);
  };

  const handleSaveSplit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(needsPctDraft);
    const w = Number(wantsPctDraft);
    const i = Number(investPctDraft);
    if (!Number.isFinite(n) || !Number.isFinite(w) || !Number.isFinite(i) || n < 0 || w < 0 || i < 0) {
      setSplitError('Enter valid percentages.');
      return;
    }
    if (Math.round(n + w + i) !== 100) {
      setSplitError(`Needs + Wants + Save must add up to 100% (currently ${Math.round(n + w + i)}%).`);
      return;
    }
    setSplitError(null);
    updateRatios({ needs: n / 100, wants: w / 100, invest: i / 100 });
    setEditingSplit(false);
  };

  const handleQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(quickAmt.replace(/,/g, '').trim());
    if (!Number.isFinite(amt) || amt <= 0) return;
    addExpense({ category: quickCat, amount: amt, note: quickNote });
    setQuickAmt('');
    setQuickNote('');
    setShowQuickExpense(false);
  };

  const handleAddFixed = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newFixedAmt.replace(/,/g, '').trim());
    if (!newFixedName.trim() || !Number.isFinite(amt) || amt < 0) return;
    addFixedExpense({ name: newFixedName, amount: amt });
    setNewFixedName('');
    setNewFixedAmt('');
    setShowAddFixed(false);
  };

  const handleSaveFixedEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const amt = Number(editFixedAmt.replace(/,/g, '').trim());
    if (!editFixedName.trim() || !Number.isFinite(amt) || amt < 0) return;
    updateFixedExpense(id, { name: editFixedName, amount: amt });
    setEditingFixedId(null);
  };

  const handleAddRecent = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newRecentAmt.replace(/,/g, '').trim());
    if (!Number.isFinite(amt) || amt <= 0) return;
    addExpense({
      category: newRecentCat,
      amount: amt,
      note: newRecentNote,
      date: newRecentDate,
    });
    setNewRecentAmt('');
    setNewRecentNote('');
    setShowAddRecent(false);
  };

  const handleSaveRecentEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const amt = Number(editRecentAmt.replace(/,/g, '').trim());
    if (!Number.isFinite(amt) || amt <= 0) return;
    updateExpense(id, {
      category: editRecentCat,
      amount: amt,
      note: editRecentNote,
      date: editRecentDate,
    });
    setEditingRecentId(null);
  };

  const handleAddChildSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!childName.trim()) return;
    addChild({
      name: childName,
      age: Number(childAge) || 0,
      schoolClass: childClass || 'School',
      annualFee: Number(childAnnualFee) || 0,
      monthlyCost: Number(childMonthlyCost) || 0,
    });
    setChildName('');
    setChildAge('8');
    setChildClass('');
    setChildAnnualFee('');
    setChildMonthlyCost('');
    setShowAddChild(false);
  };

  const handleSaveChildEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editChildDraft.name.trim()) return;
    updateChild(id, {
      name: editChildDraft.name,
      age: Number(editChildDraft.age) || 0,
      schoolClass: editChildDraft.schoolClass || 'School',
      annualFee: Number(editChildDraft.annualFee) || 0,
      monthlyCost: Number(editChildDraft.monthlyCost) || 0,
    });
    setEditingChildId(null);
  };

  const isOverBudget = wantsUtilizationPct >= 100;
  const isNearLimit = !isOverBudget && wantsUtilizationPct >= 80;
  const remainingWants = Math.max(0, allocations.wants - persona.spentSoFar.wants);
  const needsUtilizationPct =
    allocations.needs > 0
      ? Number(((persona.spentSoFar.needs / allocations.needs) * 100).toFixed(1))
      : 0;

  const fixedBillsTotal = (persona.fixedExpenses || []).reduce(
    (s: number, e: any) => s + (Number(e.amount) || 0),
    0
  );

  const familyChildren: ChildEntry[] = persona.children || [];
  const totalChildrenAnnualFee = familyChildren.reduce((s, c) => s + (c.annualFee || 0), 0);
  const totalChildrenMonthlyCost = familyChildren.reduce((s, c) => s + (c.monthlyCost || 0), 0);

  const donutData = [
    {
      key: 'needs',
      name: 'Needs (Essentials)',
      value: allocations.needs,
      pct: allocations.totalIncome > 0 ? Number(((allocations.needs / allocations.totalIncome) * 100).toFixed(1)) : 0,
      color: BUCKET_COLORS.needs,
    },
    {
      key: 'wants',
      name: 'Wants (Fun & Shopping)',
      value: allocations.wants,
      pct: allocations.totalIncome > 0 ? Number(((allocations.wants / allocations.totalIncome) * 100).toFixed(1)) : 0,
      color: BUCKET_COLORS.wants,
    },
    {
      key: 'sinking',
      name: 'Yearly Bills Savings',
      value: allocations.sinking,
      pct: allocations.totalIncome > 0 ? Number(((allocations.sinking / allocations.totalIncome) * 100).toFixed(1)) : 0,
      color: BUCKET_COLORS.sinking,
    },
    {
      key: 'invest',
      name: 'Save & Invest',
      value: allocations.invest,
      pct: allocations.totalIncome > 0 ? Number(((allocations.invest / allocations.totalIncome) * 100).toFixed(1)) : 0,
      color: BUCKET_COLORS.invest,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page Header & Editable Income Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-1">
          {editingProfile ? (
            <form
              onSubmit={handleSaveProfile}
              className="bg-[#121517] border border-white/[0.1] rounded-xl p-4 flex flex-wrap items-end gap-3"
            >
              <div>
                <label className="block text-[11px] text-[#8B95A5] mb-1">Name</label>
                <input
                  type="text"
                  value={profileNameDraft}
                  onChange={(e) => setProfileNameDraft(e.target.value)}
                  className="w-44 px-2.5 py-1.5 text-xs bg-[#0B0D11] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8B95A5] mb-1">City</label>
                <input
                  type="text"
                  value={cityDraft}
                  onChange={(e) => setCityDraft(e.target.value)}
                  className="w-32 px-2.5 py-1.5 text-xs bg-[#0B0D11] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8B95A5] mb-1">Days Left in Month</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={daysLeftDraft}
                  onChange={(e) => setDaysLeftDraft(e.target.value)}
                  className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-2.5 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#8B95A5]">
                <span>{persona.profileName}</span>
                <span aria-hidden="true">·</span>
                <span>{persona.city}</span>
                <span aria-hidden="true">·</span>
                <span>{persona.daysLeftInMonth} days left this month</span>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="ml-1 text-[#00D084] hover:underline cursor-pointer"
                >
                  Edit info
                </button>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Monthly Money Summary
              </h1>
              <p className="text-sm text-[#8B95A5]">{persona.subtitle}</p>
            </>
          )}
        </div>

        {/* Editable Monthly Income Control */}
        <div className="bg-[#121517] border border-white/[0.08] rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-4">
          <div>
            <div className="text-xs text-[#8B95A5]">Monthly Income (In Hand)</div>
            {editingIncome ? (
              <form onSubmit={handleSaveIncome} className="mt-1 flex items-center gap-2">
                <span className="font-mono text-base text-[#8B95A5]">₹</span>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={incomeDraft}
                  onChange={(e) => setIncomeDraft(e.target.value)}
                  aria-label="Monthly Income in Rupees"
                  autoFocus
                  className="w-36 px-2.5 py-1 font-mono tabular-nums text-base font-semibold bg-[#0B0D11] border border-[#00D084] rounded-md text-white focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save income"
                  className="p-1.5 bg-[#00D084] text-[#07140E] rounded-md hover:bg-[#00B874] cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel income edit"
                  onClick={() => {
                    setIncomeDraft(String(persona.income));
                    setIncomeError(null);
                    setEditingIncome(false);
                  }}
                  className="p-1.5 text-[#8B95A5] hover:text-white rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="mt-0.5 flex items-center gap-3">
                <span className="font-mono tabular-nums text-2xl font-bold text-white">
                  {formatINR(persona.income)}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingIncome(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#C2CBD6] bg-[#1A1F24] hover:bg-[#232A31] rounded-md transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            )}
            {incomeError && <p className="mt-1 text-xs text-red-400">{incomeError}</p>}
          </div>

          <div className="h-9 w-px bg-white/[0.08] hidden sm:block" />

          <button
            type="button"
            onClick={resetActivePersona}
            title="Reset back to starter sample numbers"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#8B95A5] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Warning / Danger Banners in Simple English */}
      {isOverBudget && (
        <div
          role="alert"
          className="bg-red-950/40 border border-red-500/40 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <OctagonAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-300">
                Wants Budget Finished ({wantsUtilizationPct}% used)
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-red-200/80">
                You spent <span className="font-mono tabular-nums">{formatINR(persona.spentSoFar.wants)}</span> out of{' '}
                <span className="font-mono tabular-nums">{formatINR(allocations.wants)}</span>. Pause shopping and outings for the next {persona.daysLeftInMonth} days so your savings stay safe.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCopilotWithQuestion('Am I spending too much this month?')}
            className="px-3.5 py-2 text-xs font-semibold text-red-100 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask Co-Pilot
          </button>
        </div>
      )}

      {isNearLimit && (
        <div
          role="status"
          className="bg-amber-950/35 border border-amber-500/35 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-amber-300">
                Careful — Wants Budget Almost Full ({wantsUtilizationPct}% used)
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-amber-100/80">
                Only <span className="font-mono tabular-nums">{formatINR(remainingWants)}</span> is left for fun and shopping over the next {persona.daysLeftInMonth} days (<span className="font-mono tabular-nums">{formatINR(safeToSpendValue)}/day</span>).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCopilotWithQuestion('Am I spending too much this month?')}
            className="px-3.5 py-2 text-xs font-semibold text-amber-100 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask Co-Pilot
          </button>
        </div>
      )}

      {!allocations.feasible && allocations.warning && (
        <div className="bg-[#121517] border border-amber-500/30 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#D8DEE6]">
            <span className="font-semibold text-amber-400">Heads up on yearly goals: </span>
            Your yearly bills take {allocations.sinkingShare}% of your monthly income (above the safe 35% mark). Try spreading them over {allocations.suggestedStretchMonths} months.
          </div>
          <span className="font-mono tabular-nums text-xs text-amber-300 whitespace-nowrap shrink-0">
            Tip: {allocations.suggestedStretchMonths} months
          </span>
        </div>
      )}

      {/* Quick Financial Status & Save/Spend/Invest Suggestion Bar */}
      <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#00D084] shrink-0" />
            <span className="font-semibold text-white">
              Financial Status:{' '}
              <span
                className={
                  financialPlan.health.tone === 'good'
                    ? 'text-[#00D084]'
                    : financialPlan.health.tone === 'caution'
                    ? 'text-amber-400'
                    : 'text-red-400'
                }
              >
                {financialPlan.health.label} ({financialPlan.health.score}/100)
              </span>
            </span>
          </div>
          <p className="text-xs text-[#9AA5B4] leading-relaxed">
            Suggested plan: Spend up to{' '}
            <strong className="font-mono tabular-nums text-white">
              {formatINR(financialPlan.saveSpendGuide.spend.totalMonthly)}/mo
            </strong>{' '}
            ({formatINR(financialPlan.saveSpendGuide.spend.dailySafeToday)}/day fun limit) · Save &amp; Invest{' '}
            <strong className="font-mono tabular-nums text-[#00D084]">
              {formatINR(financialPlan.saveSpendGuide.save.totalMonthly)}/mo
            </strong>
            {financialPlan.investmentPlan.items[0]
              ? ` · Top pick: ${financialPlan.investmentPlan.items[0].name} (${formatINR(
                  financialPlan.investmentPlan.items[0].monthlyAmount
                )}/mo)`
              : ''}
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveScreen('advice')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>See Full Plan &amp; Where to Invest</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary Focal Row: Safe to Spend Today + Monthly Split Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Safe to Spend Today Hero */}
        <div
          className={`lg:col-span-5 rounded-xl p-6 sm:p-7 border flex flex-col justify-between ${
            isOverBudget
              ? 'bg-red-950/20 border-red-500/40'
              : 'bg-[#121517] border-white/[0.08]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#8B95A5]">Safe to Spend Today</span>
              <span
                className={`text-xs font-semibold ${
                  isOverBudget
                    ? 'text-red-400'
                    : isNearLimit
                      ? 'text-amber-400'
                      : 'text-[#00D084]'
                }`}
              >
                {isOverBudget ? 'Over Limit' : isNearLimit ? 'Almost Full' : 'Looking Good'}
              </span>
            </div>

            <div
              className={`mt-3 font-mono tabular-nums text-5xl sm:text-[56px] font-bold tracking-tight leading-none ${
                isOverBudget ? 'text-red-400' : 'text-white'
              }`}
            >
              {formatINR(safeToSpendValue)}
              <span className="text-lg font-sans font-normal text-[#8B95A5] ml-1.5">/day</span>
            </div>

            <p className="mt-3 text-sm text-[#9AA5B4]">
              You have{' '}
              <span className="font-mono tabular-nums text-white">{formatINR(remainingWants)}</span>{' '}
              left for shopping & outings across{' '}
              <span className="font-mono tabular-nums text-white">{persona.daysLeftInMonth} days</span>.
            </p>

            {/* Wants Progress Bar */}
            <div className="mt-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8B95A5]">Wants used this month</span>
                <span className="font-mono tabular-nums text-[#E6ECF2]">
                  {formatINR(persona.spentSoFar.wants)} / {formatINR(allocations.wants)} ({wantsUtilizationPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full bg-[#0B0D11] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    isOverBudget
                      ? 'bg-red-500'
                      : isNearLimit
                        ? 'bg-amber-400'
                        : 'bg-[#00D084]'
                  }`}
                  style={{ width: `${Math.min(100, wantsUtilizationPct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/[0.06]">
            {showQuickExpense ? (
              <form onSubmit={handleQuickExpense} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={quickCat}
                    onChange={(e) => setQuickCat(e.target.value as 'wants' | 'needs')}
                    aria-label="Expense type"
                    className="px-3 py-2 text-xs bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                  >
                    <option value="wants">Wants (Fun / Shopping)</option>
                    <option value="needs">Needs (Bills / Food)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quickAmt}
                    onChange={(e) => setQuickAmt(e.target.value)}
                    placeholder="Amount (₹)"
                    className="px-3 py-2 text-xs font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                  />
                </div>
                <input
                  type="text"
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  placeholder="What did you buy? (e.g. Dinner, Cab)"
                  className="w-full px-3 py-2 text-xs bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 px-3 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer"
                  >
                    Save Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickExpense(false)}
                    className="py-2 px-3 text-xs font-medium text-[#8B95A5] hover:text-white rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowQuickExpense(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B2026] hover:bg-[#232A31] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#00D084]" />
                  <span>Add Expense</span>
                </button>

                <button
                  type="button"
                  onClick={() => openCopilotWithQuestion('Can I afford a ₹35,000 phone on no-cost EMI?')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00D084] hover:underline cursor-pointer"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>Ask Co-Pilot: ₹35,000 Phone</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Monthly Split Donut Chart + Editable Ratios */}
        <div className="lg:col-span-7 bg-[#121517] border border-white/[0.08] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">How Your Income Is Split</h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Yearly bill savings set aside first · Rest split {Math.round(persona.ratios.needs * 100)}% Needs / {Math.round(persona.ratios.wants * 100)}% Wants / {Math.round(persona.ratios.invest * 100)}% Save
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingSplit((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C2CBD6] bg-[#1A1F24] hover:bg-[#232A31] rounded-md cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#00D084]" />
              <span>Edit Split %</span>
            </button>
          </div>

          {editingSplit && (
            <form
              onSubmit={handleSaveSplit}
              className="mt-4 bg-[#0B0D11] border border-white/[0.08] rounded-lg p-3.5 space-y-3"
            >
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#8B95A5] mb-1">Needs %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={needsPctDraft}
                    onChange={(e) => setNeedsPctDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#8B95A5] mb-1">Wants %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={wantsPctDraft}
                    onChange={(e) => setWantsPctDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#8B95A5] mb-1">Save & Invest %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={investPctDraft}
                    onChange={(e) => setInvestPctDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                  />
                </div>
              </div>
              {splitError && <p className="text-xs text-amber-400">{splitError}</p>}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Apply Split
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSplit(false);
                    setSplitError(null);
                  }}
                  className="px-2.5 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-6 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="sm:col-span-6 space-y-3.5">
              {donutData.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-[#D8DEE6] truncate">{item.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-white">
                      {formatINR(item.value)}
                    </span>
                    <span className="ml-2 font-mono tabular-nums text-xs text-[#8B95A5]">
                      {item.pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Four Allocation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#8B95A5]">
              <span>Needs (Bills & Food)</span>
              <span className="font-mono tabular-nums">{Math.round(persona.ratios.needs * 100)}%</span>
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-white">
              {formatINR(allocations.needs)}
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-[#8B95A5]">
              <span>Spent so far</span>
              <span className="font-mono tabular-nums text-[#D8DEE6]">{formatINR(persona.spentSoFar.needs)}</span>
            </div>
            <div className="h-1.5 bg-[#0B0D11] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#3B82F6] rounded-full"
                style={{ width: `${Math.min(100, needsUtilizationPct)}%` }}
              />
            </div>
          </div>
        </div>

        <div
          className={`rounded-xl p-5 border flex flex-col justify-between ${
            isOverBudget
              ? 'bg-red-950/20 border-red-500/40'
              : isNearLimit
                ? 'bg-[#121517] border-amber-500/35'
                : 'bg-[#121517] border-white/[0.08]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between text-xs text-[#8B95A5]">
              <span>Wants (Fun & Shopping)</span>
              <span className="font-mono tabular-nums">{wantsUtilizationPct}% used</span>
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-white">
              {formatINR(allocations.wants)}
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs text-[#8B95A5]">
              <span>Left to spend</span>
              <span className="font-mono tabular-nums text-[#D8DEE6]">{formatINR(remainingWants)}</span>
            </div>
            <div className="h-1.5 bg-[#0B0D11] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  isOverBudget ? 'bg-red-500' : isNearLimit ? 'bg-amber-400' : 'bg-[#F59E0B]'
                }`}
                style={{ width: `${Math.min(100, wantsUtilizationPct)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#8B95A5]">
              <span>Yearly Bills Savings</span>
              <span className="font-mono tabular-nums">{allocations.sinkingShare}% of income</span>
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-white">
              {formatINR(allocations.sinking)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/[0.06] flex justify-between text-xs text-[#8B95A5]">
            <span>{persona.goals.length} yearly bills</span>
            <span className="font-mono tabular-nums text-[#D8DEE6]">{formatINR(allocations.yearlyGoalsTotal)}/yr</span>
          </div>
        </div>

        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#8B95A5]">
              <span>Save & Invest</span>
              <span className="font-mono tabular-nums">{Math.round(persona.ratios.invest * 100)}%</span>
            </div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#00D084]">
              {formatINR(allocations.invest)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/[0.06] flex justify-between text-xs text-[#8B95A5]">
            <span>Investing style</span>
            <span className="text-[#D8DEE6] font-medium">{persona.riskProfile}</span>
          </div>
        </div>
      </div>

      {/* Editable Family & Children Details Window (shown on Family profile) */}
      {persona.id === 'family' && (
        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Users className="w-5 h-5 text-[#00D084] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-white">
                  Children Details ({familyChildren.length})
                </h2>
                <p className="text-xs text-[#8B95A5] mt-0.5">
                  Total yearly fees:{' '}
                  <span className="font-mono tabular-nums text-white">{formatINR(totalChildrenAnnualFee)}</span> ·
                  Monthly bus & tuition:{' '}
                  <span className="font-mono tabular-nums text-white">{formatINR(totalChildrenMonthlyCost)}/mo</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddChild((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg self-start cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Child</span>
            </button>
          </div>

          {showAddChild && (
            <form
              onSubmit={handleAddChildSubmit}
              className="bg-[#0B0D11] border border-white/[0.1] rounded-lg p-4 space-y-3"
            >
              <div className="text-xs font-medium text-white">Add a Child</div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  required
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="Child Name"
                  className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="number"
                  min={0}
                  max={25}
                  required
                  value={childAge}
                  onChange={(e) => setChildAge(e.target.value)}
                  placeholder="Age"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="text"
                  value={childClass}
                  onChange={(e) => setChildClass(e.target.value)}
                  placeholder="Class (e.g. Class 4)"
                  className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="number"
                  min={0}
                  value={childAnnualFee}
                  onChange={(e) => setChildAnnualFee(e.target.value)}
                  placeholder="Yearly Fee (₹)"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="number"
                  min={0}
                  value={childMonthlyCost}
                  onChange={(e) => setChildMonthlyCost(e.target.value)}
                  placeholder="Monthly Cost (₹)"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Save Child
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddChild(false)}
                  className="px-3 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {familyChildren.length === 0 ? (
            <p className="text-xs text-[#8B95A5] py-3">
              No children listed yet. Click &quot;Add Child&quot; above to track school fees and monthly child costs.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#8B95A5]">
                    <th className="py-2.5 pr-3 font-medium">Child Name</th>
                    <th className="py-2.5 px-3 font-medium">Age & Class</th>
                    <th className="py-2.5 px-3 font-medium text-right">Yearly School Fee</th>
                    <th className="py-2.5 px-3 font-medium text-right">Monthly Bus / Tuition</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Edit / Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {familyChildren.map((child) => {
                    const isEditing = editingChildId === child.id;
                    if (isEditing) {
                      return (
                        <tr key={child.id} className="bg-[#0B0D11]/80">
                          <td className="py-2.5 pr-2">
                            <input
                              type="text"
                              value={editChildDraft.name}
                              onChange={(e) =>
                                setEditChildDraft((d) => ({ ...d, name: e.target.value }))
                              }
                              className="w-full px-2 py-1 text-xs bg-[#121517] border border-[#00D084] rounded text-white focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={25}
                                value={editChildDraft.age}
                                onChange={(e) =>
                                  setEditChildDraft((d) => ({ ...d, age: e.target.value }))
                                }
                                className="w-14 px-2 py-1 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                              />
                              <input
                                type="text"
                                value={editChildDraft.schoolClass}
                                onChange={(e) =>
                                  setEditChildDraft((d) => ({ ...d, schoolClass: e.target.value }))
                                }
                                className="w-24 px-2 py-1 text-xs bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                              />
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={editChildDraft.annualFee}
                              onChange={(e) =>
                                setEditChildDraft((d) => ({ ...d, annualFee: e.target.value }))
                              }
                              className="w-24 px-2 py-1 text-xs text-right font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={editChildDraft.monthlyCost}
                              onChange={(e) =>
                                setEditChildDraft((d) => ({ ...d, monthlyCost: e.target.value }))
                              }
                              className="w-24 px-2 py-1 text-xs text-right font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded text-white focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => handleSaveChildEdit(e, child.id)}
                                aria-label="Save child"
                                className="p-1.5 bg-[#00D084] text-[#07140E] rounded cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingChildId(null)}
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
                      <tr key={child.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-3 font-medium text-white">{child.name}</td>
                        <td className="py-3 px-3 text-xs text-[#C2CBD6]">
                          Age {child.age} · {child.schoolClass}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-white">
                          {formatINR(child.annualFee)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#00D084]">
                          {formatINR(child.monthlyCost)}/mo
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingChildId(child.id);
                                setEditChildDraft({
                                  name: child.name,
                                  age: String(child.age),
                                  schoolClass: child.schoolClass,
                                  annualFee: String(child.annualFee),
                                  monthlyCost: String(child.monthlyCost),
                                });
                              }}
                              aria-label={`Edit ${child.name}`}
                              className="p-1.5 text-[#8B95A5] hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteChild(child.id)}
                              aria-label={`Delete ${child.name}`}
                              className="p-1.5 text-[#8B95A5] hover:text-red-400 cursor-pointer"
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
      )}

      {/* Bottom 2-Column Editable Windows: Fixed Monthly Bills & Recent Spending */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editable Fixed Monthly Bills Window */}
        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Fixed Monthly Bills</h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Total:{' '}
                <span className="font-mono tabular-nums text-[#E6ECF2]">
                  {formatINR(fixedBillsTotal)}/mo
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddFixed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Bill</span>
            </button>
          </div>

          {showAddFixed && (
            <form
              onSubmit={handleAddFixed}
              className="mb-4 bg-[#0B0D11] border border-white/[0.1] rounded-lg p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={newFixedName}
                  onChange={(e) => setNewFixedName(e.target.value)}
                  placeholder="Bill name (e.g. House Rent)"
                  className="sm:col-span-2 px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={newFixedAmt}
                  onChange={(e) => setNewFixedAmt(e.target.value)}
                  placeholder="Amount (₹)"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Save Bill
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddFixed(false)}
                  className="px-2.5 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {persona.fixedExpenses.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8B95A5]">
              No fixed monthly bills yet. Click &quot;Add Bill&quot; to add rent, EMI, or Wi-Fi.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {persona.fixedExpenses.map((exp: any) => {
                const isEditing = editingFixedId === exp.id;
                if (isEditing) {
                  return (
                    <form
                      key={exp.id}
                      onSubmit={(e) => handleSaveFixedEdit(e, exp.id)}
                      className="py-2.5 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editFixedName}
                        onChange={(e) => setEditFixedName(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#0B0D11] border border-[#00D084] rounded text-white focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editFixedAmt}
                        onChange={(e) => setEditFixedAmt(e.target.value)}
                        className="w-24 px-2.5 py-1.5 text-xs text-right font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="Save bill"
                        className="p-1.5 bg-[#00D084] text-[#07140E] rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFixedId(null)}
                        aria-label="Cancel edit"
                        className="p-1.5 text-[#8B95A5] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  );
                }

                return (
                  <div key={exp.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#D8DEE6] truncate">{exp.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums font-medium text-white">
                        {formatINR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFixedId(exp.id);
                          setEditFixedName(exp.name);
                          setEditFixedAmt(String(exp.amount));
                        }}
                        aria-label={`Edit ${exp.name}`}
                        className="p-1 text-[#6E7887] hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFixedExpense(exp.id)}
                        aria-label={`Delete ${exp.name}`}
                        className="p-1 text-[#6E7887] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Editable Recent Spending Window */}
        <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Spending</h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                {persona.recentExpenses.length} entries · Editing updates Safe to Spend live
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddRecent((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Entry</span>
            </button>
          </div>

          {showAddRecent && (
            <form
              onSubmit={handleAddRecent}
              className="mb-4 bg-[#0B0D11] border border-white/[0.1] rounded-lg p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={newRecentCat}
                  onChange={(e) => setNewRecentCat(e.target.value as 'wants' | 'needs')}
                  className="px-2.5 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                >
                  <option value="wants">Wants</option>
                  <option value="needs">Needs</option>
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={newRecentAmt}
                  onChange={(e) => setNewRecentAmt(e.target.value)}
                  placeholder="Amount (₹)"
                  className="px-2.5 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                />
                <input
                  type="date"
                  value={newRecentDate}
                  onChange={(e) => setNewRecentDate(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono bg-[#121517] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#00D084]"
                />
              </div>
              <input
                type="text"
                required
                value={newRecentNote}
                onChange={(e) => setNewRecentNote(e.target.value)}
                placeholder="Short note (e.g. Groceries, Movie tickets)"
                className="w-full px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] rounded-md cursor-pointer"
                >
                  Save Entry
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddRecent(false)}
                  className="px-2.5 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {persona.recentExpenses.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8B95A5]">
              No recent spending entries. Click &quot;Add Entry&quot; to log what you spent.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {persona.recentExpenses.map((exp: any) => {
                const isEditing = editingRecentId === exp.id;
                if (isEditing) {
                  return (
                    <form
                      key={exp.id}
                      onSubmit={(e) => handleSaveRecentEdit(e, exp.id)}
                      className="py-3 space-y-2"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={editRecentCat}
                          onChange={(e) => setEditRecentCat(e.target.value as 'wants' | 'needs')}
                          className="px-2 py-1.5 text-xs bg-[#0B0D11] border border-white/[0.1] rounded text-white focus:outline-none"
                        >
                          <option value="wants">Wants</option>
                          <option value="needs">Needs</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={editRecentAmt}
                          onChange={(e) => setEditRecentAmt(e.target.value)}
                          className="px-2 py-1.5 text-xs font-mono tabular-nums bg-[#0B0D11] border border-[#00D084] rounded text-white focus:outline-none"
                        />
                        <input
                          type="date"
                          value={editRecentDate}
                          onChange={(e) => setEditRecentDate(e.target.value)}
                          className="px-2 py-1.5 text-xs font-mono bg-[#0B0D11] border border-white/[0.1] rounded text-white focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editRecentNote}
                          onChange={(e) => setEditRecentNote(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-xs bg-[#0B0D11] border border-white/[0.1] rounded text-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save expense"
                          className="p-1.5 bg-[#00D084] text-[#07140E] rounded cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRecentId(null)}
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
                  <div key={exp.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="text-[#E6ECF2] truncate">{exp.note}</div>
                      <div className="text-xs text-[#8B95A5]">
                        {exp.date} · {exp.category === 'wants' ? 'Wants' : 'Needs'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums font-medium text-white">
                        {formatINR(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecentId(exp.id);
                          setEditRecentCat(exp.category === 'needs' ? 'needs' : 'wants');
                          setEditRecentAmt(String(exp.amount));
                          setEditRecentNote(exp.note);
                          setEditRecentDate(exp.date || '2026-11-15');
                        }}
                        aria-label={`Edit ${exp.note}`}
                        className="p-1 text-[#6E7887] hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExpense(exp.id)}
                        aria-label={`Delete ${exp.note}`}
                        className="p-1 text-[#6E7887] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
