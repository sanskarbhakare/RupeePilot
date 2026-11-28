import { describe, it, expect } from 'vitest';
import {
  formatINR,
  formatINRCompact,
  allocate,
  safeToSpend,
  yearlyPlan,
  emi,
  noCostEmiAnalysis,
  affordability,
  sipProjection,
  sipProjectionTable,
  emergencyFund,
} from '../src/engine/finance.js';
import { PERSONAS, getPersonaById } from '../src/data/personas.js';

describe('formatINR & Indian number formatting', () => {
  it('formats standard Indian rupee groupings accurately', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(500)).toBe('₹500');
    expect(formatINR(15000)).toBe('₹15,000');
    expect(formatINR(120000)).toBe('₹1,20,000');
    expect(formatINR(1500000)).toBe('₹15,00,000');
    expect(formatINR(12500000)).toBe('₹1,25,00,000');
    expect(formatINR(-35000)).toBe('-₹35,000');
  });

  it('formats compact Lakh and Crore values', () => {
    expect(formatINRCompact(35000)).toBe('₹35,000');
    expect(formatINRCompact(150000)).toBe('₹1.5 L');
    expect(formatINRCompact(12500000)).toBe('₹1.25 Cr');
    expect(formatINRCompact(20000000)).toBe('₹2 Cr');
  });
});

describe('allocate()', () => {
  it('sums strictly to income for all 3 seeded personas', () => {
    for (const p of PERSONAS) {
      const a = allocate(p.income, p);
      expect(a.needs + a.wants + a.sinking + a.invest).toBe(p.income);
    }
  });

  it('flags goals unrealistic when sinking funds exceed 35% of income and suggests stretched timeline', () => {
    const student = getPersonaById('student');
    const a = allocate(15000, student);
    // Goals = 15k + 15k + 40k = 70k/yr -> 5833/mo = 38.9% > 35%
    expect(a.feasible).toBe(false);
    expect(a.sinkingShare).toBeGreaterThan(35);
    expect(a.warning).toMatch(/unrealistic/i);
    expect(a.suggestedStretchMonths).toBeGreaterThan(12);
    expect(a.needs + a.wants + a.sinking + a.invest).toBe(15000);
  });

  it('marks newly married and family plans feasible', () => {
    const nm = allocate(120000, getPersonaById('newly_married'));
    expect(nm.feasible).toBe(true);
    expect(nm.sinking).toBe(Math.round(235000 / 12));
    expect(nm.needs + nm.wants + nm.sinking + nm.invest).toBe(120000);

    const fam = allocate(150000, getPersonaById('family'));
    expect(fam.feasible).toBe(true);
    expect(fam.sinking).toBe(15000);
    expect(fam.needs).toBe(74250);
    expect(fam.wants).toBe(33750);
    expect(fam.invest).toBe(27000);
  });
});

describe('safeToSpend() & yearlyPlan()', () => {
  it('computes daily safe-to-spend and clamps at 0 when overspent', () => {
    expect(safeToSpend({ wantsBudget: 30000, wantsSpent: 15000, daysLeft: 15 })).toBe(1000);
    expect(safeToSpend({ wantsBudget: 2750, wantsSpent: 2280, daysLeft: 15 })).toBe(31);
    expect(safeToSpend({ wantsBudget: 5000, wantsSpent: 6500, daysLeft: 10 })).toBe(0);
  });

  it('generates 12 months with spikes placed in their exact due month', () => {
    const fam = getPersonaById('family');
    const plan = yearlyPlan(fam);
    expect(plan).toHaveLength(12);
    // School fees ₹90,000 in June (month 6)
    expect(plan[5].monthName).toBe('Jun');
    expect(plan[5].spikesTotal).toBe(90000);
    // Diwali ₹50,000 in Oct (month 10)
    expect(plan[9].monthName).toBe('Oct');
    expect(plan[9].spikesTotal).toBe(50000);
    // Every month carries the same monthly sinking deduction
    expect(plan.every((m) => m.sinkingDeduction === 15000)).toBe(true);
  });
});

describe('emi() & noCostEmiAnalysis()', () => {
  it('handles 0% EMI cleanly', () => {
    const res = emi({ price: 36000, months: 6, annualRate: 0 });
    expect(res.monthlyEmi).toBe(6000);
    expect(res.totalPayment).toBe(36000);
    expect(res.totalInterest).toBe(0);
  });

  it('matches hand-verified 14% p.a. EMI calculation', () => {
    // P = 35,000, r = 14/12/100 = 0.01166667, n = 6 -> E ≈ 6074
    const res = emi({ price: 35000, months: 6, annualRate: 14 });
    expect(res.monthlyEmi).toBe(6074);
    expect(res.totalPayment).toBe(36443);
    expect(res.totalInterest).toBe(1443);
  });

  it('exposes hidden costs on no-cost EMI with ₹1,500 forfeited cash discount', () => {
    const res = noCostEmiAnalysis({
      price: 35000,
      months: 6,
      cashDiscountLost: 1500,
      processingFee: 299,
      implicitAnnualRate: 15,
    });
    expect(res.cashPrice).toBe(33500);
    expect(res.cashDiscountLost).toBe(1500);
    expect(res.processingFee).toBe(299);
    expect(res.gstOnInterest).toBeGreaterThan(200);
    expect(res.effectiveCost).toBe(res.totalEmiOutflow + 299 + res.gstOnInterest + 1500);
    expect(res.extraPaid).toBe(res.effectiveCost - res.cashPrice);
    expect(res.impliedAnnualRate).toBeGreaterThan(15);
  });
});

describe('sipProjection() & emergencyFund()', () => {
  it('matches hand-verified SIP annuity-due future value', () => {
    // ₹2,000/mo at 12% p.a. (r=0.01) for 5 years (n=60):
    // 2000 * ((1.01^60 - 1) / 0.01) * 1.01 = 164,973
    const res = sipProjection({ monthly: 2000, annualReturn: 12, years: 5 });
    expect(res.invested).toBe(120000);
    expect(res.futureValue).toBe(164973);
    expect(res.gains).toBe(44973);
  });

  it('produces 1, 3, 5, and 10-year projection table', () => {
    const table = sipProjectionTable({ monthly: 5000, annualReturn: 12 });
    expect(table.map((r) => r.years)).toEqual([1, 3, 5, 10]);
    expect(table[3].futureValue).toBeGreaterThan(table[2].futureValue);
  });

  it('computes 6x monthly needs emergency fund target and months covered', () => {
    const ef = emergencyFund({ monthlyNeeds: 50000, saved: 200000 });
    expect(ef.target).toBe(300000);
    expect(ef.shortfall).toBe(100000);
    expect(ef.monthsCovered).toBe(4);
    expect(ef.isMet).toBe(false);
  });
});

describe('Randomized Invariant Suite (200 trials)', () => {
  it('always sums allocations strictly to income and never returns a verdict contradicting its numbers', () => {
    // Deterministic LCG PRNG for reproducible tests
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 200; i++) {
      const basePersona = PERSONAS[i % PERSONAS.length];
      const income = Math.round(12000 + rand() * 288000);
      const price = Math.round(2000 + rand() * 148000);
      const months = [3, 6, 9, 12][i % 4];
      const testPersona = { ...basePersona, income };

      const alloc = allocate(income, testPersona);
      expect(alloc.needs + alloc.wants + alloc.sinking + alloc.invest).toBe(income);
      expect(alloc.needs).toBeGreaterThanOrEqual(0);
      expect(alloc.wants).toBeGreaterThanOrEqual(0);
      expect(alloc.sinking).toBeGreaterThanOrEqual(0);
      expect(alloc.invest).toBeGreaterThanOrEqual(0);

      const aff = affordability({ price, months, persona: testPersona, annualRate: 0 });
      if (aff.verdict === 'comfortable') {
        expect(aff.wantsImpactPct).toBeLessThanOrEqual(25);
        expect(aff.safeToSpendRatio).toBeGreaterThanOrEqual(0.6);
        expect(aff.wantsUtilizationAfterPct).toBeLessThanOrEqual(100);
      }
      if (aff.wantsUtilizationAfterPct > 100 || aff.wantsImpactPct > 60) {
        expect(aff.verdict).toBe('not advisable');
      }
    }
  });
});
