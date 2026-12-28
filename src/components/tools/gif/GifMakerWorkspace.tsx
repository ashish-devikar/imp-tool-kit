import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Play, Trash2, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { loadImageElement } from '@/lib/image/engine';
import { encodeGifFrames, type DecodedGifFrame } from '@/lib/gif/engine';
import { formatBytes, triggerDownload } from '@/lib/format';

interface MakerSlide {
  id: string;
  file: File;
  url: string;
}

export function GifMakerWorkspace() {
  const [slides, setSlides] = useState<MakerSlide[]>([]);
  const [delayMs, setDelayMs] = useState(400);
  const [width, setWidth] = useState(640);
  const [height, setHeight] = useState(480);
  const [maxColors, setMaxColors] = useState(128);
  const [loop, setLoop] = useState(0); // 0 = infinite
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);

  const addFiles = async (files: File[]) => {
    const added = files.map((file) => ({ id: `${Date.now()}_${Math.random()}`, file, url: URL.createObjectURL(file) }));
    if (slides.length === 0 && files[0]) {
      const { img, cleanup } = await loadImageElement(files[0]);
      const scale = Math.min(1, 720 / Math.max(img.naturalWidth, img.naturalHeight));
      setWidth(Math.max(100, Math.round(img.naturalWidth * scale)));
      setHeight(Math.max(100, Math.round(img.naturalHeight * scale)));
      cleanup();
    }
    setSlides((prev) => [...prev, ...added]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    setSlides((prev) => {
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  };

  const remove = (id: string) => {
    setSlides((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((s) => s.id !== id);
    });
  };

  const handleBuild = async () => {
    if (slides.length < 2) {
      toast.error('Upload at least 2 images to create an animated GIF.');
      return;
    }
    setBusy(true);
    setProgress(5);
    try {
      const frames: DecodedGifFrame[] = [];
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;

      for (const s of slides) {
        const { img, cleanup } = await loadImageElement(s.file);
        ctx.clearRect(0, 0, width, height);
        const scale = Math.min(width / Math.max(1, img.naturalWidth), height / Math.max(1, img.naturalHeight));
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
        frames.push({ imageData: ctx.getImageData(0, 0, width, height), delay: delayMs });
        cleanup();
      }

      const blob = await encodeGifFrames(frames, {
        width,
        height,
        maxColors,
        repeat: loop,
        preserveTransparency: true,
        onProgress: setProgress,
      });

      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      toast.success(`Created animated GIF (${formatBytes(blob.size)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" multiple onFiles={addFiles} title="Drop 2 or more images to animate into a GIF" compact={slides.length > 0} />

      {slides.length > 0 && (
        <div className="panel-card p-4 space-y-4 text-xs">
          <div className="flex flex-wrap gap-2">
            {slides.map((s, idx) => (
              <div key={s.id} className="relative group rounded-lg overflow-hidden border w-20 h-20 checkerboard" style={{ borderColor: 'var(--border)' }}>
                <img src={s.url} alt="" className="w-full h-full object-contain" />
                <span className="absolute top-0.5 left-0.5 bg-black/70 text-white text-[9px] px-1 rounded">{idx + 1}</span>
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1">
                  <button onClick={() => move(idx, -1)} className="text-white p-0.5 cursor-pointer"><ArrowLeft className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(idx, 1)} className="text-white p-0.5 cursor-pointer"><ArrowRight className="h-3.5 w-3.5" /></button>
                  <button onClick={() => remove(s.id)} className="text-red-400 p-0.5 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <label className="space-y-1">Width (px)<input type="number" value={width} onChange={(e) => setWidth(Number(e.target.value))} className="input-field font-mono" /></label>
            <label className="space-y-1">Height (px)<input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="input-field font-mono" /></label>
            <label className="space-y-1">Frame Delay (ms)<input type="number" min={30} max={5000} step={20} value={delayMs} onChange={(e) => setDelayMs(Number(e.target.value))} className="input-field font-mono" /></label>
            <label className="space-y-1">Colors: {maxColors}<input type="range" min={16} max={256} step={16} value={maxColors} onChange={(e) => setMaxColors(Number(e.target.value))} className="w-full range-slider" /></label>
            <label className="space-y-1">Loop<select value={loop} onChange={(e) => setLoop(Number(e.target.value))} className="input-field"><option value={0}>Forever</option><option value={-1}>Play Once</option></select></label>
          </div>

          {busy && <ProgressBar value={progress} label="Encoding animated GIF…" />}

          <div className="flex justify-end">
            <button onClick={handleBuild} disabled={busy || slides.length < 2} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Create Animated GIF ({slides.length} frames)
            </button>
          </div>
        </div>
      )}

      {outUrl && outBlob && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono">Generated GIF · {width}×{height} · {formatBytes(outBlob.size)}</span>
            <button onClick={() => triggerDownload(outBlob, 'animated.gif')} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Download GIF</button>
          </div>
          <div className="checkerboard rounded-xl p-4 flex justify-center">
            <img src={outUrl} alt="Generated GIF" className="max-h-96 max-w-full" />
          </div>
        </div>
      )}
    </div>
  );
}
