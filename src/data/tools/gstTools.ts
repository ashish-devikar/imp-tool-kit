import type { ToolDefinition } from '@/types/tool';

export const GST_TOOLS: ToolDefinition[] = [
  {
    slug: 'gst-calculator',
    name: 'GST Calculator (India)',
    category: 'gst',
    shortDescription: 'Calculate inclusive or exclusive Indian GST with CGST, SGST, IGST split, discounts, custom rates, and CSV/TXT reports.',
    icon: 'ReceiptIndianRupee',
    popular: true,
    badge: 'New',
    keywords: ['gst', 'india gst', 'cgst', 'sgst', 'igst', 'reverse gst', 'tax calculator', 'inclusive', 'exclusive'],
    outputFormats: 'TXT, CSV',
    engine: 'Local GST Math Engine',
    howTo: [
      'Choose Add GST (Exclusive) or Remove GST (Inclusive / Reverse GST).',
      'Enter the base or gross amount and select Intra-State (CGST+SGST) or Inter-State (IGST).',
      'Pick a slab (0%, 0.25%, 3%, 5%, 12%, 18%, 28%) or enter a custom rate and optional discount.',
      'Copy or download the itemized GST breakdown as TXT or CSV.',
    ],
    limitations: 'Utility estimate only. Confirm applicable HSN/SAC rates and place-of-supply rules with a Chartered Accountant.',
    faqs: [
      { q: 'How is reverse (inclusive) GST calculated?', a: 'Taxable amount = Gross Amount x 100 / (100 + GST Rate). Total GST = Gross Amount - Taxable Amount.' },
      { q: 'When do I use CGST + SGST vs IGST?', a: 'Intra-state supplies split GST equally into CGST and SGST. Inter-state supplies charge IGST.' },
    ],
    related: ['gst-billing-software', 'income-tax-estimator', 'percentage-calculator'],
    componentKey: 'gst-calculator',
  },
  {
    slug: 'gst-billing-software',
    name: 'GST Billing & Management',
    category: 'gst',
    shortDescription: 'Mini local GST billing system with customers, HSN/SAC products, invoices, PDF generation, reports, and CSV/Excel export.',
    icon: 'FileSpreadsheet',
    popular: true,
    badge: 'Pro',
    keywords: ['gst billing', 'gst invoice', 'invoice generator', 'hsn', 'sac', 'gstin', 'pdf invoice', 'sales report', 'excel export'],
    outputFormats: 'PDF, CSV, XLSX, JSON',
    engine: 'IndexedDB + @cantoo/pdf-lib + SheetJS',
    howTo: [
      'Configure your business profile and GSTIN in Business & Data.',
      'Save reusable customers and products with HSN/SAC codes and GST rates.',
      'Create sales invoices or purchase records with automatic CGST/SGST/IGST math.',
      'Track payment status, export PDF invoices, or download monthly/yearly CSV and Excel reports.',
    ],
    limitations: 'Local browser billing utility only. It is not integrated with the GST portal, e-invoicing IRP, or automated GST return filing.',
    faqs: [
      { q: 'Where are my invoices and customer records stored?', a: 'Strictly in your browser IndexedDB storage on this device. Nothing is uploaded to any cloud server.' },
      { q: 'Can I back up or delete my GST data?', a: 'Yes. Open Business & Data to export a full JSON backup or permanently clear all local records.' },
    ],
    related: ['gst-calculator', 'xlsx-to-csv', 'merge-pdf'],
    componentKey: 'gst-billing',
  },
];
