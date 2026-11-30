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
import studentPhoto from '../assets/images/life_stage_student.webp';
import marriedPhoto from '../assets/images/life_stage_married.webp';
import familyPhoto from '../assets/images/life_stage_family.webp';
import planningDeskPhoto from '../assets/images/rupee_planning_desk.webp';

type ProfileTab = 'student' | 'newly_married' | 'family';

const STAGE_MEDIA: Record<
  ProfileTab,
  { src: string; alt: string; fallbackGradient: string; caption: string }
> = {
  student: {
    src: studentPhoto,
    alt: 'Indian college student studying at a wooden desk in Bengaluru with laptop and chai',
    fallbackGradient: 'from-emerald-950 via-[#121517] to-[#0B0D11]',
    caption: 'Hostel allowance, semester fees & first SIPs',
  },
  newly_married: {
    src: marriedPhoto,
    alt: 'Young Indian newly married couple reviewing travel plans on a tablet over chai',
    fallbackGradient: 'from-sky-950 via-[#121517] to-[#0B0D11]',
    caption: 'Shared rent, weekend trips & 80C tax savings',
  },
  family: {
    src: familyPhoto,
    alt: 'Indian parents helping school-aged children with homework at the dining table',
    fallbackGradient: 'from-amber-950 via-[#121517] to-[#0B0D11]',
    caption: 'Home EMI, school fees & yearly Diwali goals',
  },
};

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

          <nav aria-label="Landing sections" className="hidden md:flex items-center gap-8 text-sm text-[#9AA5B4]">
            <a href="#login-sections" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Choose Profile
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              What You Get
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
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
        {/* Hero Header: 2-Column Split with Radial Glow + Faint Grid Pattern */}
        <section className="relative overflow-hidden border-b border-white/[0.06]">
          {/* Decorative Background Glow & Inline SVG Grid (no photos) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className="absolute -top-24 right-[4%] w-[520px] h-[520px] rounded-full opacity-80 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(0,208,132,0.18) 0%, rgba(0,208,132,0.05) 48%, transparent 72%)',
              }}
            />
            <div
              className="absolute top-12 left-[-8%] w-[380px] h-[380px] rounded-full opacity-70 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(56,189,248,0.10) 0%, transparent 70%)',
              }}
            />
            <svg
              className="absolute inset-0 h-full w-full text-white/[0.05] [mask-image:radial-gradient(ellipse_80%_75%_at_60%_40%,#000_40%,transparent_100%)]"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern
                  id="hero-grid-pattern"
                  width="36"
                  height="36"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 36 0 L 0 0 0 36"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                  <circle cx="0" cy="0" r="1.2" fill="currentColor" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#hero-grid-pattern)" />
            </svg>
          </div>

          <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 pt-12 pb-14 lg:pt-16 lg:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Proposition + Primary CTA */}
              <div className="lg:col-span-7 space-y-5">
                <p className="text-sm font-medium text-[#00D084]">
                  Proactive Indian Personal Finance Co-Pilot · Built on AWS
                </p>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white max-w-2xl">
                  Know how much you can safely spend every day.
                </h1>
                <p className="text-base sm:text-lg text-[#A3AEBD] leading-relaxed max-w-xl">
                  Pick a profile below — Student, Newly Married, or Family — edit your income, bills, and kids&apos; school fees, and check any EMI with our grounded Co-Pilot before you buy.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => enterDemo('student')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>Enter Live Demo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-[#9AA5B4]">
                    Opens Student profile right away · Return to login page anytime to change persona
                  </span>
                </div>
              </div>

              {/* Right Column: Styled Daily Safe Spending Limit Preview Card */}
              <div className="lg:col-span-5">
                <div className="relative max-w-md mx-auto lg:max-w-none">
                  {/* Soft ambient card glow */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-3 rounded-3xl opacity-75 blur-2xl"
                    style={{
                      background:
                        'radial-gradient(circle at 60% 35%, rgba(0,208,132,0.22), rgba(56,189,248,0.08) 55%, transparent 78%)',
                    }}
                  />

                  {/* Gradient border + subtle tilt/floating preview card */}
                  <div className="hero-preview-card relative rounded-2xl p-[1px] bg-gradient-to-br from-[#00D084]/55 via-white/20 to-sky-400/30 shadow-2xl shadow-black/50">
                    <div className="rounded-[15px] bg-[#12161B] p-5 sm:p-6 space-y-5">
                      {/* Card Header */}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#A3AEBD]">
                          Daily Safe Spending Limit
                        </span>
                        <span className="text-xs font-mono tabular-nums font-semibold text-[#00D084]">
                          12 days left
                        </span>
                      </div>

                      {/* Primary Safe-to-Spend Metric */}
                      <div>
                        <p className="text-xs text-[#9AA5B4]">Safe to spend today</p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight text-white">
                            ₹842
                          </span>
                          <span className="text-sm text-[#9AA5B4]">/ day</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#A3AEBD]">
                          On track · <span className="font-mono tabular-nums text-white">₹10,104</span> left for wants this month
                        </p>
                      </div>

                      {/* Monthly Budget Progress Bar */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#9AA5B4]">Monthly wants budget left</span>
                          <span className="font-mono tabular-nums font-semibold text-[#00D084]">
                            64%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label="Monthly wants budget remaining"
                          aria-valuenow={64}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2.5 w-full rounded-full bg-[#1E252D] overflow-hidden"
                        >
                          <div className="h-full w-[64%] rounded-full bg-gradient-to-r from-[#00D084] to-[#34D399]" />
                        </div>
                      </div>

                      {/* 3 Mini Stat Chips (Indian Rupee Formatting) */}
                      <div className="pt-1 border-t border-white/[0.08] grid grid-cols-3 gap-2.5">
                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.08] p-2.5">
                          <p className="text-[11px] text-[#9AA5B4]">Income</p>
                          <p className="mt-1 font-mono tabular-nums text-xs sm:text-sm font-semibold text-white">
                            ₹1,25,000
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.08] p-2.5">
                          <p className="text-[11px] text-[#9AA5B4]">Fixed bills</p>
                          <p className="mt-1 font-mono tabular-nums text-xs sm:text-sm font-semibold text-white">
                            ₹62,500
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.08] p-2.5">
                          <p className="text-[11px] text-[#9AA5B4]">Spent so far</p>
                          <p className="mt-1 font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#00D084]">
                            ₹22,196
                          </p>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#8B95A5]">
                        Sample Family preview · All rupee math verified in code
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Dedicated Profile Login Sections: Student, Newly Married, Family */}
        <section id="login-sections" className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-12 pb-16">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">Sign In by Life Stage</h2>
              <p className="mt-1 text-sm text-[#9AA5B4]">
                Choose Student, Newly Married, or Family here — your selected persona stays locked across all screens until you return to this login page.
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
                    ? 'bg-sky-400 text-[#07140E]'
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
                    ? 'bg-amber-400 text-[#07140E]'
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
            {/* Left 3 Distinct Profile Cards with Stage Accent & Gradient Circle */}
            <div className="lg:col-span-5 space-y-3">
              {[
                {
                  id: 'student' as ProfileTab,
                  seed: studentSeed,
                  icon: GraduationCap,
                  desc: 'Manage monthly allowance, hostel bills, semester fees, and small SIPs.',
                  circleClasses:
                    'bg-gradient-to-br from-[#00D084]/25 to-teal-500/10 border-[#00D084]/40 text-[#00D084]',
                  selectedCardClasses:
                    'bg-[#151B19] border-[#00D084]/70 ring-1 ring-[#00D084]/35 shadow-lg shadow-[#00D084]/5',
                  accentText: 'text-[#00D084]',
                },
                {
                  id: 'newly_married' as ProfileTab,
                  seed: marriedSeed,
                  icon: Heart,
                  desc: 'Plan shared rent, holiday trips, health insurance, and 80C tax savings.',
                  circleClasses:
                    'bg-gradient-to-br from-sky-400/25 to-cyan-500/10 border-sky-400/40 text-sky-400',
                  selectedCardClasses:
                    'bg-[#131920] border-sky-400/70 ring-1 ring-sky-400/35 shadow-lg shadow-sky-400/5',
                  accentText: 'text-sky-400',
                },
                {
                  id: 'family' as ProfileTab,
                  seed: familySeed,
                  icon: Users,
                  desc: 'Track home EMI, kids school fees & details, Diwali budget, and medical savings.',
                  circleClasses:
                    'bg-gradient-to-br from-amber-400/25 to-orange-500/10 border-amber-400/40 text-amber-400',
                  selectedCardClasses:
                    'bg-[#1A1713] border-amber-400/70 ring-1 ring-amber-400/35 shadow-lg shadow-amber-400/5',
                  accentText: 'text-amber-400',
                },
              ].map(({ id, seed, icon: Icon, desc, circleClasses, selectedCardClasses, accentText }) => {
                const selected = activeTab === id;
                const alloc = allocate(seed.income, seed);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setActiveTab(id);
                      setFormError(null);
                    }}
                    className={`w-full text-left p-4 sm:p-5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      selected
                        ? selectedCardClasses
                        : 'bg-[#121517] border-white/[0.08] hover:border-white/[0.2] hover:bg-[#161A1E]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      {/* Crisp Life-Stage Photo Thumbnail with Gradient Fallback */}
                      <div
                        className={`relative w-20 h-14 sm:w-24 sm:h-16 rounded-lg overflow-hidden shrink-0 border border-white/[0.1] bg-gradient-to-br ${STAGE_MEDIA[id].fallbackGradient}`}
                      >
                        <img
                          src={STAGE_MEDIA[id].src}
                          alt=""
                          aria-hidden="true"
                          width={960}
                          height={536}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              aria-hidden="true"
                              className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${circleClasses}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-sm sm:text-base font-semibold text-white truncate">
                              {seed.name}
                            </span>
                            {selected && (
                              <span className={`text-[11px] font-semibold shrink-0 ${accentText}`}>
                                · Selected
                              </span>
                            )}
                          </div>
                          <span className={`font-mono tabular-nums text-xs sm:text-sm font-semibold shrink-0 ${accentText}`}>
                            {formatINR(seed.income)}/mo
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#A3AEBD] line-clamp-2 leading-relaxed">{desc}</p>
                      </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-white/[0.06] text-[11.5px] text-[#8B95A5]">
                      Needs {formatINR(alloc.needs)} · Wants {formatINR(alloc.wants)} · Yearly Savings {formatINR(alloc.sinking)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Active Section Login & Setup Form */}
            <div className="lg:col-span-7 bg-[#121517] border border-white/[0.08] rounded-xl overflow-hidden">
              {/* Dynamic Active Life-Stage Editorial Photo Banner */}
              <div
                className={`relative h-40 sm:h-48 w-full overflow-hidden bg-gradient-to-br ${STAGE_MEDIA[activeTab].fallbackGradient}`}
              >
                <img
                  src={STAGE_MEDIA[activeTab].src}
                  alt={STAGE_MEDIA[activeTab].alt}
                  width={960}
                  height={536}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#121517] via-[#121517]/50 to-black/20"
                />
                <div className="absolute inset-x-0 bottom-0 px-6 sm:px-7 pb-4">
                  <p className="text-xs font-medium text-[#00D084]">
                    {STAGE_MEDIA[activeTab].caption}
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-7 pt-4 sm:pt-5">
              {activeTab === 'student' && (
                <form onSubmit={(e) => handleSubmitSection(e, 'student')} className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Student Login</h3>
                    <p className="mt-1 text-xs text-[#9AA5B4]">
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
                      Add parent income and your children&apos;s school fees so your family budget and Co-Pilot calculations stay accurate.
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
          </div>
        </section>

        {/* 4-Capability Feature Strip with Consistent Gradient Icon Tiles */}
        <section id="features" className="border-t border-white/[0.08] py-14">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-6">Everything you can do inside</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-3.5 transition-colors hover:border-white/[0.16]">
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00D084]/25 to-emerald-500/5 border border-[#00D084]/35 flex items-center justify-center"
                >
                  <Calculator className="w-5 h-5 text-[#00D084]" />
                </div>
                <h3 className="text-sm font-semibold text-white">Daily Spending Limit</h3>
                <p className="text-xs text-[#A3AEBD] leading-relaxed">
                  Add or delete bills and spending anytime. See your daily safe limit update live.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-3.5 transition-colors hover:border-white/[0.16]">
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400/25 to-cyan-500/5 border border-sky-400/35 flex items-center justify-center"
                >
                  <CalendarRange className="w-5 h-5 text-sky-400" />
                </div>
                <h3 className="text-sm font-semibold text-white">Yearly Bills Planner</h3>
                <p className="text-xs text-[#A3AEBD] leading-relaxed">
                  Add school fees, Diwali, travel, or insurance and save a small amount each month.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-3.5 transition-colors hover:border-white/[0.16]">
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400/25 to-orange-500/5 border border-amber-400/35 flex items-center justify-center"
                >
                  <TrendingUp className="w-5 h-5 text-amber-400" />
                </div>
                <h3 className="text-sm font-semibold text-white">Simple Investing Guide</h3>
                <p className="text-xs text-[#A3AEBD] leading-relaxed">
                  Check your 6-month emergency fund and test 1, 3, 5, and 10-year SIP growth.
                </p>
              </div>
              <div className="bg-[#121517] border border-white/[0.08] rounded-xl p-5 space-y-3.5 transition-colors hover:border-white/[0.16]">
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-400/25 to-[#00D084]/5 border border-teal-400/35 flex items-center justify-center"
                >
                  <MessageSquareText className="w-5 h-5 text-teal-300" />
                </div>
                <h3 className="text-sm font-semibold text-white">Grounded AI Co-Pilot</h3>
                <p className="text-xs text-[#A3AEBD] leading-relaxed">
                  Ask about EMIs, hidden no-cost EMI fees, and goals — powered by Amazon Bedrock with verified engine math.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Simple "How It Works" Inline SVG Diagram */}
        <section id="how-it-works" className="border-t border-white/[0.08] py-14">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl sm:text-2xl font-bold text-white">How grounded AI works</h2>
              <p className="mt-1 text-sm text-[#9AA5B4]">
                Every rupee calculation happens deterministically in code before Amazon Bedrock ever writes a sentence.
              </p>
            </div>

            {/* Desktop & Tablet Horizontal Inline SVG Diagram (768px / 1280px) */}
            <div className="hidden md:block rounded-2xl bg-[#121517] border border-white/[0.08] p-6">
              <svg
                viewBox="0 0 960 156"
                className="w-full h-auto"
                role="img"
                aria-label="How RupeePilot works: Step 1 Your numbers, Step 2 Verified math in code, Step 3 Bedrock explains in plain English"
              >
                <defs>
                  <linearGradient id="hiw-node-accent" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#00D084" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.2" />
                  </linearGradient>
                </defs>

                {/* Node 1: Your numbers */}
                <rect x="8" y="16" width="268" height="124" rx="14" fill="#0B0D11" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
                <circle cx="42" cy="48" r="14" fill="rgba(56,189,248,0.15)" stroke="rgba(56,189,248,0.45)" strokeWidth="1" />
                <text x="42" y="53" textAnchor="middle" fill="#38BDF8" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">1</text>
                <text x="68" y="53" fill="#FFFFFF" fontSize="17" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Your numbers</text>
                <text x="28" y="88" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">Monthly income, fixed bills,</text>
                <text x="28" y="109" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">school fees &amp; EMIs in ₹</text>

                {/* Arrow 1 -> 2 */}
                <line x1="286" y1="78" x2="328" y2="78" stroke="#00D084" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M324 72L334 78L324 84" fill="none" stroke="#00D084" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

                {/* Node 2: Verified math in code */}
                <rect x="344" y="16" width="272" height="124" rx="14" fill="#0E1513" stroke="url(#hiw-node-accent)" strokeWidth="1.5" />
                <circle cx="378" cy="48" r="14" fill="rgba(0,208,132,0.18)" stroke="rgba(0,208,132,0.55)" strokeWidth="1" />
                <text x="378" y="53" textAnchor="middle" fill="#00D084" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">2</text>
                <text x="404" y="53" fill="#FFFFFF" fontSize="17" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Verified math in code</text>
                <text x="364" y="88" fill="#B8C4D4" fontSize="13" fontFamily="DM Sans, sans-serif">Deterministic daily spend limit,</text>
                <text x="364" y="109" fill="#B8C4D4" fontSize="13" fontFamily="DM Sans, sans-serif">sinking funds &amp; SIP fact sheet</text>

                {/* Arrow 2 -> 3 */}
                <line x1="626" y1="78" x2="668" y2="78" stroke="#00D084" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M664 72L674 78L664 84" fill="none" stroke="#00D084" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

                {/* Node 3: Bedrock explains in plain English */}
                <rect x="684" y="16" width="268" height="124" rx="14" fill="#0B0D11" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
                <circle cx="718" cy="48" r="14" fill="rgba(245,158,11,0.16)" stroke="rgba(245,158,11,0.45)" strokeWidth="1" />
                <text x="718" y="53" textAnchor="middle" fill="#FBBF24" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">3</text>
                <text x="742" y="48" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Bedrock explains</text>
                <text x="742" y="68" fill="#00D084" fontSize="14" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">in plain English</text>
                <text x="704" y="98" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">Clear, jargon-free guidance with</text>
                <text x="704" y="118" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">zero hallucinated numbers</text>
              </svg>
            </div>

            {/* Mobile Vertical Inline SVG Diagram (375px crisp readability) */}
            <div className="block md:hidden rounded-2xl bg-[#121517] border border-white/[0.08] p-4">
              <svg
                viewBox="0 0 340 376"
                className="w-full h-auto"
                role="img"
                aria-label="How RupeePilot works: Step 1 Your numbers, Step 2 Verified math in code, Step 3 Bedrock explains in plain English"
              >
                {/* Node 1 */}
                <rect x="6" y="6" width="328" height="92" rx="12" fill="#0B0D11" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
                <circle cx="34" cy="36" r="13" fill="rgba(56,189,248,0.15)" stroke="rgba(56,189,248,0.45)" strokeWidth="1" />
                <text x="34" y="41" textAnchor="middle" fill="#38BDF8" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">1</text>
                <text x="58" y="41" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Your numbers</text>
                <text x="22" y="72" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">Monthly income, bills, school fees &amp; EMIs</text>

                {/* Arrow 1 -> 2 */}
                <line x1="170" y1="104" x2="170" y2="128" stroke="#00D084" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M164 123L170 132L176 123" fill="none" stroke="#00D084" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

                {/* Node 2 */}
                <rect x="6" y="138" width="328" height="92" rx="12" fill="#0E1513" stroke="rgba(0,208,132,0.45)" strokeWidth="1.5" />
                <circle cx="34" cy="168" r="13" fill="rgba(0,208,132,0.18)" stroke="rgba(0,208,132,0.55)" strokeWidth="1" />
                <text x="34" y="173" textAnchor="middle" fill="#00D084" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">2</text>
                <text x="58" y="173" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Verified math in code</text>
                <text x="22" y="204" fill="#B8C4D4" fontSize="13" fontFamily="DM Sans, sans-serif">Deterministic daily limit &amp; sinking funds</text>

                {/* Arrow 2 -> 3 */}
                <line x1="170" y1="236" x2="170" y2="260" stroke="#00D084" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M164 255L170 264L176 255" fill="none" stroke="#00D084" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

                {/* Node 3 */}
                <rect x="6" y="270" width="328" height="98" rx="12" fill="#0B0D11" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
                <circle cx="34" cy="300" r="13" fill="rgba(245,158,11,0.16)" stroke="rgba(245,158,11,0.45)" strokeWidth="1" />
                <text x="34" y="305" textAnchor="middle" fill="#FBBF24" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">3</text>
                <text x="58" y="305" fill="#FFFFFF" fontSize="16" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">Bedrock explains in plain English</text>
                <text x="22" y="338" fill="#A3AEBD" fontSize="13" fontFamily="DM Sans, sans-serif">Simple answers with zero AI math guesses</text>
              </svg>
            </div>
          </div>
        </section>

        {/* Editorial Visual Section: Calm Everyday Planning */}
        <section className="border-t border-white/[0.08] py-14">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#121517] border border-white/[0.08] rounded-2xl overflow-hidden">
              <div className="lg:col-span-6 relative min-h-[230px] bg-gradient-to-br from-emerald-950/60 via-[#121517] to-[#0B0D11]">
                <img
                  src={planningDeskPhoto}
                  alt="Minimalist dark walnut desk with leather notebook, fountain pen, and brass compass under warm lamp light"
                  width={960}
                  height={536}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#121517]/75 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#121517]/60"
                />
              </div>
              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-5">
                <div>
                  <p className="text-xs font-medium text-[#00D084]">Designed for Indian households</p>
                  <h2 className="mt-1.5 text-xl sm:text-2xl font-bold text-white">
                    Calm clarity before every rupee leaves your account.
                  </h2>
                </div>
                <div className="space-y-3 text-sm text-[#A3AEBD]">
                  <p>
                    <span className="font-semibold text-white">01. Daily safe spending limit</span> — Know what is truly free to spend today after rent, EMIs, and savings.
                  </p>
                  <p>
                    <span className="font-semibold text-white">02. Zero festival or school-fee shocks</span> — Break big yearly expenses into effortless monthly sinking funds.
                  </p>
                  <p>
                    <span className="font-semibold text-white">03. Category-only investing</span> — Compare PPF, Sukanya Samriddhi, and Index SIPs without commercial bias.
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => enterDemo('student')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>Try the Live Demo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-6">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#8B95A5]">
          <span>RupeePilot · Simple Indian Money Planner</span>
          <span>For learning only — not registered investment advice.</span>
        </div>
      </footer>
    </div>
  );
}
