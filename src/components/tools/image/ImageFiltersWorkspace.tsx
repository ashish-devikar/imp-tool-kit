import { useEffect, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { CompareSlider } from '@/components/ui/CompareSlider';
import { useToast } from '@/components/ui/Toast';
import { canvasToBlob, imageFileToCanvas, type ImageOutputFormat } from '@/lib/image/engine';
import {
  applyAdjustmentsToCanvas,
  applyFilterPreset,
  DEFAULT_ADJUSTMENTS,
  type AdjustmentParams,
  type FilterPresetId,
} from '@/lib/image/filters';
import { replaceExtension, triggerDownload } from '@/lib/format';

const FILTER_LIST: Array<{ id: FilterPresetId; label: string }> = [
  { id: 'none', label: 'Original' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'cool', label: 'Cool' },
  { id: 'warm', label: 'Warm' },
  { id: 'noir', label: 'Noir' },
  { id: 'duotone', label: 'Duotone' },
  { id: 'invert', label: 'Invert' },
  { id: 'vignette', label: 'Vignette' },
  { id: 'sharpen', label: 'Sharpen' },
  { id: 'emboss', label: 'Emboss' },
  { id: 'edge', label: 'Edge Detect' },
  { id: 'posterize', label: 'Posterize' },
  { id: 'pixelate', label: 'Pixelate' },
];

export function ImageFiltersWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const defaultTab = (preset?.tab as 'adjust' | 'filters') || 'filters';
  const [tab, setTab] = useState<'adjust' | 'filters'>(defaultTab);
  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [srcCanvas, setSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [adj, setAdj] = useState<AdjustmentParams>(DEFAULT_ADJUSTMENTS);
  const [filter, setFilter] = useState<FilterPresetId>('none');
  const [intensity, setIntensity] = useState(100);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const toast = useToast();

  useEffect(() => () => {
    if (origUrl) URL.revokeObjectURL(origUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
  }, [origUrl, outUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (origUrl) URL.revokeObjectURL(origUrl);
    const { canvas } = await imageFileToCanvas(f, 2000);
    setFile(f);
    setSrcCanvas(canvas);
    setOrigUrl(URL.createObjectURL(f));
  };

  useEffect(() => {
    if (!srcCanvas) return;
    let active = true;
    (async () => {
      const adjusted = applyAdjustmentsToCanvas(srcCanvas, adj);
      const filtered = await applyFilterPreset(adjusted, filter, intensity / 100);
      const { blob } = await canvasToBlob(filtered, format, 0.92, 0);
      if (!active) return;
      setOutBlob(blob);
      setOutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    })();
    return () => { active = false; };
  }, [srcCanvas, adj, filter, intensity, format]);

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to adjust or apply filters" compact={Boolean(file)} />

      {file && (
        <>
          <div className="panel-card p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button onClick={() => setTab('adjust')} className={tab === 'adjust' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Light &amp; Color</button>
                <button onClick={() => setTab('filters')} className={tab === 'filters' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Filters &amp; Effects</button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => { setAdj(DEFAULT_ADJUSTMENTS); setFilter('none'); setIntensity(100); }} className="btn-secondary !py-1.5 text-xs"><RotateCcw className="h-3.5 w-3.5" /> Reset</button>
                <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
                <button
                  onClick={() => {
                    if (outBlob) {
                      triggerDownload(outBlob, replaceExtension(file.name, format.split('/')[1], '-edited'));
                      toast.success('Downloaded edited image.');
                    }
                  }}
                  disabled={!outBlob}
                  className="btn-primary !py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Save
                </button>
              </div>
            </div>

            {tab === 'adjust' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {(
                  [
                    ['brightness', 'Brightness', -100, 100, 1],
                    ['contrast', 'Contrast', -100, 100, 1],
                    ['exposure', 'Exposure', -100, 100, 1],
                    ['saturation', 'Saturation', -100, 100, 1],
                    ['hue', 'Hue Rotate', -180, 180, 1],
                    ['warmth', 'Warmth', -100, 100, 1],
                    ['gamma', 'Gamma', 0.2, 3, 0.05],
                  ] as const
                ).map(([k, label, min, max, step]) => (
                  <label key={k} className="space-y-1">
                    <span>{label}: <strong className="font-mono">{adj[k]}</strong></span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={adj[k]}
                      onChange={(e) => setAdj((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                      className="w-full range-slider"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {FILTER_LIST.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFilter(f.id)}
                      className={`rounded-lg py-2 px-1 text-[11px] font-medium border cursor-pointer truncate ${
                        filter === f.id ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:border-indigo-500/40'
                      }`}
                      style={filter === f.id ? undefined : { borderColor: 'var(--border)' }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {filter !== 'none' && (
                  <label className="block max-w-xs text-xs space-y-1">
                    <span>Effect Intensity: <strong className="font-mono">{intensity}%</strong></span>
                    <input type="range" min={0} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full range-slider" />
                  </label>
                )}
              </div>
            )}
          </div>

          {origUrl && outUrl && (
            <CompareSlider beforeUrl={origUrl} afterUrl={outUrl} beforeLabel="Original" afterLabel="Edited" />
          )}
        </>
      )}
    </div>
  );
}
