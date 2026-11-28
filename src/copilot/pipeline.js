/**
 * End-to-End Grounded AI Pipeline.
 * Orchestrates:
 *   detectIntent -> (clarify | OUT_OF_SCOPE | runScenario) -> buildPrompt
 *   -> callLLM (injected) -> verifyAnswer -> fallback to renderTemplateAnswer.
 *
 * Pure ESM, zero runtime dependencies — runs identically in browser, Lambda, and tests.
 */

import { allocate, safeToSpend, emergencyFund } from '../engine/finance.js';
import { detectIntent, INTENT_TYPES } from './intent.js';
import { runScenario } from './scenarios.js';
import { buildPrompt } from './prompt.js';
import { verifyAnswer } from './verify.js';
import { renderTemplateAnswer } from './templates.js';

/**
 * Build the structured `budgetContext` JSON object sent to the backend / LLM.
 * Includes persona summary, live engine allocations, safe-to-spend, goals,
 * AND the precomputed scenario FACT_SHEET for the detected question.
 *
 * @param {string} question
 * @param {object} persona
 */
export function buildBudgetContext(question, persona) {
  const alloc = allocate(persona.income, persona);
  const dailySafe = safeToSpend({
    wantsBudget: alloc.wants,
    wantsSpent: persona.spentSoFar.wants,
    daysLeft: persona.daysLeftInMonth,
  });
  const ef = emergencyFund({
    monthlyNeeds: alloc.needs,
    saved: persona.emergencyFundSaved,
  });
  const intent = detectIntent(question, persona);
  const factSheet = runScenario(intent, persona);

  return {
    persona: {
      id: persona.id,
      name: persona.name,
      income: persona.income,
      ratios: persona.ratios,
      spentSoFar: persona.spentSoFar,
      daysLeftInMonth: persona.daysLeftInMonth,
      riskProfile: persona.riskProfile,
      emergencyFundSaved: persona.emergencyFundSaved,
    },
    allocations: {
      needs: alloc.needs,
      wants: alloc.wants,
      sinking: alloc.sinking,
      invest: alloc.invest,
      feasible: alloc.feasible,
      sinkingShare: alloc.sinkingShare,
    },
    safeToSpend: dailySafe,
    emergencyFund: ef,
    goals: persona.goals,
    intent,
    factSheet,
  };
}

/**
 * Run a promise with a hard timeout.
 */
function withTimeout(promise, timeoutMs) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`LLM call exceeded ${timeoutMs}ms timeout`)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Full Co-Pilot pipeline.
 *
 * @param {{
 *   question: string,
 *   persona: object,
 *   callLLM?: (prompt: { system: string, user: string }, factSheet: object) => Promise<string>,
 *   timeoutMs?: number
 * }} params
 * @returns {Promise<{
 *   text: string,
 *   source: 'llm' | 'template',
 *   factSheet: object,
 *   intent: object,
 *   verification?: object,
 *   fallbackReason?: string
 * }>}
 */
export async function answerQuestion({ question, persona, callLLM, timeoutMs = 6000 }) {
  const intent = detectIntent(question, persona);
  const factSheet = runScenario(intent, persona);

  // Clarification and out-of-scope refusals never invoke the LLM
  if (intent.needsClarification || intent.type === INTENT_TYPES.OUT_OF_SCOPE) {
    return {
      text: renderTemplateAnswer(factSheet),
      source: 'template',
      factSheet,
      intent,
    };
  }

  // If no LLM function injected (e.g. DEMO_MODE / offline), use verified deterministic template
  if (typeof callLLM !== 'function') {
    return {
      text: renderTemplateAnswer(factSheet),
      source: 'template',
      factSheet,
      intent,
      fallbackReason: 'demo_mode',
    };
  }

  const prompt = buildPrompt(question, factSheet, persona);

  try {
    const rawAnswer = await withTimeout(Promise.resolve(callLLM(prompt, factSheet)), timeoutMs);
    const verification = verifyAnswer(rawAnswer, factSheet);

    if (verification.ok) {
      return {
        text: rawAnswer.trim(),
        source: 'llm',
        factSheet,
        intent,
        verification,
      };
    }

    // LLM hallucinated or modified a number — discard and serve deterministic template
    return {
      text: renderTemplateAnswer(factSheet),
      source: 'template',
      factSheet,
      intent,
      verification,
      fallbackReason: `verification_failed:${verification.offenders.join(',')}`,
    };
  } catch (err) {
    return {
      text: renderTemplateAnswer(factSheet),
      source: 'template',
      factSheet,
      intent,
      fallbackReason: err?.message || 'llm_error',
    };
  }
}
