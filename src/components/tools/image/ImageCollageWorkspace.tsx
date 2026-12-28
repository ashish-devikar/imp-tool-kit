import { useEffect, useState } from 'react';
import { Download, ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { canvasToBlob, loadImageElement, type ImageOutputFormat } from '@/lib/image/engine';
import { triggerDownload } from '@/lib/format';

interface CollageItem {
  id: string;
  file: File;
  url: string;
}

export function ImageCollageWorkspace() {
  const [items, setItems] = useState<CollageItem[]>([]);
  const [cols, setCols] = useState(2);
  const [gap, setGap] = useState(16);
  const [padding, setPadding] = useState(20);
  const [radius, setRadius] = useState(12);
  const [bgColor, setBgColor] = useState('#111827');
  const [cellSize, setCellSize] = useState(500);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const toast = useToast();

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const addFiles = (files: File[]) => {
    const next = files.map((file) => ({ id: `${Date.now()}_${Math.random()}`, file, url: URL.createObjectURL(file) }));
    setItems((prev) => [...prev, ...next].slice(0, 12));
  };

  const move = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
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

  useEffect(() => {
    if (!items.length) {
      setPreviewUrl(null);
      setOutBlob(null);
      return;
    }
    let active = true;
    (async () => {
      const cCols = Math.max(1, Math.min(cols, items.length));
      const rows = Math.ceil(items.length / cCols);
      const cw = padding * 2 + cCols * cellSize + (cCols - 1) * gap;
      const ch = padding * 2 + rows * cellSize + (rows - 1) * gap;
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, cw, ch);

      for (let i = 0; i < items.length; i++) {
        const col = i % cCols;
        const row = Math.floor(i / cCols);
        const x = padding + col * (cellSize + gap);
        const y = padding + row * (cellSize + gap);
        const { img, cleanup } = await loadImageElement(items[i].file);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellSize, cellSize, radius);
        ctx.clip();

        // Cover fit
        const sr = img.naturalWidth / Math.max(1, img.naturalHeight);
        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (sr > 1) { sw = sh; sx = (img.naturalWidth - sw) / 2; }
        else { sh = sw; sy = (img.naturalHeight - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, x, y, cellSize, cellSize);
        ctx.restore();
        cleanup();
      }

      if (!active) return;
      const { blob } = await canvasToBlob(canvas, format, 0.92, 0);
      if (!active) return;
      setOutBlob(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    })();
    return () => { active = false; };
  }, [items, cols, gap, padding, radius, bgColor, cellSize, format]);

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" multiple onFiles={addFiles} title="Drop 2 to 12 photos to build a collage" compact={items.length > 0} />

      {items.length > 0 && (
        <>
          <div className="panel-card p-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <label className="space-y-1">Columns: <strong>{cols}</strong><input type="range" min={1} max={4} value={cols} onChange={(e) => setCols(Number(e.target.value))} className="w-full range-slider" /></label>
              <label className="space-y-1">Gap: <strong>{gap}px</strong><input type="range" min={0} max={48} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="w-full range-slider" /></label>
              <label className="space-y-1">Padding: <strong>{padding}px</strong><input type="range" min={0} max={64} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full range-slider" /></label>
              <label className="space-y-1">Radius: <strong>{radius}px</strong><input type="range" min={0} max={80} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full range-slider" /></label>
              <label className="space-y-1">Background<input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="block h-8 w-full rounded border cursor-pointer" /></label>
            </div>

            <div className="flex flex-wrap gap-2">
              {items.map((it, idx) => (
                <div key={it.id} className="relative group rounded-lg overflow-hidden border w-20 h-20" style={{ borderColor: 'var(--border)' }}>
                  <img src={it.url} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 transition-opacity">
                    <button onClick={() => move(idx, -1)} className="p-1 text-white cursor-pointer"><ArrowLeft className="h-3.5 w-3.5" /></button>
                    <button onClick={() => move(idx, 1)} className="p-1 text-white cursor-pointer"><ArrowRight className="h-3.5 w-3.5" /></button>
                    <button onClick={() => remove(it.id)} className="p-1 text-red-400 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <select value={cellSize} onChange={(e) => setCellSize(Number(e.target.value))} className="input-field !w-auto">
                <option value={400}>Medium (400px cells)</option>
                <option value={600}>High (600px cells)</option>
                <option value={800}>Ultra (800px cells)</option>
              </select>
              <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
              <button onClick={() => { if (outBlob) { triggerDownload(outBlob, `collage.${format.split('/')[1]}`); toast.success('Collage exported.'); } }} disabled={!outBlob} className="btn-primary">
                <Download className="h-4 w-4" /> Export Collage
              </button>
            </div>
          </div>

          {previewUrl && (
            <div className="panel-card p-4 flex justify-center">
              <img src={previewUrl} alt="Collage preview" className="max-h-[480px] max-w-full rounded-xl" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
