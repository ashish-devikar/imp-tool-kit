import { useEffect, useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { CompareSlider } from '@/components/ui/CompareSlider';
import { useToast } from '@/components/ui/Toast';
import { imageFileToCanvas, canvasToBlob, type ImageOutputFormat } from '@/lib/image/engine';
import { runWorkerEnhance, runWorkerUpscale } from '@/lib/image/filters';
import { replaceExtension, triggerDownload } from '@/lib/format';

export function ImageEnhanceWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'enhance' | 'upscale') || 'enhance';
  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [dims, setDims] = useState<{ ow: number; oh: number; nw?: number; nh?: number }>({ ow: 0, oh: 0 });
  const [scale, setScale] = useState<2 | 4>(2);
  const [sharpen, setSharpen] = useState(0.45);
  const [clarity, setClarity] = useState(0.35);
  const [denoise, setDenoise] = useState(0.25);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    return () => {
      if (origUrl) URL.revokeObjectURL(origUrl);
      if (outUrl) URL.revokeObjectURL(outUrl);
    };
  }, [origUrl, outUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (origUrl) URL.revokeObjectURL(origUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
    setFile(f);
    setOrigUrl(URL.createObjectURL(f));
    setOutUrl(null);
    setOutBlob(null);
    const { originalWidth, originalHeight } = await imageFileToCanvas(f);
    setDims({ ow: originalWidth, oh: originalHeight });
  };

  const handleProcess = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const maxIn = mode === 'upscale' ? (scale === 4 ? 1200 : 2200) : 3000;
      const { canvas } = await imageFileToCanvas(file, maxIn);
      const outCanvas =
        mode === 'upscale'
          ? await runWorkerUpscale(canvas, scale, sharpen)
          : await runWorkerEnhance(canvas, { sharpen, clarity, denoise });
      const { blob } = await canvasToBlob(outCanvas, format, 0.94, 0);
      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      setDims((d) => ({ ...d, nw: outCanvas.width, nh: outCanvas.height }));
      toast.success(`Processed locally (${outCanvas.width}×${outCanvas.height}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title={`Drop an image to ${mode === 'upscale' ? 'upscale (2x / 4x)' : 'enhance quality'}`} compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {mode === 'upscale' ? (
              <div className="space-y-1.5">
                <label className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Scale Factor</label>
                <div className="grid grid-cols-2 gap-2">
                  {([2, 4] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setScale(s)}
                      className={`rounded-lg py-2 border font-semibold cursor-pointer ${scale === s ? 'bg-indigo-600 text-white border-indigo-600' : ''}`}
                      style={scale === s ? undefined : { borderColor: 'var(--border)' }}
                    >
                      {s}× Lanczos-3
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <label className="space-y-1">
                  <span>Denoise (Bilateral): <strong className="font-mono">{Math.round(denoise * 100)}%</strong></span>
                  <input type="range" min={0} max={100} value={Math.round(denoise * 100)} onChange={(e) => setDenoise(Number(e.target.value) / 100)} className="w-full range-slider" />
                </label>
                <label className="space-y-1">
                  <span>Local Clarity: <strong className="font-mono">{Math.round(clarity * 100)}%</strong></span>
                  <input type="range" min={0} max={100} value={Math.round(clarity * 100)} onChange={(e) => setClarity(Number(e.target.value) / 100)} className="w-full range-slider" />
                </label>
              </>
            )}

            <label className="space-y-1">
              <span>Adaptive Sharpen: <strong className="font-mono">{Math.round(sharpen * 100)}%</strong></span>
              <input type="range" min={0} max={150} value={Math.round(sharpen * 100)} onChange={(e) => setSharpen(Number(e.target.value) / 100)} className="w-full range-slider" />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              Input: {dims.ow}×{dims.oh}px {dims.nw ? `→ Output: ${dims.nw}×${dims.nh}px` : ''}
            </span>
            <div className="flex items-center gap-2">
              <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
              <button onClick={handleProcess} disabled={busy} className="btn-primary">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {busy ? 'Running Worker…' : mode === 'upscale' ? `Upscale ${scale}×` : 'Enhance Image'}
              </button>
              {outBlob && (
                <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, format.split('/')[1], mode === 'upscale' ? `-${scale}x` : '-enhanced'))} className="btn-secondary">
                  <Download className="h-4 w-4" /> Save
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {origUrl && outUrl && (
        <CompareSlider beforeUrl={origUrl} afterUrl={outUrl} beforeLabel="Original" afterLabel={mode === 'upscale' ? `Upscaled ${scale}×` : 'Enhanced'} />
      )}
    </div>
  );
}
