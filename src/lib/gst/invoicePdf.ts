import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import type { GstInvoice, SellerProfile } from './gstStorage';

function money(n: number): string {
  return `INR ${n.toFixed(2)}`;
}

/**
 * Generates a crisp A4 GST Invoice PDF locally using @cantoo/pdf-lib.
 * Uses ASCII-safe currency label "INR" because StandardFonts Helvetica lacks the ₹ glyph.
 */
export async function generateInvoicePdf(invoice: GstInvoice, seller: SellerProfile): Promise<Blob> {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 40;
  const pageWidth = 595.28;
  const contentWidth = pageWidth - margin * 2;
  let y = 800;

  const dark = rgb(0.08, 0.1, 0.16);
  const muted = rgb(0.38, 0.42, 0.5);
  const accent = rgb(0.31, 0.27, 0.9);
  const lightBg = rgb(0.95, 0.96, 0.99);
  const lineCol = rgb(0.84, 0.86, 0.92);

  // Header Banner
  page.drawRectangle({ x: 0, y: 760, width: pageWidth, height: 82, color: dark });
  page.drawText(invoice.type === 'sale' ? 'TAX INVOICE' : 'PURCHASE RECORD', {
    x: margin,
    y: 798,
    size: 18,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(seller.businessName || 'ImpToolKit GST Billing', {
    x: margin,
    y: 778,
    size: 10,
    font,
    color: rgb(0.82, 0.85, 0.94),
  });

  page.drawText(`Invoice #: ${invoice.invoiceNumber}`, {
    x: pageWidth - margin - 170,
    y: 800,
    size: 10,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(`Date: ${invoice.date}`, {
    x: pageWidth - margin - 170,
    y: 784,
    size: 9,
    font,
    color: rgb(0.82, 0.85, 0.94),
  });
  page.drawText(`Status: ${invoice.paymentStatus.toUpperCase()}`, {
    x: pageWidth - margin - 170,
    y: 770,
    size: 9,
    font: bold,
    color: invoice.paymentStatus === 'Paid' ? rgb(0.3, 0.86, 0.6) : rgb(0.98, 0.75, 0.2),
  });

  y = 730;

  // Seller & Buyer boxes
  page.drawText('FROM (SUPPLIER)', { x: margin, y, size: 8, font: bold, color: accent });
  page.drawText('BILL TO (RECIPIENT)', { x: margin + 275, y, size: 8, font: bold, color: accent });
  y -= 14;

  const sellerLines = [
    seller.businessName || '—',
    seller.gstin ? `GSTIN: ${seller.gstin}` : 'GSTIN: Unregistered',
    seller.address || '',
    seller.state ? `State: ${seller.state}` : '',
    [seller.phone, seller.email].filter(Boolean).join(' | '),
  ].filter(Boolean);

  const buyerLines = [
    invoice.partyName || '—',
    invoice.partyGstin ? `GSTIN: ${invoice.partyGstin}` : 'GSTIN: Unregistered',
    invoice.partyAddress || '',
    invoice.partyState ? `State: ${invoice.partyState}` : '',
    `Supply: ${invoice.supplyType === 'intra' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}`,
  ].filter(Boolean);

  const boxRows = Math.max(sellerLines.length, buyerLines.length);
  for (let i = 0; i < boxRows; i++) {
    if (sellerLines[i]) {
      page.drawText(sellerLines[i].slice(0, 48), { x: margin, y, size: 9, font: i === 0 ? bold : font, color: dark });
    }
    if (buyerLines[i]) {
      page.drawText(buyerLines[i].slice(0, 48), { x: margin + 275, y, size: 9, font: i === 0 ? bold : font, color: dark });
    }
    y -= 13;
  }

  y -= 14;

  // Table header
  const drawTableHeader = () => {
    page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 22, color: lightBg });
    page.drawText('Item / Service', { x: margin + 6, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('HSN/SAC', { x: margin + 170, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('Qty', { x: margin + 230, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('Rate', { x: margin + 265, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('Taxable', { x: margin + 325, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('GST%', { x: margin + 390, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('GST Amt', { x: margin + 425, y: y + 4, size: 8, font: bold, color: dark });
    page.drawText('Total', { x: margin + 472, y: y + 4, size: 8, font: bold, color: dark });
    y -= 20;
  };

  drawTableHeader();

  for (const line of invoice.totals.lines) {
    if (y < 140) {
      page = doc.addPage([595.28, 841.89]);
      y = 780;
      drawTableHeader();
    }
    page.drawText((line.name || 'Item').slice(0, 28), { x: margin + 6, y, size: 8.5, font, color: dark });
    page.drawText((line.hsnSac || '-').slice(0, 10), { x: margin + 170, y, size: 8.5, font, color: muted });
    page.drawText(String(line.quantity), { x: margin + 230, y, size: 8.5, font, color: dark });
    page.drawText(line.unitPrice.toFixed(2), { x: margin + 265, y, size: 8.5, font, color: dark });
    page.drawText(line.taxableAmount.toFixed(2), { x: margin + 325, y, size: 8.5, font, color: dark });
    page.drawText(`${line.gstRate}%`, { x: margin + 390, y, size: 8.5, font, color: muted });
    page.drawText(line.totalGst.toFixed(2), { x: margin + 425, y, size: 8.5, font, color: dark });
    page.drawText(line.lineTotal.toFixed(2), { x: margin + 472, y, size: 8.5, font: bold, color: dark });
    y -= 7;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 0.5, color: lineCol });
    y -= 13;
  }

  y -= 12;

  // Totals panel on right
  const summaryX = margin + 300;
  const valX = margin + 435;
  const rows: Array<[string, string, boolean?]> = [
    ['Subtotal', money(invoice.totals.subtotal)],
    ['Discount', `- ${money(invoice.totals.totalDiscount)}`],
    ['Taxable Value', money(invoice.totals.totalTaxable)],
  ];
  if (invoice.supplyType === 'intra') {
    rows.push(['CGST', money(invoice.totals.totalCgst)]);
    rows.push(['SGST', money(invoice.totals.totalSgst)]);
  } else {
    rows.push(['IGST', money(invoice.totals.totalIgst)]);
  }
  if (invoice.totals.extraCharges > 0) {
    rows.push(['Additional Charges', money(invoice.totals.extraCharges)]);
  }
  rows.push(['Grand Total', money(invoice.totals.grandTotal), true]);

  for (const [label, value, strong] of rows) {
    if (strong) {
      page.drawRectangle({ x: summaryX - 8, y: y - 6, width: contentWidth - 292, height: 22, color: accent });
      page.drawText(label, { x: summaryX, y: y + 1, size: 10, font: bold, color: rgb(1, 1, 1) });
      page.drawText(value, { x: valX - 18, y: y + 1, size: 10, font: bold, color: rgb(1, 1, 1) });
      y -= 26;
    } else {
      page.drawText(label, { x: summaryX, y, size: 9, font, color: muted });
      page.drawText(value, { x: valX - 18, y, size: 9, font: bold, color: dark });
      y -= 15;
    }
  }

  if (invoice.notes) {
    y = Math.min(y, 180);
    page.drawText('NOTES', { x: margin, y, size: 8, font: bold, color: accent });
    y -= 12;
    page.drawText(invoice.notes.slice(0, 120), { x: margin, y, size: 8.5, font, color: muted });
  }

  // Footer disclaimer
  page.drawLine({ start: { x: margin, y: 52 }, end: { x: pageWidth - margin, y: 52 }, thickness: 0.5, color: lineCol });
  page.drawText('Generated locally by ImpToolKit Mini GST Billing Utility. Not connected to the GST portal or return-filing API.', {
    x: margin,
    y: 38,
    size: 7.5,
    font,
    color: muted,
  });

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
