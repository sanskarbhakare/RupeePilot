import { describe, it, expect } from 'vitest';
import { validatePersona, editPersona } from '../src/data/schema.js';
import { PERSONAS, getPersonaById } from '../src/data/personas.js';

describe('validatePersona() & editPersona()', () => {
  it('validates all 3 seeded personas cleanly', () => {
    expect(PERSONAS).toHaveLength(3);
    for (const p of PERSONAS) {
      expect(() => validatePersona(p)).not.toThrow();
    }
  });

  it('throws on negative or zero income', () => {
    const p = getPersonaById('student');
    expect(() => validatePersona({ ...p, income: 0 })).toThrow(/income/i);
    expect(() => validatePersona({ ...p, income: -5000 })).toThrow(/income/i);
  });

  it('throws when ratios do not sum to 1', () => {
    const p = getPersonaById('student');
    expect(() =>
      validatePersona({ ...p, ratios: { needs: 0.6, wants: 0.3, invest: 0.2 } })
    ).toThrow(/sum to 1/i);
  });

  it('throws when a goal dueMonth is outside 1-12', () => {
    const p = getPersonaById('student');
    expect(() =>
      validatePersona({
        ...p,
        goals: [{ id: 'g1', name: 'Bad Goal', amount: 10000, dueMonth: 13 }],
      })
    ).toThrow(/dueMonth/i);
    expect(() =>
      validatePersona({
        ...p,
        goals: [{ id: 'g1', name: 'Bad Goal', amount: 10000, dueMonth: 0 }],
      })
    ).toThrow(/dueMonth/i);
  });

  it('throws when yearly goals total exceeds 12x monthly income', () => {
    const p = getPersonaById('student');
    expect(() =>
      validatePersona({
        ...p,
        income: 10000,
        goals: [{ id: 'huge', name: 'Sports Car', amount: 150000, dueMonth: 12 }],
      })
    ).toThrow(/exceed 12x/i);
  });

  it('throws on negative spentSoFar, invalid daysLeftInMonth, invalid riskProfile, or negative emergencyFundSaved', () => {
    const p = getPersonaById('newly_married');
    expect(() =>
      validatePersona({ ...p, spentSoFar: { needs: -10, wants: 0 } })
    ).toThrow(/spentSoFar/i);
    expect(() => validatePersona({ ...p, daysLeftInMonth: 0 })).toThrow(/daysLeftInMonth/i);
    expect(() => validatePersona({ ...p, daysLeftInMonth: 32 })).toThrow(/daysLeftInMonth/i);
    expect(() => validatePersona({ ...p, riskProfile: 'YOLO' })).toThrow(/riskProfile/i);
    expect(() => validatePersona({ ...p, emergencyFundSaved: -1 })).toThrow(/emergencyFundSaved/i);
  });

  it('editPersona() returns a new validated immutable object without mutating original', () => {
    const original = getPersonaById('family');
    const updated = editPersona(original, {
      income: 180000,
      spentSoFar: { wants: 25000 },
    });

    expect(updated).not.toBe(original);
    expect(updated.income).toBe(180000);
    expect(original.income).toBe(150000);
    expect(updated.spentSoFar.wants).toBe(25000);
    expect(updated.spentSoFar.needs).toBe(original.spentSoFar.needs);
    expect(original.spentSoFar.wants).toBe(23200);
  });

  it('validates children details on Family persona and rejects invalid child entries', () => {
    const family = getPersonaById('family');
    expect(family.children.length).toBeGreaterThan(0);

    const updated = editPersona(family, {
      children: [
        ...family.children,
        { id: 'c-new', name: 'Riya', age: 3, schoolClass: 'Nursery', annualFee: 25000, monthlyCost: 2000 },
      ],
    });
    expect(updated.children).toHaveLength(family.children.length + 1);
    expect(family.children).toHaveLength(2);

    expect(() =>
      validatePersona({
        ...family,
        children: [{ id: 'bad', name: '', age: 5, schoolClass: 'UKG', annualFee: 1000, monthlyCost: 0 }],
      })
    ).toThrow(/child/i);
  });
});
