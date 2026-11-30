import { describe, it, expect } from 'vitest';
import {
  RESEARCH_SNAPSHOT_DATE,
  STUDENT_INVESTMENT_OPTIONS,
  MARRIED_COUPLE_INVESTMENT_OPTIONS,
  FAMILY_CHILD_FOCUSED_PRODUCTS,
  FAMILY_INVESTMENT_OPTIONS,
  STUDENT_SOURCES,
  MARRIED_SOURCES,
  FAMILY_SOURCES,
  computeIllustrativeHorizons,
  getInvestmentDatabaseForProfile,
} from '../src/data/investmentDatabase.js';

const FORBIDDEN_COMMERCIAL_BRANDS =
  /\b(SBI|HDFC|Axis|ICICI|UTI|Tata|Aditya Birla|Baroda BNP|Union Mutual|LIC|Jeevan Tarun|Amritbaal|BookMyMutualFund)\b/i;

describe('Profile-Specific Investment Research Databases', () => {
  it('contains exact category-only & government scheme record counts', () => {
    expect(RESEARCH_SNAPSHOT_DATE).toBe('28 Nov 2026');
    expect(STUDENT_INVESTMENT_OPTIONS).toHaveLength(74);
    expect(MARRIED_COUPLE_INVESTMENT_OPTIONS).toHaveLength(69);
    expect(FAMILY_CHILD_FOCUSED_PRODUCTS).toHaveLength(10);
    expect(FAMILY_INVESTMENT_OPTIONS).toHaveLength(76);
  });

  it('contains zero named commercial AMCs or LIC products in Family child schemes and sources', () => {
    for (const item of FAMILY_CHILD_FOCUSED_PRODUCTS) {
      expect(item.name).not.toMatch(FORBIDDEN_COMMERCIAL_BRANDS);
      expect(item.provider).not.toMatch(FORBIDDEN_COMMERCIAL_BRANDS);
    }
    for (const src of FAMILY_SOURCES) {
      expect(src.title).not.toMatch(FORBIDDEN_COMMERCIAL_BRANDS);
      expect(src.publisher).not.toMatch(FORBIDDEN_COMMERCIAL_BRANDS);
    }
  });

  it('has unique IDs within every dataset', () => {
    const checkUnique = (arr) => {
      const ids = arr.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    };
    checkUnique(STUDENT_INVESTMENT_OPTIONS);
    checkUnique(MARRIED_COUPLE_INVESTMENT_OPTIONS);
    checkUnique(FAMILY_CHILD_FOCUSED_PRODUCTS);
    checkUnique(FAMILY_INVESTMENT_OPTIONS);
  });

  it('matches exact 8% illustrative corpus figures', () => {
    const h1000 = computeIllustrativeHorizons(1000, 8);
    expect(h1000.y1).toBe(12533);
    expect(h1000.y3).toBe(40806);
    expect(h1000.y5).toBe(73967);
    expect(h1000.y10).toBe(184166);

    const h500 = computeIllustrativeHorizons(500, 8);
    expect(h500.y1).toBe(6266);
    expect(h500.y3).toBe(20403);
    expect(h500.y5).toBe(36983);
    expect(h500.y10).toBe(92083);
  });

  it('preserves official published government & RBI rates accurately', () => {
    const ppf = STUDENT_INVESTMENT_OPTIONS.find((x) => x.id === 'INV008');
    const ssa = STUDENT_INVESTMENT_OPTIONS.find((x) => x.id === 'INV009');
    const nsc = STUDENT_INVESTMENT_OPTIONS.find((x) => x.id === 'INV010');
    const rd = STUDENT_INVESTMENT_OPTIONS.find((x) => x.id === 'INV002');
    const frsb = STUDENT_INVESTMENT_OPTIONS.find((x) => /Floating Rate Savings Bond/i.test(x.name));
    const npsVatsalya = FAMILY_INVESTMENT_OPTIONS.find((x) => x.id === 'INV075');

    expect(ppf?.publishedRate).toBe(7.1);
    expect(ssa?.publishedRate).toBe(8.2);
    expect(nsc?.publishedRate).toBe(7.7);
    expect(rd?.publishedRate).toBe(6.7);
    expect(frsb?.publishedRate).toBe(8.05);
    expect(npsVatsalya?.name).toBe('NPS Vatsalya');
  });

  it('returns the right database, official sources, and key rules per profile', () => {
    const studentDb = getInvestmentDatabaseForProfile('student');
    expect(studentDb.options).toHaveLength(74);
    expect(studentDb.sources).toHaveLength(STUDENT_SOURCES.length);
    expect(studentDb.sources).toHaveLength(12);

    const marriedDb = getInvestmentDatabaseForProfile('newly_married');
    expect(marriedDb.options).toHaveLength(69);
    expect(marriedDb.sources).toHaveLength(MARRIED_SOURCES.length);
    expect(marriedDb.sources).toHaveLength(11);

    const familyDb = getInvestmentDatabaseForProfile('family');
    expect(familyDb.options).toHaveLength(76);
    expect(familyDb.childProducts).toHaveLength(10);
    expect(familyDb.sources).toHaveLength(FAMILY_SOURCES.length);
    expect(familyDb.sources).toHaveLength(18);
    expect(familyDb.options.every((x) => x.child1Fit && x.child2Fit && x.child3Fit)).toBe(true);
  });
});
