import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Package,
  Plus,
  Printer,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  GST_RATES,
  computeInvoiceTotals,
  formatINR,
  validateGstin,
  type GstSupplyType,
  type InvoiceLineItem,
} from '@/lib/gst/gstMath';
import {
  buildGstSummary,
  clearGstSnapshot,
  loadGstSnapshot,
  saveGstSnapshot,
  type GstCustomer,
  type GstDatabaseSnapshot,
  type GstInvoice,
  type GstProduct,
  type PaymentStatus,
  type RecordType,
} from '@/lib/gst/gstStorage';
import { generateInvoicePdf } from '@/lib/gst/invoicePdf';
import { downloadText, makeId, triggerDownload } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

type BillingTab = 'dashboard' | 'create' | 'invoices' | 'customers' | 'products' | 'settings';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu',
  'Telangana', 'Uttar Pradesh', 'West Bengal', 'Other',
];

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function GstBillingWorkspace() {
  const { notify } = useToast();
  const [tab, setTab] = useState<BillingTab>('dashboard');
  const [db, setDb] = useState<GstDatabaseSnapshot | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | RecordType>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | PaymentStatus>('all');

  // Invoice creator state
  const [recordType, setRecordType] = useState<RecordType>('sale');
  const [invDate, setInvDate] = useState(todayIso());
  const [partyName, setPartyName] = useState('');
  const [partyGstin, setPartyGstin] = useState('');
  const [partyAddress, setPartyAddress] = useState('');
  const [partyState, setPartyState] = useState('Maharashtra');
  const [supplyType, setSupplyType] = useState<GstSupplyType>('intra');
  const [extraCharges, setExtraCharges] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Unpaid');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    { id: makeId('item'), name: '', hsnSac: '', quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18 },
  ]);

  // Customer form
  const [custForm, setCustForm] = useState({ name: '', gstin: '', phone: '', email: '', address: '', state: 'Maharashtra' });
  // Product form
  const [prodForm, setProdForm] = useState({ name: '', hsnSac: '', unitPrice: '', gstRate: 18, unit: 'pcs' });

  useEffect(() => {
    loadGstSnapshot().then(setDb);
  }, []);

  async function persist(next: GstDatabaseSnapshot) {
    setDb(next);
    await saveGstSnapshot(next);
  }

  const draftTotals = useMemo(
    () => computeInvoiceTotals(lineItems, supplyType, Number(extraCharges) || 0),
    [lineItems, supplyType, extraCharges]
  );

  const salesSummary = useMemo(() => buildGstSummary(db?.invoices ?? [], 'sale'), [db]);
  const purchaseSummary = useMemo(() => buildGstSummary(db?.invoices ?? [], 'purchase'), [db]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (db?.invoices ?? [])
      .filter((i) => (filterType === 'all' ? true : i.type === filterType))
      .filter((i) => (filterStatus === 'all' ? true : i.paymentStatus === filterStatus))
      .filter((i) =>
        !q
          ? true
          : `${i.invoiceNumber} ${i.partyName} ${i.partyGstin} ${i.date}`.toLowerCase().includes(q)
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [db, search, filterType, filterStatus]);

  if (!db) {
    return <div className="panel-card p-8 text-center text-sm">Loading local GST workspace…</div>;
  }

  async function handleSaveInvoice() {
    if (!db) return;
    if (!partyName.trim()) {
      notify('Enter customer or supplier name', 'error');
      return;
    }
    const validLines = lineItems.filter((l) => l.name.trim() && l.quantity > 0);
    if (validLines.length === 0) {
      notify('Add at least one line item with name and quantity', 'error');
      return;
    }
    const gstinCheck = validateGstin(partyGstin);
    if (!gstinCheck.valid) {
      notify(gstinCheck.message, 'error');
      return;
    }
    const totals = computeInvoiceTotals(validLines, supplyType, Number(extraCharges) || 0);
    const num = `${db.seller.invoicePrefix || 'INV'}-${String(db.nextSeq).padStart(4, '0')}`;
    const invoice: GstInvoice = {
      id: makeId('inv'),
      type: recordType,
      invoiceNumber: num,
      date: invDate,
      partyName: partyName.trim(),
      partyGstin: partyGstin.trim().toUpperCase(),
      partyAddress: partyAddress.trim(),
      partyState,
      supplyType,
      items: validLines,
      extraCharges: Number(extraCharges) || 0,
      totals,
      paymentStatus,
      notes: notes.trim(),
      createdAt: Date.now(),
    };
    await persist({
      ...db,
      invoices: [invoice, ...db.invoices],
      nextSeq: db.nextSeq + 1,
    });
    notify(`Saved ${recordType === 'sale' ? 'Invoice' : 'Purchase'} ${num}`, 'success');
    setPartyName('');
    setPartyGstin('');
    setPartyAddress('');
    setNotes('');
    setExtraCharges('0');
    setLineItems([{ id: makeId('item'), name: '', hsnSac: '', quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18 }]);
    setTab('invoices');
  }

  async function handleDownloadPdf(inv: GstInvoice) {
    if (!db) return;
    try {
      const blob = await generateInvoicePdf(inv, db.seller);
      triggerDownload(blob, `${inv.invoiceNumber}.pdf`);
      notify(`Downloaded ${inv.invoiceNumber}.pdf`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PDF export failed', 'error');
    }
  }

  function handleExportCsvOrXlsx(format: 'csv' | 'xlsx') {
    if (!db || db.invoices.length === 0) {
      notify('No invoices to export yet', 'info');
      return;
    }
    const rows = db.invoices.map((i) => ({
      Type: i.type,
      InvoiceNo: i.invoiceNumber,
      Date: i.date,
      Party: i.partyName,
      GSTIN: i.partyGstin,
      Supply: i.supplyType === 'intra' ? 'Intra-State' : 'Inter-State',
      Taxable: i.totals.totalTaxable,
      CGST: i.totals.totalCgst,
      SGST: i.totals.totalSgst,
      IGST: i.totals.totalIgst,
      TotalGST: i.totals.totalGst,
      ExtraCharges: i.totals.extraCharges,
      GrandTotal: i.totals.grandTotal,
      Status: i.paymentStatus,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'GST Records');
    if (format === 'xlsx') {
      XLSX.writeFile(wb, 'imptoolkit-gst-records.xlsx');
    } else {
      const csv = XLSX.utils.sheet_to_csv(ws);
      downloadText(csv, 'imptoolkit-gst-records.csv', 'text/csv;charset=utf-8');
    }
    notify(`Exported ${rows.length} records as ${format.toUpperCase()}`, 'success');
  }

  const tabs: Array<{ id: BillingTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Summary', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'create', label: 'New Invoice', icon: <FilePlus2 className="h-3.5 w-3.5" /> },
    { id: 'invoices', label: `Records (${db.invoices.length})`, icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'customers', label: `Customers (${db.customers.length})`, icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'products', label: `Products (${db.products.length})`, icon: <Package className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Business & Data', icon: <Settings className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Honest Disclaimer Banner */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300 flex gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Mini Local GST Billing Utility:</strong> All invoices, customers, and products stay in your browser&apos;s local IndexedDB storage (zero cloud upload). This is not connected to the official GST portal, e-invoicing IRP, or automated GST return filing. Export backups regularly.
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              tab === t.id ? 'bg-indigo-600 text-white' : 'btn-secondary !py-2 !px-3.5'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Total Sales', value: formatINR(salesSummary.grandTotal), sub: `${salesSummary.count} invoices` },
              { label: 'Output GST', value: formatINR(salesSummary.totalGst), sub: `CGST ${formatINR(salesSummary.cgst)} · SGST ${formatINR(salesSummary.sgst)}` },
              { label: 'Total Purchases', value: formatINR(purchaseSummary.grandTotal), sub: `Input GST ${formatINR(purchaseSummary.totalGst)}` },
              { label: 'Pending Receivables', value: formatINR(salesSummary.pending), sub: `Paid ${formatINR(salesSummary.paid)}` },
            ].map((card) => (
              <div key={card.label} className="panel-card p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>{card.label}</p>
                <p className="text-xl font-extrabold font-mono">{card.value}</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm">Monthly Sales Summary</h3>
                <div className="flex gap-1.5">
                  <button onClick={() => handleExportCsvOrXlsx('csv')} className="btn-secondary !py-1 !px-2.5 text-xs">CSV</button>
                  <button onClick={() => handleExportCsvOrXlsx('xlsx')} className="btn-primary !py-1 !px-2.5 text-xs">
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                  </button>
                </div>
              </div>
              {Object.keys(salesSummary.byMonth).length === 0 ? (
                <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>Create your first invoice to populate monthly GST reports.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left" style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
                        <th className="py-2">Month</th><th className="py-2">Count</th><th className="py-2">Taxable</th><th className="py-2">GST</th><th className="py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(salesSummary.byMonth).sort().reverse().map(([m, s]) => (
                        <tr key={m} className="border-b" style={{ borderColor: 'var(--border)' }}>
                          <td className="py-2 font-mono">{m}</td>
                          <td className="py-2">{s.count}</td>
                          <td className="py-2 font-mono">{formatINR(s.taxable)}</td>
                          <td className="py-2 font-mono">{formatINR(s.gst)}</td>
                          <td className="py-2 font-mono font-semibold">{formatINR(s.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="panel-card p-5 space-y-3">
              <h3 className="font-bold text-sm">Yearly Sales Summary</h3>
              {Object.keys(salesSummary.byYear).length === 0 ? (
                <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>No yearly data yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left" style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
                      <th className="py-2">Year</th><th className="py-2">Invoices</th><th className="py-2">GST</th><th className="py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(salesSummary.byYear).sort().reverse().map(([y, s]) => (
                      <tr key={y} className="border-b" style={{ borderColor: 'var(--border)' }}>
                        <td className="py-2 font-mono font-semibold">{y}</td>
                        <td className="py-2">{s.count}</td>
                        <td className="py-2 font-mono">{formatINR(s.gst)}</td>
                        <td className="py-2 font-mono font-semibold">{formatINR(s.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE INVOICE */}
      {tab === 'create' && (
        <div className="panel-card p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={recordType} onChange={(e) => setRecordType(e.target.value as RecordType)} className="input-field">
              <option value="sale">Sales Invoice (Tax Invoice)</option>
              <option value="purchase">Purchase Record</option>
            </select>
            <input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} className="input-field" />
            <select value={supplyType} onChange={(e) => setSupplyType(e.target.value as GstSupplyType)} className="input-field">
              <option value="intra">Intra-State (CGST + SGST)</option>
              <option value="inter">Inter-State (IGST)</option>
            </select>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)} className="input-field">
              <option value="Unpaid">Unpaid</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
            </select>
          </div>

          {db.customers.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                const c = db.customers.find((x) => x.id === e.target.value);
                if (c) {
                  setPartyName(c.name);
                  setPartyGstin(c.gstin);
                  setPartyAddress(c.address);
                  setPartyState(c.state);
                  if (c.state && db.seller.state) {
                    setSupplyType(c.state === db.seller.state ? 'intra' : 'inter');
                  }
                }
              }}
              className="input-field !max-w-sm text-xs"
            >
              <option value="">Autofill from saved customer…</option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} {c.gstin ? `(${c.gstin})` : ''}</option>
              ))}
            </select>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input placeholder="Customer / Party Name *" value={partyName} onChange={(e) => setPartyName(e.target.value)} className="input-field" />
            <input placeholder="Party GSTIN (optional)" value={partyGstin} onChange={(e) => setPartyGstin(e.target.value.toUpperCase())} className="input-field font-mono uppercase" />
            <select value={partyState} onChange={(e) => setPartyState(e.target.value)} className="input-field">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input placeholder="Billing Address" value={partyAddress} onChange={(e) => setPartyAddress(e.target.value)} className="input-field" />
          </div>

          {/* Line items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Line Items</span>
              <button
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: makeId('item'), name: '', hsnSac: '', quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18 },
                  ])
                }
                className="btn-secondary !py-1 !px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>

            {lineItems.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}>
                <input
                  placeholder="Product / Service *"
                  value={item.name}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                  className="input-field col-span-2 sm:col-span-3 text-xs"
                />
                <input
                  placeholder="HSN/SAC"
                  value={item.hsnSac}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, hsnSac: e.target.value } : x)))}
                  className="input-field sm:col-span-2 font-mono text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) || 0 } : x)))}
                  className="input-field sm:col-span-1 font-mono text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Rate ₹"
                  value={item.unitPrice}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) || 0 } : x)))}
                  className="input-field sm:col-span-2 font-mono text-xs"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Disc %"
                  value={item.discountPercent}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, discountPercent: Number(e.target.value) || 0 } : x)))}
                  className="input-field sm:col-span-1 font-mono text-xs"
                />
                <select
                  value={item.gstRate}
                  onChange={(e) => setLineItems((p) => p.map((x, i) => (i === idx ? { ...x, gstRate: Number(e.target.value) } : x)))}
                  className="input-field sm:col-span-2 font-mono text-xs"
                >
                  {GST_RATES.map((r) => <option key={r} value={r}>{r}% GST</option>)}
                </select>
                <button
                  onClick={() => setLineItems((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : p))}
                  className="sm:col-span-1 p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer flex justify-center"
                  title="Remove line"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Additional Charges (Shipping / Packing ₹)</label>
                <input type="number" min="0" value={extraCharges} onChange={(e) => setExtraCharges(e.target.value)} className="input-field font-mono !max-w-xs" />
              </div>
              <textarea placeholder="Invoice notes / bank details (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field h-20 text-xs" />
            </div>

            <div className="rounded-xl p-4 space-y-2 text-sm border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Taxable Value</span><span className="font-mono">{formatINR(draftTotals.totalTaxable)}</span></div>
              {supplyType === 'intra' ? (
                <>
                  <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>CGST</span><span className="font-mono">{formatINR(draftTotals.totalCgst)}</span></div>
                  <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>SGST</span><span className="font-mono">{formatINR(draftTotals.totalSgst)}</span></div>
                </>
              ) : (
                <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>IGST</span><span className="font-mono">{formatINR(draftTotals.totalIgst)}</span></div>
              )}
              <div className="flex justify-between pt-2 border-t text-base font-extrabold" style={{ borderColor: 'var(--border)' }}>
                <span>Grand Total</span>
                <span className="font-mono text-indigo-400">{formatINR(draftTotals.grandTotal)}</span>
              </div>
              <button onClick={handleSaveInvoice} className="btn-primary w-full mt-2">
                <FilePlus2 className="h-4 w-4" /> Save {recordType === 'sale' ? 'Invoice' : 'Purchase Record'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVOICES LIST */}
      {tab === 'invoices' && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex flex-wrap gap-2 flex-1">
              <input placeholder="Search invoice #, party, GSTIN..." value={search} onChange={(e) => setSearch(e.target.value)} className="input-field !max-w-xs text-xs" />
              <select value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | RecordType)} className="input-field !w-36 text-xs">
                <option value="all">All Types</option>
                <option value="sale">Sales</option>
                <option value="purchase">Purchases</option>
              </select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as 'all' | PaymentStatus)} className="input-field !w-36 text-xs">
                <option value="all">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Unpaid">Unpaid</option>
                <option value="Partial">Partial</option>
              </select>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => handleExportCsvOrXlsx('csv')} className="btn-secondary !py-1.5 !px-3 text-xs">CSV</button>
              <button onClick={() => handleExportCsvOrXlsx('xlsx')} className="btn-secondary !py-1.5 !px-3 text-xs">Excel</button>
              <button onClick={() => window.print()} className="btn-secondary !py-1.5 !px-3 text-xs"><Printer className="h-3.5 w-3.5" /> Print</button>
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>No matching GST records.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
                    <th className="py-2 pr-3">Invoice #</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Party</th>
                    <th className="py-2 pr-3">GST</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
                      <td className="py-2.5 pr-3 font-mono font-semibold">{inv.invoiceNumber}</td>
                      <td className="py-2.5 pr-3 font-mono">{inv.date}</td>
                      <td className="py-2.5 pr-3 capitalize">{inv.type}</td>
                      <td className="py-2.5 pr-3">{inv.partyName}</td>
                      <td className="py-2.5 pr-3 font-mono">{formatINR(inv.totals.totalGst)}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold">{formatINR(inv.totals.grandTotal)}</td>
                      <td className="py-2.5 pr-3">
                        <select
                          value={inv.paymentStatus}
                          onChange={async (e) => {
                            const status = e.target.value as PaymentStatus;
                            await persist({
                              ...db,
                              invoices: db.invoices.map((x) => (x.id === inv.id ? { ...x, paymentStatus: status } : x)),
                            });
                          }}
                          className="rounded-md border px-2 py-0.5 text-[11px]"
                          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                        >
                          <option value="Paid">Paid</option>
                          <option value="Unpaid">Unpaid</option>
                          <option value="Partial">Partial</option>
                        </select>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button onClick={() => handleDownloadPdf(inv)} className="btn-secondary !py-1 !px-2 text-[11px] mr-1">
                          <Download className="h-3 w-3" /> PDF
                        </button>
                        <button
                          onClick={async () => {
                            await persist({ ...db, invoices: db.invoices.filter((x) => x.id !== inv.id) });
                            notify('Deleted record', 'info');
                          }}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CUSTOMERS */}
      {tab === 'customers' && (
        <div className="panel-card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input placeholder="Customer Name *" value={custForm.name} onChange={(e) => setCustForm({ ...custForm, name: e.target.value })} className="input-field text-xs" />
            <input placeholder="GSTIN" value={custForm.gstin} onChange={(e) => setCustForm({ ...custForm, gstin: e.target.value.toUpperCase() })} className="input-field font-mono text-xs uppercase" />
            <select value={custForm.state} onChange={(e) => setCustForm({ ...custForm, state: e.target.value })} className="input-field text-xs">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input placeholder="Phone" value={custForm.phone} onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })} className="input-field text-xs" />
            <input placeholder="Email" value={custForm.email} onChange={(e) => setCustForm({ ...custForm, email: e.target.value })} className="input-field text-xs" />
            <input placeholder="Address" value={custForm.address} onChange={(e) => setCustForm({ ...custForm, address: e.target.value })} className="input-field text-xs" />
          </div>
          <button
            onClick={async () => {
              if (!custForm.name.trim()) return notify('Enter customer name', 'error');
              const check = validateGstin(custForm.gstin);
              if (!check.valid) return notify(check.message, 'error');
              const nextCust: GstCustomer = { id: makeId('cust'), ...custForm, name: custForm.name.trim() };
              await persist({ ...db, customers: [nextCust, ...db.customers] });
              setCustForm({ name: '', gstin: '', phone: '', email: '', address: '', state: 'Maharashtra' });
              notify('Customer saved', 'success');
            }}
            className="btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Customer
          </button>

          <div className="divide-y text-xs" style={{ borderColor: 'var(--border)' }}>
            {db.customers.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p style={{ color: 'var(--text-muted)' }}>{c.gstin || 'Unregistered'} · {c.state} · {c.phone || c.email || '—'}</p>
                </div>
                <button
                  onClick={async () => persist({ ...db, customers: db.customers.filter((x) => x.id !== c.id) })}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === 'products' && (
        <div className="panel-card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input placeholder="Product / Service Name *" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="input-field text-xs sm:col-span-2" />
            <input placeholder="HSN / SAC" value={prodForm.hsnSac} onChange={(e) => setProdForm({ ...prodForm, hsnSac: e.target.value })} className="input-field font-mono text-xs" />
            <input type="number" placeholder="Price ₹" value={prodForm.unitPrice} onChange={(e) => setProdForm({ ...prodForm, unitPrice: e.target.value })} className="input-field font-mono text-xs" />
            <select value={prodForm.gstRate} onChange={(e) => setProdForm({ ...prodForm, gstRate: Number(e.target.value) })} className="input-field font-mono text-xs">
              {GST_RATES.map((r) => <option key={r} value={r}>{r}% GST</option>)}
            </select>
          </div>
          <button
            onClick={async () => {
              if (!prodForm.name.trim()) return notify('Enter product name', 'error');
              const p: GstProduct = {
                id: makeId('prod'),
                name: prodForm.name.trim(),
                hsnSac: prodForm.hsnSac.trim(),
                unitPrice: Number(prodForm.unitPrice) || 0,
                gstRate: prodForm.gstRate,
                unit: prodForm.unit,
              };
              await persist({ ...db, products: [p, ...db.products] });
              setProdForm({ name: '', hsnSac: '', unitPrice: '', gstRate: 18, unit: 'pcs' });
              notify('Product saved', 'success');
            }}
            className="btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product / Service
          </button>

          <div className="divide-y text-xs" style={{ borderColor: 'var(--border)' }}>
            {db.products.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p style={{ color: 'var(--text-muted)' }}>HSN/SAC: {p.hsnSac || '—'} · {formatINR(p.unitPrice)} · {p.gstRate}% GST</p>
                </div>
                <button
                  onClick={async () => persist({ ...db, products: db.products.filter((x) => x.id !== p.id) })}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS & DATA */}
      {tab === 'settings' && (
        <div className="panel-card p-5 space-y-4">
          <h3 className="font-bold text-sm">Seller Business Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Business Name" value={db.seller.businessName} onChange={(e) => persist({ ...db, seller: { ...db.seller, businessName: e.target.value } })} className="input-field text-xs" />
            <input placeholder="Seller GSTIN" value={db.seller.gstin} onChange={(e) => persist({ ...db, seller: { ...db.seller, gstin: e.target.value.toUpperCase() } })} className="input-field font-mono text-xs uppercase" />
            <input placeholder="Phone" value={db.seller.phone} onChange={(e) => persist({ ...db, seller: { ...db.seller, phone: e.target.value } })} className="input-field text-xs" />
            <input placeholder="Email" value={db.seller.email} onChange={(e) => persist({ ...db, seller: { ...db.seller, email: e.target.value } })} className="input-field text-xs" />
            <input placeholder="Invoice Prefix (e.g. INV)" value={db.seller.invoicePrefix} onChange={(e) => persist({ ...db, seller: { ...db.seller, invoicePrefix: e.target.value } })} className="input-field font-mono text-xs" />
            <select value={db.seller.state} onChange={(e) => persist({ ...db, seller: { ...db.seller, state: e.target.value } })} className="input-field text-xs">
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <textarea placeholder="Business Address" value={db.seller.address} onChange={(e) => persist({ ...db, seller: { ...db.seller, address: e.target.value } })} className="input-field text-xs sm:col-span-2 h-20" />
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              onClick={() => {
                downloadText(JSON.stringify(db, null, 2), 'imptoolkit-gst-backup.json', 'application/json');
                notify('Backup downloaded', 'success');
              }}
              className="btn-secondary text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </button>
            <button
              onClick={async () => {
                await clearGstSnapshot();
                setDb(await loadGstSnapshot());
                notify('Cleared all local GST billing data', 'info');
              }}
              className="btn-secondary text-xs !text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete All Local Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
