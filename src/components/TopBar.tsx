import React from 'react';
import { MessageSquareText, GraduationCap, Heart, Users, LogOut } from 'lucide-react';
import { useFinance, ActiveScreen } from '../context/FinanceContext';
import { isApiConfigured } from '../services/api.js';

const NAV_ITEMS: { id: ActiveScreen; label: string }[] = [
  { id: 'overview', label: 'Monthly Summary' },
  { id: 'advice', label: 'Smart Advice' },
  { id: 'yearly', label: 'Yearly Bills' },
  { id: 'investments', label: 'Save & Invest' },
];

function ProfileIcon({ personaId }: { personaId: string }) {
  if (personaId === 'newly_married') {
    return <Heart className="w-3.5 h-3.5 text-[#00D084] shrink-0" />;
  }
  if (personaId === 'family') {
    return <Users className="w-3.5 h-3.5 text-[#00D084] shrink-0" />;
  }
  return <GraduationCap className="w-3.5 h-3.5 text-[#00D084] shrink-0" />;
}

export function TopBar() {
  const {
    persona,
    activeScreen,
    setActiveScreen,
    exitToLanding,
    demoMode,
    apiLive,
    setCopilotOpen,
  } = useFinance();

  const bedrockActive = !demoMode && (apiLive || isApiConfigured());

  return (
    <header className="sticky top-0 z-30 bg-[#0B0D11]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark + Primary Screen Nav */}
        <div className="flex items-center gap-6 lg:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => setActiveScreen('overview')}
            className="text-lg font-bold tracking-tight text-white hover:text-[#00D084] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D084] rounded"
          >
            RupeePilot
          </button>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-5">
            {NAV_ITEMS.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-white ${
                    active ? 'text-white' : 'text-[#8B95A5] hover:text-[#D8DEE6]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#00D084]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 2: Locked Active Persona Indicator (chosen only on Login Page) */}
        <div
          aria-label="Active Persona"
          className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 bg-[#121517] border border-white/[0.08] rounded-lg min-w-0"
        >
          <ProfileIcon personaId={persona.id} />
          <span className="text-xs font-semibold text-white whitespace-nowrap shrink-0">
            {persona.name}
          </span>
          <span className="text-white/20 select-none">·</span>
          <span className="text-xs text-[#9AA5B4] truncate max-w-[150px]">
            {persona.profileName}
          </span>
        </div>

        {/* Zone 3: Mode Status + Change Profile (Login Page) + Co-Pilot Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span
            title="Press D three times to switch between AWS Bedrock and Offline Demo Mode"
            className="hidden xl:inline-flex items-center text-xs font-medium whitespace-nowrap shrink-0 select-none"
          >
            <span className={bedrockActive ? 'text-[#00D084]' : 'text-[#A0AAB8]'}>
              {bedrockActive ? 'AWS Bedrock' : demoMode ? 'Offline Demo' : 'Local Engine'}
            </span>
          </span>

          <button
            type="button"
            onClick={exitToLanding}
            title="Return to login page to select a different persona"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#C2CBD6] hover:text-white bg-[#121517] hover:bg-[#1A1F24] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D084]"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Change Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setCopilotOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[#07140E] bg-[#00D084] hover:bg-[#00B874] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>Ask Co-Pilot</span>
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Navigation Row (No Persona Switcher) */}
      <div className="lg:hidden border-t border-white/[0.06] px-4 flex items-center justify-between gap-4 overflow-x-auto">
        <div className="flex items-center gap-5 shrink-0">
          {NAV_ITEMS.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-[#00D084] text-white'
                    : 'border-transparent text-[#8B95A5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex sm:hidden items-center gap-1.5 py-1.5 text-[11px] font-semibold text-white shrink-0">
          <ProfileIcon personaId={persona.id} />
          <span>{persona.name}</span>
        </div>
      </div>
    </header>
  );
}
