import { useMemo, useState } from 'react';
import { Copy, Download, FileSpreadsheet, ReceiptIndianRupee } from 'lucide-react';
import {
  GST_RATES,
  calculateGst,
  formatINR,
  type GstDiscountMode,
  type GstMode,
  type GstSupplyType,
} from '@/lib/gst/gstMath';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

export function GstCalculatorWorkspace() {
  const { notify } = useToast();
  const [amount, setAmount] = useState('10000');
  const [rate, setRate] = useState<number>(18);
  const [customRate, setCustomRate] = useState('');
  const [mode, setMode] = useState<GstMode>('exclusive');
  const [supplyType, setSupplyType] = useState<GstSupplyType>('intra');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [discountMode, setDiscountMode] = useState<GstDiscountMode>('before');

  const activeRate = customRate.trim() !== '' ? Number(customRate) || 0 : rate;

  const result = useMemo(
    () =>
      calculateGst({
        amount: Number(amount) || 0,
        rate: activeRate,
        mode,
        supplyType,
        discountPercent: Number(discountPercent) || 0,
        discountMode,
      }),
    [amount, activeRate, mode, supplyType, discountPercent, discountMode]
  );

  function buildReportText() {
    return [
      'ImpToolKit — India GST Calculation Report',
      `Mode: ${result.mode === 'exclusive' ? 'GST Exclusive (Add GST)' : 'GST Inclusive (Remove GST / Reverse)'}`,
      `Transaction: ${result.supplyType === 'intra' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}`,
      `GST Rate: ${result.rate}%`,
      `Original Amount: ${formatINR(result.originalAmount)}`,
      `Discount: ${formatINR(result.discountAmount)}`,
      `Taxable Amount: ${formatINR(result.taxableAmount)}`,
      result.supplyType === 'intra'
        ? `CGST (${result.cgstRate}%): ${formatINR(result.cgstAmount)}\nSGST (${result.sgstRate}%): ${formatINR(result.sgstAmount)}`
        : `IGST (${result.igstRate}%): ${formatINR(result.igstAmount)}`,
      `Total GST: ${formatINR(result.totalGst)}`,
      `Final Invoice Amount: ${formatINR(result.finalAmount)}`,
      '',
      'Note: Estimate generated locally by ImpToolKit. Verify HSN/SAC slabs and place-of-supply rules before official filing.',
    ].join('\n');
  }

  function handleDownloadCsv() {
    const csv = [
      'Field,Value',
      `Mode,${result.mode}`,
      `Supply Type,${result.supplyType}`,
      `GST Rate (%),${result.rate}`,
      `Original Amount,${result.originalAmount.toFixed(2)}`,
      `Discount Amount,${result.discountAmount.toFixed(2)}`,
      `Taxable Amount,${result.taxableAmount.toFixed(2)}`,
      `CGST (${result.cgstRate}%),${result.cgstAmount.toFixed(2)}`,
      `SGST (${result.sgstRate}%),${result.sgstAmount.toFixed(2)}`,
      `IGST (${result.igstRate}%),${result.igstAmount.toFixed(2)}`,
      `Total GST,${result.totalGst.toFixed(2)}`,
      `Final Amount,${result.finalAmount.toFixed(2)}`,
    ].join('\n');
    downloadText(csv, `gst-calculation-${result.rate}pct.csv`, 'text/csv;charset=utf-8');
    notify('Downloaded GST CSV report', 'success');
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Controls */}
      <div className="lg:col-span-7 panel-card p-5 space-y-5">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }}>
          {([
            ['exclusive', 'Add GST (Exclusive)'],
            ['inclusive', 'Remove GST (Inclusive)'],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setMode(val)}
              className={`rounded-lg py-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                mode === val ? 'bg-indigo-600 text-white shadow-sm' : 'hover:bg-indigo-500/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {mode === 'exclusive' ? 'Base Amount (₹)' : 'Total Amount incl. GST (₹)'}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field font-mono text-base"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Transaction Type
            </label>
            <select
              value={supplyType}
              onChange={(e) => setSupplyType(e.target.value as GstSupplyType)}
              className="input-field"
            >
              <option value="intra">Intra-State (CGST + SGST)</option>
              <option value="inter">Inter-State (IGST)</option>
            </select>
          </div>
        </div>

        {/* Slab buttons + Custom */}
        <div className="space-y-2">
          <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            GST Rate Slab (%)
          </label>
          <div className="flex flex-wrap gap-2">
            {GST_RATES.map((r) => {
              const active = customRate === '' && rate === r;
              return (
                <button
                  key={r}
                  onClick={() => {
                    setRate(r);
                    setCustomRate('');
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold font-mono cursor-pointer transition-colors ${
                    active ? 'bg-indigo-600 text-white' : 'border hover:border-indigo-500/40'
                  }`}
                  style={active ? undefined : { backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  {r}%
                </button>
              );
            })}
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder="Custom %"
              className="input-field !w-28 font-mono text-xs"
            />
          </div>
        </div>

        {/* Discount */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Discount (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="input-field font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Apply Discount
            </label>
            <select
              value={discountMode}
              onChange={(e) => setDiscountMode(e.target.value as GstDiscountMode)}
              className="input-field"
            >
              <option value="before">Before GST</option>
              <option value="after">After GST</option>
            </select>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-soft)' }}>
          Disclaimer: Utility for quick Indian GST calculations and estimates. Always confirm applicable HSN/SAC tax rates, exemptions, and GST law requirements with a Chartered Accountant.
        </p>
      </div>

      {/* Breakdown panel */}
      <div className="lg:col-span-5 panel-card p-5 space-y-4">
        <div className="flex items-center gap-2 font-bold text-base">
          <ReceiptIndianRupee className="h-5 w-5 text-emerald-500" />
          GST Breakdown
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-indigo-600/15 to-cyan-500/10 border border-indigo-500/20">
          <p className="text-xs uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>
            Final Invoice Amount
          </p>
          <p className="text-3xl font-extrabold font-mono mt-1">{formatINR(result.finalAmount)}</p>
          <p className="text-xs mt-1 text-emerald-500 font-medium">
            Total GST ({result.rate}%): {formatINR(result.totalGst)}
          </p>
        </div>

        <div className="divide-y text-sm" style={{ borderColor: 'var(--border)' }}>
          {[
            ['Original Amount', formatINR(result.originalAmount)],
            ['Discount', `- ${formatINR(result.discountAmount)}`],
            ['Taxable Amount', formatINR(result.taxableAmount)],
            ...(result.supplyType === 'intra'
              ? [
                  [`CGST (${result.cgstRate}%)`, formatINR(result.cgstAmount)],
                  [`SGST (${result.sgstRate}%)`, formatINR(result.sgstAmount)],
                ]
              : [[`IGST (${result.igstRate}%)`, formatINR(result.igstAmount)]]),
            ['Total GST', formatINR(result.totalGst)],
          ].map(([label, val]) => (
            <div key={label} className="flex items-center justify-between py-2.5">
              <span style={{ color: 'var(--text-muted)' }}>{label}</span>
              <span className="font-mono font-semibold">{val}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
          <button
            onClick={async () => {
              const ok = await copyToClipboard(buildReportText());
              notify(ok ? 'Copied GST breakdown' : 'Copy failed', ok ? 'success' : 'error');
            }}
            className="btn-secondary text-xs"
          >
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
          <button
            onClick={() => {
              downloadText(buildReportText(), `gst-report-${result.rate}pct.txt`);
              notify('Downloaded TXT report', 'success');
            }}
            className="btn-secondary text-xs"
          >
            <Download className="h-3.5 w-3.5" /> TXT
          </button>
          <button onClick={handleDownloadCsv} className="btn-primary text-xs">
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>
    </div>
  );
}
