import React from 'react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { LandingPage } from './components/LandingPage';
import { TopBar } from './components/TopBar';
import { MonthlyOverview } from './components/MonthlyOverview';
import { YearlyPlanner } from './components/YearlyPlanner';
import { InvestmentsScreen } from './components/InvestmentsScreen';
import { SmartAdviceScreen } from './components/SmartAdviceScreen';
import { CopilotDrawer } from './components/CopilotDrawer';

function WorkspaceShell() {
  const { enteredApp, activeScreen, modeToast } = useFinance();

  if (!enteredApp) {
    return <LandingPage />;
  }

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F3F5F7] flex flex-col">
      <TopBar />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeScreen === 'overview' && <MonthlyOverview />}
        {activeScreen === 'advice' && <SmartAdviceScreen />}
        {activeScreen === 'yearly' && <YearlyPlanner />}
        {activeScreen === 'investments' && <InvestmentsScreen />}
      </main>

      <footer className="border-t border-white/[0.06] py-5 mt-8">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6E7887]">
          <span>RupeePilot · Simple Indian Money Planner</span>
          <span>For learning only — not SEBI-registered investment advice.</span>
        </div>
      </footer>

      <CopilotDrawer />

      {/* Subtle Toast for Hidden D×3 Toggle */}
      {modeToast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 bg-[#171B1F] border border-[#00D084]/40 text-xs text-white px-4 py-2.5 rounded-lg shadow-xl"
        >
          {modeToast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <FinanceProvider>
      <WorkspaceShell />
    </FinanceProvider>
  );
}
