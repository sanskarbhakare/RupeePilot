import { describe, it, expect } from 'vitest';
import { PERSONAS } from '../src/data/personas.js';
import { allocate } from '../src/engine/finance.js';
import { buildFinancialPlan } from '../src/engine/advisor.js';

describe('Deterministic Financial Status & Money Advice Engine', () => {
  it('computes exact spend + save totals and investment sums across all 3 profiles', () => {
    for (const persona of PERSONAS) {
      const alloc = allocate(persona.income, persona);
      const plan = buildFinancialPlan(persona);

      expect(plan.health.score).toBeGreaterThanOrEqual(0);
      expect(plan.health.score).toBeLessThanOrEqual(100);
      expect(plan.health.checks).toHaveLength(5);
      expect(plan.actionSteps.length).toBeGreaterThanOrEqual(2);

      // Spend + Save must sum strictly to monthly income
      expect(
        plan.saveSpendGuide.spend.totalMonthly + plan.saveSpendGuide.save.totalMonthly
      ).toBe(alloc.totalIncome);

      // Emergency top-up + Long-term invest must equal invest budget
      expect(
        plan.saveSpendGuide.save.emergencyTopUpMonthly +
          plan.saveSpendGuide.save.longTermInvestMonthly
      ).toBe(alloc.invest);

      // Exact rupee-by-rupee investment picks must sum strictly to alloc.invest
      const pickSum = plan.investmentPlan.items.reduce((s, item) => s + item.monthlyAmount, 0);
      expect(pickSum).toBe(alloc.invest);
      expect(plan.investmentPlan.totalMonthlyInvest).toBe(alloc.invest);
    }
  });

  it('adapts investment recommendations to risk profile (Conservative vs Growth)', () => {
    const married = PERSONAS.find((p) => p.id === 'newly_married');
    const conservative = buildFinancialPlan({ ...married, riskProfile: 'Conservative' });
    const growth = buildFinancialPlan({ ...married, riskProfile: 'Growth' });

    const consNifty = conservative.investmentPlan.items.find((x) => /Nifty 50/i.test(x.name));
    const growthNifty = growth.investmentPlan.items.find((x) => /Nifty 50/i.test(x.name));

    expect(growthNifty.monthlyAmount).toBeGreaterThan(consNifty.monthlyAmount);
  });

  it('includes child-focused investment options for Family profiles with children', () => {
    const family = PERSONAS.find((p) => p.id === 'family');
    const plan = buildFinancialPlan(family);

    const names = plan.investmentPlan.items.map((x) => x.name).join(' | ');
    expect(names).toMatch(/Sukanya Samriddhi/i);
    expect(names).toMatch(/Children's Fund/i);
    expect(names).toMatch(/NPS Vatsalya/i);
  });

  it('flags overspending and emergency shortfalls in health checks', () => {
    const student = PERSONAS.find((p) => p.id === 'student');
    const stressed = buildFinancialPlan({
      ...student,
      emergencyFundSaved: 0,
      spentSoFar: { needs: 3000, wants: 99999 },
    });

    const efCheck = stressed.health.checks.find((c) => c.id === 'emergency_fund');
    const wantsCheck = stressed.health.checks.find((c) => c.id === 'wants_discipline');
    expect(efCheck.status).toBe('alert');
    expect(wantsCheck.status).toBe('alert');
    expect(stressed.saveSpendGuide.spend.dailySafeToday).toBe(0);
    expect(stressed.saveSpendGuide.save.emergencyTopUpMonthly).toBeGreaterThan(0);
  });
});
