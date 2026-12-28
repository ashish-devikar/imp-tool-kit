import { describe, expect, it } from 'vitest';
import { calculateGst, computeInvoiceTotals, validateGstin } from '@/lib/gst/gstMath';
import { calcFractionOp, calcPercentage, calcProfitLoss, convertTemp, evaluateExpression, gcd, isPrime, lcm } from '@/lib/calculators/mathEngine';
import { addSubtractDays, calculateAge, calculateDateDiff, countWorkingDays, isLeapYear } from '@/lib/calculators/dateEngine';
import { calcBmi, calcBmr, calcBodyFatNavy, calcCompoundInterest, calcEmi, calcGratuity, calcIndiaIncomeTax, calcPf, calcSip } from '@/lib/calculators/financeHealth';
import { checkGrammarAndSpelling, OFFLINE_PHRASEBOOK, removeDuplicateLines, removeExtraSpaces, summarizeText } from '@/lib/text/languageTools';
import { ENGLISH_STRINGS, SUPPORTED_LANGUAGES, TRANSLATIONS } from '@/lib/i18n/translations';

describe('GST Math & GSTIN Validation', () => {
  it('calculates exclusive intra-state GST (CGST + SGST)', () => {
    const res = calculateGst({ amount: 10000, rate: 18, mode: 'exclusive', supplyType: 'intra' });
    expect(res.taxableAmount).toBe(10000);
    expect(res.cgstAmount).toBe(900);
    expect(res.sgstAmount).toBe(900);
    expect(res.igstAmount).toBe(0);
    expect(res.totalGst).toBe(1800);
    expect(res.finalAmount).toBe(11800);
  });

  it('calculates inclusive (reverse) inter-state GST (IGST)', () => {
    const res = calculateGst({ amount: 11800, rate: 18, mode: 'inclusive', supplyType: 'inter' });
    expect(res.taxableAmount).toBe(10000);
    expect(res.igstAmount).toBe(1800);
    expect(res.finalAmount).toBe(11800);
  });

  it('applies discount before and after GST accurately', () => {
    const before = calculateGst({ amount: 1000, rate: 18, mode: 'exclusive', supplyType: 'intra', discountPercent: 10, discountMode: 'before' });
    expect(before.taxableAmount).toBe(900);
    expect(before.totalGst).toBe(162);
    expect(before.finalAmount).toBe(1062);

    const after = calculateGst({ amount: 1000, rate: 18, mode: 'exclusive', supplyType: 'intra', discountPercent: 10, discountMode: 'after' });
    expect(after.taxableAmount).toBe(1000);
    expect(after.totalGst).toBe(180);
    expect(after.finalAmount).toBe(1062);
  });

  it('computes invoice totals and validates GSTIN format', () => {
    const totals = computeInvoiceTotals(
      [{ id: '1', name: 'Widget', hsnSac: '8471', quantity: 2, unitPrice: 500, discountPercent: 0, gstRate: 18 }],
      'intra',
      50
    );
    expect(totals.totalTaxable).toBe(1000);
    expect(totals.totalGst).toBe(180);
    expect(totals.grandTotal).toBe(1230);

    expect(validateGstin('27ABCDE1234F1Z5').valid).toBe(true);
    expect(validateGstin('INVALID123').valid).toBe(false);
    expect(validateGstin('').valid).toBe(true);
  });
});

describe('Calculators & Health Engines', () => {
  it('safely evaluates scientific expressions without eval', () => {
    expect(evaluateExpression('(125 + 75) * sqrt(16)')).toBe(800);
    expect(evaluateExpression('2^10')).toBe(1024);
    expect(evaluateExpression('sin(30)')).toBeCloseTo(0.5, 6);
    expect(() => evaluateExpression('10 / 0')).toThrow();
  });

  it('handles fractions, primes, LCM/HCF, percentage, profit/loss, temp', () => {
    expect(calcFractionOp(1, 2, 1, 3, '+')).toMatchObject({ num: 5, den: 6 });
    expect(gcd(24, 36)).toBe(12);
    expect(lcm(24, 36)).toBe(72);
    expect(isPrime(29)).toBe(true);
    expect(isPrime(27)).toBe(false);
    expect(calcPercentage(10, 200).percentOf).toBe(20);
    expect(calcProfitLoss(800, 1000).markupPercent).toBe(25);
    expect(convertTemp(0, 'C')).toEqual({ C: 0, F: 32, K: 273.15 });
  });

  it('handles date diff, age, working days, add/subtract, and leap years', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(calculateDateDiff('2025-01-01', '2025-01-31').totalDays).toBe(30);
    expect(calculateAge('2000-01-01', '2025-01-01').years).toBe(25);
    expect(addSubtractDays('2025-01-01', 10)).toBe('2025-01-11');
    expect(countWorkingDays('2025-01-06', '2025-01-12').workingDays).toBe(5);
  });

  it('computes EMI, SIP, CI, PF, gratuity, income tax, BMI, BMR, body fat', () => {
    expect(calcEmi(100000, 12, 12).emi).toBeCloseTo(8884.88, 1);
    expect(calcSip(10000, 12, 10).invested).toBe(1200000);
    expect(calcCompoundInterest(10000, 10, 1, 1).total).toBe(11000);
    expect(calcGratuity(50000, 5).eligible).toBe(true);
    expect(calcPf(20000, 12, 12, 5, 8.25).maturityBalance).toBeGreaterThan(240000);
    expect(calcIndiaIncomeTax(1000000).taxNew).toBe(0);
    expect(calcBmi(70, 175).category).toBe('Normal weight');
    expect(calcBmr(70, 175, 28, 'male', 1.55).tdee).toBeGreaterThan(2000);
    expect(calcBodyFatNavy('male', 175, 38, 84)).toBeGreaterThan(5);
  });
});

describe('Text Utilities & 18-Language i18n Parity', () => {
  it('summarizes, checks grammar, removes duplicates, and cleans spaces', () => {
    const sample = 'Browser tools protect privacy. Local engines run inside Chrome and Firefox. Privacy matters because files stay local on your device. Local processing also works offline.';
    const sum = summarizeText(sample, 2);
    expect(sum.summary.length).toBeGreaterThan(20);
    expect(sum.keyTerms.length).toBeGreaterThan(0);

    const issues = checkGrammarAndSpelling('this is teh  teh sentence i wrote .');
    expect(issues.some((i) => i.type === 'spelling')).toBe(true);
    expect(issues.some((i) => i.type === 'repetition')).toBe(true);
    expect(issues.some((i) => i.type === 'spacing')).toBe(true);
    expect(issues.some((i) => i.type === 'capitalization')).toBe(true);

    const dedupe = removeDuplicateLines('Apple\napple\nBanana\n\nCherry', false, true);
    expect(dedupe.uniqueCount).toBe(3);
    expect(dedupe.removedCount).toBe(2);

    expect(removeExtraSpaces('Hello    world  !  \n\n\n\nNext')).toBe('Hello world!\n\nNext');
  });

  it('has complete translation keys across all 18 languages and proper RTL flags', () => {
    expect(SUPPORTED_LANGUAGES.length).toBe(18);
    const enKeys = Object.keys(ENGLISH_STRINGS).sort();
    for (const meta of SUPPORTED_LANGUAGES) {
      const dict = TRANSLATIONS[meta.code];
      expect(Object.keys(dict).sort(), `Missing keys in ${meta.code}`).toEqual(enKeys);
      for (const k of enKeys) {
        expect((dict as Record<string, string>)[k].trim().length, `Empty "${k}" in ${meta.code}`).toBeGreaterThan(0);
      }
      if (meta.code === 'ar' || meta.code === 'ur') {
        expect(meta.dir).toBe('rtl');
      } else {
        expect(meta.dir).toBe('ltr');
      }
    }
    expect(OFFLINE_PHRASEBOOK.length).toBeGreaterThanOrEqual(10);
    for (const phrase of OFFLINE_PHRASEBOOK) {
      for (const meta of SUPPORTED_LANGUAGES) {
        expect(phrase.translations[meta.code]?.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
