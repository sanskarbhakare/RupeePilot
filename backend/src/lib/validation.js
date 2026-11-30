/**
 * Shared Backend Validation, Error Formatting, Whitelist Sanitization,
 * and Engine-vs-Context Mismatch Reconciliation.
 * Pure ESM, zero runtime dependencies — unit-tested directly with Vitest.
 */

import { allocate, safeToSpend } from '../../../src/engine/finance.js';
import { PERSONAS } from '../../../src/data/personas.js';
import { detectIntent } from '../../../src/copilot/intent.js';
import { runScenario } from '../../../src/copilot/scenarios.js';

export const ALLOWED_PERSONA_IDS = ['student', 'newly_married', 'family'];
export const ALLOWED_EXPENSE_CATEGORIES = ['needs', 'wants'];
export const MAX_QUESTION_LENGTH = 500;

export const ALLOWED_CONTEXT_KEYS = new Set([
  'persona',
  'allocations',
  'safeToSpend',
  'emergencyFund',
  'goals',
  'intent',
  'factSheet',
]);

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(body),
  };
}

export function errorResponse(statusCode, error, code) {
  return jsonResponse(statusCode, { error, code });
}

export function parseJsonBody(rawBody) {
  if (!rawBody) return { ok: false, error: 'Request body is required.', code: 'EMPTY_BODY' };
  try {
    const parsed = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Request body must be a JSON object.', code: 'INVALID_JSON_OBJECT' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: 'Malformed JSON body.', code: 'MALFORMED_JSON' };
  }
}

export function validatePersonaId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9_-]{2,40}$/i.test(id)) {
    return { ok: false, error: 'Invalid persona id format.', code: 'INVALID_PERSONA_ID' };
  }
  return { ok: true, id };
}

export function validateIncomePayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload must be an object.', code: 'INVALID_PAYLOAD' };
  }
  const income = Number(body.income);
  if (!Number.isFinite(income) || income <= 0 || income > 1e8) {
    return {
      ok: false,
      error: 'Income must be a positive number between ₹1 and ₹10,00,00,000.',
      code: 'INVALID_INCOME',
    };
  }
  return { ok: true, income: Math.round(income) };
}

export function validateExpensePayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload must be an object.', code: 'INVALID_PAYLOAD' };
  }
  const { category, amount, note } = body;
  if (!ALLOWED_EXPENSE_CATEGORIES.includes(category)) {
    return {
      ok: false,
      error: `Category must be one of: ${ALLOWED_EXPENSE_CATEGORIES.join(', ')}.`,
      code: 'INVALID_CATEGORY',
    };
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 1e7) {
    return {
      ok: false,
      error: 'Amount must be a positive number up to ₹1,00,00,000.',
      code: 'INVALID_AMOUNT',
    };
  }
  const safeNote =
    typeof note === 'string'
      ? note.trim().slice(0, 140)
      : category === 'wants'
        ? 'Discretionary spend'
        : 'Essential expense';

  return {
    ok: true,
    expense: {
      category,
      amount: Math.round(numAmount),
      note: safeNote || 'Logged expense',
    },
  };
}

/**
 * Validate and sanitize PUT /personas/{id} full-profile state sync payload.
 * Ensures every editable field from the frontend (income, ratios, bills, expenses,
 * goals, children, risk profile, emergency fund, custom investments) is bounded & safe.
 */
export function validateSyncPersonaPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload must be an object.', code: 'INVALID_PAYLOAD' };
  }

  const income = Number(body.income);
  if (!Number.isFinite(income) || income < 1000 || income > 1e8) {
    return {
      ok: false,
      error: 'Income must be between ₹1,000 and ₹10,00,00,000.',
      code: 'INVALID_INCOME',
    };
  }

  const rawRatios = body.ratios || {};
  const rNeeds = Number(rawRatios.needs);
  const rWants = Number(rawRatios.wants);
  const rInvest = Number(rawRatios.invest);
  const ratiosValid =
    Number.isFinite(rNeeds) &&
    Number.isFinite(rWants) &&
    Number.isFinite(rInvest) &&
    rNeeds >= 0 &&
    rWants >= 0 &&
    rInvest >= 0 &&
    Math.abs(rNeeds + rWants + rInvest - 1) < 0.02;

  const fixedExpenses = Array.isArray(body.fixedExpenses)
    ? body.fixedExpenses.slice(0, 50).map((e, i) => ({
        id: String(e?.id || `fix-${i}`).slice(0, 60),
        name: String(e?.name || 'Bill').trim().slice(0, 80) || 'Bill',
        amount: Math.min(1e7, Math.max(0, Math.round(Number(e?.amount) || 0))),
        category: 'needs',
      }))
    : [];

  const recentExpenses = Array.isArray(body.recentExpenses)
    ? body.recentExpenses.slice(0, 100).map((e, i) => ({
        id: String(e?.id || `exp-${i}`).slice(0, 60),
        date: String(e?.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
        category: ALLOWED_EXPENSE_CATEGORIES.includes(e?.category) ? e.category : 'wants',
        amount: Math.min(1e7, Math.max(1, Math.round(Number(e?.amount) || 1))),
        note: String(e?.note || 'Expense').trim().slice(0, 140) || 'Expense',
      }))
    : [];

  const goals = Array.isArray(body.goals)
    ? body.goals.slice(0, 40).map((g, i) => ({
        id: String(g?.id || `goal-${i}`).slice(0, 60),
        name: String(g?.name || 'Goal').trim().slice(0, 80) || 'Goal',
        amount: Math.min(1e8, Math.max(1, Math.round(Number(g?.amount) || 1))),
        dueMonth: Math.min(12, Math.max(1, Math.round(Number(g?.dueMonth) || 12))),
        priority: ['high', 'medium', 'low'].includes(g?.priority) ? g.priority : 'high',
      }))
    : [];

  const children = Array.isArray(body.children)
    ? body.children.slice(0, 10).map((c, i) => ({
        id: String(c?.id || `child-${i}`).slice(0, 60),
        name: String(c?.name || 'Child').trim().slice(0, 60) || 'Child',
        age: Math.min(30, Math.max(0, Math.round(Number(c?.age) || 0))),
        schoolClass: String(c?.schoolClass || 'School').trim().slice(0, 50) || 'School',
        annualFee: Math.min(1e7, Math.max(0, Math.round(Number(c?.annualFee) || 0))),
        monthlyCost: Math.min(1e6, Math.max(0, Math.round(Number(c?.monthlyCost) || 0))),
      }))
    : [];

  const customInvestments = Array.isArray(body.customInvestments)
    ? body.customInvestments.slice(0, 40).map((item, i) => ({
        id: String(item?.id || `USR-${i}`).slice(0, 40),
        name: String(item?.name || 'Custom Option').trim().slice(0, 100) || 'Custom Option',
        productType: String(item?.productType || 'Custom option').trim().slice(0, 60),
        minEntry: String(item?.minEntry || 'Flexible').trim().slice(0, 60),
        publishedRate:
          item?.publishedRate !== null &&
          item?.publishedRate !== undefined &&
          Number.isFinite(Number(item.publishedRate))
            ? Number(item.publishedRate)
            : null,
        returnFact: String(item?.returnFact || 'Market-linked').trim().slice(0, 100),
        tenure: String(item?.tenure || 'Flexible').trim().slice(0, 60),
        risk: String(item?.risk || 'Check scheme documents').trim().slice(0, 80),
        notes: String(item?.notes || '').trim().slice(0, 180),
        defaultMonthly: Math.min(1e6, Math.max(100, Math.round(Number(item?.defaultMonthly) || 1000))),
        isCustom: true,
      }))
    : [];

  const riskProfile = ['Conservative', 'Balanced', 'Growth'].includes(body.riskProfile)
    ? body.riskProfile
    : 'Balanced';

  return {
    ok: true,
    state: {
      profileName:
        typeof body.profileName === 'string' && body.profileName.trim()
          ? body.profileName.trim().slice(0, 80)
          : undefined,
      city:
        typeof body.city === 'string' && body.city.trim()
          ? body.city.trim().slice(0, 60)
          : undefined,
      income: Math.round(income),
      ...(ratiosValid ? { ratios: { needs: rNeeds, wants: rWants, invest: rInvest } } : {}),
      riskDefault: riskProfile,
      riskProfile,
      daysLeftInMonth: Math.min(31, Math.max(1, Math.round(Number(body.daysLeftInMonth) || 15))),
      emergencyFundSaved: Math.min(
        1e8,
        Math.max(0, Math.round(Number(body.emergencyFundSaved) || 0))
      ),
      spentSoFar: {
        needs: Math.min(1e7, Math.max(0, Math.round(Number(body.spentSoFar?.needs) || 0))),
        wants: Math.min(1e7, Math.max(0, Math.round(Number(body.spentSoFar?.wants) || 0))),
      },
      fixedExpenses,
      recentExpenses,
      goals,
      children,
      customInvestments,
    },
  };
}

/**
 * Validate and sanitize POST /copilot payload:
 * - Reject questions > 500 characters or empty
 * - Strip budgetContext strictly to ALLOWED_CONTEXT_KEYS whitelist
 */
export function validateCopilotPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload must be an object.', code: 'INVALID_PAYLOAD' };
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return { ok: false, error: 'Question is required.', code: 'EMPTY_QUESTION' };
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return {
      ok: false,
      error: `Question exceeds ${MAX_QUESTION_LENGTH} character limit.`,
      code: 'QUESTION_TOO_LONG',
    };
  }

  const rawCtx = body.budgetContext && typeof body.budgetContext === 'object' ? body.budgetContext : {};
  const sanitizedContext = {};
  for (const key of Object.keys(rawCtx)) {
    if (ALLOWED_CONTEXT_KEYS.has(key)) {
      sanitizedContext[key] = rawCtx[key];
    }
  }

  return { ok: true, question, budgetContext: sanitizedContext };
}

/**
 * Re-run the exact same src/engine/finance.js + src/copilot/scenarios.js math on the server
 * and compare against numbers sent by the client in `budgetContext`.
 * If any number disagrees (client tampering or stale state), ALWAYS trust the server's numbers.
 *
 * @param {string} question
 * @param {object} sanitizedContext
 */
export function reconcileContextWithEngine(question, sanitizedContext) {
  const clientPersona = sanitizedContext?.persona || {};
  const seed = PERSONAS.find((p) => p.id === clientPersona.id) || PERSONAS[0];

  const income =
    typeof clientPersona.income === 'number' && Number.isFinite(clientPersona.income) && clientPersona.income > 0
      ? Math.round(clientPersona.income)
      : seed.income;

  const ratios =
    clientPersona.ratios &&
    Math.abs(
      (Number(clientPersona.ratios.needs) || 0) +
        (Number(clientPersona.ratios.wants) || 0) +
        (Number(clientPersona.ratios.invest) || 0) -
        1
    ) < 0.01
      ? clientPersona.ratios
      : seed.ratios;

  const goals = Array.isArray(sanitizedContext?.goals) && sanitizedContext.goals.length > 0
    ? sanitizedContext.goals.map((g, idx) => ({
        id: String(g.id || `g-${idx}`),
        name: String(g.name || 'Goal').slice(0, 80),
        amount: Math.max(1, Math.round(Number(g.amount) || 1)),
        dueMonth: Math.min(12, Math.max(1, Math.round(Number(g.dueMonth) || 12))),
        priority: ['high', 'medium', 'low'].includes(g.priority) ? g.priority : 'high',
      }))
    : seed.goals;

  const spentSoFar = {
    needs: Math.max(0, Math.round(Number(clientPersona.spentSoFar?.needs ?? seed.spentSoFar.needs))),
    wants: Math.max(0, Math.round(Number(clientPersona.spentSoFar?.wants ?? seed.spentSoFar.wants))),
  };

  const daysLeftInMonth = Math.min(
    31,
    Math.max(1, Math.round(Number(clientPersona.daysLeftInMonth ?? seed.daysLeftInMonth)))
  );

  const serverPersona = {
    ...seed,
    income,
    ratios,
    goals,
    spentSoFar,
    daysLeftInMonth,
    riskProfile: ['Conservative', 'Balanced', 'Growth'].includes(clientPersona.riskProfile)
      ? clientPersona.riskProfile
      : seed.riskProfile,
    emergencyFundSaved: Math.max(
      0,
      Math.round(Number(clientPersona.emergencyFundSaved ?? seed.emergencyFundSaved))
    ),
  };

  const serverAlloc = allocate(serverPersona.income, serverPersona);
  const serverSafe = safeToSpend({
    wantsBudget: serverAlloc.wants,
    wantsSpent: serverPersona.spentSoFar.wants,
    daysLeft: serverPersona.daysLeftInMonth,
  });
  const serverIntent = detectIntent(question, serverPersona);
  const serverFactSheet = runScenario(serverIntent, serverPersona);

  // Compare server vs client-supplied numbers to detect discrepancies
  const mismatches = [];
  const clientAlloc = sanitizedContext?.allocations;
  if (clientAlloc) {
    for (const bucket of ['needs', 'wants', 'sinking', 'invest']) {
      if (
        typeof clientAlloc[bucket] === 'number' &&
        Math.abs(clientAlloc[bucket] - serverAlloc[bucket]) > 1
      ) {
        mismatches.push(`allocations.${bucket}`);
      }
    }
  }

  if (
    typeof sanitizedContext?.safeToSpend === 'number' &&
    Math.abs(sanitizedContext.safeToSpend - serverSafe) > 1
  ) {
    mismatches.push('safeToSpend');
  }

  const clientFact = sanitizedContext?.factSheet;
  if (clientFact) {
    if (clientFact.verdict && clientFact.verdict !== serverFactSheet.verdict) {
      mismatches.push('factSheet.verdict');
    }
    if (
      typeof clientFact.headlineNumber === 'number' &&
      Math.abs(clientFact.headlineNumber - serverFactSheet.headlineNumber) > 1
    ) {
      mismatches.push('factSheet.headlineNumber');
    }
  }

  return {
    serverPersona,
    serverAlloc,
    serverSafe,
    serverIntent,
    serverFactSheet,
    mismatchDetected: mismatches.length > 0,
    mismatches,
  };
}
