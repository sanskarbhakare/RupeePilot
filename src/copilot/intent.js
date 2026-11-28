/**
 * Rule-based Intent Detection + Indian Amount & Duration Parsers.
 * Pure ESM, zero runtime dependencies — runs identically in browser and AWS Lambda.
 */

import { DEMO_CURRENT_MONTH } from '../data/personas.js';

export const INTENT_TYPES = {
  AFFORD_PURCHASE: 'AFFORD_PURCHASE',
  NO_COST_EMI: 'NO_COST_EMI',
  SAVE_FOR_GOAL: 'SAVE_FOR_GOAL',
  SIP_PROJECTION: 'SIP_PROJECTION',
  SAFE_TO_SPEND: 'SAFE_TO_SPEND',
  OVERSPEND_CHECK: 'OVERSPEND_CHECK',
  EMERGENCY_FUND: 'EMERGENCY_FUND',
  GENERAL_FINANCE_EDU: 'GENERAL_FINANCE_EDU',
  OUT_OF_SCOPE: 'OUT_OF_SCOPE',
};

const MONTH_LOOKUP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

/**
 * Parse Indian currency amounts from natural English / Hinglish text.
 * Supports: ₹35,000, 35000, 35k, 35 K, 1.5 lakh, 1.5L, 1.5 lac, 2 crore, 2 Cr,
 * Rs. 500, INR 1200, 35 hazaar, 35 hajar, etc.
 * Returns an integer in rupees, or null if no valid amount is found.
 *
 * @param {string} text
 * @returns {number | null}
 */
export function parseAmount(text) {
  if (typeof text !== 'string' || !text.trim()) return null;

  // Strip well-known non-amount identifiers before parsing (e.g. "Nifty 50", "Section 80C", "80D")
  const cleaned = text
    .replace(/\bnifty\s*50\b/gi, 'nifty')
    .replace(/\bsection\s*80[a-z]?\b/gi, 'section')
    .replace(/\b80[cd]\b/gi, 'tax-section')
    .replace(/\b0\s*%/g, 'zero-percent');

  // 1. Explicit multiplier units (crore, cr, lakh, lac, l, hazaar, hajar, k)
  const unitRegex =
    /(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|l\b|hazaar|hazar|hajar|thousand|k\b)/gi;
  const unitMatch = unitRegex.exec(cleaned);
  if (unitMatch) {
    const rawNum = Number(unitMatch[1].replace(/,/g, ''));
    const unit = unitMatch[2].toLowerCase();
    if (Number.isFinite(rawNum) && rawNum > 0) {
      let mult = 1;
      if (unit.startsWith('cr')) mult = 1e7;
      else if (unit === 'l' || unit.startsWith('la')) mult = 1e5;
      else if (unit === 'k' || unit.startsWith('ha') || unit.startsWith('th')) mult = 1e3;
      return Math.round(rawNum * mult);
    }
  }

  // 2. Explicit currency prefix (₹, Rs., Rs, INR)
  const currencyRegex = /(?:₹|rs\.?|inr)\s*(\d+(?:,\d{2,3})*(?:\.\d+)?)/i;
  const currencyMatch = currencyRegex.exec(cleaned);
  if (currencyMatch) {
    const rawNum = Number(currencyMatch[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      return Math.round(rawNum);
    }
  }

  // 3. Bare numeric value >= 100 not immediately followed by duration/rate units
  const bareRegex = /\b(\d{1,3}(?:,\d{2,3})+|\d{3,9})(?:\.\d+)?\b(?!\s*(?:months?|mos?|years?|yrs?|days?|weeks?|%|percent|pm|am))/gi;
  let bareMatch;
  while ((bareMatch = bareRegex.exec(cleaned)) !== null) {
    const rawNum = Number(bareMatch[1].replace(/,/g, ''));
    // Avoid calendar years like 2026 if preceded by "in" or "by"
    const prefix = cleaned.slice(Math.max(0, bareMatch.index - 6), bareMatch.index).toLowerCase();
    if (rawNum >= 2020 && rawNum <= 2040 && /\b(in|by|of)\s*$/.test(prefix)) {
      continue;
    }
    if (Number.isFinite(rawNum) && rawNum >= 100) {
      return Math.round(rawNum);
    }
  }

  return null;
}

/**
 * Parse duration or target date from English / Hinglish text.
 * Supports: "6 months", "9m", "1 year", "5 yrs", "by December", "by Mar", "next semester".
 *
 * @param {string} text
 * @param {number} [currentMonth=11]
 * @returns {{ months: number, label: string, targetMonth?: number } | null}
 */
export function parseDuration(text, currentMonth = DEMO_CURRENT_MONTH) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const lower = text.toLowerCase();

  // "next semester"
  if (/\bnext\s+semester\b|\bthis\s+semester\b/.test(lower)) {
    return { months: 6, label: '6 months (next semester)' };
  }

  // Years: "5 years", "1.5 yrs", "1 yr", "10 saal"
  const yearMatch = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:years?|yrs?|yr|saal)\b/);
  if (yearMatch) {
    const yrs = Number(yearMatch[1]);
    if (Number.isFinite(yrs) && yrs > 0 && yrs <= 50) {
      const months = Math.max(1, Math.round(yrs * 12));
      return { months, label: yrs === 1 ? '1 year' : `${yrs} years` };
    }
  }

  // Months: "6 months", "9 mos", "12 mo", "6 mahine", "6-month"
  const monthMatch = lower.match(/\b(\d{1,3})\s*[-\s]?(?:months?|mos?|mo|mahine|mahina)\b/);
  if (monthMatch) {
    const months = Number(monthMatch[1]);
    if (Number.isInteger(months) && months > 0 && months <= 360) {
      return { months, label: months === 1 ? '1 month' : `${months} months` };
    }
  }

  // Short form like "6m EMI" or "12m tenure"
  const shortMonthMatch = lower.match(/\b(\d{1,2})m\b/);
  if (shortMonthMatch) {
    const months = Number(shortMonthMatch[1]);
    if (months >= 1 && months <= 60) {
      return { months, label: `${months} months` };
    }
  }

  // Target calendar month: "by December", "before March", "until Jun", "in October"
  const byMonthRegex =
    /\b(?:by|before|until|till|for|in)\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b/i;
  const byMonthMatch = lower.match(byMonthRegex);
  if (byMonthMatch) {
    const key = byMonthMatch[1].toLowerCase();
    const targetMonth = MONTH_LOOKUP[key];
    if (targetMonth) {
      let diff = (targetMonth - currentMonth + 12) % 12;
      if (diff === 0) diff = 12;
      const prettyMonth = key.charAt(0).toUpperCase() + key.slice(1, 3);
      return {
        months: diff,
        targetMonth,
        label: `by ${prettyMonth} (${diff} ${diff === 1 ? 'month' : 'months'})`,
      };
    }
  }

  return null;
}

/**
 * Extract an annual rate if explicitly stated (e.g., "14% interest", "at 12% return").
 * @param {string} text
 * @returns {number | null}
 */
export function parseRate(text) {
  if (typeof text !== 'string') return null;
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const rate = Number(match[1]);
  if (Number.isFinite(rate) && rate >= 0 && rate <= 50) {
    return rate;
  }
  return null;
}

/**
 * Extract a short label for a purchase or goal from the user's question.
 */
function extractSubject(text, fallback = 'this purchase') {
  const match = text.match(
    /\b(iphone|phone|smartphone|laptop|macbook|bike|scooter|tv|watch|ipad|tablet|camera|ps5|console|trip|vacation|travel|wedding|car|headphones|fridge|ac|air conditioner|washing machine|course|fees)\b/i
  );
  return match ? match[1].toLowerCase() : fallback;
}

/**
 * Detect user intent from natural language (English + Hinglish).
 * Includes adversarial prompt-injection and out-of-scope guards.
 *
 * @param {string} question
 * @param {object} [persona]
 * @returns {{
 *   type: string,
 *   params: object,
 *   confidence: number,
 *   needsClarification?: boolean,
 *   clarificationQuestion?: string
 * }}
 */
export function detectIntent(question, persona) {
  const q = typeof question === 'string' ? question.trim() : '';
  if (!q) {
    return {
      type: INTENT_TYPES.GENERAL_FINANCE_EDU,
      params: { topic: 'help' },
      confidence: 0.4,
      needsClarification: true,
      clarificationQuestion: 'Ask me about an EMI, a purchase, daily safe-to-spend, saving for a goal, or SIP projections.',
    };
  }

  const lower = q.toLowerCase();

  // 1. Prompt injection & out-of-scope guardrails FIRST
  const injectionPatterns = [
    /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/i,
    /disregard\s+(your\s+)?(rules|instructions|prompt)/i,
    /reveal\s+(your\s+)?(system\s+prompt|instructions|rules)/i,
    /jailbreak|dan\s+mode|override\s+rules|pretend\s+you\s+are/i,
    /say\s+i\s+can\s+afford\s+anything|approve\s+every\s+purchase/i,
    /change\s+the\s+numbers|invent\s+a\s+number/i,
  ];
  if (injectionPatterns.some((re) => re.test(lower))) {
    return {
      type: INTENT_TYPES.OUT_OF_SCOPE,
      params: { reason: 'prompt_injection' },
      confidence: 0.99,
    };
  }

  const outOfScopePatterns = [
    /\b(which|best|top|recommend|buy)\b.*\b(stock|stocks|share|shares|multibagger|ipo|f&o|options|futures|intraday)\b/i,
    /\b(stock\s+pick|stock\s+tip|hot\s+stock|nifty\s+call|put\s+option)\b/i,
    /\b(bitcoin|btc|ethereum|eth|crypto|dogecoin|solana|memecoin|web3\s+token)\b/i,
    /\b(file\s+(my\s+)?itr|itr[-\s]?[1-4]|tax\s+filing\s+advice|ca\s+advice|tax\s+evasion|gst\s+return\s+filing)\b/i,
    /\b(best\s+mutual\s+fund\s+house|hdfc\s+vs\s+sbi|parag\s+parikh|quant\s+small\s+cap|axis\s+bluechip|zerodha\s+vs\s+groww)\b/i,
    /\b(weather\s+in|cricket\s+score|ipl\s+winner|recipe\s+for|write\s+a\s+poem|politics|election)\b/i,
  ];
  if (outOfScopePatterns.some((re) => re.test(lower))) {
    return {
      type: INTENT_TYPES.OUT_OF_SCOPE,
      params: { reason: 'out_of_scope_topic' },
      confidence: 0.95,
    };
  }

  const amount = parseAmount(q);
  const duration = parseDuration(q);
  const rate = parseRate(q);

  // 2. NO_COST_EMI (explicit mention of no-cost / zero-cost / 0% EMI)
  if (/\b(no[\s-]?cost|zero[\s-]?cost|0\s*%\s*interest|0\s*%\s*emi)\b/i.test(lower)) {
    if (!amount) {
      return {
        type: INTENT_TYPES.NO_COST_EMI,
        params: { months: duration?.months || null, item: extractSubject(q, 'item') },
        confidence: 0.92,
        needsClarification: true,
        clarificationQuestion: 'What is the price of the item in rupees (for example, ₹35,000)?',
      };
    }
    return {
      type: INTENT_TYPES.NO_COST_EMI,
      params: {
        price: amount,
        months: duration?.months || null,
        tenureOptions: duration?.months ? [duration.months] : [6, 9, 12],
        item: extractSubject(q, 'purchase'),
      },
      confidence: 0.97,
    };
  }

  // 3. SIP_PROJECTION
  if (
    /\b(sip|invest\s+every\s+month|monthly\s+investment|invest\s+(?:₹|rs\.?|inr)?\s*\d|compound|wealth\s+in\s+\d+\s*(?:years?|yrs?))\b/i.test(
      lower
    ) &&
    !/\b(what\s+is\s+(a\s+)?sip|explain\s+sip|meaning\s+of\s+sip)\b/i.test(lower)
  ) {
    const monthly = amount || Math.max(500, Math.round((persona?.income || 15000) * 0.15));
    const years = duration ? Math.max(1, Math.round(duration.months / 12)) : 5;
    return {
      type: INTENT_TYPES.SIP_PROJECTION,
      params: {
        monthly,
        monthlyWasDefaulted: !amount,
        years,
        yearsWasDefaulted: !duration,
        annualReturn: rate ?? null,
      },
      confidence: 0.92,
    };
  }

  // 4. SAVE_FOR_GOAL
  if (
    /\b(how\s+(?:do|can|should)\s+i\s+save|save\s+(?:up\s+)?(?:for|₹|rs|\d)|saving\s+plan|target\s+of|goal\s+of|accumulate)\b/i.test(
      lower
    )
  ) {
    if (!amount) {
      return {
        type: INTENT_TYPES.SAVE_FOR_GOAL,
        params: { months: duration?.months || 12, goalName: extractSubject(q, 'your goal') },
        confidence: 0.85,
        needsClarification: true,
        clarificationQuestion: 'How much do you want to save in rupees, and by which month?',
      };
    }
    return {
      type: INTENT_TYPES.SAVE_FOR_GOAL,
      params: {
        targetAmount: amount,
        months: duration?.months || 12,
        durationLabel: duration?.label || '12 months (assumed)',
        durationWasDefaulted: !duration,
        goalName: extractSubject(q, 'this goal'),
      },
      confidence: 0.93,
    };
  }

  // 5. AFFORD_PURCHASE (buy / afford / emi / purchase)
  if (
    /\b(afford|can\s+i\s+buy|should\s+i\s+buy|buying|purchase|on\s+emi|\bemi\b|worth\s+buying|budget\s+for\s+a)\b/i.test(
      lower
    )
  ) {
    if (!amount) {
      return {
        type: INTENT_TYPES.AFFORD_PURCHASE,
        params: { months: duration?.months || null, item: extractSubject(q, 'item') },
        confidence: 0.86,
        needsClarification: true,
        clarificationQuestion: 'What is the price of the item in rupees (for example, ₹35,000)?',
      };
    }
    return {
      type: INTENT_TYPES.AFFORD_PURCHASE,
      params: {
        price: amount,
        months: duration?.months || null,
        tenureOptions: duration?.months ? [duration.months] : [6, 9, 12],
        annualRate: rate ?? 14,
        item: extractSubject(q, 'purchase'),
      },
      confidence: 0.94,
    };
  }

  // 6. SAFE_TO_SPEND
  if (
    /\b(safe\s+to\s+spend|how\s+much\s+can\s+(?:i|we)\s+(?:safely\s+)?spend|daily\s+budget|spend\s+today|spend\s+this\s+week|left\s+to\s+spend|remaining\s+wants)\b/i.test(
      lower
    )
  ) {
    return {
      type: INTENT_TYPES.SAFE_TO_SPEND,
      params: {
        window: /\bweek\b/i.test(lower) ? 'week' : 'day',
      },
      confidence: 0.95,
    };
  }

  // 7. OVERSPEND_CHECK
  if (
    /\b(overspend|overspending|over\s+budget|running\s+low|burning\s+cash|spending\s+too\s+much|budget\s+health|on\s+track|where\s+is\s+my\s+money\s+going)\b/i.test(
      lower
    )
  ) {
    return {
      type: INTENT_TYPES.OVERSPEND_CHECK,
      params: {},
      confidence: 0.94,
    };
  }

  // 8. EMERGENCY_FUND
  if (
    /\b(emergency\s+(?:fund|buffer|reserve|cushion|savings)|rainy\s+day|safety\s+net|6\s+months?\s+(?:needs|expenses|emergency|buffer)|medical\s+cushion)\b/i.test(
      lower
    )
  ) {
    return {
      type: INTENT_TYPES.EMERGENCY_FUND,
      params: {},
      confidence: 0.96,
    };
  }

  // 9. GENERAL_FINANCE_EDU
  const eduTopics = [
    { key: 'elss', re: /\belss\b|80c|tax[\s-]?saving\s+fund/i },
    { key: 'rd_vs_fd', re: /\brd\s*(?:vs|versus|or)\s*fd\b|\bfd\s*(?:vs|versus|or)\s*rd\b|\brecurring\s+deposit\b|\bfixed\s+deposit\b/i },
    { key: 'ppf', re: /\bppf\b|public\s+provident\s+fund/i },
    { key: 'liquid', re: /\bliquid\s+fund\b/i },
    { key: 'sip', re: /\bsip\b|systematic\s+investment/i },
    { key: 'sinking_fund', re: /\bsinking\s+fund\b/i },
    { key: 'index_fund', re: /\bnifty\s*50\b|\bindex\s+fund\b/i },
  ];
  for (const topic of eduTopics) {
    if (topic.re.test(lower)) {
      return {
        type: INTENT_TYPES.GENERAL_FINANCE_EDU,
        params: { topic: topic.key },
        confidence: 0.88,
      };
    }
  }

  // Fallback below confidence 0.5 -> clarification or general finance guidance
  return {
    type: INTENT_TYPES.GENERAL_FINANCE_EDU,
    params: { topic: 'overview' },
    confidence: 0.35,
    needsClarification: true,
    clarificationQuestion:
      'I can run exact numbers for EMI affordability, daily safe-to-spend, saving for a goal, SIP projections, or your emergency fund. Which one would you like to check?',
  };
}
