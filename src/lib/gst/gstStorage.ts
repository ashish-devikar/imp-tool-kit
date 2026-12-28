import type { GstSupplyType, InvoiceLineItem, InvoiceTotals } from './gstMath';

export interface SellerProfile {
  businessName: string;
  gstin: string;
  address: string;
  state: string;
  phone: string;
  email: string;
  invoicePrefix: string;
}

export interface GstCustomer {
  id: string;
  name: string;
  gstin: string;
  phone: string;
  email: string;
  address: string;
  state: string;
}

export interface GstProduct {
  id: string;
  name: string;
  hsnSac: string;
  unitPrice: number;
  gstRate: number;
  unit: string;
}

export type PaymentStatus = 'Paid' | 'Unpaid' | 'Partial';
export type RecordType = 'sale' | 'purchase';

export interface GstInvoice {
  id: string;
  type: RecordType;
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  dueDate?: string;
  customerId?: string;
  partyName: string;
  partyGstin: string;
  partyAddress: string;
  partyState: string;
  supplyType: GstSupplyType;
  items: InvoiceLineItem[];
  extraCharges: number;
  totals: InvoiceTotals;
  paymentStatus: PaymentStatus;
  notes: string;
  createdAt: number;
}

export interface GstDatabaseSnapshot {
  seller: SellerProfile;
  customers: GstCustomer[];
  products: GstProduct[];
  invoices: GstInvoice[];
  nextSeq: number;
}

const DEFAULT_SNAPSHOT: GstDatabaseSnapshot = {
  seller: {
    businessName: 'Your Business Name',
    gstin: '',
    address: '',
    state: 'Maharashtra',
    phone: '',
    email: '',
    invoicePrefix: 'INV',
  },
  customers: [],
  products: [],
  invoices: [],
  nextSeq: 1,
};

const DB_NAME = 'imptoolkit-gst-db';
const STORE_NAME = 'snapshot';
const KEY_NAME = 'main';
const FALLBACK_LS_KEY = 'imptoolkit:gst-backup';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadGstSnapshot(): Promise<GstDatabaseSnapshot> {
  if (typeof indexedDB === 'undefined') {
    try {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) return { ...DEFAULT_SNAPSHOT, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { ...DEFAULT_SNAPSHOT };
  }

  try {
    const db = await openDb();
    return await new Promise<GstDatabaseSnapshot>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(KEY_NAME);
      req.onsuccess = () => {
        db.close();
        if (req.result) {
          resolve({ ...DEFAULT_SNAPSHOT, ...req.result });
        } else {
          resolve({ ...DEFAULT_SNAPSHOT });
        }
      };
      req.onerror = () => {
        db.close();
        resolve({ ...DEFAULT_SNAPSHOT });
      };
    });
  } catch {
    return { ...DEFAULT_SNAPSHOT };
  }
}

export async function saveGstSnapshot(snapshot: GstDatabaseSnapshot): Promise<void> {
  try {
    localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota issues
  }
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, KEY_NAME);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // already backed up in localStorage if possible
  }
}

export async function clearGstSnapshot(): Promise<void> {
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // ignore
  }
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_NAME);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export function buildGstSummary(invoices: GstInvoice[], type: RecordType = 'sale') {
  const filtered = invoices.filter((i) => i.type === type);
  const taxable = filtered.reduce((s, i) => s + i.totals.totalTaxable, 0);
  const cgst = filtered.reduce((s, i) => s + i.totals.totalCgst, 0);
  const sgst = filtered.reduce((s, i) => s + i.totals.totalSgst, 0);
  const igst = filtered.reduce((s, i) => s + i.totals.totalIgst, 0);
  const totalGst = filtered.reduce((s, i) => s + i.totals.totalGst, 0);
  const grandTotal = filtered.reduce((s, i) => s + i.totals.grandTotal, 0);
  const paid = filtered.filter((i) => i.paymentStatus === 'Paid').reduce((s, i) => s + i.totals.grandTotal, 0);
  const pending = grandTotal - paid;

  const byMonth: Record<string, { count: number; taxable: number; gst: number; total: number }> = {};
  const byYear: Record<string, { count: number; taxable: number; gst: number; total: number }> = {};

  for (const inv of filtered) {
    const month = inv.date.slice(0, 7) || 'unknown';
    const year = inv.date.slice(0, 4) || 'unknown';
    byMonth[month] = byMonth[month] ?? { count: 0, taxable: 0, gst: 0, total: 0 };
    byMonth[month].count += 1;
    byMonth[month].taxable += inv.totals.totalTaxable;
    byMonth[month].gst += inv.totals.totalGst;
    byMonth[month].total += inv.totals.grandTotal;

    byYear[year] = byYear[year] ?? { count: 0, taxable: 0, gst: 0, total: 0 };
    byYear[year].count += 1;
    byYear[year].taxable += inv.totals.totalTaxable;
    byYear[year].gst += inv.totals.totalGst;
    byYear[year].total += inv.totals.grandTotal;
  }

  return {
    count: filtered.length,
    taxable,
    cgst,
    sgst,
    igst,
    totalGst,
    grandTotal,
    paid,
    pending,
    byMonth,
    byYear,
  };
}
