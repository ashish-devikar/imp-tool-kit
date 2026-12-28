import { useEffect, useState } from 'react';
import { Archive, Download, Loader2, Image } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { pdfToImages } from '@/lib/pdf/convert';
import { downloadAsZip, formatBytes, triggerDownload } from '@/lib/format';

export function PdfToImageWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const defaultFmt = (preset?.format as 'image/jpeg' | 'image/png') || 'image/jpeg';
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>(defaultFmt);
  const [scale, setScale] = useState(2);
  const [quality, setQuality] = useState(90);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pages, setPages] = useState<Array<{ page: number; blob: Blob; url: string; width: number; height: number }>>([]);
  const toast = useToast();

  useEffect(() => () => { pages.forEach((p) => URL.revokeObjectURL(p.url)); }, [pages]);

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    setProgress(5);
    pages.forEach((p) => URL.revokeObjectURL(p.url));
    setPages([]);
    try {
      const out = await pdfToImages(file, format, scale, quality / 100, setProgress);
      setPages(out.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) })));
      toast.success(`Rendered ${out.length} page(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const ext = format === 'image/png' ? 'png' : 'jpg';

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={(fs) => { setFile(fs[0] ?? null); setPages([]); }} title={`Drop a PDF to render as ${ext.toUpperCase()} images`} compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-4 flex flex-wrap items-end gap-4 text-xs">
          <label className="space-y-1">
            <span>Output Format</span>
            <select value={format} onChange={(e) => setFormat(e.target.value as 'image/jpeg' | 'image/png')} className="input-field !w-auto">
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG (Lossless)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Resolution Scale ({Math.round(scale * 72)} DPI)</span>
            <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className="input-field !w-auto">
              <option value={1}>1× (72 DPI — fast)</option>
              <option value={1.5}>1.5× (108 DPI)</option>
              <option value={2}>2× (144 DPI — crisp)</option>
              <option value={3}>3× (216 DPI — print)</option>
            </select>
          </label>
          {format === 'image/jpeg' && (
            <label className="space-y-1">
              <span>JPG Quality: {quality}%</span>
              <input type="range" min={40} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="range-slider w-28" />
            </label>
          )}
          <button onClick={handleConvert} disabled={busy} className="btn-primary ml-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
            Convert to {ext.toUpperCase()}
          </button>
        </div>
      )}

      {busy && <ProgressBar value={progress} label="Rendering PDF pages…" />}

      {pages.length > 0 && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{pages.length} Rendered Images</p>
            <button
              onClick={() => downloadAsZip(pages.map((p) => ({ blob: p.blob, filename: `page-${String(p.page).padStart(3, '0')}.${ext}` })), `pdf-to-${ext}.zip`)}
              className="btn-primary !py-1.5 text-xs"
            >
              <Archive className="h-3.5 w-3.5" /> Download ZIP
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {pages.map((p) => (
              <div key={p.page} className="rounded-xl border p-2 space-y-1.5" style={{ borderColor: 'var(--border)' }}>
                <img src={p.url} alt={`Page ${p.page}`} className="w-full rounded bg-white" />
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span>p.{p.page} · {formatBytes(p.blob.size)}</span>
                  <button onClick={() => triggerDownload(p.blob, `page-${p.page}.${ext}`)} className="text-indigo-400 hover:underline flex items-center gap-0.5 cursor-pointer">
                    <Download className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
