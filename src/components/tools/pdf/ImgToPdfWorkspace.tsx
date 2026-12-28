import { useState } from 'react';
import { ArrowLeft, ArrowRight, Trash2, FilePlus2, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { imagesToPdf } from '@/lib/pdf/convert';
import { formatBytes, triggerDownload } from '@/lib/format';

export function ImgToPdfWorkspace() {
  const [items, setItems] = useState<Array<{ id: string; file: File; url: string }>>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [marginPt, setMarginPt] = useState(24);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const toast = useToast();

  const move = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const t = idx + dir;
      if (t < 0 || t >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[t]] = [copy[t], copy[idx]];
      return copy;
    });
  };

  const remove = (id: string) => {
    setItems((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) URL.revokeObjectURL(found.url);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleBuild = async () => {
    if (!items.length) return;
    setBusy(true);
    setProgress(5);
    try {
      const blob = await imagesToPdf(items.map((i) => i.file), { pageSize, orientation, marginPt }, setProgress);
      triggerDownload(blob, 'images.pdf');
      toast.success(`Created ${items.length}-page PDF (${formatBytes(blob.size)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone
        accept="image/jpeg,image/png,image/webp,image/bmp"
        multiple
        onFiles={(fs) => setItems((prev) => [...prev, ...fs.map((file) => ({ id: `${Date.now()}_${Math.random()}`, file, url: URL.createObjectURL(file) }))])}
        title="Drop JPG, PNG, or WebP images to compile into a PDF"
      />

      {items.length > 0 && (
        <div className="panel-card p-4 space-y-4 text-xs">
          <div className="flex flex-wrap gap-2.5">
            {items.map((it, idx) => (
              <div key={it.id} className="relative group w-24 h-28 rounded-xl border p-1.5 flex flex-col items-center" style={{ borderColor: 'var(--border)' }}>
                <img src={it.url} alt="" className="w-full h-20 object-contain checkerboard rounded" />
                <span className="text-[10px] font-mono mt-1">#{idx + 1}</span>
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 rounded-xl flex items-center justify-center gap-1">
                  <button onClick={() => move(idx, -1)} className="text-white p-1 cursor-pointer"><ArrowLeft className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(idx, 1)} className="text-white p-1 cursor-pointer"><ArrowRight className="h-3.5 w-3.5" /></button>
                  <button onClick={() => remove(it.id)} className="text-red-400 p-1 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span>Page Size</span>
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter' | 'fit')} className="input-field">
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">US Letter</option>
                <option value="fit">Fit to Image Size</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Orientation</span>
              <select value={orientation} disabled={pageSize === 'fit'} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="input-field">
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Margin: <strong>{marginPt} pt</strong></span>
              <input type="range" min={0} max={72} value={marginPt} onChange={(e) => setMarginPt(Number(e.target.value))} className="w-full range-slider" />
            </label>
          </div>

          {busy && <ProgressBar value={progress} label="Compiling PDF…" />}

          <div className="flex justify-end gap-2">
            <button onClick={() => { items.forEach((i) => URL.revokeObjectURL(i.url)); setItems([]); }} className="btn-secondary">Clear</button>
            <button onClick={handleBuild} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
              Create PDF ({items.length} images)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
