/**
 * Frontend API Service Layer (100% AWS-Native + Automatic Offline Fallback):
 * - Personas, income & expense persistence via AWS HTTP API Gateway + Lambda + DynamoDB (VITE_API_URL)
 * - Grounded Co-Pilot via AWS HTTP API POST /copilot -> Lambda -> Amazon Bedrock Converse API
 * - Automatic, silent fallback to local deterministic engine (src/copilot/pipeline.js) whenever
 *   DEMO_MODE is enabled, VITE_API_URL is unset, or AWS Bedrock times out / returns { fallback: true }.
 */

import { PERSONAS } from '../data/personas.js';
import { answerQuestion, buildBudgetContext } from '../copilot/pipeline.js';

const CLIENT_TIMEOUT_MS = 8000;

export function getApiBaseUrl() {
  const url =
    typeof import.meta !== 'undefined' && import.meta.env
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
 * Load personas from AWS HTTP API (DynamoDB) if VITE_API_URL is configured,
 * otherwise return local seeded personas cleanly.
 */
export async function loadPersonas() {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { personas: PERSONAS, customInvestments: {}, live: false };
  }

  try {
    const res = await fetchWithTimeout(`${baseUrl}/personas`, { method: 'GET' }, CLIENT_TIMEOUT_MS);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.personas) && data.personas.length > 0) {
      const customInvestmentsMap = {};
      const hydrated = await Promise.all(
        data.personas.map(async (profile) => {
          const fallback = PERSONAS.find((p) => p.id === profile.id) || PERSONAS[0];
          try {
            const detailRes = await fetchWithTimeout(
              `${baseUrl}/personas/${encodeURIComponent(profile.id)}`,
              {},
              CLIENT_TIMEOUT_MS
            );
            if (!detailRes.ok) return { ...fallback, ...profile };
            const detail = await detailRes.json();
            if (Array.isArray(detail.customInvestments) && detail.customInvestments.length > 0) {
              customInvestmentsMap[profile.id] = detail.customInvestments;
            }
            const hasSynced = Boolean(detail.profile?.syncedAt);
            return {
              ...fallback,
              ...detail.profile,
              fixedExpenses: Array.isArray(detail.profile?.fixedExpenses)
                ? detail.profile.fixedExpenses
                : fallback.fixedExpenses,
              goals: hasSynced
                ? Array.isArray(detail.goals)
                  ? detail.goals
                  : []
                : Array.isArray(detail.goals) && detail.goals.length
                  ? detail.goals
                  : fallback.goals,
              recentExpenses: hasSynced
                ? Array.isArray(detail.expenses)
                  ? detail.expenses
                  : []
                : Array.isArray(detail.expenses)
                  ? detail.expenses
                  : fallback.recentExpenses,
              children: hasSynced
                ? Array.isArray(detail.profile?.children)
                  ? detail.profile.children
                  : []
                : Array.isArray(detail.profile?.children) && detail.profile.children.length > 0
                  ? detail.profile.children
                  : fallback.children,
            };
          } catch {
            return { ...fallback, ...profile };
          }
        })
      );
      return { personas: hydrated, customInvestments: customInvestmentsMap, live: true };
    }
    return { personas: PERSONAS, customInvestments: {}, live: false };
  } catch {
    return { personas: PERSONAS, customInvestments: {}, live: false };
  }
}

/**
 * Persist full editable persona state (income, ratios, fixed bills, expenses, goals,
 * children, risk profile, emergency fund, custom investments) to AWS DynamoDB via PUT /personas/{id}.
 */
export async function syncPersonaState(personaId, personaSnapshot, customInvestments = []) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl || !personaSnapshot) return { synced: false };

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/personas/${encodeURIComponent(personaId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          profileName: personaSnapshot.profileName,
          city: personaSnapshot.city,
          income: personaSnapshot.income,
          ratios: personaSnapshot.ratios,
          riskProfile: personaSnapshot.riskProfile,
          daysLeftInMonth: personaSnapshot.daysLeftInMonth,
          emergencyFundSaved: personaSnapshot.emergencyFundSaved,
          spentSoFar: personaSnapshot.spentSoFar,
          fixedExpenses: personaSnapshot.fixedExpenses || [],
          recentExpenses: personaSnapshot.recentExpenses || [],
          goals: personaSnapshot.goals || [],
          children: personaSnapshot.children || [],
          customInvestments: Array.isArray(customInvestments) ? customInvestments : [],
        }),
      },
      CLIENT_TIMEOUT_MS
    );
    return { synced: res.ok };
  } catch {
    return { synced: false };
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
      CLIENT_TIMEOUT_MS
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
      CLIENT_TIMEOUT_MS
    );
    return { synced: res.ok };
  } catch {
    return { synced: false };
  }
}

/**
 * Ask the Grounded Finance Co-Pilot:
 * 1. If `demoMode` is true OR `VITE_API_URL` is not configured, serves the verified
 *    local deterministic engine answer immediately (zero network risk).
 * 2. When `VITE_API_URL` is set, calls AWS HTTP API `POST /copilot` (Lambda + Amazon Bedrock Converse).
 * 3. If Bedrock times out (>8s), returns `{ fallback: true }`, or encounters any error,
 *    silently falls back to the verified local deterministic engine so the demo never breaks.
 *
 * @param {string} question
 * @param {object} persona
 * @param {{ demoMode?: boolean }} [options]
 */
export async function askCopilot(question, persona, { demoMode = false } = {}) {
  const budgetContext = buildBudgetContext(question, persona);
  const baseUrl = getApiBaseUrl();

  const runLocalFallback = async (fallbackReason) => {
    const localResult = await answerQuestion({ question, persona });
    return {
      ...localResult,
      source: 'template',
      fallbackUsed: fallbackReason !== 'demo_mode' && fallbackReason !== 'no_api_url',
      fallbackReason,
      budgetContext,
      error: null,
    };
  };

  if (demoMode) {
    return runLocalFallback('demo_mode');
  }

  if (!baseUrl) {
    return runLocalFallback('no_api_url');
  }

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/copilot`,
      {
        method: 'POST',
        body: JSON.stringify({
          question,
          budgetContext,
        }),
      },
      CLIENT_TIMEOUT_MS
    );

    const payload = await res.json().catch(() => ({}));

    if (!res.ok || payload?.fallback === true || !payload?.answer) {
      return runLocalFallback(payload?.reason || `http_${res.status}`);
    }

    return {
      text: payload.answer,
      source: payload.source === 'llm' ? 'bedrock' : 'template',
      cached: Boolean(payload.cached),
      fallbackUsed: false,
      factSheet: payload.factSheet || budgetContext.factSheet,
      intent: budgetContext.intent,
      budgetContext,
      error: null,
    };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'client_timeout_8s' : 'network_error';
    return runLocalFallback(reason);
  }
}
