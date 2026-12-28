export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28] as const;

export type GstMode = 'exclusive' | 'inclusive';
export type GstSupplyType = 'intra' | 'inter';
export type GstDiscountMode = 'before' | 'after' | 'none';

export interface GstCalculationInput {
  amount: number;
  rate: number;
  mode: GstMode;
  supplyType: GstSupplyType;
  discountPercent?: number;
  discountMode?: GstDiscountMode;
}

export interface GstCalculationResult {
  originalAmount: number;
  discountAmount: number;
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  finalAmount: number;
  mode: GstMode;
  supplyType: GstSupplyType;
  rate: number;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Validates Indian 15-character GSTIN format (basic structural regex).
 * Example: 27ABCDE1234F1Z5
 */
export function validateGstin(gstin: string): { valid: boolean; message: string } {
  const clean = gstin.trim().toUpperCase();
  if (!clean) return { valid: true, message: 'Optional (unregistered)' };
  const re = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (re.test(clean)) {
    return { valid: true, message: 'Valid GSTIN format' };
  }
  return { valid: false, message: 'Invalid GSTIN format (expected 15 chars, e.g. 27ABCDE1234F1Z5)' };
}

export function calculateGst(input: GstCalculationInput): GstCalculationResult {
  const rawAmount = Math.max(0, Number.isFinite(input.amount) ? input.amount : 0);
  const rate = Math.max(0, Math.min(100, Number.isFinite(input.rate) ? input.rate : 0));
  const discPct = Math.max(0, Math.min(100, Number.isFinite(input.discountPercent ?? 0) ? (input.discountPercent ?? 0) : 0));
  const discountMode: GstDiscountMode = discPct > 0 ? (input.discountMode ?? 'before') : 'none';

  let taxableAmount = 0;
  let totalGst = 0;
  let discountAmount = 0;
  let finalAmount = 0;

  if (input.mode === 'exclusive') {
    if (discountMode === 'before') {
      discountAmount = round2((rawAmount * discPct) / 100);
      taxableAmount = round2(rawAmount - discountAmount);
      totalGst = round2((taxableAmount * rate) / 100);
      finalAmount = round2(taxableAmount + totalGst);
    } else if (discountMode === 'after') {
      taxableAmount = round2(rawAmount);
      totalGst = round2((taxableAmount * rate) / 100);
      const gross = round2(taxableAmount + totalGst);
      discountAmount = round2((gross * discPct) / 100);
      finalAmount = round2(gross - discountAmount);
    } else {
      taxableAmount = round2(rawAmount);
      totalGst = round2((taxableAmount * rate) / 100);
      finalAmount = round2(taxableAmount + totalGst);
    }
  } else {
    // Inclusive (reverse GST): remove GST from gross amount
    if (discountMode === 'before') {
      discountAmount = round2((rawAmount * discPct) / 100);
      const netInclusive = round2(rawAmount - discountAmount);
      taxableAmount = rate > 0 ? round2((netInclusive * 100) / (100 + rate)) : netInclusive;
      totalGst = round2(netInclusive - taxableAmount);
      finalAmount = netInclusive;
    } else if (discountMode === 'after') {
      taxableAmount = rate > 0 ? round2((rawAmount * 100) / (100 + rate)) : round2(rawAmount);
      totalGst = round2(rawAmount - taxableAmount);
      discountAmount = round2((rawAmount * discPct) / 100);
      finalAmount = round2(rawAmount - discountAmount);
    } else {
      taxableAmount = rate > 0 ? round2((rawAmount * 100) / (100 + rate)) : round2(rawAmount);
      totalGst = round2(rawAmount - taxableAmount);
      finalAmount = round2(rawAmount);
    }
  }

  let cgstRate = 0;
  let sgstRate = 0;
  let igstRate = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (input.supplyType === 'intra') {
    cgstRate = round2(rate / 2);
    sgstRate = round2(rate / 2);
    cgstAmount = round2(totalGst / 2);
    sgstAmount = round2(totalGst - cgstAmount);
  } else {
    igstRate = rate;
    igstAmount = totalGst;
  }

  return {
    originalAmount: round2(rawAmount),
    discountAmount,
    taxableAmount,
    cgstRate,
    sgstRate,
    igstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    finalAmount,
    mode: input.mode,
    supplyType: input.supplyType,
    rate,
  };
}

export interface InvoiceLineItem {
  id: string;
  productId?: string;
  name: string;
  hsnSac: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  gstRate: number;
}

export interface ComputedInvoiceLine extends InvoiceLineItem {
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  lineTotal: number;
}

export interface InvoiceTotals {
  lines: ComputedInvoiceLine[];
  subtotal: number;
  totalDiscount: number;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalGst: number;
  extraCharges: number;
  grandTotal: number;
}

export function computeInvoiceTotals(
  items: InvoiceLineItem[],
  supplyType: GstSupplyType,
  extraCharges = 0
): InvoiceTotals {
  const lines: ComputedInvoiceLine[] = items.map((item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
    const gross = round2(qty * price);
    const res = calculateGst({
      amount: gross,
      rate: item.gstRate,
      mode: 'exclusive',
      supplyType,
      discountPercent: item.discountPercent,
      discountMode: 'before',
    });
    return {
      ...item,
      grossAmount: gross,
      discountAmount: res.discountAmount,
      taxableAmount: res.taxableAmount,
      cgstAmount: res.cgstAmount,
      sgstAmount: res.sgstAmount,
      igstAmount: res.igstAmount,
      totalGst: res.totalGst,
      lineTotal: res.finalAmount,
    };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.grossAmount, 0));
  const totalDiscount = round2(lines.reduce((s, l) => s + l.discountAmount, 0));
  const totalTaxable = round2(lines.reduce((s, l) => s + l.taxableAmount, 0));
  const totalCgst = round2(lines.reduce((s, l) => s + l.cgstAmount, 0));
  const totalSgst = round2(lines.reduce((s, l) => s + l.sgstAmount, 0));
  const totalIgst = round2(lines.reduce((s, l) => s + l.igstAmount, 0));
  const totalGst = round2(totalCgst + totalSgst + totalIgst);
  const charges = round2(Math.max(0, Number.isFinite(extraCharges) ? extraCharges : 0));
  const grandTotal = round2(totalTaxable + totalGst + charges);

  return {
    lines,
    subtotal,
    totalDiscount,
    totalTaxable,
    totalCgst,
    totalSgst,
    totalIgst,
    totalGst,
    extraCharges: charges,
    grandTotal,
  };
}
