import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { loadImageElement, transformImage, type ImageOutputFormat } from '@/lib/image/engine';
import { triggerDownload } from '@/lib/format';

const RATIOS: Array<{ label: string; value: number | null }> = [
  { label: 'Free', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '16:9', value: 16 / 9 },
  { label: '9:16', value: 9 / 16 },
];

export function ImageCropWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState({ w: 0, h: 0 });
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [ratio, setRatio] = useState<number | null>(null);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const dragStart = useRef<{ mx: number; my: number; rect: DOMRect } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const toast = useToast();

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    const url = URL.createObjectURL(f);
    const { img, cleanup } = await loadImageElement(f);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    cleanup();
    setFile(f);
    setImgUrl(url);
    setNatSize({ w, h });
    setCrop({ x: Math.round(w * 0.1), y: Math.round(h * 0.1), w: Math.round(w * 0.8), h: Math.round(h * 0.8) });
  };

  const applyRatio = (r: number | null) => {
    setRatio(r);
    if (!r || !natSize.w) return;
    let w = crop.w || natSize.w;
    let h = Math.round(w / r);
    if (h > natSize.h) {
      h = natSize.h;
      w = Math.round(h * r);
    }
    setCrop({
      x: Math.round((natSize.w - w) / 2),
      y: Math.round((natSize.h - h) / 2),
      w,
      h,
    });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    dragStart.current = { mx: e.clientX, my: e.clientY, rect };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current || !natSize.w) return;
    const { mx, my, rect } = dragStart.current;
    const sx = natSize.w / rect.width;
    const sy = natSize.h / rect.height;
    let x1 = Math.max(0, Math.min(natSize.w, (Math.min(mx, e.clientX) - rect.left) * sx));
    let y1 = Math.max(0, Math.min(natSize.h, (Math.min(my, e.clientY) - rect.top) * sy));
    let w = Math.max(10, Math.min(natSize.w - x1, Math.abs(e.clientX - mx) * sx));
    let h = Math.max(10, Math.min(natSize.h - y1, Math.abs(e.clientY - my) * sy));
    if (ratio) {
      h = Math.min(natSize.h - y1, w / ratio);
      w = h * ratio;
    }
    setCrop({ x: Math.round(x1), y: Math.round(y1), w: Math.round(w), h: Math.round(h) });
  };

  const handleExport = async () => {
    if (!file) return;
    try {
      const out = await transformImage(file, {
        crop: { x: crop.x, y: crop.y, width: crop.w, height: crop.h },
        outputFormat: format,
        quality: 0.94,
      });
      triggerDownload(out.blob, out.filename.replace(/(\.\w+)$/, '-cropped$1'));
      toast.success(`Exported ${out.width}×${out.height} cropped image.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to crop" compact={Boolean(file)} />

      {file && imgUrl && (
        <div className="space-y-4">
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {RATIOS.map((r) => (
                <button
                  key={r.label}
                  onClick={() => applyRatio(r.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                    ratio === r.value ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:border-indigo-500/40'
                  }`}
                  style={ratio === r.value ? undefined : { borderColor: 'var(--border)' }}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
              <button onClick={handleExport} className="btn-primary">
                <Download className="h-4 w-4" /> Crop &amp; Download
              </button>
            </div>
          </div>

          <div className="panel-card p-4 flex justify-center overflow-hidden">
            <div
              className="relative inline-block select-none touch-none cursor-crosshair checkerboard"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => { dragStart.current = null; }}
            >
              <img ref={imgRef} src={imgUrl} alt="Crop source" className="block max-h-[480px] max-w-full pointer-events-none" />
              {natSize.w > 0 && (
                <div
                  className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.52)] pointer-events-none"
                  style={{
                    left: `${(crop.x / natSize.w) * 100}%`,
                    top: `${(crop.y / natSize.h) * 100}%`,
                    width: `${(crop.w / natSize.w) * 100}%`,
                    height: `${(crop.h / natSize.h) * 100}%`,
                  }}
                />
              )}
            </div>
          </div>

          <div className="panel-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                ['x', 'X (px)'],
                ['y', 'Y (px)'],
                ['w', 'Width (px)'],
                ['h', 'Height (px)'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="space-y-1">
                <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                <input
                  type="number"
                  value={crop[k]}
                  onChange={(e) => setCrop((c) => ({ ...c, [k]: Math.max(0, Number(e.target.value)) }))}
                  className="input-field font-mono"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
