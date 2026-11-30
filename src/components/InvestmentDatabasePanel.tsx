import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Database,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquareText,
  BookOpen,
  Users,
  Heart,
  GraduationCap,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  getInvestmentDatabaseForProfile,
  computeIllustrativeHorizons,
} from '../data/investmentDatabase.js';
import { formatINR, formatINRCompact } from '../engine/finance.js';
import { InfoTip } from './InfoTip';

const CALC_RATES = [7.1, 8, 10, 12];

export function InvestmentDatabasePanel() {
  const {
    persona,
    openCopilotWithQuestion,
    customInvestments,
    addCustomInvestment,
    deleteCustomInvestment,
  } = useFinance();

  const db = useMemo(() => getInvestmentDatabaseForProfile(persona.id), [persona.id]);
  const userCustomItems = customInvestments[persona.id] || [];

  // For Family profile: toggle between 19 Child-Focused Products (CH01-CH19) and 76 Parent & Child Options (INV001-INV076)
  const [familySubTab, setFamilySubTab] = useState<'child_products' | 'all_options'>('child_products');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [fixedOnly, setFixedOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showSources, setShowSources] = useState(false);
  const [showRules, setShowRules] = useState(false);

  // Example monthly contribution & rate for illustrative 1Y/3Y/5Y/10Y columns
  const defaultMonthlyExample =
    persona.id === 'student' ? 1000 : persona.id === 'newly_married' ? 10000 : 5000;
  const [exampleMonthly, setExampleMonthly] = useState<number>(defaultMonthlyExample);
  const [exampleRate, setExampleRate] = useState<number>(8);

  // Newly Married: Couple Goal Contribution Calculator (Spouse A + Spouse B)
  const [spouseAMonthly, setSpouseAMonthly] = useState<number>(5000);
  const [spouseBMonthly, setSpouseBMonthly] = useState<number>(5000);

  // Family: 1st / 2nd / 3rd Child Contribution Calculator
  const [child1Monthly, setChild1Monthly] = useState<number>(5000);
  const [child2Monthly, setChild2Monthly] = useState<number>(5000);
  const [child3Monthly, setChild3Monthly] = useState<number>(0);

  // Add custom investment option form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Personal savings / FD');
  const [newMinEntry, setNewMinEntry] = useState('₹500/month');
  const [newRate, setNewRate] = useState('');
  const [newTenure, setNewTenure] = useState('Flexible');
  const [newRisk, setNewRisk] = useState('Low to moderate');
  const [newNotes, setNewNotes] = useState('');

  // Reset filters when profile changes
  useEffect(() => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setFixedOnly(false);
    setExpandedId(null);
    setShowAddForm(false);
    setExampleRate(8);
    if (persona.id === 'student') {
      setExampleMonthly(1000);
    } else if (persona.id === 'newly_married') {
      setExampleMonthly(10000);
    } else {
      setExampleMonthly(5000);
      const count = Array.isArray(persona.children) ? persona.children.length : 1;
      setChild1Monthly(count >= 1 ? 5000 : 5000);
      setChild2Monthly(count >= 2 ? 5000 : 0);
      setChild3Monthly(count >= 3 ? 5000 : 0);
    }
  }, [persona.id]);

  // Active dataset rows based on profile (and Family sub-tab)
  const rawRows: any[] = useMemo(() => {
    if (persona.id === 'family' && familySubTab === 'child_products') {
      return [...userCustomItems, ...db.childProducts];
    }
    return [...userCustomItems, ...db.options];
  }, [persona.id, familySubTab, db.childProducts, db.options, userCustomItems]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    rawRows.forEach((row) => {
      if (row.productType) set.add(row.productType);
    });
    return ['ALL', ...Array.from(set)];
  }, [rawRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawRows.filter((row) => {
      if (categoryFilter !== 'ALL' && row.productType !== categoryFilter) {
        return false;
      }
      if (fixedOnly && (row.publishedRate === null || row.publishedRate === undefined)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        row.id,
        row.name,
        row.provider,
        row.productType,
        row.returnFact,
        row.minEntry,
        row.ownershipNotes,
        row.goalFit,
        row.eligibility,
        row.child1Fit,
        row.familyCap,
        row.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rawRows, categoryFilter, fixedOnly, searchQuery]);

  // Precompute live illustrative 1Y/3Y/5Y/10Y for the chosen example monthly amount
  const sharedHorizons = useMemo(
    () => computeIllustrativeHorizons(Math.max(100, exampleMonthly), exampleRate),
    [exampleMonthly, exampleRate]
  );

  // Newly Married Couple Calculator results
  const coupleCalc = useMemo(() => {
    const a = Math.max(0, spouseAMonthly);
    const b = Math.max(0, spouseBMonthly);
    const combined = a + b;
    return {
      a,
      b,
      combined,
      annual: combined * 12,
      horizons: computeIllustrativeHorizons(combined, exampleRate),
    };
  }, [spouseAMonthly, spouseBMonthly, exampleRate]);

  // Family 1st / 2nd / 3rd Child Calculator results
  const familyCalc = useMemo(() => {
    const c1 = Math.max(0, child1Monthly);
    const c2 = Math.max(0, child2Monthly);
    const c3 = Math.max(0, child3Monthly);
    const totalMonthly = c1 + c2 + c3;
    return {
      children: [
        {
          label: persona.children?.[0]?.name ? `1st Child (${persona.children[0].name})` : '1st Child',
          monthly: c1,
          horizons: computeIllustrativeHorizons(c1, exampleRate),
        },
        {
          label: persona.children?.[1]?.name ? `2nd Child (${persona.children[1].name})` : '2nd Child',
          monthly: c2,
          horizons: computeIllustrativeHorizons(c2, exampleRate),
        },
        {
          label: persona.children?.[2]?.name ? `3rd Child (${persona.children[2].name})` : '3rd Child',
          monthly: c3,
          horizons: computeIllustrativeHorizons(c3, exampleRate),
        },
      ],
      totalMonthly,
      totalAnnual: totalMonthly * 12,
      combined: computeIllustrativeHorizons(totalMonthly, exampleRate),
    };
  }, [child1Monthly, child2Monthly, child3Monthly, exampleRate, persona.children]);

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const parsedRate = newRate.trim() !== '' && Number.isFinite(Number(newRate)) ? Number(newRate) : null;
    addCustomInvestment({
      name: newName,
      productType: newCategory,
      minEntry: newMinEntry,
      publishedRate: parsedRate,
      returnFact: parsedRate !== null ? `${parsedRate}% p.a. (custom)` : 'Market-linked / custom',
      tenure: newTenure,
      risk: newRisk,
      notes: newNotes,
      defaultMonthly: exampleMonthly,
    });
    setNewName('');
    setNewRate('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const fixedCount = useMemo(
    () => rawRows.filter((r) => r.publishedRate !== null && r.publishedRate !== undefined).length,
    [rawRows]
  );

  return (
    <section className="bg-[#121517] border border-white/[0.08] rounded-xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#00D084] font-medium">
            <Database className="w-4 h-4 shrink-0" />
            <span>
              {persona.name} · As of {db.snapshotDate} · Official sources
            </span>
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white">Verified Options</h2>
            <InfoTip label="Database details" text={db.subtitle} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="rp-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Option</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            aria-expanded={showSources}
            className="rp-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D8DEE6] bg-[#1A1F24] hover:bg-[#232A31] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>View Sources ({db.sources.length})</span>
          </button>
        </div>
      </div>

      {/* Key Profile Rules (Collapsed by default) */}
      <div className="bg-[#0B0D11] border border-white/[0.06] rounded-xl px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#C2CBD6]">
            {persona.name} Key Rules ({db.keyNotes.length})
          </span>
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            aria-expanded={showRules}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#00D084] hover:underline cursor-pointer"
          >
            <span>{showRules ? 'Hide' : 'Learn more'}</span>
            {showRules ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
        {showRules && (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
            {db.keyNotes.map((note: string, idx: number) => (
              <div
                key={idx}
                className="bg-[#121517] border border-white/[0.06] rounded-lg px-3.5 py-2.5 text-xs text-[#C2CBD6] leading-relaxed"
              >
                {note}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Profile-Specific Contribution Calculator */}
      {persona.id === 'newly_married' && (
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#00D084]" />
              <h3 className="text-sm font-semibold text-white">Couple Simulator</h3>
              <InfoTip
                label="Couple simulator info"
                text="Enter monthly savings for Spouse A and B to project joint growth."
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#8B95A5]">Rate</span>
              {CALC_RATES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setExampleRate(r)}
                  className={`rp-btn px-2.5 py-1 text-xs font-mono tabular-nums rounded cursor-pointer ${
                    exampleRate === r
                      ? 'bg-[#00D084] text-[#07140E] font-semibold'
                      : 'bg-[#121517] text-[#9AA5B4] hover:text-white border border-white/[0.08]'
                  }`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="spouse-a-in" className="block text-xs text-[#9AA5B4] mb-1">
                Spouse A
              </label>
              <input
                id="spouse-a-in"
                type="number"
                min={0}
                step={500}
                value={spouseAMonthly}
                onChange={(e) => setSpouseAMonthly(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
              />
            </div>
            <div>
              <label htmlFor="spouse-b-in" className="block text-xs text-[#9AA5B4] mb-1">
                Spouse B
              </label>
              <input
                id="spouse-b-in"
                type="number"
                min={0}
                step={500}
                value={spouseBMonthly}
                onChange={(e) => setSpouseBMonthly(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
              />
            </div>
            <div className="bg-[#121517] border border-white/[0.08] rounded-lg px-3.5 py-2 flex flex-col justify-center">
              <span className="font-mono tabular-nums text-sm font-bold text-[#00D084]">
                {formatINR(coupleCalc.combined)}/mo · {formatINR(coupleCalc.annual)}/yr
              </span>
              <span className="text-[11px] text-[#8B95A5] mt-0.5">Combined</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {[
              { label: '1Y', val: coupleCalc.horizons.y1 },
              { label: '3Y', val: coupleCalc.horizons.y3 },
              { label: '5Y', val: coupleCalc.horizons.y5 },
              { label: '10Y', val: coupleCalc.horizons.y10 },
            ].map((h) => (
              <div key={h.label} className="rp-card bg-[#121517] border border-white/[0.06] rounded-lg p-3">
                <div className="font-mono tabular-nums text-base font-bold text-white">
                  {formatINR(h.val)}
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#8B95A5]">
                  <span>
                    {h.label} @ {exampleRate}%
                  </span>
                  {h.val >= 1e5 && (
                    <span className="font-mono tabular-nums text-[#00D084]">
                      {formatINRCompact(h.val)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {persona.id === 'family' && (
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#00D084]" />
              <h3 className="text-sm font-semibold text-white">Child Goal Simulator</h3>
              <InfoTip
                label="Child goal simulator info"
                text={`Monthly savings projections for up to 3 children at ${exampleRate}%.`}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#8B95A5]">Rate</span>
              {CALC_RATES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setExampleRate(r)}
                  className={`rp-btn px-2.5 py-1 text-xs font-mono tabular-nums rounded cursor-pointer ${
                    exampleRate === r
                      ? 'bg-[#00D084] text-[#07140E] font-semibold'
                      : 'bg-[#121517] text-[#9AA5B4] hover:text-white border border-white/[0.08]'
                  }`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="child1-in" className="block text-xs text-[#9AA5B4] mb-1">
                {familyCalc.children[0].label}
              </label>
              <input
                id="child1-in"
                type="number"
                min={0}
                step={500}
                value={child1Monthly}
                onChange={(e) => setChild1Monthly(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
              />
            </div>
            <div>
              <label htmlFor="child2-in" className="block text-xs text-[#9AA5B4] mb-1">
                {familyCalc.children[1].label}
              </label>
              <input
                id="child2-in"
                type="number"
                min={0}
                step={500}
                value={child2Monthly}
                onChange={(e) => setChild2Monthly(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
              />
            </div>
            <div>
              <label htmlFor="child3-in" className="block text-xs text-[#9AA5B4] mb-1">
                {familyCalc.children[2].label}
              </label>
              <input
                id="child3-in"
                type="number"
                min={0}
                step={500}
                value={child3Monthly}
                onChange={(e) => setChild3Monthly(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#8B95A5]">
                  <th className="py-2 pr-3 font-medium">Child</th>
                  <th className="py-2 px-3 font-medium text-right">Monthly</th>
                  <th className="py-2 px-3 font-medium text-right">1Y</th>
                  <th className="py-2 px-3 font-medium text-right">3Y</th>
                  <th className="py-2 px-3 font-medium text-right">5Y</th>
                  <th className="py-2 pl-3 font-medium text-right">10Y</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                {familyCalc.children.map((row) => (
                  <tr key={row.label} className={row.monthly === 0 ? 'opacity-45' : ''}>
                    <td className="py-2.5 pr-3 font-sans font-medium text-white">{row.label}</td>
                    <td className="py-2.5 px-3 text-right text-[#C2CBD6]">{formatINR(row.monthly)}</td>
                    <td className="py-2.5 px-3 text-right text-[#D8DEE6]">{formatINR(row.horizons.y1)}</td>
                    <td className="py-2.5 px-3 text-right text-[#D8DEE6]">{formatINR(row.horizons.y3)}</td>
                    <td className="py-2.5 px-3 text-right text-[#D8DEE6]">{formatINR(row.horizons.y5)}</td>
                    <td className="py-2.5 pl-3 text-right text-[#00D084] font-semibold">
                      {formatINR(row.horizons.y10)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#121517] font-semibold">
                  <td className="py-2.5 pr-3 pl-2 font-sans text-white">Total</td>
                  <td className="py-2.5 px-3 text-right text-[#00D084]">
                    {formatINR(familyCalc.totalMonthly)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-white">{formatINR(familyCalc.combined.y1)}</td>
                  <td className="py-2.5 px-3 text-right text-white">{formatINR(familyCalc.combined.y3)}</td>
                  <td className="py-2.5 px-3 text-right text-white">{formatINR(familyCalc.combined.y5)}</td>
                  <td className="py-2.5 pl-3 pr-2 text-right text-[#00D084]">
                    {formatINR(familyCalc.combined.y10)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {persona.id === 'student' && (
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-4 h-4 text-[#00D084] shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">
                {formatINR(exampleMonthly)}/mo @ {exampleRate}%
              </div>
              <div className="text-xs text-[#8B95A5]">
                1Y: <span className="font-mono tabular-nums text-white">{formatINR(sharedHorizons.y1)}</span> ·{' '}
                3Y: <span className="font-mono tabular-nums text-white">{formatINR(sharedHorizons.y3)}</span> ·{' '}
                5Y: <span className="font-mono tabular-nums text-white">{formatINR(sharedHorizons.y5)}</span> ·{' '}
                10Y: <span className="font-mono tabular-nums text-[#00D084] font-semibold">{formatINR(sharedHorizons.y10)}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[500, 1000, 2000, 5000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setExampleMonthly(amt)}
                className={`rp-btn px-3 py-1.5 text-xs font-mono tabular-nums rounded-md cursor-pointer ${
                  exampleMonthly === amt
                    ? 'bg-[#00D084] text-[#07140E] font-semibold'
                    : 'bg-[#121517] text-[#9AA5B4] hover:text-white border border-white/[0.08]'
                }`}
              >
                {formatINR(amt)}/mo
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Editable Add Custom Option Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddOption}
          className="bg-[#0B0D11] border border-[#00D084]/40 rounded-xl p-4 space-y-3"
        >
          <div className="text-xs font-semibold text-white">Add Option</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name (e.g. Post Office RD)"
              aria-label="Option Name"
              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category"
              aria-label="Category"
              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
            <input
              type="number"
              step="0.05"
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              placeholder="Fixed Rate %"
              aria-label="Fixed Rate"
              className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={newMinEntry}
              onChange={(e) => setNewMinEntry(e.target.value)}
              placeholder="Min Entry"
              aria-label="Min Entry"
              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
            <input
              type="text"
              value={newTenure}
              onChange={(e) => setNewTenure(e.target.value)}
              placeholder="Tenure"
              aria-label="Tenure"
              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Short note"
              aria-label="Notes"
              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rp-btn px-4 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-md cursor-pointer"
            >
              Save Option
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs text-[#8B95A5] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Family Profile Sub-Tabs: 19 Child Products vs 76 Parent & Child Options */}
      {persona.id === 'family' && (
        <div
          role="tablist"
          aria-label="Family database view"
          className="inline-flex items-center p-1 bg-[#0B0D11] border border-white/[0.08] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={familySubTab === 'child_products'}
            onClick={() => {
              setFamilySubTab('child_products');
              setCategoryFilter('ALL');
              setExpandedId(null);
            }}
            className={`rp-btn px-4 py-2 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
              familySubTab === 'child_products'
                ? 'bg-[#00D084] text-[#07140E]'
                : 'text-[#9AA5B4] hover:text-white'
            }`}
          >
            Child Schemes ({db.childProducts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={familySubTab === 'all_options'}
            onClick={() => {
              setFamilySubTab('all_options');
              setCategoryFilter('ALL');
              setExpandedId(null);
            }}
            className={`rp-btn px-4 py-2 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
              familySubTab === 'all_options'
                ? 'bg-[#00D084] text-[#07140E]'
                : 'text-[#9AA5B4] hover:text-white'
            }`}
          >
            All Options ({db.options.length})
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7E8898] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${rawRows.length} options (PPF, SSA, NPS...)`}
            aria-label="Search investment options"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#6E7887] focus:outline-none focus:border-[#00D084]"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-[#0B0D11] border border-white/[0.1] rounded-lg text-[#E6ECF2] focus:outline-none focus:border-[#00D084]"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'ALL' ? `All Categories (${rawRows.length})` : cat}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setFixedOnly((v) => !v)}
          className={`rp-btn px-3.5 py-2 text-xs font-medium rounded-lg border whitespace-nowrap cursor-pointer ${
            fixedOnly
              ? 'bg-[#00D084]/15 border-[#00D084] text-[#00D084]'
              : 'bg-[#0B0D11] border-white/[0.1] text-[#C2CBD6] hover:text-white'
          }`}
        >
          Filter Fixed ({fixedCount})
        </button>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#8B95A5]">
        <span>
          <strong className="text-white font-mono tabular-nums">{filteredRows.length}</strong> /{' '}
          <span className="font-mono tabular-nums">{rawRows.length}</span> entries · Official rates as of {db.snapshotDate}
        </span>
      </div>

      {/* Scrollable Clean Database Table */}
      <div className="border border-white/[0.08] rounded-xl overflow-hidden bg-[#0B0D11]">
        <div className="max-h-[540px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#121517] border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8B95A5]">
              <tr>
                <th className="py-3 pl-4 pr-2 font-medium w-[78px]">ID</th>
                <th className="py-3 px-3 font-medium">Option</th>
                <th className="py-3 px-3 font-medium">Rate</th>
                <th className="py-3 px-3 font-medium hidden md:table-cell">Min Entry</th>
                <th className="py-3 px-3 font-medium hidden lg:table-cell">Lock-in</th>
                <th className="py-3 pl-3 pr-4 font-medium text-right w-[130px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#8B95A5]">
                    No options matched.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isOpen = expandedId === row.id;
                  const rowMonthly = row.defaultMonthly || exampleMonthly;
                  const rowRate = row.publishedRate ?? exampleRate;
                  const rowHorizons = computeIllustrativeHorizons(rowMonthly, rowRate);

                  return (
                    <React.Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : row.id)}
                        className={`cursor-pointer transition-colors ${
                          isOpen ? 'bg-[#171B1F]' : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 font-mono tabular-nums text-[#8B95A5] align-top">
                          {row.id}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="font-semibold text-white">{row.name}</div>
                          <div className="text-[11px] text-[#8B95A5] mt-0.5">
                            {row.provider ? `${row.provider} · ${row.productType}` : row.productType}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          {row.publishedRate !== null && row.publishedRate !== undefined ? (
                            <span className="font-mono tabular-nums font-semibold text-[#00D084]">
                              {row.publishedRate}% p.a.
                            </span>
                          ) : (
                            <span className="text-[#C2CBD6]">Market-linked</span>
                          )}
                          <div className="text-[11px] text-[#7E8898] mt-0.5 line-clamp-1">
                            {row.returnFact}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#C2CBD6] hidden md:table-cell align-top">
                          {row.minEntry}
                        </td>
                        <td className="py-3 px-3 text-[#C2CBD6] hidden lg:table-cell align-top">
                          {row.lockIn || row.tenure}
                        </td>
                        <td
                          className="py-3 pl-3 pr-4 text-right align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openCopilotWithQuestion(
                                  `Explain ${row.name} (${row.id}) in simple English for my ${persona.name} budget.`
                                )
                              }
                              title={`Ask Co-Pilot about ${row.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#00D084] bg-[#121517] hover:bg-[#1D2329] border border-white/[0.08] rounded-md cursor-pointer"
                            >
                              <MessageSquareText className="w-3 h-3" />
                              <span>Ask</span>
                            </button>
                            {row.isCustom && (
                              <button
                                type="button"
                                onClick={() => deleteCustomInvestment(row.id)}
                                aria-label={`Delete ${row.name}`}
                                className="p-1 text-[#8B95A5] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : row.id)}
                              aria-label={isOpen ? 'Collapse details' : 'Expand details'}
                              className="p-1 text-[#8B95A5] hover:text-white cursor-pointer"
                            >
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[#14181D]">
                          <td colSpan={6} className="px-5 py-4 border-t border-white/[0.06]">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                              {/* Left: Rules & Profile Fit */}
                              <div className="lg:col-span-7 space-y-2.5 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Min Entry</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.minEntry}</div>
                                  </div>
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Lock-in</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.lockIn || row.tenure}</div>
                                  </div>
                                </div>

                                {row.risk && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Risk</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.risk}</div>
                                  </div>
                                )}

                                {/* Student-specific eligibility */}
                                {row.eligibility && persona.id === 'student' && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Eligibility</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.eligibility}</div>
                                  </div>
                                )}

                                {/* Newly Married ownership & couple fit */}
                                {row.ownershipNotes && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Ownership</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.ownershipNotes}</div>
                                  </div>
                                )}
                                {row.goalFit && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Goal Fit</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.goalFit}</div>
                                  </div>
                                )}

                                {/* Family 1st / 2nd / 3rd child rules */}
                                {(row.child1Fit || row.child2Fit || row.child3Fit) && (
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                                    <div className="bg-[#0B0D11] border border-white/[0.06] rounded-lg p-2.5">
                                      <div className="text-[11px] font-semibold text-[#00D084]">1st Child</div>
                                      <div className="text-[11px] text-[#D8DEE6] mt-0.5">{row.child1Fit}</div>
                                    </div>
                                    <div className="bg-[#0B0D11] border border-white/[0.06] rounded-lg p-2.5">
                                      <div className="text-[11px] font-semibold text-[#00D084]">2nd Child</div>
                                      <div className="text-[11px] text-[#D8DEE6] mt-0.5">{row.child2Fit}</div>
                                    </div>
                                    <div className="bg-[#0B0D11] border border-white/[0.06] rounded-lg p-2.5">
                                      <div className="text-[11px] font-semibold text-[#00D084]">3rd Child</div>
                                      <div className="text-[11px] text-[#D8DEE6] mt-0.5">{row.child3Fit}</div>
                                    </div>
                                  </div>
                                )}

                                {row.familyCap && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Family Cap</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.familyCap}</div>
                                  </div>
                                )}
                                {row.taxNote && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Tax</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.taxNote}</div>
                                  </div>
                                )}
                                {row.notes && (
                                  <div>
                                    <div className="text-[11px] text-[#7E8898]">Notes</div>
                                    <div className="text-[#E6ECF2] mt-0.5">{row.notes}</div>
                                  </div>
                                )}
                              </div>

                              {/* Right: Illustrative 1Y / 3Y / 5Y / 10Y Corpus */}
                              <div className="lg:col-span-5 bg-[#0B0D11] border border-white/[0.08] rounded-lg p-4 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-white">
                                    {formatINR(rowMonthly)}/mo
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-[#00D084]">
                                    @{rowRate}% {row.publishedRate ? '(Official)' : '(Example)'}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
                                  <div className="bg-[#121517] rounded-md p-2.5">
                                    <div className="text-sm font-semibold text-white">
                                      {formatINR(rowHorizons.y1)}
                                    </div>
                                    <div className="text-[10px] font-sans text-[#8B95A5] mt-0.5">1Y</div>
                                  </div>
                                  <div className="bg-[#121517] rounded-md p-2.5">
                                    <div className="text-sm font-semibold text-white">
                                      {formatINR(rowHorizons.y3)}
                                    </div>
                                    <div className="text-[10px] font-sans text-[#8B95A5] mt-0.5">3Y</div>
                                  </div>
                                  <div className="bg-[#121517] rounded-md p-2.5">
                                    <div className="text-sm font-semibold text-white">
                                      {formatINR(rowHorizons.y5)}
                                    </div>
                                    <div className="text-[10px] font-sans text-[#8B95A5] mt-0.5">5Y</div>
                                  </div>
                                  <div className="bg-[#121517] rounded-md p-2.5">
                                    <div className="text-sm font-semibold text-[#00D084]">
                                      {formatINR(rowHorizons.y10)}
                                    </div>
                                    <div className="text-[10px] font-sans text-[#8B95A5] mt-0.5">10Y</div>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[#7E8898]">
                                  As of {db.snapshotDate} ·{' '}
                                  {row.sourceId ? `Source ${row.sourceId}` : 'Illustrative math only'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Official Sources List */}
      {showSources && (
        <div className="bg-[#0B0D11] border border-white/[0.08] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Official Sources ({db.sources.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowSources(false)}
              className="text-xs text-[#8B95A5] hover:text-white cursor-pointer"
            >
              Hide Sources
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {db.sources.map((src: any) => (
              <div
                key={src.id}
                className="bg-[#121517] border border-white/[0.06] rounded-lg p-3 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-white">
                    <span className="font-mono text-[#00D084] mr-1.5">{src.id}</span>
                    {src.title}
                  </div>
                  <div className="text-[11px] text-[#8B95A5] mt-0.5">
                    {src.publisher} · {src.note}
                  </div>
                </div>
                {typeof src.url === 'string' && src.url.startsWith('https://') && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${src.title}`}
                    className="p-1.5 text-[#8B95A5] hover:text-[#00D084] shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
