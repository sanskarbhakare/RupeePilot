/**
 * Grounded Output Verification Layer.
 * Extracts every numeric / rupee / percentage token from an LLM response and
 * verifies it against the allowed set from `factSheet.facts`.
 * Tolerates Indian compact formatting variants (e.g. ₹38.5k vs 38,500, ₹1.2L vs 1,20,000).
 * If any hallucinated number is detected, returns { ok: false, offenders }.
 * Pure ESM, zero runtime dependencies.
 */

/**
 * Collect all allowed numeric values from a FACT_SHEET.
 * @param {object} factSheet
 * @returns {number[]}
 */
function buildAllowedNumbers(factSheet) {
  const allowed = new Set();

  if (typeof factSheet?.headlineNumber === 'number' && Number.isFinite(factSheet.headlineNumber)) {
    allowed.add(Math.abs(factSheet.headlineNumber));
  }

  for (const fact of factSheet?.facts || []) {
    if (typeof fact?.value === 'number' && Number.isFinite(fact.value)) {
      allowed.add(Math.abs(fact.value));
    }
  }

  for (const opt of factSheet?.optionComparisons || []) {
    if (typeof opt.months === 'number') allowed.add(opt.months);
    if (typeof opt.monthlyEmi === 'number') allowed.add(opt.monthlyEmi);
    if (typeof opt.effectiveCost === 'number') allowed.add(opt.effectiveCost);
    if (typeof opt.totalPayment === 'number') allowed.add(opt.totalPayment);
  }

  // Standard Indian regulatory/rule constants that appear in text explanations
  // (e.g., 18% GST, 6-month emergency rule, 35% sinking cap, 12 months/year, 7 days/week)
  const domainConstants = [0, 1, 2, 3, 4, 6, 7, 9, 10, 12, 15, 18, 25, 35, 50, 60, 80, 100];
  for (const c of domainConstants) {
    allowed.add(c);
  }

  return Array.from(allowed);
}

/**
 * Parse a single numeric token with optional Indian suffix (k, L, lakh, Cr, crore)
 * into { raw, value, isCompact }.
 */
function parseTokenValue(numStr, suffix) {
  const base = Number(numStr.replace(/,/g, ''));
  if (!Number.isFinite(base)) return null;
  const s = (suffix || '').toLowerCase();
  if (s === 'k') return { value: base * 1e3, isCompact: true };
  if (s === 'l' || s.startsWith('la')) return { value: base * 1e5, isCompact: true };
  if (s.startsWith('cr')) return { value: base * 1e7, isCompact: true };
  return { value: base, isCompact: false };
}

/**
 * Verify that every rupee, percentage, and quantity figure in `answerText`
 * exists in `factSheet.facts` (with compact-form rounding tolerance).
 *
 * @param {string} answerText
 * @param {object} factSheet
 * @returns {{ ok: boolean, offenders: string[], checkedCount: number }}
 */
export function verifyAnswer(answerText, factSheet) {
  if (typeof answerText !== 'string' || !answerText.trim()) {
    return { ok: false, offenders: ['<empty answer>'], checkedCount: 0 };
  }

  const allowed = buildAllowedNumbers(factSheet);

  // Strip known non-metric identifiers before token scanning
  const sanitized = answerText
    .replace(/\bNifty\s*50\b/gi, 'Nifty')
    .replace(/\bSection\s*80[A-Z]?\b/gi, 'Section')
    .replace(/\b80[CD]\b/gi, 'TaxSection')
    .replace(/\bT\+1\b/gi, 'T-plus-one')
    .replace(/^\s*\d+\.\s+/gm, ''); // strip markdown ordered list markers

  // Match currency, compact numbers, percentages, and standalone numbers
  const tokenRegex =
    /(?:₹|Rs\.?|INR)?\s*(\d+(?:,\d{2,3})*(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|l\b|k\b|%)?/gi;

  const offenders = [];
  let checkedCount = 0;
  let match;

  while ((match = tokenRegex.exec(sanitized)) !== null) {
    const fullToken = match[0].trim();
    const numStr = match[1];
    const suffix = match[2] || '';

    const parsed = parseTokenValue(numStr, suffix === '%' ? '' : suffix);
    if (!parsed) continue;
    checkedCount += 1;

    const { value, isCompact } = parsed;

    const matched = allowed.some((allowedVal) => {
      if (Math.abs(allowedVal - value) <= 0.15) return true;
      // Compact notation tolerance (e.g., ₹38.5k representing ₹38,472 or ₹1.2L representing ₹1,20,400)
      if (isCompact && allowedVal > 0) {
        const relDiff = Math.abs(allowedVal - value) / allowedVal;
        return relDiff <= 0.025;
      }
      // Small 1-rupee rounding tolerance on integer rupee amounts >= 100
      if (allowedVal >= 100 && Math.abs(allowedVal - value) <= 1) {
        return true;
      }
      return false;
    });

    if (!matched) {
      offenders.push(fullToken);
    }
  }

  return {
    ok: offenders.length === 0,
    offenders,
    checkedCount,
  };
}
