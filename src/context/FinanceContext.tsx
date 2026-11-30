import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { PERSONAS } from '../data/personas.js';
import { editPersona } from '../data/schema.js';
import { allocate, safeToSpend, yearlyPlan, emergencyFund } from '../engine/finance.js';
import { loadPersonas, syncPersonaState } from '../services/api.js';

export type ActiveScreen = 'overview' | 'yearly' | 'investments' | 'advice';

export interface ChildEntry {
  id: string;
  name: string;
  age: number;
  schoolClass: string;
  annualFee: number;
  monthlyCost: number;
}

export interface CustomInvestmentEntry {
  id: string;
  name: string;
  productType: string;
  minEntry: string;
  publishedRate: number | null;
  returnFact: string;
  tenure: string;
  risk: string;
  notes: string;
  defaultMonthly: number;
  isCustom: true;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'bedrock' | 'llm' | 'template' | 'error';
  model?: string;
  factSheet?: any;
  isError?: boolean;
  timestamp: string;
}

export interface EnterWorkspaceOptions {
  personaId: string;
  email?: string | null;
  profileName?: string;
  city?: string;
  income?: number;
  children?: ChildEntry[];
}

interface FinanceContextValue {
  personas: any[];
  activePersonaId: string;
  persona: any;
  allocations: ReturnType<typeof allocate>;
  safeToSpendValue: number;
  wantsUtilizationPct: number;
  yearlyPlanData: ReturnType<typeof yearlyPlan>;
  emergencyFundStatus: ReturnType<typeof emergencyFund>;
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;
  enteredApp: boolean;
  userEmail: string | null;
  enterDemo: (personaId?: string, email?: string | null) => void;
  enterWorkspace: (opts: EnterWorkspaceOptions) => void;
  exitToLanding: () => void;
  switchPersona: (id: string) => void;
  updateIncome: (newIncome: number) => void;
  updateProfileInfo: (info: { profileName?: string; city?: string; daysLeftInMonth?: number }) => void;
  updateRatios: (ratios: { needs: number; wants: number; invest: number }) => void;
  addFixedExpense: (item: { name: string; amount: number }) => void;
  updateFixedExpense: (id: string, item: { name: string; amount: number }) => void;
  deleteFixedExpense: (id: string) => void;
  addExpense: (expense: { category: 'needs' | 'wants'; amount: number; note: string; date?: string }) => void;
  updateExpense: (id: string, expense: { category: 'needs' | 'wants'; amount: number; note: string; date?: string }) => void;
  deleteExpense: (id: string) => void;
  addGoal: (goal: { name: string; amount: number; dueMonth: number; priority: 'high' | 'medium' | 'low' }) => string | null;
  updateGoal: (id: string, goal: { name: string; amount: number; dueMonth: number; priority: 'high' | 'medium' | 'low' }) => string | null;
  deleteGoal: (id: string) => void;
  addChild: (child: Omit<ChildEntry, 'id'>) => void;
  updateChild: (id: string, child: Omit<ChildEntry, 'id'>) => void;
  deleteChild: (id: string) => void;
  updateRiskProfile: (risk: 'Conservative' | 'Balanced' | 'Growth') => void;
  updateEmergencySaved: (saved: number) => void;
  resetActivePersona: () => void;
  demoMode: boolean;
  setDemoMode: (val: boolean) => void;
  apiLive: boolean;
  modeToast: string | null;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  pendingQuestion: string | null;
  clearPendingQuestion: () => void;
  openCopilotWithQuestion: (q: string) => void;
  chatHistories: Record<string, ChatMessage[]>;
  appendChatMessage: (personaId: string, msg: ChatMessage) => void;
  clearChatHistory: (personaId: string) => void;
  customInvestments: Record<string, CustomInvestmentEntry[]>;
  addCustomInvestment: (entry: Omit<CustomInvestmentEntry, 'id' | 'isCustom'>) => void;
  deleteCustomInvestment: (id: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function initialDemoFlag(): boolean {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') return true;
  }
  return false;
}

const SESSION_STORAGE_KEY = 'rupeepilot_profile_session';
const VALID_PROFILE_IDS = new Set(['student', 'newly_married', 'family']);

function readSavedSession(): { enteredApp: boolean; personaId: string; email: string | null } {
  if (typeof window === 'undefined') {
    return { enteredApp: false, personaId: 'student', email: null };
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { enteredApp: false, personaId: 'student', email: null };
    const parsed = JSON.parse(raw);
    const personaId =
      typeof parsed?.personaId === 'string' && VALID_PROFILE_IDS.has(parsed.personaId)
        ? parsed.personaId
        : 'student';
    return {
      enteredApp: Boolean(parsed?.enteredApp),
      personaId,
      email: typeof parsed?.email === 'string' ? parsed.email : null,
    };
  } catch {
    return { enteredApp: false, personaId: 'student', email: null };
  }
}

function saveSession(enteredApp: boolean, personaId: string, email: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!enteredApp) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ enteredApp: true, personaId, email })
      );
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const initialSession = useMemo(() => readSavedSession(), []);
  const [personas, setPersonas] = useState<any[]>(() => PERSONAS.map((p) => editPersona(p, {})));
  const [activePersonaId, setActivePersonaId] = useState<string>(initialSession.personaId);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('overview');
  const [enteredApp, setEnteredApp] = useState<boolean>(initialSession.enteredApp);
  const [userEmail, setUserEmail] = useState<string | null>(initialSession.email);

  const [demoMode, setDemoMode] = useState<boolean>(initialDemoFlag);
  const [apiLive, setApiLive] = useState<boolean>(false);
  const [modeToast, setModeToast] = useState<string | null>(null);

  const [copilotOpen, setCopilotOpen] = useState<boolean>(false);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [chatHistories, setChatHistories] = useState<Record<string, ChatMessage[]>>({});
  const [customInvestments, setCustomInvestments] = useState<Record<string, CustomInvestmentEntry[]>>({});
  const dirtyPersonasRef = useRef<Set<string>>(new Set());
  const markDirty = useCallback((personaId: string) => {
    dirtyPersonasRef.current.add(personaId);
  }, []);

  useEffect(() => {
    let active = true;
    loadPersonas().then(({ personas: loaded, customInvestments: loadedCustom, live }) => {
      if (!active) return;
      setPersonas(loaded.map((p) => editPersona(p, {})));
      if (loadedCustom && Object.keys(loadedCustom).length > 0) {
        setCustomInvestments(loadedCustom);
      }
      setApiLive(live);
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced full-state sync to AWS DynamoDB (PUT /personas/{id}) whenever user edits any field
  useEffect(() => {
    if (demoMode || !apiLive) return;
    const current = personas.find((p) => p.id === activePersonaId);
    if (!current || !dirtyPersonasRef.current.has(activePersonaId)) return;

    const timer = setTimeout(() => {
      dirtyPersonasRef.current.delete(activePersonaId);
      syncPersonaState(activePersonaId, current, customInvestments[activePersonaId] || []);
    }, 450);

    return () => clearTimeout(timer);
  }, [personas, customInvestments, activePersonaId, demoMode, apiLive]);

  // Hidden DEMO_MODE toggle: press 'D' three times within 1.2s outside text inputs
  const dPressTimestamps = useRef<number[]>([]);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'd' || e.key === 'D') {
        const now = Date.now();
        dPressTimestamps.current = dPressTimestamps.current.filter((t) => now - t < 1200);
        dPressTimestamps.current.push(now);
        if (dPressTimestamps.current.length >= 3) {
          dPressTimestamps.current = [];
          setDemoMode((prev) => {
            const next = !prev;
            setModeToast(
              next
                ? 'Offline Demo Mode on — using verified local engine'
                : 'AWS Bedrock live mode on (with automatic offline fallback)'
            );
            return next;
          });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!modeToast) return;
    const t = setTimeout(() => setModeToast(null), 3200);
    return () => clearTimeout(t);
  }, [modeToast]);

  const persona = useMemo(
    () => personas.find((p) => p.id === activePersonaId) || personas[0],
    [personas, activePersonaId]
  );

  const allocations = useMemo(() => allocate(persona.income, persona), [persona]);

  const safeToSpendValue = useMemo(
    () =>
      safeToSpend({
        wantsBudget: allocations.wants,
        wantsSpent: persona.spentSoFar.wants,
        daysLeft: persona.daysLeftInMonth,
      }),
    [allocations.wants, persona.spentSoFar.wants, persona.daysLeftInMonth]
  );

  const wantsUtilizationPct = useMemo(() => {
    if (allocations.wants <= 0) return 100;
    return Number(((persona.spentSoFar.wants / allocations.wants) * 100).toFixed(1));
  }, [allocations.wants, persona.spentSoFar.wants]);

  const yearlyPlanData = useMemo(() => yearlyPlan(persona), [persona]);

  const emergencyFundStatus = useMemo(
    () =>
      emergencyFund({
        monthlyNeeds: allocations.needs,
        saved: persona.emergencyFundSaved,
      }),
    [allocations.needs, persona.emergencyFundSaved]
  );

  const enterDemo = useCallback((personaId = 'student', email: string | null = null) => {
    const safeId = VALID_PROFILE_IDS.has(personaId) ? personaId : 'student';
    setActivePersonaId(safeId);
    setActiveScreen('overview');
    setUserEmail(email);
    setEnteredApp(true);
    saveSession(true, safeId, email);
  }, []);

  const enterWorkspace = useCallback(
    ({ personaId, email = null, profileName, city, income, children: customChildren }: EnterWorkspaceOptions) => {
      const safeId = VALID_PROFILE_IDS.has(personaId) ? personaId : 'student';
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== safeId) return p;
          const updates: Record<string, any> = {};
          if (profileName && profileName.trim()) updates.profileName = profileName.trim();
          if (city && city.trim()) updates.city = city.trim();
          if (typeof income === 'number' && Number.isFinite(income) && income > 0) {
            const goalsTotal = p.goals.reduce((s: number, g: any) => s + g.amount, 0);
            if (income * 12 >= goalsTotal) {
              updates.income = Math.round(income);
            }
          }
          if (Array.isArray(customChildren)) {
            updates.children = customChildren;
          }
          if (Object.keys(updates).length > 0) {
            markDirty(safeId);
            return editPersona(p, updates);
          }
          return p;
        })
      );
      setActivePersonaId(safeId);
      setActiveScreen('overview');
      setUserEmail(email);
      setEnteredApp(true);
      saveSession(true, safeId, email);
    },
    [markDirty]
  );

  const exitToLanding = useCallback(() => {
    setCopilotOpen(false);
    setEnteredApp(false);
    saveSession(false, activePersonaId, null);
  }, [activePersonaId]);

  const switchPersona = useCallback((id: string) => {
    if (!VALID_PROFILE_IDS.has(id)) return;
    setActivePersonaId(id);
    saveSession(true, id, userEmail);
  }, [userEmail]);

  const updateIncome = useCallback(
    (newIncome: number) => {
      const sanitized = Math.max(1000, Math.round(newIncome));
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== activePersonaId) return p;
          const maxGoals = sanitized * 12;
          const goalsTotal = p.goals.reduce((s: number, g: any) => s + g.amount, 0);
          if (goalsTotal > maxGoals) {
            return p;
          }
          return editPersona(p, { income: sanitized });
        })
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateProfileInfo = useCallback(
    (info: { profileName?: string; city?: string; daysLeftInMonth?: number }) => {
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== activePersonaId) return p;
          const changes: Record<string, any> = {};
          if (info.profileName !== undefined && info.profileName.trim()) {
            changes.profileName = info.profileName.trim();
          }
          if (info.city !== undefined && info.city.trim()) {
            changes.city = info.city.trim();
          }
          if (info.daysLeftInMonth !== undefined) {
            const d = Math.min(31, Math.max(1, Math.round(info.daysLeftInMonth)));
            changes.daysLeftInMonth = d;
          }
          return editPersona(p, changes);
        })
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateRatios = useCallback(
    (ratios: { needs: number; wants: number; invest: number }) => {
      setPersonas((prev) =>
        prev.map((p) => (p.id === activePersonaId ? editPersona(p, { ratios }) : p))
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  // Fixed Monthly Bills CRUD
  const addFixedExpense = useCallback(
    ({ name, amount }: { name: string; amount: number }) => {
      const cleanName = name.trim();
      const cleanAmt = Math.max(0, Math.round(amount));
      if (!cleanName) return;
      const newItem = {
        id: `fix-${Date.now()}`,
        name: cleanName,
        amount: cleanAmt,
        category: 'needs',
      };
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, { fixedExpenses: [...p.fixedExpenses, newItem] })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateFixedExpense = useCallback(
    (id: string, { name, amount }: { name: string; amount: number }) => {
      const cleanName = name.trim();
      const cleanAmt = Math.max(0, Math.round(amount));
      if (!cleanName) return;
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, {
                fixedExpenses: p.fixedExpenses.map((e: any) =>
                  e.id === id ? { ...e, name: cleanName, amount: cleanAmt } : e
                ),
              })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const deleteFixedExpense = useCallback(
    (id: string) => {
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, {
                fixedExpenses: p.fixedExpenses.filter((e: any) => e.id !== id),
              })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  // Recent Spending CRUD
  const addExpense = useCallback(
    ({
      category,
      amount,
      note,
      date,
    }: {
      category: 'needs' | 'wants';
      amount: number;
      note: string;
      date?: string;
    }) => {
      const cleanAmt = Math.max(1, Math.round(amount));
      const cleanNote = note.trim() || (category === 'wants' ? 'Shopping / outing' : 'Essential bill');
      const newExp = {
        id: `exp-${Date.now()}`,
        date: date || '2026-11-15',
        category,
        amount: cleanAmt,
        note: cleanNote,
      };
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== activePersonaId) return p;
          return editPersona(p, {
            spentSoFar: {
              ...p.spentSoFar,
              [category]: p.spentSoFar[category] + cleanAmt,
            },
            recentExpenses: [newExp, ...(p.recentExpenses || [])],
          });
        })
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateExpense = useCallback(
    (
      id: string,
      {
        category,
        amount,
        note,
        date,
      }: { category: 'needs' | 'wants'; amount: number; note: string; date?: string }
    ) => {
      const cleanAmt = Math.max(1, Math.round(amount));
      const cleanNote = note.trim() || 'Expense';
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== activePersonaId) return p;
          const existing = (p.recentExpenses || []).find((e: any) => e.id === id);
          if (!existing) return p;

          const nextSpent = { ...p.spentSoFar };
          // Remove old amount from old category, add new amount to new category
          nextSpent[existing.category] = Math.max(0, (nextSpent[existing.category] || 0) - existing.amount);
          nextSpent[category] = (nextSpent[category] || 0) + cleanAmt;

          return editPersona(p, {
            spentSoFar: nextSpent,
            recentExpenses: p.recentExpenses.map((e: any) =>
              e.id === id
                ? { ...e, category, amount: cleanAmt, note: cleanNote, date: date || e.date }
                : e
            ),
          });
        })
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setPersonas((prev) =>
        prev.map((p) => {
          if (p.id !== activePersonaId) return p;
          const existing = (p.recentExpenses || []).find((e: any) => e.id === id);
          if (!existing) return p;

          const nextSpent = {
            ...p.spentSoFar,
            [existing.category]: Math.max(0, (p.spentSoFar[existing.category] || 0) - existing.amount),
          };
          return editPersona(p, {
            spentSoFar: nextSpent,
            recentExpenses: p.recentExpenses.filter((e: any) => e.id !== id),
          });
        })
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  // Upcoming Spikes / Yearly Goals CRUD
  const addGoal = useCallback(
    ({
      name,
      amount,
      dueMonth,
      priority,
    }: {
      name: string;
      amount: number;
      dueMonth: number;
      priority: 'high' | 'medium' | 'low';
    }): string | null => {
      const cleanName = name.trim();
      const cleanAmt = Math.round(amount);
      const cleanMonth = Math.min(12, Math.max(1, Math.round(dueMonth)));
      if (!cleanName || cleanAmt <= 0) return 'Please enter a valid name and rupee amount.';

      const currentTotal = persona.goals.reduce((s: number, g: any) => s + g.amount, 0);
      if (currentTotal + cleanAmt > persona.income * 12) {
        return 'Total yearly goals cannot be more than your full yearly income.';
      }

      const newGoal = {
        id: `goal-${Date.now()}`,
        name: cleanName,
        amount: cleanAmt,
        dueMonth: cleanMonth,
        priority,
      };
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId ? editPersona(p, { goals: [...p.goals, newGoal] }) : p
        )
      );
      markDirty(activePersonaId);
      return null;
    },
    [activePersonaId, persona.goals, persona.income, markDirty]
  );

  const updateGoal = useCallback(
    (
      id: string,
      {
        name,
        amount,
        dueMonth,
        priority,
      }: {
        name: string;
        amount: number;
        dueMonth: number;
        priority: 'high' | 'medium' | 'low';
      }
    ): string | null => {
      const cleanName = name.trim();
      const cleanAmt = Math.round(amount);
      const cleanMonth = Math.min(12, Math.max(1, Math.round(dueMonth)));
      if (!cleanName || cleanAmt <= 0) return 'Please enter a valid name and rupee amount.';

      const otherTotal = persona.goals
        .filter((g: any) => g.id !== id)
        .reduce((s: number, g: any) => s + g.amount, 0);
      if (otherTotal + cleanAmt > persona.income * 12) {
        return 'Total yearly goals cannot be more than your full yearly income.';
      }

      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, {
                goals: p.goals.map((g: any) =>
                  g.id === id
                    ? { ...g, name: cleanName, amount: cleanAmt, dueMonth: cleanMonth, priority }
                    : g
                ),
              })
            : p
        )
      );
      markDirty(activePersonaId);
      return null;
    },
    [activePersonaId, persona.goals, persona.income, markDirty]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, { goals: p.goals.filter((g: any) => g.id !== id) })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  // Children Details CRUD (for Family profile)
  const addChild = useCallback(
    (child: Omit<ChildEntry, 'id'>) => {
      const cleanName = child.name.trim();
      if (!cleanName) return;
      const newChild: ChildEntry = {
        id: `child-${Date.now()}`,
        name: cleanName,
        age: Math.min(30, Math.max(0, Math.round(child.age))),
        schoolClass: child.schoolClass.trim() || 'School',
        annualFee: Math.max(0, Math.round(child.annualFee)),
        monthlyCost: Math.max(0, Math.round(child.monthlyCost)),
      };
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, { children: [...(p.children || []), newChild] })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateChild = useCallback(
    (id: string, child: Omit<ChildEntry, 'id'>) => {
      const cleanName = child.name.trim();
      if (!cleanName) return;
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, {
                children: (p.children || []).map((c: ChildEntry) =>
                  c.id === id
                    ? {
                        ...c,
                        name: cleanName,
                        age: Math.min(30, Math.max(0, Math.round(child.age))),
                        schoolClass: child.schoolClass.trim() || 'School',
                        annualFee: Math.max(0, Math.round(child.annualFee)),
                        monthlyCost: Math.max(0, Math.round(child.monthlyCost)),
                      }
                    : c
                ),
              })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const deleteChild = useCallback(
    (id: string) => {
      setPersonas((prev) =>
        prev.map((p) =>
          p.id === activePersonaId
            ? editPersona(p, {
                children: (p.children || []).filter((c: ChildEntry) => c.id !== id),
              })
            : p
        )
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateRiskProfile = useCallback(
    (risk: 'Conservative' | 'Balanced' | 'Growth') => {
      setPersonas((prev) =>
        prev.map((p) => (p.id === activePersonaId ? editPersona(p, { riskProfile: risk }) : p))
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const updateEmergencySaved = useCallback(
    (saved: number) => {
      const clean = Math.max(0, Math.round(saved));
      setPersonas((prev) =>
        prev.map((p) => (p.id === activePersonaId ? editPersona(p, { emergencyFundSaved: clean }) : p))
      );
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const resetActivePersona = useCallback(() => {
    const seed = PERSONAS.find((p) => p.id === activePersonaId);
    if (!seed) return;
    setPersonas((prev) =>
      prev.map((p) => (p.id === activePersonaId ? editPersona(seed, {}) : p))
    );
    markDirty(activePersonaId);
  }, [activePersonaId, markDirty]);

  const openCopilotWithQuestion = useCallback((q: string) => {
    setPendingQuestion(q);
    setCopilotOpen(true);
  }, []);

  const clearPendingQuestion = useCallback(() => {
    setPendingQuestion(null);
  }, []);

  const appendChatMessage = useCallback((personaId: string, msg: ChatMessage) => {
    setChatHistories((prev) => ({
      ...prev,
      [personaId]: [...(prev[personaId] || []), msg],
    }));
  }, []);

  const clearChatHistory = useCallback((personaId: string) => {
    setChatHistories((prev) => ({
      ...prev,
      [personaId]: [],
    }));
  }, []);

  const addCustomInvestment = useCallback(
    (entry: Omit<CustomInvestmentEntry, 'id' | 'isCustom'>) => {
      const cleanName = entry.name.trim();
      if (!cleanName) return;
      const item: CustomInvestmentEntry = {
        id: `USR-${Date.now().toString().slice(-4)}`,
        name: cleanName,
        productType: entry.productType.trim() || 'Custom option',
        minEntry: entry.minEntry.trim() || 'Flexible',
        publishedRate:
          entry.publishedRate !== null && Number.isFinite(entry.publishedRate)
            ? Number(entry.publishedRate)
            : null,
        returnFact:
          entry.returnFact.trim() ||
          (entry.publishedRate !== null ? `${entry.publishedRate}% p.a. (user entry)` : 'Market-linked'),
        tenure: entry.tenure.trim() || 'Flexible',
        risk: entry.risk.trim() || 'Check scheme documents',
        notes: entry.notes.trim() || 'Added by you',
        defaultMonthly: Math.max(100, Math.round(entry.defaultMonthly || 1000)),
        isCustom: true,
      };
      setCustomInvestments((prev) => ({
        ...prev,
        [activePersonaId]: [item, ...(prev[activePersonaId] || [])],
      }));
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const deleteCustomInvestment = useCallback(
    (id: string) => {
      setCustomInvestments((prev) => ({
        ...prev,
        [activePersonaId]: (prev[activePersonaId] || []).filter((item) => item.id !== id),
      }));
      markDirty(activePersonaId);
    },
    [activePersonaId, markDirty]
  );

  const value = useMemo(
    () => ({
      personas,
      activePersonaId,
      persona,
      allocations,
      safeToSpendValue,
      wantsUtilizationPct,
      yearlyPlanData,
      emergencyFundStatus,
      activeScreen,
      setActiveScreen,
      enteredApp,
      userEmail,
      enterDemo,
      enterWorkspace,
      exitToLanding,
      switchPersona,
      updateIncome,
      updateProfileInfo,
      updateRatios,
      addFixedExpense,
      updateFixedExpense,
      deleteFixedExpense,
      addExpense,
      updateExpense,
      deleteExpense,
      addGoal,
      updateGoal,
      deleteGoal,
      addChild,
      updateChild,
      deleteChild,
      updateRiskProfile,
      updateEmergencySaved,
      resetActivePersona,
      demoMode,
      setDemoMode,
      apiLive,
      modeToast,
      copilotOpen,
      setCopilotOpen,
      pendingQuestion,
      clearPendingQuestion,
      openCopilotWithQuestion,
      chatHistories,
      appendChatMessage,
      clearChatHistory,
      customInvestments,
      addCustomInvestment,
      deleteCustomInvestment,
    }),
    [
      personas,
      activePersonaId,
      persona,
      allocations,
      safeToSpendValue,
      wantsUtilizationPct,
      yearlyPlanData,
      emergencyFundStatus,
      activeScreen,
      enteredApp,
      userEmail,
      enterDemo,
      enterWorkspace,
      exitToLanding,
      switchPersona,
      updateIncome,
      updateProfileInfo,
      updateRatios,
      addFixedExpense,
      updateFixedExpense,
      deleteFixedExpense,
      addExpense,
      updateExpense,
      deleteExpense,
      addGoal,
      updateGoal,
      deleteGoal,
      addChild,
      updateChild,
      deleteChild,
      updateRiskProfile,
      updateEmergencySaved,
      resetActivePersona,
      demoMode,
      apiLive,
      modeToast,
      copilotOpen,
      pendingQuestion,
      clearPendingQuestion,
      openCopilotWithQuestion,
      chatHistories,
      appendChatMessage,
      clearChatHistory,
      customInvestments,
      addCustomInvestment,
      deleteCustomInvestment,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
