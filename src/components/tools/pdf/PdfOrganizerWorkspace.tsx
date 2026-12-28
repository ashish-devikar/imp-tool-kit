import { useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCw, Copy, Trash2, FilePlus, Download, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { renderPdfThumbnails } from '@/lib/pdf/core';
import { organizePdfPages } from '@/lib/pdf/mutate';
import { replaceExtension, triggerDownload } from '@/lib/format';

interface OrgCard {
  id: string;
  sourceIndex: number; // -1 for blank page
  label: string;
  dataUrl?: string;
  rotation: number;
}

export function PdfOrganizerWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [cards, setCards] = useState<OrgCard[]>([]);
  const [originalCards, setOriginalCards] = useState<OrgCard[]>([]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setLoading(true);
    try {
      const res = await renderPdfThumbnails(f, 150);
      const list: OrgCard[] = res.thumbnails.map((t, i) => ({
        id: `orig_${i}`,
        sourceIndex: i,
        label: `Page ${t.page}`,
        dataUrl: t.dataUrl,
        rotation: 0,
      }));
      setCards(list);
      setOriginalCards(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    setCards((prev) => {
      const t = idx + dir;
      if (t < 0 || t >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[t]] = [copy[t], copy[idx]];
      return copy;
    });
  };

  const handleExport = async () => {
    if (!file || !cards.length) return;
    try {
      const blob = await organizePdfPages(
        file,
        cards.map((c) => ({ sourceIndex: c.sourceIndex, rotation: c.rotation }))
      );
      triggerDownload(blob, replaceExtension(file.name, 'pdf', '-organized'));
      toast.success(`Exported ${cards.length}-page organized PDF.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title="Drop a PDF to reorder, rotate, duplicate & organize pages" compact={Boolean(file)} />

      {loading && (
        <div className="panel-card p-8 flex items-center justify-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" /> Rendering thumbnails…
        </div>
      )}

      {cards.length > 0 && (
        <>
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono">{cards.length} page(s)</span>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setCards((p) => [...p, { id: `blank_${Date.now()}`, sourceIndex: -1, label: 'Blank', rotation: 0 }])} className="btn-secondary !py-1.5 text-xs">
                <FilePlus className="h-3.5 w-3.5" /> Add Blank Page
              </button>
              <button onClick={() => setCards((p) => [...p].reverse())} className="btn-secondary !py-1.5 text-xs">Reverse Order</button>
              <button onClick={() => setCards(originalCards)} className="btn-secondary !py-1.5 text-xs">Reset</button>
              <button onClick={handleExport} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Export PDF</button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {cards.map((c, idx) => (
              <div key={c.id} className="panel-card p-2 space-y-2 text-center">
                <div className="h-32 flex items-center justify-center bg-white rounded-lg overflow-hidden border">
                  {c.dataUrl ? (
                    <img src={c.dataUrl} alt={c.label} className="max-h-full max-w-full transition-transform" style={{ transform: `rotate(${c.rotation}deg)` }} />
                  ) : (
                    <span className="text-xs text-slate-400">Blank Page</span>
                  )}
                </div>
                <p className="text-[11px] font-mono">#{idx + 1} · {c.label}{c.rotation ? ` (${c.rotation}°)` : ''}</p>
                <div className="flex items-center justify-center gap-1">
                  <button onClick={() => move(idx, -1)} className="btn-secondary !p-1" title="Move left"><ArrowLeft className="h-3 w-3" /></button>
                  <button onClick={() => move(idx, 1)} className="btn-secondary !p-1" title="Move right"><ArrowRight className="h-3 w-3" /></button>
                  <button onClick={() => setCards((p) => p.map((x, i) => (i === idx ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))} className="btn-secondary !p-1" title="Rotate 90°"><RotateCw className="h-3 w-3" /></button>
                  <button onClick={() => setCards((p) => [...p.slice(0, idx + 1), { ...c, id: `dup_${Date.now()}_${Math.random()}` }, ...p.slice(idx + 1)])} className="btn-secondary !p-1" title="Duplicate"><Copy className="h-3 w-3" /></button>
                  <button onClick={() => setCards((p) => p.filter((_, i) => i !== idx))} className="btn-secondary !p-1 text-red-500" title="Delete"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
