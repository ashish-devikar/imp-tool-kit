import { round2 } from '@/lib/gst/gstMath';

export function calcSimpleInterest(principal: number, ratePercent: number, years: number) {
  const interest = (principal * ratePercent * years) / 100;
  return {
    principal: round2(principal),
    interest: round2(interest),
    total: round2(principal + interest),
  };
}

export function calcCompoundInterest(principal: number, ratePercent: number, years: number, compoundsPerYear = 1) {
  const n = Math.max(1, compoundsPerYear);
  const amount = principal * Math.pow(1 + ratePercent / 100 / n, n * years);
  return {
    principal: round2(principal),
    interest: round2(amount - principal),
    total: round2(amount),
  };
}

export function calcEmi(principal: number, annualRatePercent: number, months: number) {
  const p = Math.max(0, principal);
  const n = Math.max(1, Math.trunc(months));
  const r = annualRatePercent / 12 / 100;
  const emi = r === 0 ? p / n : (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const totalPayment = emi * n;
  return {
    emi: round2(emi),
    totalInterest: round2(totalPayment - p),
    totalPayment: round2(totalPayment),
  };
}

export function calcSip(monthlyInvestment: number, annualRatePercent: number, years: number) {
  const r = annualRatePercent / 12 / 100;
  const n = Math.max(1, Math.round(years * 12));
  const invested = monthlyInvestment * n;
  const futureValue = r === 0 ? invested : monthlyInvestment * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return {
    invested: round2(invested),
    estimatedReturns: round2(futureValue - invested),
    futureValue: round2(futureValue),
  };
}

export function calcRd(monthlyDeposit: number, annualRatePercent: number, months: number) {
  const n = Math.max(1, Math.trunc(months));
  const r = annualRatePercent / 100 / 12;
  let total = 0;
  for (let i = 1; i <= n; i++) {
    total += monthlyDeposit * Math.pow(1 + r, n - i + 1);
  }
  const invested = monthlyDeposit * n;
  return {
    invested: round2(invested),
    interest: round2(total - invested),
    maturity: round2(total),
  };
}

export function calcGratuity(lastMonthlyBasicDa: number, yearsOfService: number) {
  const eligibleYears = Math.max(0, Math.round(yearsOfService));
  const amount = (lastMonthlyBasicDa * 15 * eligibleYears) / 26;
  return {
    eligible: yearsOfService >= 5,
    amount: round2(amount),
  };
}

export function calcPf(monthlyBasic: number, employeeRatePercent = 12, employerRatePercent = 12, years = 10, annualInterestPercent = 8.25) {
  const monthlyContrib = (monthlyBasic * (employeeRatePercent + employerRatePercent)) / 100;
  const totalMonths = Math.max(1, Math.round(years * 12));
  const r = annualInterestPercent / 100 / 12;
  let balance = 0;
  for (let m = 0; m < totalMonths; m++) {
    balance = (balance + monthlyContrib) * (1 + r);
  }
  const contributed = monthlyContrib * totalMonths;
  return {
    monthlyContribution: round2(monthlyContrib),
    totalContributed: round2(contributed),
    interestEarned: round2(balance - contributed),
    maturityBalance: round2(balance),
  };
}

/**
 * Simplified Indian Income Tax Estimator (FY 2025-26 New Regime slabs vs Old Regime).
 * Clearly marked as an estimate only — consult a qualified tax advisor for filing.
 */
export function calcIndiaIncomeTax(annualGross: number, oldRegimeDeductions = 0) {
  const stdDeductionNew = 75000;
  const stdDeductionOld = 50000;

  // New regime (illustrative slab table + 4% cess + 87A rebate up to ₹12L taxable)
  const taxableNew = Math.max(0, annualGross - stdDeductionNew);
  let taxNew = 0;
  if (taxableNew > 1200000) {
    const slabs: Array<[number, number]> = [
      [400000, 0],
      [400000, 0.05],
      [400000, 0.1],
      [400000, 0.15],
      [400000, 0.2],
      [400000, 0.25],
      [Infinity, 0.3],
    ];
    let rem = taxableNew;
    for (const [span, rate] of slabs) {
      const slice = Math.min(rem, span);
      taxNew += slice * rate;
      rem -= slice;
      if (rem <= 0) break;
    }
  }
  taxNew = round2(taxNew * 1.04); // 4% health & education cess

  // Old regime (illustrative slab table + 4% cess + 87A rebate up to ₹5L taxable)
  const taxableOld = Math.max(0, annualGross - stdDeductionOld - Math.max(0, oldRegimeDeductions));
  let taxOld = 0;
  if (taxableOld > 500000) {
    if (taxableOld > 250000) taxOld += Math.min(taxableOld - 250000, 250000) * 0.05;
    if (taxableOld > 500000) taxOld += Math.min(taxableOld - 500000, 500000) * 0.2;
    if (taxableOld > 1000000) taxOld += (taxableOld - 1000000) * 0.3;
  }
  taxOld = round2(taxOld * 1.04);

  return {
    taxableNew: round2(taxableNew),
    taxNew,
    taxableOld: round2(taxableOld),
    taxOld,
    recommended: taxNew <= taxOld ? 'New Regime' : 'Old Regime',
    savings: round2(Math.abs(taxNew - taxOld)),
  };
}

export function calcSalaryBreakdown(annualCtc: number, pfPercent = 12, professionalTaxMonthly = 200) {
  const basicAnnual = annualCtc * 0.4;
  const pfEmployeeAnnual = (basicAnnual * pfPercent) / 100;
  const tax = calcIndiaIncomeTax(annualCtc);
  const annualTax = tax.taxNew;
  const annualPt = professionalTaxMonthly * 12;
  const takeHomeAnnual = Math.max(0, annualCtc - pfEmployeeAnnual - annualTax - annualPt);
  return {
    basicMonthly: round2(basicAnnual / 12),
    pfMonthly: round2(pfEmployeeAnnual / 12),
    taxMonthly: round2(annualTax / 12),
    ptMonthly: round2(professionalTaxMonthly),
    takeHomeMonthly: round2(takeHomeAnnual / 12),
    takeHomeAnnual: round2(takeHomeAnnual),
  };
}

export function calcBmi(weightKg: number, heightCm: number) {
  const hM = heightCm / 100;
  if (hM <= 0 || weightKg <= 0) throw new Error('Enter positive weight and height');
  const bmi = round2(weightKg / (hM * hM));
  let category = 'Normal weight';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi >= 25 && bmi < 30) category = 'Overweight';
  else if (bmi >= 30) category = 'Obese';
  return { bmi, category };
}

export function calcBmr(weightKg: number, heightCm: number, age: number, sex: 'male' | 'female', activityFactor = 1.375) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const bmr = round2(sex === 'male' ? base + 5 : base - 161);
  const tdee = round2(bmr * activityFactor);
  return { bmr, tdee };
}

export function calcBodyFatNavy(
  sex: 'male' | 'female',
  heightCm: number,
  neckCm: number,
  waistCm: number,
  hipCm = 0
): number {
  if (sex === 'male') {
    const diff = waistCm - neckCm;
    if (diff <= 0 || heightCm <= 0) throw new Error('Waist must be greater than neck');
    return round2(495 / (1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(heightCm)) - 450);
  }
  const sum = waistCm + hipCm - neckCm;
  if (sum <= 0 || heightCm <= 0) throw new Error('Invalid measurements');
  return round2(495 / (1.29579 - 0.35004 * Math.log10(sum) + 0.221 * Math.log10(heightCm)) - 450);
}
