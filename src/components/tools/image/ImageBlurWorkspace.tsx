import React, { useEffect, useRef, useState } from 'react';
import { Download, Undo2, Trash2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { canvasToBlob, imageFileToCanvas, type ImageOutputFormat } from '@/lib/image/engine';
import { runWorkerBlur } from '@/lib/image/filters';
import { replaceExtension, triggerDownload } from '@/lib/format';

interface Rect { x: number; y: number; w: number; h: number }

export function ImageBlurWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [srcCanvas, setSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'region' | 'full'>('region');
  const [style, setStyle] = useState<'pixelate' | 'blur'>('pixelate');
  const [strength, setStrength] = useState(14);
  const [boxes, setBoxes] = useState<Rect[]>([]);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const dragStart = useRef<{ x: number; y: number; rect: DOMRect } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const toast = useToast();

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const { canvas } = await imageFileToCanvas(f, 2200);
    setFile(f);
    setSrcCanvas(canvas);
    setBoxes([]);
  };

  useEffect(() => {
    if (!srcCanvas) return;
    let active = true;

    (async () => {
      let result: HTMLCanvasElement;
      if (mode === 'full') {
        result = await runWorkerBlur(srcCanvas, strength);
      } else {
        result = document.createElement('canvas');
        result.width = srcCanvas.width;
        result.height = srcCanvas.height;
        const ctx = result.getContext('2d')!;
        ctx.drawImage(srcCanvas, 0, 0);

        for (const b of boxes) {
          if (b.w < 4 || b.h < 4) continue;
          const region = document.createElement('canvas');
          region.width = Math.round(b.w);
          region.height = Math.round(b.h);
          region.getContext('2d')!.drawImage(srcCanvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
          if (style === 'pixelate') {
            const block = Math.max(4, strength);
            const sw = Math.max(1, Math.round(b.w / block));
            const sh = Math.max(1, Math.round(b.h / block));
            const tiny = document.createElement('canvas');
            tiny.width = sw;
            tiny.height = sh;
            tiny.getContext('2d')!.drawImage(region, 0, 0, sw, sh);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(tiny, b.x, b.y, b.w, b.h);
            ctx.imageSmoothingEnabled = true;
          } else {
            const blurred = await runWorkerBlur(region, strength);
            ctx.drawImage(blurred, b.x, b.y);
          }
        }
      }

      if (!active) return;
      const { blob } = await canvasToBlob(result, format, 0.92, 0);
      if (!active) return;
      setOutBlob(blob);
      setOutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    })();

    return () => { active = false; };
  }, [srcCanvas, mode, style, strength, boxes, format]);

  const onDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (mode !== 'region' || !srcCanvas || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * srcCanvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * srcCanvas.height;
    dragStart.current = { x, y, rect };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onUp = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!dragStart.current || !srcCanvas) return;
    const { x: sx, y: sy, rect } = dragStart.current;
    dragStart.current = null;
    const ex = ((e.clientX - rect.left) / rect.width) * srcCanvas.width;
    const ey = ((e.clientY - rect.top) / rect.height) * srcCanvas.height;
    const b: Rect = {
      x: Math.max(0, Math.min(sx, ex)),
      y: Math.max(0, Math.min(sy, ey)),
      w: Math.abs(ex - sx),
      h: Math.abs(ey - sy),
    };
    if (b.w > 6 && b.h > 6) setBoxes((prev) => [...prev, b]);
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to blur or redact sensitive regions" compact={Boolean(file)} />

      {file && (
        <>
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setMode('region')} className={mode === 'region' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Drag Privacy Boxes</button>
              <button onClick={() => setMode('full')} className={mode === 'full' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Full Image Blur</button>
              {mode === 'region' && (
                <select value={style} onChange={(e) => setStyle(e.target.value as 'pixelate' | 'blur')} className="input-field !w-auto">
                  <option value="pixelate">Pixelate</option>
                  <option value="blur">Gaussian Blur</option>
                </select>
              )}
              <label className="flex items-center gap-2 ml-2">
                <span>Intensity: <strong>{strength}</strong></span>
                <input type="range" min={2} max={40} value={strength} onChange={(e) => setStrength(Number(e.target.value))} className="range-slider w-24" />
              </label>
            </div>
            <div className="flex items-center gap-2">
              {mode === 'region' && boxes.length > 0 && (
                <>
                  <button onClick={() => setBoxes((b) => b.slice(0, -1))} className="btn-secondary !py-1.5 text-xs"><Undo2 className="h-3.5 w-3.5" /> Undo</button>
                  <button onClick={() => setBoxes([])} className="btn-secondary !py-1.5 text-xs"><Trash2 className="h-3.5 w-3.5" /> Clear</button>
                </>
              )}
              <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
              <button
                onClick={() => {
                  if (outBlob) {
                    triggerDownload(outBlob, replaceExtension(file.name, format.split('/')[1], '-blurred'));
                    toast.success('Downloaded blurred image.');
                  }
                }}
                disabled={!outBlob}
                className="btn-primary !py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          </div>

          {outUrl && (
            <div className="panel-card p-4 flex flex-col items-center gap-2 checkerboard">
              {mode === 'region' && (
                <p className="text-[11px] font-medium text-indigo-400">Drag rectangles over faces, emails, or sensitive text to redact ({boxes.length} region{boxes.length === 1 ? '' : 's'}).</p>
              )}
              <img
                ref={imgRef}
                src={outUrl}
                onPointerDown={onDown}
                onPointerUp={onUp}
                alt="Blur preview"
                draggable={false}
                className={`max-h-[480px] max-w-full select-none touch-none ${mode === 'region' ? 'cursor-crosshair' : ''}`}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
