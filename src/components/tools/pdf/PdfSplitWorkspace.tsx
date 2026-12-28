import { useState } from 'react';
import { Archive, Download, Scissors, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { splitPdfByGroups, readPdfMetadata } from '@/lib/pdf/mutate';
import { downloadAsZip, formatBytes, parsePageRange, triggerDownload } from '@/lib/format';

export function PdfSplitWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<'every' | 'single' | 'ranges'>('single');
  const [everyN, setEveryN] = useState(2);
  const [rangesText, setRangesText] = useState('1-2, 3-4');
  const [busy, setBusy] = useState(false);
  const [parts, setParts] = useState<Array<{ label: string; blob: Blob }>>([]);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setParts([]);
    try {
      const m = await readPdfMetadata(f);
      setPageCount(m.pageCount);
      setRangesText(`1-${Math.max(1, Math.floor(m.pageCount / 2))}, ${Math.min(m.pageCount, Math.floor(m.pageCount / 2) + 1)}-${m.pageCount}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSplit = async () => {
    if (!file || !pageCount) return;
    setBusy(true);
    try {
      let groups: number[][] = [];
      if (mode === 'single') {
        groups = Array.from({ length: pageCount }, (_, i) => [i + 1]);
      } else if (mode === 'every') {
        const n = Math.max(1, everyN);
        for (let p = 1; p <= pageCount; p += n) {
          const grp: number[] = [];
          for (let j = p; j < p + n && j <= pageCount; j++) grp.push(j);
          groups.push(grp);
        }
      } else {
        const chunks = rangesText.split(',').map((s) => s.trim()).filter(Boolean);
        groups = chunks.map((c) => parsePageRange(c, pageCount)).filter((g) => g.length > 0);
      }
      if (!groups.length) throw new Error('No valid page ranges defined.');
      const res = await splitPdfByGroups(file, groups);
      setParts(res);
      toast.success(`Split into ${res.length} PDF files.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title="Drop a PDF to split" compact={Boolean(file)} />

      {file && pageCount > 0 && (
        <div className="panel-card p-4 space-y-4 text-xs">
          <p className="font-mono" style={{ color: 'var(--text-muted)' }}>
            {file.name} · <strong>{pageCount}</strong> page{pageCount === 1 ? '' : 's'} · {formatBytes(file.size)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setMode('single')} className={mode === 'single' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Every Page Individually</button>
            <button onClick={() => setMode('every')} className={mode === 'every' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Every N Pages</button>
            <button onClick={() => setMode('ranges')} className={mode === 'ranges' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Custom Ranges</button>
          </div>
          {mode === 'every' && (
            <label className="block max-w-xs space-y-1">
              <span>Pages per output PDF</span>
              <input type="number" min={1} max={pageCount} value={everyN} onChange={(e) => setEveryN(Number(e.target.value))} className="input-field font-mono" />
            </label>
          )}
          {mode === 'ranges' && (
            <label className="block max-w-md space-y-1">
              <span>Comma-separated ranges (e.g. <code>1-3, 4-6, 7</code>)</span>
              <input value={rangesText} onChange={(e) => setRangesText(e.target.value)} className="input-field font-mono" />
            </label>
          )}
          <div className="flex justify-end">
            <button onClick={handleSplit} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
              Split PDF
            </button>
          </div>
        </div>
      )}

      {parts.length > 0 && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{parts.length} Split PDFs</p>
            <button onClick={() => downloadAsZip(parts.map((p) => ({ blob: p.blob, filename: `${p.label}.pdf` })), 'split-pdfs.zip')} className="btn-primary !py-1.5 text-xs">
              <Archive className="h-3.5 w-3.5" /> Download All (ZIP)
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {parts.map((p) => (
              <div key={p.label} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs" style={{ borderColor: 'var(--border)' }}>
                <span className="font-mono truncate">{p.label}.pdf ({formatBytes(p.blob.size)})</span>
                <button onClick={() => triggerDownload(p.blob, `${p.label}.pdf`)} className="text-indigo-400 hover:underline shrink-0 ml-2 cursor-pointer flex items-center gap-1">
                  <Download className="h-3 w-3" /> Save
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
