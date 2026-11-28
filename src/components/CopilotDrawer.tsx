import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Trash2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { useFinance, ChatMessage } from '../context/FinanceContext';
import { STARTER_CHIPS } from '../data/personas.js';
import { formatINR } from '../engine/finance.js';
import { askCopilot } from '../services/api.js';
import { SafeMarkdown } from './SafeMarkdown';

const MAX_QUESTION_LEN = 500;

export function CopilotDrawer() {
  const {
    persona,
    copilotOpen,
    setCopilotOpen,
    pendingQuestion,
    clearPendingQuestion,
    demoMode,
    setDemoMode,
    chatHistories,
    appendChatMessage,
    clearChatHistory,
  } = useFinance();

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [expandedFactId, setExpandedFactId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const messages = chatHistories[persona.id] || [];
  const chipMap = STARTER_CHIPS as Record<string, string[]>;
  const chips: string[] = chipMap[persona.id] || chipMap.student;

  useEffect(() => {
    if (!copilotOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCopilotOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copilotOpen, setCopilotOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isTyping, copilotOpen]);

  const submitQuestion = async (rawQuestion: string, forceOffline = false) => {
    const trimmed = rawQuestion.trim().slice(0, MAX_QUESTION_LEN);
    if (!trimmed || isTyping) return;

    const currentPersonaId = persona.id;
    const priorHistory = (chatHistories[currentPersonaId] || [])
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    appendChatMessage(currentPersonaId, userMsg);
    setInput('');
    setIsTyping(true);

    try {
      const result = await askCopilot(trimmed, persona, {
        demoMode: forceOffline || demoMode,
        history: priorHistory,
      });

      if (result.error) {
        const errMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: result.error,
          source: 'error',
          isError: true,
          factSheet: result.factSheet,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        appendChatMessage(currentPersonaId, errMsg);
      } else {
        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.text || '',
          source: result.source === 'gemini' ? 'gemini' : 'template',
          model: result.model,
          factSheet: result.factSheet,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        appendChatMessage(currentPersonaId, botMsg);
      }
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (copilotOpen && pendingQuestion) {
      const q = pendingQuestion;
      clearPendingQuestion();
      submitQuestion(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotOpen, pendingQuestion]);

  if (!copilotOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Gemini Money Helper"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
        onClick={() => setCopilotOpen(false)}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 w-full max-w-[500px] h-full bg-[#121517] border-l border-white/[0.1] flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white">Gemini Money Helper</h2>
            <div className="mt-0.5 text-xs text-[#8B95A5] truncate">
              {persona.name} ·{' '}
              <span className="font-mono tabular-nums">{formatINR(persona.income)}/mo</span> ·{' '}
              <span className={!demoMode ? 'text-[#00D084]' : 'text-[#A0AAB8]'}>
                {!demoMode ? 'Powered by Gemini' : 'Offline Mode'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => clearChatHistory(persona.id)}
                title="Clear chat"
                className="p-2 text-[#8B95A5] hover:text-white rounded-lg hover:bg-white/[0.05] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCopilotOpen(false)}
              aria-label="Close chat"
              className="p-2 text-[#8B95A5] hover:text-white rounded-lg hover:bg-white/[0.05] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Starter Questions */}
        <div className="px-6 py-3.5 border-b border-white/[0.06] bg-[#0F1215]">
          <div className="text-[11px] font-medium text-[#8B95A5] mb-2">
            Try asking for {persona.name}
          </div>
          <div className="flex flex-col gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isTyping}
                onClick={() => submitQuestion(chip)}
                className="text-left px-3 py-2 text-xs font-medium text-[#E6ECF2] bg-[#171B1F] hover:bg-[#1E242B] border border-white/[0.08] hover:border-[#00D084]/40 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Multi-Turn Thread */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-white">
                Ask Gemini about any purchase, EMI, or savings goal
              </p>
              <p className="text-xs text-[#8B95A5] max-w-xs mx-auto leading-relaxed">
                Gemini reads your live {persona.name} numbers — including any edits you make to income, bills, or kids&apos; fees — and answers in simple English.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const hasFacts = !isUser && msg.factSheet?.facts?.length > 0;
              const expanded = expandedFactId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-xl px-4 py-3 ${
                      isUser
                        ? 'bg-[#00D084]/15 border border-[#00D084]/30 text-white'
                        : msg.isError
                          ? 'bg-red-950/35 border border-red-500/40 text-red-100'
                          : 'bg-[#171B1F] border border-white/[0.08] text-[#E6ECF2]'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[13.5px] leading-relaxed">{msg.text}</p>
                    ) : msg.isError ? (
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-2 text-xs leading-relaxed">
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          <span>{msg.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDemoMode(true);
                            const prevUser = [...messages]
                              .reverse()
                              .find((m) => m.role === 'user');
                            if (prevUser) {
                              submitQuestion(prevUser.text, true);
                            }
                          }}
                          className="text-xs font-medium text-[#00D084] hover:underline cursor-pointer"
                        >
                          Switch to Offline Calculator instead
                        </button>
                      </div>
                    ) : (
                      <SafeMarkdown content={msg.text} />
                    )}

                    {/* Collapsible Verified Engine Numbers */}
                    {hasFacts && (
                      <div className="mt-3 pt-2.5 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => setExpandedFactId(expanded ? null : msg.id)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8B95A5] hover:text-[#00D084] transition-colors cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {expanded ? 'Hide checked numbers' : 'See exact checked numbers'}
                          </span>
                        </button>

                        {expanded && (
                          <div className="mt-2.5 bg-[#0B0D11] border border-white/[0.06] rounded-lg p-3 space-y-1.5">
                            {msg.factSheet.facts.map((f: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 text-[11.5px]"
                              >
                                <span className="text-[#8B95A5]">{f.label}</span>
                                <span className="font-mono tabular-nums text-[#E6ECF2]">
                                  {f.unit === 'INR'
                                    ? formatINR(f.value)
                                    : f.unit === '%'
                                      ? `${f.value}%`
                                      : `${f.value} ${f.unit}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-1 px-1 text-[10.5px] text-[#6E7887]">
                    {isUser
                      ? msg.timestamp
                      : msg.isError
                        ? `Notice · ${msg.timestamp}`
                        : `${msg.source === 'gemini' ? 'Gemini AI' : 'Offline Calculator'} · ${msg.timestamp}`}
                  </div>
                </div>
              );
            })
          )}

          {isTyping && (
            <div className="flex items-start">
              <div className="bg-[#171B1F] border border-white/[0.08] rounded-xl px-4 py-3 text-xs text-[#9AA5B4]">
                {!demoMode
                  ? `Gemini is checking your ${persona.name} budget...`
                  : `Calculating numbers for ${persona.name}...`}
              </div>
            </div>
          )}
        </div>

        {/* Question Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
          className="p-4 border-t border-white/[0.08] bg-[#0F1215]"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={MAX_QUESTION_LEN}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything, e.g. Can I buy a ₹35,000 phone?"
              aria-label="Ask Gemini Money Helper"
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#0B0D11] border border-white/[0.1] rounded-lg text-white placeholder-[#5B6472] focus:outline-none focus:border-[#00D084]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              aria-label="Send message"
              className="p-2.5 bg-[#00D084] hover:bg-[#00B874] disabled:opacity-40 text-[#07140E] rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#6E7887]">
            <span>For learning only — not investment advice.</span>
            <span className="font-mono tabular-nums">
              {input.length}/{MAX_QUESTION_LEN}
            </span>
          </div>
        </form>
      </aside>
    </div>
  );
}
