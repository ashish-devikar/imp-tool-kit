import { useState } from 'react';
import { Download, Loader2, Check } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { renderPdfThumbnails } from '@/lib/pdf/core';
import { deletePdfPages, extractPdfPages } from '@/lib/pdf/mutate';
import { parsePageRange, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfPagesWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'extract' | 'delete') || 'extract';
  const [file, setFile] = useState<File | null>(null);
  const [thumbs, setThumbs] = useState<Array<{ page: number; dataUrl: string }>>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setLoading(true);
    setSelected(new Set());
    try {
      const res = await renderPdfThumbnails(f, 160);
      setThumbs(res.thumbnails);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const toggle = (p: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const applyRange = () => {
    const pages = parsePageRange(rangeInput, thumbs.length);
    setSelected(new Set(pages));
  };

  const handleExport = async () => {
    if (!file || selected.size === 0) {
      toast.error('Select at least one page.');
      return;
    }
    try {
      const list = Array.from(selected).sort((a, b) => a - b);
      const blob = mode === 'extract' ? await extractPdfPages(file, list) : await deletePdfPages(file, list);
      triggerDownload(blob, replaceExtension(file.name, 'pdf', mode === 'extract' ? '-extracted' : '-cleaned'));
      toast.success(`Saved updated PDF.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title={`Drop a PDF to ${mode === 'extract' ? 'extract' : 'delete'} pages`} compact={Boolean(file)} />

      {loading && (
        <div className="panel-card p-8 flex items-center justify-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" /> Rendering page thumbnails locally…
        </div>
      )}

      {thumbs.length > 0 && (
        <div className="space-y-4">
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <input value={rangeInput} onChange={(e) => setRangeInput(e.target.value)} placeholder="e.g. 1, 3-5" className="input-field !w-36 font-mono" />
              <button onClick={applyRange} className="btn-secondary !py-1.5 text-xs">Apply Range</button>
              <button onClick={() => setSelected(new Set(thumbs.map((t) => t.page)))} className="btn-secondary !py-1.5 text-xs">All</button>
              <button onClick={() => setSelected(new Set())} className="btn-secondary !py-1.5 text-xs">None</button>
            </div>
            <button onClick={handleExport} disabled={selected.size === 0} className="btn-primary text-xs">
              <Download className="h-4 w-4" />
              {mode === 'extract' ? `Extract ${selected.size} Page(s)` : `Delete ${selected.size} Page(s) & Save`}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {thumbs.map((t) => {
              const isSel = selected.has(t.page);
              const accent = mode === 'delete' ? 'border-red-500 ring-2 ring-red-500/30' : 'border-indigo-500 ring-2 ring-indigo-500/30';
              return (
                <button
                  key={t.page}
                  onClick={() => toggle(t.page)}
                  className={`relative rounded-xl border p-2 transition-all cursor-pointer ${isSel ? accent : 'hover:border-indigo-500/40'}`}
                  style={{ backgroundColor: 'var(--surface)', borderColor: isSel ? undefined : 'var(--border)' }}
                >
                  <img src={t.dataUrl} alt={`Page ${t.page}`} className={`w-full rounded ${mode === 'delete' && isSel ? 'opacity-40' : ''}`} />
                  <p className="text-[11px] font-mono mt-1.5">Page {t.page}</p>
                  {isSel && (
                    <span className={`absolute top-1.5 right-1.5 h-5 w-5 rounded-full flex items-center justify-center text-white ${mode === 'delete' ? 'bg-red-500' : 'bg-indigo-600'}`}>
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
