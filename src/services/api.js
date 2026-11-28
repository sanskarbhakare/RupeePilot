/**
 * Frontend API Service Layer:
 * - Multi-turn Gemini Co-Pilot via server-side Express route POST /api/gemini/chat
 * - Optional AWS HTTP API persistence when VITE_API_URL is configured
 * - Local deterministic engine fallback when Offline / Demo mode is explicitly enabled
 */

import { PERSONAS } from '../data/personas.js';
import { answerQuestion, buildBudgetContext } from '../copilot/pipeline.js';

const CLIENT_TIMEOUT_MS = 18000;

export function getApiBaseUrl() {
  const url = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_API_URL
    : '';
  return typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
}

export function isApiConfigured() {
  return getApiBaseUrl().length > 0;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = CLIENT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Load personas from optional external API if VITE_API_URL is configured,
 * otherwise return local seeded personas cleanly.
 */
export async function loadPersonas() {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { personas: PERSONAS, live: false };
  }

  try {
    const res = await fetchWithTimeout(`${baseUrl}/personas`, { method: 'GET' }, 8000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.personas) && data.personas.length > 0) {
      const hydrated = await Promise.all(
        data.personas.map(async (profile) => {
          const fallback = PERSONAS.find((p) => p.id === profile.id) || PERSONAS[0];
          try {
            const detailRes = await fetchWithTimeout(
              `${baseUrl}/personas/${encodeURIComponent(profile.id)}`,
              {},
              8000
            );
            if (!detailRes.ok) return { ...fallback, ...profile };
            const detail = await detailRes.json();
            return {
              ...fallback,
              ...detail.profile,
              goals: Array.isArray(detail.goals) && detail.goals.length ? detail.goals : fallback.goals,
              recentExpenses: Array.isArray(detail.expenses) ? detail.expenses : fallback.recentExpenses,
            };
          } catch {
            return { ...fallback, ...profile };
          }
        })
      );
      return { personas: hydrated, live: true };
    }
    return { personas: PERSONAS, live: false };
  } catch {
    return { personas: PERSONAS, live: false };
  }
}

export async function syncIncomeUpdate(personaId, income) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { synced: false };

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/personas/${encodeURIComponent(personaId)}/income`,
      {
        method: 'PUT',
        body: JSON.stringify({ income }),
      },
      8000
    );
    return { synced: res.ok };
  } catch {
    return { synced: false };
  }
}

export async function syncAddExpense(personaId, expense) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { synced: false };

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/personas/${encodeURIComponent(personaId)}/expenses`,
      {
        method: 'POST',
        body: JSON.stringify(expense),
      },
      8000
    );
    return { synced: res.ok };
  } catch {
    return { synced: false };
  }
}

/**
 * Send a multi-turn message to the Gemini Finance Co-Pilot (server-side /api/gemini/chat).
 * When `demoMode` is explicitly turned on (via ?demo=1 or pressing D three times),
 * uses the local deterministic engine templates instead.
 *
 * @param {string} question
 * @param {object} persona
 * @param {{ demoMode?: boolean, history?: Array<{ role: string, text: string }> }} [options]
 */
export async function askCopilot(question, persona, { demoMode = false, history = [] } = {}) {
  const budgetContext = buildBudgetContext(question, persona);

  if (demoMode) {
    const localResult = await answerQuestion({ question, persona });
    return {
      ...localResult,
      source: 'template',
      budgetContext,
      error: null,
    };
  }

  try {
    const res = await fetchWithTimeout('/api/gemini/chat', {
      method: 'POST',
      body: JSON.stringify({
        question,
        history: history.map((m) => ({ role: m.role, text: m.text })),
        persona,
      }),
    });

    const payload = await res.json().catch(() => ({}));

    if (!res.ok || !payload?.answer) {
      return {
        text: null,
        source: 'error',
        error:
          payload?.error ||
          'Could not reach Gemini right now. Please try again in a moment.',
        factSheet: payload?.factSheet || budgetContext.factSheet,
        intent: budgetContext.intent,
        budgetContext,
      };
    }

    return {
      text: payload.answer,
      source: 'gemini',
      model: payload.model || 'gemini-4-hydrogen',
      factSheet: payload.factSheet || budgetContext.factSheet,
      intent: payload.intent || budgetContext.intent,
      budgetContext,
      error: null,
    };
  } catch (err) {
    return {
      text: null,
      source: 'error',
      error:
        err?.name === 'AbortError'
          ? 'Gemini took too long to respond. Please try again.'
          : 'Network error while connecting to Gemini. Please try again.',
      factSheet: budgetContext.factSheet,
      intent: budgetContext.intent,
      budgetContext,
    };
  }
}
