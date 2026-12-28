import { useState } from 'react';
import { Play, Lock, Unlock } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { BatchQueue } from '@/components/ui/BatchQueue';
import { useBatchQueue } from '@/hooks/useBatchQueue';
import { useToast } from '@/components/ui/Toast';
import { loadImageElement, transformImage, type ImageOutputFormat } from '@/lib/image/engine';

const PRESETS = [
  { label: 'HD 1280×720', w: 1280, h: 720 },
  { label: 'Full HD 1920×1080', w: 1920, h: 1080 },
  { label: 'Instagram Square', w: 1080, h: 1080 },
  { label: 'Story 9:16', w: 1080, h: 1920 },
  { label: 'Thumbnail 640px', w: 640, h: 0 },
];

export function ImageResizeWorkspace() {
  const [mode, setMode] = useState<'pixels' | 'percent'>('pixels');
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(720);
  const [percent, setPercent] = useState(50);
  const [lockAspect, setLockAspect] = useState(true);
  const [fit, setFit] = useState<'contain' | 'cover' | 'stretch'>('contain');
  const [format, setFormat] = useState<ImageOutputFormat | 'auto'>('auto');
  const [quality, setQuality] = useState(88);
  const [origRatio, setOrigRatio] = useState<number | null>(null);
  const batch = useBatchQueue(2);
  const toast = useToast();

  const onFiles = async (files: File[]) => {
    batch.addFiles(files);
    if (files.length > 0 && !origRatio) {
      try {
        const { img, cleanup } = await loadImageElement(files[0]);
        setOrigRatio(img.naturalWidth / Math.max(1, img.naturalHeight));
        setWidth(img.naturalWidth);
        setHeight(img.naturalHeight);
        cleanup();
      } catch {
        // ignore
      }
    }
  };

  const handleWidthChange = (val: number) => {
    setWidth(val);
    if (lockAspect && origRatio && val > 0) setHeight(Math.max(1, Math.round(val / origRatio)));
  };

  const handleHeightChange = (val: number) => {
    setHeight(val);
    if (lockAspect && origRatio && val > 0) setWidth(Math.max(1, Math.round(val * origRatio)));
  };

  const processor = async (file: File, onProgress: (pct: number) => void) => {
    let tw = width;
    let th = height;
    if (mode === 'percent') {
      const { img, cleanup } = await loadImageElement(file);
      tw = Math.max(1, Math.round((img.naturalWidth * percent) / 100));
      th = Math.max(1, Math.round((img.naturalHeight * percent) / 100));
      cleanup();
    }
    return transformImage(
      file,
      {
        width: tw || undefined,
        height: th || undefined,
        maintainAspect: fit !== 'stretch' && lockAspect,
        fit: fit === 'stretch' ? 'fill' : fit,
        outputFormat: format,
        quality: quality / 100,
      },
      onProgress
    );
  };

  const handleRun = async () => {
    if (!batch.items.length) return;
    batch.resetStatuses();
    const snap = batch.items.map((i) => ({ ...i, status: 'pending' as const, progress: 0, result: undefined, error: undefined }));
    const res = await batch.processAll(processor, snap);
    if (res.succeeded) toast.success(`Resized ${res.succeeded} image(s).`);
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" multiple onFiles={onFiles} title="Drop images to resize" />

      <div className="panel-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setMode('pixels')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${mode === 'pixels' ? 'bg-indigo-600 text-white' : 'btn-secondary'}`}
          >
            Exact Pixels
          </button>
          <button
            onClick={() => setMode('percent')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${mode === 'percent' ? 'bg-indigo-600 text-white' : 'btn-secondary'}`}
          >
            By Percentage
          </button>
          <div className="flex flex-wrap gap-1.5 ml-auto">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  setMode('pixels');
                  setWidth(p.w);
                  setHeight(p.h);
                }}
                className="rounded-full border px-2.5 py-1 text-[11px] hover:border-indigo-500/50 cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'pixels' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Width (px)</label>
              <input type="number" min={1} max={12000} value={width || ''} onChange={(e) => handleWidthChange(Number(e.target.value))} className="input-field font-mono" />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Height (px)</label>
              <input type="number" min={0} max={12000} value={height || ''} onChange={(e) => handleHeightChange(Number(e.target.value))} className="input-field font-mono" placeholder="auto" />
            </div>
            <button onClick={() => setLockAspect((v) => !v)} className={`btn-secondary h-[38px] ${lockAspect ? '!border-indigo-500 text-indigo-400' : ''}`}>
              {lockAspect ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {lockAspect ? 'Aspect Locked' : 'Unlocked'}
            </button>
            <div>
              <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Fit Mode</label>
              <select value={fit} onChange={(e) => setFit(e.target.value as 'contain' | 'cover' | 'stretch')} className="input-field">
                <option value="contain">Contain (No Crop)</option>
                <option value="cover">Cover (Crop Center)</option>
                <option value="stretch">Stretch Exact</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5 max-w-md">
            <label className="text-xs font-medium">Scale: <span className="font-mono font-bold text-indigo-400">{percent}%</span></label>
            <input type="range" min={5} max={400} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className="w-full range-slider" />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat | 'auto')} className="input-field !w-auto">
              <option value="auto">Original Format</option>
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
            </select>
            <label className="flex items-center gap-2">
              <span>Quality {quality}%</span>
              <input type="range" min={30} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="range-slider w-24" />
            </label>
          </div>
          <button onClick={handleRun} disabled={!batch.items.length || batch.isRunning} className="btn-primary">
            <Play className="h-4 w-4" /> Resize {batch.items.length || ''} Image{batch.items.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>

      <BatchQueue
        items={batch.items}
        stats={batch.stats}
        isRunning={batch.isRunning}
        zipProgress={batch.zipProgress}
        onDownloadItem={batch.downloadItem}
        onDownloadZip={() => batch.downloadZip('imptoolkit-resized.zip')}
        onRetryItem={(id) => batch.retryItem(id, processor)}
        onRemoveItem={batch.removeItem}
        onClearAll={batch.clearAll}
        onCancel={batch.cancelAll}
      />
    </div>
  );
}
