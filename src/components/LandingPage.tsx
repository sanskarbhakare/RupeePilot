import React, { useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  Heart,
  Users,
  Plus,
  Trash2,
  Calculator,
  CalendarRange,
  TrendingUp,
  MessageSquareText,
} from 'lucide-react';
import { useFinance, ChildEntry } from '../context/FinanceContext';
import { PERSONAS } from '../data/personas.js';
import { allocate, formatINR } from '../engine/finance.js';

type ProfileTab = 'student' | 'newly_married' | 'family';

export function LandingPage() {
  const { enterDemo, enterWorkspace } = useFinance();

  const studentSeed = PERSONAS.find((p) => p.id === 'student')!;
  const marriedSeed = PERSONAS.find((p) => p.id === 'newly_married')!;
  const familySeed = PERSONAS.find((p) => p.id === 'family')!;

  const [activeTab, setActiveTab] = useState<ProfileTab>('student');

  // Student section form state
  const [studentName, setStudentName] = useState(studentSeed.profileName);
  const [studentCity, setStudentCity] = useState(studentSeed.city);
  const [studentEmail, setStudentEmail] = useState('');
  const [studentIncome, setStudentIncome] = useState(String(studentSeed.income));

  // Newly Married section form state
  const [marriedName, setMarriedName] = useState(marriedSeed.profileName);
  const [marriedCity, setMarriedCity] = useState(marriedSeed.city);
  const [marriedEmail, setMarriedEmail] = useState('');
  const [marriedIncome, setMarriedIncome] = useState(String(marriedSeed.income));

  // Family section form state + editable child details
  const [familyName, setFamilyName] = useState(familySeed.profileName);
  const [familyCity, setFamilyCity] = useState(familySeed.city);
  const [familyEmail, setFamilyEmail] = useState('');
  const [familyIncome, setFamilyIncome] = useState(String(familySeed.income));
  const [familyChildren, setFamilyChildren] = useState<ChildEntry[]>(
    (familySeed.children || []).map((c: any) => ({ ...c }))
  );

  // Inline add-child form in Family login section
  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('7');
  const [childClass, setChildClass] = useState('Class 2');
  const [childFee, setChildFee] = useState('45000');
  const [childMonthly, setChildMonthly] = useState('3500');

  const [formError, setFormError] = useState<string | null>(null);

  const handleAddChild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!childName.trim()) return;
    const nextChild: ChildEntry = {
      id: `child-${Date.now()}`,
      name: childName.trim(),
      age: Math.min(30, Math.max(0, Number(childAge) || 0)),
      schoolClass: childClass.trim() || 'School',
      annualFee: Math.max(0, Number(childFee) || 0),
      monthlyCost: Math.max(0, Number(childMonthly) || 0),
    };
    setFamilyChildren((prev) => [...prev, nextChild]);
    setChildName('');
    setChildAge('7');
    setChildClass('');
    setChildFee('40000');
    setChildMonthly('3000');
    setShowAddChild(false);
  };

  const handleRemoveChild = (id: string) => {
    setFamilyChildren((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSubmitSection = (e: React.FormEvent, tab: ProfileTab) => {
    e.preventDefault();
    setFormError(null);

    if (tab === 'student') {
      const inc = Number(studentIncome.replace(/,/g, ''));
      if (!Number.isFinite(inc) || inc < 6000) {
        setFormError('Please enter a monthly amount of at least ₹6,000.');
        return;
      }
      enterWorkspace({
        personaId: 'student',
        email: studentEmail.trim() || null,
        profileName: studentName,
        city: studentCity,
        income: inc,
      });
      return;
    }

    if (tab === 'newly_married') {
      const inc = Number(marriedIncome.replace(/,/g, ''));
      if (!Number.isFinite(inc) || inc < 20000) {
        setFormError('Please enter a combined monthly income of at least ₹20,000.');
        return;
      }
      enterWorkspace({
        personaId: 'newly_married',
        email: marriedEmail.trim() || null,
        profileName: marriedName,
        city: marriedCity,
        income: inc,
      });
      return;
    }

    const inc = Number(familyIncome.replace(/,/g, ''));
    if (!Number.isFinite(inc) || inc < 20000) {
      setFormError('Please enter a monthly family income of at least ₹20,000.');
      return;
    }
    enterWorkspace({
      personaId: 'family',
      email: familyEmail.trim() || null,
      profileName: familyName,
      city: familyCity,
      income: inc,
      children: familyChildren,
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F3F5F7] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-white/[0.08] bg-[#0B0D11]">
        <div className="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            RupeePilot
          </span>

          <nav aria-label="Landing sections" className="hidden md:flex items-center gap-8 text-sm text-[#8B95A5]">
            <a href="#login-sections" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Choose Profile
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              What You Get
            </a>
          </nav>

          <button
            type="button"
            onClick={() => enterDemo('student')}
            className="px-4 py-2 text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Enter Live Demo
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Header */}
        <section className="max-w-[1240px] mx-auto px-6 pt-12 pb-10 lg:pt-16">
          <div className="max-w-3xl space-y-5">
            <p className="text-sm font-medium text-[#00D084]">
              Simple Indian Money Planner + Gemini Helper
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white">
              Know how much you can safely spend every day.
            </h1>
            <p className="text-base sm:text-lg text-[#9AA5B4] leading-relaxed">
              Pick your profile below — Student, Newly Married, or Family — edit your income, bills, and kids&apos; school details, and ask Gemini before buying anything on EMI.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => enterDemo('student')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer"
              >
                <span>Enter Live Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#8B95A5]">
                Opens Student profile right away · Change profile anytime from the top bar
              </span>
            </div>
          </div>
        </section>

        {/* Three Dedicated Profile Login Sections: Student, Newly Married, Family */}
        <section id="login-sections" className="max-w-[1240px] mx-auto px-6 pb-16">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">Sign In by Life Stage</h2>
              <p className="mt-1 text-sm text-[#8B95A5]">
                The profile you pick here (Student, Newly Married, or Family) stays active across all pages, bills, investments, and Gemini chat.
              </p>
            </div>

            {/* Section Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Profile login sections"
              className="flex items-center p-1 bg-[#121517] border border-white/[0.08] rounded-lg self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'student'}
                onClick={() => {
                  setActiveTab('student');
                  setFormError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'student'
                    ? 'bg-[#00D084] text-[#07140E]'
                    : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'newly_married'}
                onClick={() => {
                  setActiveTab('newly_married');
                  setFormError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'newly_married'
                    ? 'bg-[#00D084] text-[#07140E]'
                    : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Newly Married</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'family'}
                onClick={() => {
                  setActiveTab('family');
                  setFormError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'family'
                    ? 'bg-[#00D084] text-[#07140E]'
                    : 'text-[#9AA5B4] hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Family</span>
              </button>
            </div>
          </div>

          {/* 3-Card Overview + Active Detailed Login Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 3 Distinct Profile Cards */}
            <div className="lg:col-span-5 space-y-3">
              {[
                {
                  id: 'student' as ProfileTab,
                  seed: studentSeed,
                  icon: GraduationCap,
                  desc: 'Manage monthly allowance, hostel bills, semester fees, and small SIPs.',
                },
                {
                  id: 'newly_married' as ProfileTab,
                  seed: marriedSeed,
                  icon: Heart,
                  desc: 'Plan shared rent, holiday trips, health insurance, and 80C tax savings.',
                },
                {
                  id: 'family' as ProfileTab,
                  seed: familySeed,
                  icon: Users,
                  desc: 'Track home EMI, kids school fees & details, Diwali budget, and medical savings.',
                },
              ].map(({ id, seed, icon: Icon, desc }) => {
                const selected = activeTab === id;
                const alloc = allocate(seed.income, seed);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setFormError(null);
                    }}
                    className={`w-full text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#171B1F] border-[#00D084]/60'
                        : 'bg-[#121517] border-white/[0.08] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${selected ? 'text-[#00D084]' : 'text-[#8B95A5]'}`} />
                        <span className="text-base font-semibold text-white">{seed.name} Section</span>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#00D084]">
                        {formatINR(seed.income)}/mo
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#9AA5B4] leading-relaxed">{desc}</p>
                    <div className="mt-3 text-[11.5px] text-[#7E8898]">
                      Needs {formatINR(alloc.needs)} · Wants {formatINR(alloc.wants)} · Yearly Savings {formatINR(alloc.sinking)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Active Section Login & Setup Form */}
            <div className="lg:col-span-7 bg-[#121517] border border-white/[0.08] rounded-xl p-6 sm:p-7">
              {activeTab === 'student' && (
                <form onSubmit={(e) => handleSubmitSection(e, 'student')} className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Student Login</h3>
                    <p className="mt-1 text-xs text-[#8B95A5]">
                      Enter your details or use the ready-made student numbers to start right away.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="s-name" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Your Name
                      </label>
                      <input
                        id="s-name"
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="s-city" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        City
                      </label>
                      <input
                        id="s-city"
                        type="text"
                        value={studentCity}
                        onChange={(e) => setStudentCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="s-income" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Monthly Allowance / Stipend (₹)
                      </label>
                      <input
                        id="s-income"
                        type="number"
                        min={6000}
                        step={500}
                        value={studentIncome}
                        onChange={(e) => setStudentIncome(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="s-email" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Email (optional)
                      </label>
                      <input
                        id="s-email"
                        type="email"
                        value={studentEmail}
                        onChange={(e) => setStudentEmail(e.target.value)}
                        placeholder="aarav@college.edu.in"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                  </div>

                  {formError && <p className="text-xs text-amber-400">{formError}</p>}

                  <button
                    type="submit"
                    className="w-full py-3 px-4 text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer"
                  >
                    Open Student Dashboard
                  </button>
                </form>
              )}

              {activeTab === 'newly_married' && (
                <form onSubmit={(e) => handleSubmitSection(e, 'newly_married')} className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Newly Married Login</h3>
                    <p className="mt-1 text-xs text-[#8B95A5]">
                      Set up your joint monthly income and start planning rent, trips, and tax savings together.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="m-name" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Couple Names
                      </label>
                      <input
                        id="m-name"
                        type="text"
                        value={marriedName}
                        onChange={(e) => setMarriedName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-city" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        City
                      </label>
                      <input
                        id="m-city"
                        type="text"
                        value={marriedCity}
                        onChange={(e) => setMarriedCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-income" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Combined Monthly Income (₹)
                      </label>
                      <input
                        id="m-income"
                        type="number"
                        min={20000}
                        step={5000}
                        value={marriedIncome}
                        onChange={(e) => setMarriedIncome(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-email" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                        Email (optional)
                      </label>
                      <input
                        id="m-email"
                        type="email"
                        value={marriedEmail}
                        onChange={(e) => setMarriedEmail(e.target.value)}
                        placeholder="rohan.meera@email.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                      />
                    </div>
                  </div>

                  {formError && <p className="text-xs text-amber-400">{formError}</p>}

                  <button
                    type="submit"
                    className="w-full py-3 px-4 text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer"
                  >
                    Open Newly Married Dashboard
                  </button>
                </form>
              )}

              {activeTab === 'family' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Family Login & Child Details</h3>
                    <p className="mt-1 text-xs text-[#8B95A5]">
                      Add parent income and your children&apos;s school fees so your family budget and Gemini helper stay accurate.
                    </p>
                  </div>

                  <form onSubmit={(e) => handleSubmitSection(e, 'family')} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="f-name" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                          Parent / Family Name
                        </label>
                        <input
                          id="f-name"
                          type="text"
                          value={familyName}
                          onChange={(e) => setFamilyName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                        />
                      </div>
                      <div>
                        <label htmlFor="f-city" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                          City
                        </label>
                        <input
                          id="f-city"
                          type="text"
                          value={familyCity}
                          onChange={(e) => setFamilyCity(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                        />
                      </div>
                      <div>
                        <label htmlFor="f-income" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                          Monthly Family Income (₹)
                        </label>
                        <input
                          id="f-income"
                          type="number"
                          min={20000}
                          step={5000}
                          value={familyIncome}
                          onChange={(e) => setFamilyIncome(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white focus:outline-none focus:border-[#00D084]"
                        />
                      </div>
                      <div>
                        <label htmlFor="f-email" className="block text-xs font-medium text-[#C2CBD6] mb-1.5">
                          Email (optional)
                        </label>
                        <input
                          id="f-email"
                          type="email"
                          value={familyEmail}
                          onChange={(e) => setFamilyEmail(e.target.value)}
                          placeholder="family@email.com"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                        />
                      </div>
                    </div>

                    {/* Editable Children List inside Family Login Section */}
                    <div className="pt-4 border-t border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white">
                            Children Details ({familyChildren.length})
                          </div>
                          <div className="text-[11px] text-[#8B95A5]">
                            You can also add or edit children anytime inside the dashboard.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddChild((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#00D084] bg-[#0B0D11] hover:bg-[#171B1F] border border-[#00D084]/40 rounded-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Child</span>
                        </button>
                      </div>

                      {familyChildren.length > 0 ? (
                        <div className="divide-y divide-white/[0.06] bg-[#0B0D11] border border-white/[0.06] rounded-lg px-3.5">
                          {familyChildren.map((child) => (
                            <div
                              key={child.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-white">{child.name}</span>
                                <span className="text-[#8B95A5] ml-2">
                                  Age {child.age} · {child.schoolClass}
                                </span>
                                <div className="text-[11px] text-[#9AA5B4] font-mono tabular-nums mt-0.5">
                                  Yearly fee {formatINR(child.annualFee)} · Monthly {formatINR(child.monthlyCost)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveChild(child.id)}
                                aria-label={`Remove ${child.name}`}
                                className="p-1.5 text-[#8B95A5] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#7E8898]">
                          No children added yet. Click &quot;Add Child&quot; above if you want to include school fees.
                        </p>
                      )}

                      {showAddChild && (
                        <div className="bg-[#0B0D11] border border-white/[0.1] rounded-lg p-3.5 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              value={childName}
                              onChange={(e) => setChildName(e.target.value)}
                              placeholder="Child Name"
                              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                            />
                            <input
                              type="number"
                              min={0}
                              max={25}
                              value={childAge}
                              onChange={(e) => setChildAge(e.target.value)}
                              placeholder="Age"
                              className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                            />
                            <input
                              type="text"
                              value={childClass}
                              onChange={(e) => setChildClass(e.target.value)}
                              placeholder="Class (e.g. Class 5)"
                              className="px-3 py-2 text-xs bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="number"
                              min={0}
                              value={childFee}
                              onChange={(e) => setChildFee(e.target.value)}
                              placeholder="Yearly School Fee (₹)"
                              className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                            />
                            <input
                              type="number"
                              min={0}
                              value={childMonthly}
                              onChange={(e) => setChildMonthly(e.target.value)}
                              placeholder="Monthly Bus / Tuition (₹)"
                              className="px-3 py-2 text-xs font-mono tabular-nums bg-[#121517] border border-white/[0.1] rounded-md text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleAddChild}
                              className="px-3 py-1.5 text-xs font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-md cursor-pointer"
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
                        </div>
                      )}
                    </div>

                    {formError && <p className="text-xs text-amber-400">{formError}</p>}

                    <button
                      type="submit"
                      className="w-full py-3 px-4 text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer"
                    >
                      Open Family Dashboard
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Simple 4-Feature Strip */}
        <section id="features" className="border-t border-white/[0.08] py-14">
          <div className="max-w-[1240px] mx-auto px-6">
            <h2 className="text-xl font-bold text-white mb-6">Everything you can do inside</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-2.5">
                <Calculator className="w-5 h-5 text-[#00D084]" />
                <h3 className="text-sm font-semibold text-white">Daily Spending Limit</h3>
                <p className="text-xs text-[#9AA5B4] leading-relaxed">
                  Add or delete bills and spending anytime. See your daily safe limit update live.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-2.5">
                <CalendarRange className="w-5 h-5 text-[#00D084]" />
                <h3 className="text-sm font-semibold text-white">Yearly Bills Planner</h3>
                <p className="text-xs text-[#9AA5B4] leading-relaxed">
                  Add school fees, Diwali, travel, or insurance and save a small amount each month.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-2.5">
                <TrendingUp className="w-5 h-5 text-[#00D084]" />
                <h3 className="text-sm font-semibold text-white">Simple Investing Guide</h3>
                <p className="text-xs text-[#9AA5B4] leading-relaxed">
                  Check your 6-month emergency fund and test 1, 3, 5, and 10-year SIP growth.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-2.5">
                <MessageSquareText className="w-5 h-5 text-[#00D084]" />
                <h3 className="text-sm font-semibold text-white">Gemini Money Helper</h3>
                <p className="text-xs text-[#9AA5B4] leading-relaxed">
                  Chat with Gemini about EMIs, hidden no-cost EMI fees, and goals in simple English.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-6">
        <div className="max-w-[1240px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6E7887]">
          <span>RupeePilot · Simple Indian Money Planner</span>
          <span>For learning only — not registered investment advice.</span>
        </div>
      </footer>
    </div>
  );
}
