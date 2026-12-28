import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Eraser } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { imageFileToCanvas } from '@/lib/image/engine';
import { removeBackgroundLocal, sampleCornerColor } from '@/lib/image/background';
import { rgbToHex, hexToRgb } from '@/lib/image/colorExtract';
import { replaceExtension, triggerDownload } from '@/lib/format';

export function ImageBgRemoveWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [srcCanvas, setSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [colorHex, setColorHex] = useState('#FFFFFF');
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(8);
  const [mode, setMode] = useState<'flood' | 'global'>('flood');
  const [seeds, setSeeds] = useState<Array<[number, number]>>([]);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const previewRef = useRef<HTMLImageElement>(null);
  const toast = useToast();

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const { canvas } = await imageFileToCanvas(f, 2000);
    const corner = sampleCornerColor(canvas);
    setFile(f);
    setSrcCanvas(canvas);
    setColorHex(rgbToHex(...corner));
    setSeeds([]);
  };

  useEffect(() => {
    if (!srcCanvas) return;
    const rgb = hexToRgb(colorHex) ?? { r: 255, g: 255, b: 255 };
    const outCanvas = removeBackgroundLocal(srcCanvas, {
      targetColor: [rgb.r, rgb.g, rgb.b],
      tolerance,
      feather,
      mode,
      seedPoints: seeds.length > 0 ? seeds : undefined,
    });
    let active = true;
    outCanvas.toBlob((b) => {
      if (!active || !b) return;
      setOutBlob(b);
      setOutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(b);
      });
    }, 'image/png');
    return () => { active = false; };
  }, [srcCanvas, colorHex, tolerance, feather, mode, seeds]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!srcCanvas || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * srcCanvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * srcCanvas.height);
    const d = srcCanvas.getContext('2d')!.getImageData(Math.min(srcCanvas.width - 1, Math.max(0, x)), Math.min(srcCanvas.height - 1, Math.max(0, y)), 1, 1).data;
    setColorHex(rgbToHex(d[0], d[1], d[2]));
    if (mode === 'flood') {
      setSeeds((prev) => [...prev, [x, y]]);
    }
    toast.info(`Sampled ${rgbToHex(d[0], d[1], d[2])}`);
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to remove its background" compact={Boolean(file)} />

      {file && srcCanvas && (
        <>
          <div className="panel-card p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs items-end">
              <div className="space-y-1.5">
                <label className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Mode</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => setMode('flood')} className={`rounded-lg py-2 border font-medium cursor-pointer ${mode === 'flood' ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={mode === 'flood' ? undefined : { borderColor: 'var(--border)' }}>Magic Wand</button>
                  <button onClick={() => setMode('global')} className={`rounded-lg py-2 border font-medium cursor-pointer ${mode === 'global' ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={mode === 'global' ? undefined : { borderColor: 'var(--border)' }}>Global Color</button>
                </div>
              </div>
              <label className="space-y-1">
                <span>Target Color: <span className="font-mono">{colorHex}</span></span>
                <div className="flex items-center gap-2">
                  <input type="color" value={colorHex} onChange={(e) => setColorHex(e.target.value)} className="h-9 w-12 rounded cursor-pointer border" />
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>or click image</span>
                </div>
              </label>
              <label className="space-y-1">
                <span>Tolerance: <strong className="font-mono">{tolerance}</strong></span>
                <input type="range" min={1} max={130} value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="space-y-1">
                <span>Edge Feather: <strong className="font-mono">{feather}</strong></span>
                <input type="range" min={0} max={35} value={feather} onChange={(e) => setFeather(Number(e.target.value))} className="w-full range-slider" />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <Eraser className="h-3.5 w-3.5 text-indigo-400" />
                Click any background area on the preview to sample &amp; remove it.
              </span>
              <div className="flex gap-2">
                <button onClick={() => setSeeds([])} className="btn-secondary text-xs">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Seeds
                </button>
                <button
                  onClick={() => outBlob && triggerDownload(outBlob, replaceExtension(file.name, 'png', '-nobg'))}
                  disabled={!outBlob}
                  className="btn-primary text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download PNG
                </button>
              </div>
            </div>
          </div>

          {outUrl && (
            <div className="panel-card p-4 flex justify-center checkerboard">
              <img
                ref={previewRef}
                src={outUrl}
                onClick={handleCanvasClick}
                alt="Background removal preview"
                className="max-h-[480px] max-w-full cursor-crosshair"
                title="Click to sample background color"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
