/**
 * Pure ESM Schema Validation & Immutable Editor for Persona objects.
 * Zero runtime dependencies — runs identically in browser and AWS Lambda.
 */

const VALID_RISK_PROFILES = ['Conservative', 'Balanced', 'Growth'];

/**
 * Validates a Persona object and throws a descriptive Error on any violation.
 *
 * @template {Record<string, any>} T
 * @param {T} p
 * @returns {T} The validated persona
 */
export function validatePersona(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    throw new Error('Persona must be a non-null object.');
  }

  if (typeof p.id !== 'string' || p.id.trim().length === 0) {
    throw new Error('Persona id must be a non-empty string.');
  }

  if (typeof p.name !== 'string' || p.name.trim().length === 0) {
    throw new Error('Persona name must be a non-empty string.');
  }

  if (typeof p.income !== 'number' || !Number.isFinite(p.income) || p.income <= 0) {
    throw new Error(`Persona income must be a positive number (received: ${p.income}).`);
  }

  if (!p.ratios || typeof p.ratios !== 'object') {
    throw new Error('Persona ratios { needs, wants, invest } are required.');
  }

  const { needs, wants, invest } = p.ratios;
  for (const [key, val] of Object.entries({ needs, wants, invest })) {
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 1) {
      throw new Error(`Persona ratio "${key}" must be between 0 and 1 (received: ${val}).`);
    }
  }

  const ratioSum = needs + wants + invest;
  if (Math.abs(ratioSum - 1) > 0.001) {
    throw new Error(`Persona ratios must sum to 1 (received sum: ${ratioSum.toFixed(4)}).`);
  }

  if (!Array.isArray(p.goals)) {
    throw new Error('Persona goals must be an array.');
  }

  let goalsTotal = 0;
  for (const g of p.goals) {
    if (!g || typeof g !== 'object') {
      throw new Error('Each goal must be an object.');
    }
    if (typeof g.id !== 'string' || !g.id.trim()) {
      throw new Error('Each goal must have a non-empty string id.');
    }
    if (typeof g.name !== 'string' || !g.name.trim()) {
      throw new Error(`Goal "${g.id}" must have a non-empty name.`);
    }
    if (typeof g.amount !== 'number' || !Number.isFinite(g.amount) || g.amount <= 0) {
      throw new Error(`Goal "${g.name}" amount must be a positive number (received: ${g.amount}).`);
    }
    if (!Number.isInteger(g.dueMonth) || g.dueMonth < 1 || g.dueMonth > 12) {
      throw new Error(`Goal "${g.name}" dueMonth must be an integer between 1 and 12 (received: ${g.dueMonth}).`);
    }
    if (g.priority && !['high', 'medium', 'low'].includes(g.priority)) {
      throw new Error(`Goal "${g.name}" priority must be high, medium, or low.`);
    }
    goalsTotal += g.amount;
  }

  if (goalsTotal > p.income * 12) {
    throw new Error(
      `Total yearly goals (${goalsTotal}) cannot exceed 12x monthly income (${p.income * 12}).`
    );
  }

  if (!Array.isArray(p.fixedExpenses)) {
    throw new Error('Persona fixedExpenses must be an array.');
  }

  for (const exp of p.fixedExpenses) {
    if (!exp || typeof exp !== 'object') {
      throw new Error('Each fixed expense must be an object.');
    }
    if (typeof exp.name !== 'string' || !exp.name.trim()) {
      throw new Error('Each fixed expense must have a non-empty name.');
    }
    if (typeof exp.amount !== 'number' || !Number.isFinite(exp.amount) || exp.amount < 0) {
      throw new Error(`Fixed expense "${exp.name}" amount must be a non-negative number.`);
    }
  }

  if (!p.spentSoFar || typeof p.spentSoFar !== 'object') {
    throw new Error('Persona spentSoFar { needs, wants } is required.');
  }

  for (const bucket of ['needs', 'wants']) {
    const val = p.spentSoFar[bucket];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      throw new Error(`spentSoFar.${bucket} must be a non-negative number (received: ${val}).`);
    }
  }

  if (
    !Number.isInteger(p.daysLeftInMonth) ||
    p.daysLeftInMonth < 1 ||
    p.daysLeftInMonth > 31
  ) {
    throw new Error(`daysLeftInMonth must be an integer between 1 and 31 (received: ${p.daysLeftInMonth}).`);
  }

  if (!VALID_RISK_PROFILES.includes(p.riskProfile)) {
    throw new Error(
      `riskProfile must be one of ${VALID_RISK_PROFILES.join(', ')} (received: ${p.riskProfile}).`
    );
  }

  if (
    typeof p.emergencyFundSaved !== 'number' ||
    !Number.isFinite(p.emergencyFundSaved) ||
    p.emergencyFundSaved < 0
  ) {
    throw new Error(`emergencyFundSaved must be a non-negative number (received: ${p.emergencyFundSaved}).`);
  }

  if (p.children !== undefined) {
    if (!Array.isArray(p.children)) {
      throw new Error('Persona children must be an array.');
    }
    for (const child of p.children) {
      if (!child || typeof child !== 'object') {
        throw new Error('Each child entry must be an object.');
      }
      if (typeof child.name !== 'string' || !child.name.trim()) {
        throw new Error('Each child must have a name.');
      }
      if (typeof child.age !== 'number' || !Number.isFinite(child.age) || child.age < 0 || child.age > 30) {
        throw new Error(`Child "${child.name}" age must be between 0 and 30.`);
      }
      if (
        child.annualFee !== undefined &&
        (typeof child.annualFee !== 'number' || !Number.isFinite(child.annualFee) || child.annualFee < 0)
      ) {
        throw new Error(`Child "${child.name}" annualFee must be a non-negative number.`);
      }
      if (
        child.monthlyCost !== undefined &&
        (typeof child.monthlyCost !== 'number' || !Number.isFinite(child.monthlyCost) || child.monthlyCost < 0)
      ) {
        throw new Error(`Child "${child.name}" monthlyCost must be a non-negative number.`);
      }
    }
  }

  return p;
}

/**
 * Returns a new, validated Persona with `changes` applied immutably.
 * Deep-clones nested objects/arrays so the original persona is never mutated.
 *
 * @template {Record<string, any>} T
 * @param {T} persona
 * @param {Record<string, any>} changes
 * @returns {T}
 */
export function editPersona(persona, changes) {
  if (!changes || typeof changes !== 'object') {
    return validatePersona({ ...persona });
  }

  const next = {
    ...persona,
    ...changes,
    ratios: changes.ratios
      ? { ...persona.ratios, ...changes.ratios }
      : { ...persona.ratios },
    spentSoFar: changes.spentSoFar
      ? { ...persona.spentSoFar, ...changes.spentSoFar }
      : { ...persona.spentSoFar },
    goals: changes.goals
      ? changes.goals.map((g) => ({ ...g }))
      : persona.goals.map((g) => ({ ...g })),
    fixedExpenses: changes.fixedExpenses
      ? changes.fixedExpenses.map((e) => ({ ...e }))
      : persona.fixedExpenses.map((e) => ({ ...e })),
    recentExpenses: changes.recentExpenses
      ? changes.recentExpenses.map((e) => ({ ...e }))
      : (persona.recentExpenses || []).map((e) => ({ ...e })),
    children: changes.children
      ? changes.children.map((c) => ({ ...c }))
      : (persona.children || []).map((c) => ({ ...c })),
  };

  return validatePersona(next);
}
