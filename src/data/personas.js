/**
 * Seeded Indian Personal Finance Personas & Simple Educational Investment Buckets.
 * Pure ESM, zero dependencies — runs identically in browser, Lambda, and seed scripts.
 *
 * Demo date context: November 15 (15 days left in month).
 * Mid-month spend-so-far is calibrated so:
 * - Student shows >=80% wants warning immediately AND gets "not advisable" on ₹35,000 phone EMI.
 * - Newly Married gets "comfortable" on ₹35,000 phone EMI.
 * - Family gets "tight" on ₹35,000 phone EMI.
 */

import { validatePersona } from './schema.js';

export const DEMO_CURRENT_MONTH = 11; // November (demo date: Nov 15 -> 15 days left)
export const DEMO_DATE_LABEL = 'Nov 15 · 15 days left this month';

const RAW_PERSONAS = [
  {
    id: 'student',
    name: 'Student',
    profileName: 'Aarav Kulkarni',
    city: 'Pune',
    subtitle: 'College Student · Monthly Allowance & Internship',
    income: 15000,
    ratios: { needs: 0.5, wants: 0.3, invest: 0.2 },
    goals: [
      { id: 'sem-jul', name: 'Semester Fees (Jul)', amount: 15000, dueMonth: 7, priority: 'high' },
      { id: 'sem-jan', name: 'Semester Fees (Jan)', amount: 15000, dueMonth: 1, priority: 'high' },
      { id: 'laptop', name: 'New Laptop Fund', amount: 40000, dueMonth: 3, priority: 'medium' },
    ],
    fixedExpenses: [
      { id: 'hostel-mess', name: 'Hostel & Mess Bill', amount: 3450, category: 'needs' },
      { id: 'bus-metro', name: 'Bus & Metro Pass', amount: 680, category: 'needs' },
      { id: 'mobile-data', name: 'Mobile & Wi-Fi Bill', amount: 399, category: 'needs' },
    ],
    recentExpenses: [
      { id: 'exp-s1', date: '2026-11-12', category: 'wants', amount: 940, note: 'Weekend cafe & movie with friends' },
      { id: 'exp-s2', date: '2026-11-09', category: 'wants', amount: 790, note: 'Late-night food delivery' },
      { id: 'exp-s3', date: '2026-11-04', category: 'wants', amount: 550, note: 'Music & app subscriptions' },
      { id: 'exp-s4', date: '2026-11-02', category: 'needs', amount: 3450, note: 'Monthly hostel mess bill' },
    ],
    children: [],
    spentSoFar: { needs: 3920, wants: 2280 }, // 82.9% of ₹2,750 wants budget -> triggers >=80% warning!
    daysLeftInMonth: 15,
    riskProfile: 'Balanced',
    emergencyFundSaved: 11500,
    preferredInstruments: ['Small Monthly SIP', 'Recurring Deposit (RD)'],
  },
  {
    id: 'newly_married',
    name: 'Newly Married',
    profileName: 'Rohan & Meera Nair',
    city: 'Bengaluru',
    subtitle: 'Working Couple · Shared Home Budget',
    income: 120000,
    ratios: { needs: 0.5, wants: 0.3, invest: 0.2 },
    goals: [
      { id: 'travel', name: 'Year-End Holiday Trip', amount: 60000, dueMonth: 12, priority: 'medium' },
      { id: 'tax-80c', name: 'Tax Saving (80C) Goal', amount: 150000, dueMonth: 3, priority: 'high' },
      { id: 'insurance', name: 'Health & Life Insurance', amount: 25000, dueMonth: 8, priority: 'high' },
    ],
    fixedExpenses: [
      { id: 'rent-2bhk', name: '2BHK House Rent', amount: 26500, category: 'needs' },
      { id: 'groceries-nm', name: 'Groceries, Milk & Veggies', amount: 11200, category: 'needs' },
      { id: 'commute-nm', name: 'Metro, Petrol & Cabs', amount: 5800, category: 'needs' },
      { id: 'utilities-nm', name: 'Electricity, Wi-Fi & House Help', amount: 6200, category: 'needs' },
    ],
    recentExpenses: [
      { id: 'exp-m1', date: '2026-11-13', category: 'wants', amount: 4650, note: 'Anniversary dinner & outing' },
      { id: 'exp-m2', date: '2026-11-08', category: 'wants', amount: 3850, note: 'Home items & kitchen mixer' },
      { id: 'exp-m3', date: '2026-11-05', category: 'wants', amount: 2700, note: 'OTT apps, gym & coffee' },
      { id: 'exp-m4', date: '2026-11-01', category: 'needs', amount: 26500, note: 'November house rent' },
    ],
    children: [],
    spentSoFar: { needs: 41800, wants: 11200 }, // 37.2% of ₹30,125 wants budget -> ₹35k phone EMI is "comfortable"
    daysLeftInMonth: 15,
    riskProfile: 'Growth',
    emergencyFundSaved: 315000, // 6.3 months of needs covered
    preferredInstruments: ['Joint Emergency Liquid Fund', 'ELSS Tax-Saver', 'Nifty 50 Index SIP'],
  },
  {
    id: 'family',
    name: 'Family',
    profileName: 'Vikram & Priya Deshmukh',
    city: 'Hyderabad',
    subtitle: 'Family of Four · Kids Schooling & Home Loan',
    income: 150000,
    ratios: { needs: 0.55, wants: 0.25, invest: 0.2 },
    goals: [
      { id: 'school-fees', name: 'Annual School Fees', amount: 90000, dueMonth: 6, priority: 'high' },
      { id: 'diwali', name: 'Diwali & Family Gifts', amount: 50000, dueMonth: 10, priority: 'medium' },
      { id: 'medical-buf', name: 'Parents Medical Fund', amount: 40000, dueMonth: 11, priority: 'high' },
    ],
    fixedExpenses: [
      { id: 'home-emi', name: 'Home Loan EMI', amount: 36800, category: 'needs' },
      { id: 'groceries-fam', name: 'Monthly Groceries & Dairy', amount: 18400, category: 'needs' },
      { id: 'school-bus', name: 'School Bus & Tuitions', amount: 8900, category: 'needs' },
      { id: 'utilities-fam', name: 'Power, Gas, Wi-Fi & Petrol', amount: 9650, category: 'needs' },
    ],
    recentExpenses: [
      { id: 'exp-f1', date: '2026-11-14', category: 'wants', amount: 9800, note: 'Kids sports gear & winter jackets' },
      { id: 'exp-f2', date: '2026-11-10', category: 'wants', amount: 7600, note: 'Sunday family lunch & gifts' },
      { id: 'exp-f3', date: '2026-11-04', category: 'wants', amount: 5800, note: 'Weekend trip & OTT renewals' },
      { id: 'exp-f4', date: '2026-11-02', category: 'needs', amount: 36800, note: 'Monthly home loan EMI' },
    ],
    children: [
      {
        id: 'child-1',
        name: 'Aanya',
        age: 9,
        schoolClass: 'Class 4',
        annualFee: 55000,
        monthlyCost: 5200,
      },
      {
        id: 'child-2',
        name: 'Kabir',
        age: 5,
        schoolClass: 'UKG',
        annualFee: 35000,
        monthlyCost: 3700,
      },
    ],
    spentSoFar: { needs: 64200, wants: 23200 }, // 68.7% of ₹33,750 wants budget -> ₹35k phone EMI is "tight"
    daysLeftInMonth: 15,
    riskProfile: 'Balanced',
    emergencyFundSaved: 340000, // 4.6 months of needs covered
    preferredInstruments: ['Public Provident Fund (PPF)', 'Balanced Index SIP', 'Liquid Savings'],
  },
];

export const PERSONAS = RAW_PERSONAS.map((p) => validatePersona(p));

export function getPersonaById(id) {
  return PERSONAS.find((p) => p.id === id) || PERSONAS[0];
}

export const STARTER_CHIPS = {
  student: [
    'Can I afford a ₹35,000 phone on no-cost EMI?',
    'Am I spending too much this month?',
    'What if I invest ₹1,800/month for 5 years?',
  ],
  newly_married: [
    'Can I afford a ₹35,000 phone on no-cost EMI?',
    'How do I save ₹1.5 lakh for a holiday trip by December?',
    'Is our emergency savings enough right now?',
  ],
  family: [
    'Can I afford a ₹35,000 phone on no-cost EMI?',
    'How much can we safely spend each day this month?',
    'What if we invest ₹25,000/month for 10 years?',
  ],
};

/**
 * Category-only educational investment buckets (no fund houses or specific products).
 * Written in plain, simple English.
 */
export const INVESTMENT_BUCKETS = [
  {
    id: 'liquid',
    name: 'Liquid Fund',
    category: 'Safe Short-Term Savings',
    horizon: '0–1 year',
    liquidity: 'Money back in 1 working day',
    indicativeRange: '6.5% – 7.2% a year',
    description: 'Good place to keep emergency money and cash for bills coming up in the next few months.',
    taxNote: 'Profit is taxed at your normal income tax slab.',
  },
  {
    id: 'rd_fd',
    name: 'RD / FD',
    category: 'Bank Deposit',
    horizon: '6 months – 3 years',
    liquidity: 'Fixed end date',
    indicativeRange: '6.5% – 7.5% a year',
    description: 'Put money in every month (RD) or once (FD) to get a fixed amount ready for school or college fees.',
    taxNote: 'Bank interest is taxed at your normal income tax slab.',
  },
  {
    id: 'ppf',
    name: 'PPF',
    category: 'Government Long-Term Savings',
    horizon: '15 years',
    liquidity: 'Part withdrawal after Year 6',
    indicativeRange: '7.1% a year (Govt backed)',
    description: 'Safe, government-backed long-term savings where the interest and final money are tax-free.',
    taxNote: 'Up to ₹1.5 L a year can save tax under Section 80C (old tax regime).',
  },
  {
    id: 'elss',
    name: 'ELSS',
    category: 'Tax-Saving Stock Fund',
    horizon: '3+ years (3-yr lock-in)',
    liquidity: 'Locked for 3 years per deposit',
    indicativeRange: '11% – 13% a year (market-linked)',
    description: 'Stock market fund category with the shortest 3-year lock-in to save tax under Section 80C.',
    taxNote: 'Profit over ₹1.25 L a year is taxed at 12.5%; 80C works in old regime.',
  },
  {
    id: 'nifty50_sip',
    name: 'Nifty 50 Index SIP',
    category: 'Top 50 Indian Companies',
    horizon: '5+ years',
    liquidity: 'Withdraw anytime (best for 5+ yrs)',
    indicativeRange: '11% – 12.5% a year (long-term avg)',
    description: 'Simple monthly SIP that spreads your money across India’s 50 biggest companies automatically.',
    taxNote: 'Profit over ₹1.25 L a year is taxed at 12.5% after holding 1 year.',
  },
];

/**
 * Risk profile allocation percentages across the 5 educational buckets (always sum to 100%).
 */
export const RISK_ALLOCATIONS = {
  Conservative: {
    label: 'Safe & Steady',
    shortLabel: 'Conservative',
    expectedReturn: 8,
    summary: 'Focuses on safety and steady cash for upcoming family or student bills.',
    weights: { liquid: 30, rd_fd: 30, ppf: 25, elss: 5, nifty50_sip: 10 },
  },
  Balanced: {
    label: 'Balanced Mix',
    shortLabel: 'Balanced',
    expectedReturn: 10.5,
    summary: 'Mixes safe government and bank savings with steady long-term stock market growth.',
    weights: { liquid: 15, rd_fd: 15, ppf: 25, elss: 15, nifty50_sip: 30 },
  },
  Growth: {
    label: 'Higher Growth',
    shortLabel: 'Growth',
    expectedReturn: 12,
    summary: 'Puts more money into long-term index funds to beat rising prices over 5 to 10+ years.',
    weights: { liquid: 10, rd_fd: 5, ppf: 15, elss: 25, nifty50_sip: 45 },
  },
};
