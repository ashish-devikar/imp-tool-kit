import { useEffect, useState } from 'react';
import { Download, Archive, Play, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import {
  adjustGifTiming,
  cropGifFrames,
  decodeGif,
  dedupeGifFrames,
  encodeGifFrames,
  frameToPngBlob,
  type DecodedGif,
} from '@/lib/gif/engine';
import { downloadAsZip, formatBytes, formatPercentSaved, replaceExtension, triggerDownload } from '@/lib/format';

export function GifStudioWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as string) || 'compress';
  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<DecodedGif | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);

  // Settings
  const [maxColors, setMaxColors] = useState(mode === 'optimize' ? 128 : 96);
  const [scalePct, setScalePct] = useState(100);
  const [skipN, setSkipN] = useState(1);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [lockAspect, setLockAspect] = useState(true);
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [speed, setSpeed] = useState(1.5);
  const [playMode, setPlayMode] = useState<'normal' | 'reverse' | 'boomerang'>('normal');
  const [splitParts, setSplitParts] = useState(2);

  // Outputs
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [frameUrls, setFrameUrls] = useState<Array<{ url: string; blob: Blob; delay: number; idx: number }>>([]);
  const [splitBlobs, setSplitBlobs] = useState<Array<{ label: string; blob: Blob; url: string }>>([]);
  const toast = useToast();

  useEffect(() => () => {
    if (origUrl) URL.revokeObjectURL(origUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
    frameUrls.forEach((f) => URL.revokeObjectURL(f.url));
    splitBlobs.forEach((s) => URL.revokeObjectURL(s.url));
  }, [origUrl, outUrl, frameUrls, splitBlobs]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    setProgress(15);
    setOutBlob(null);
    if (outUrl) URL.revokeObjectURL(outUrl);
    setOutUrl(null);
    frameUrls.forEach((fr) => URL.revokeObjectURL(fr.url));
    setFrameUrls([]);
    splitBlobs.forEach((s) => URL.revokeObjectURL(s.url));
    setSplitBlobs([]);

    try {
      const dec = await decodeGif(f);
      setFile(f);
      setDecoded(dec);
      if (origUrl) URL.revokeObjectURL(origUrl);
      setOrigUrl(URL.createObjectURL(f));
      setWidth(dec.width);
      setHeight(dec.height);
      setCrop({
        x: Math.round(dec.width * 0.1),
        y: Math.round(dec.height * 0.1),
        w: Math.round(dec.width * 0.8),
        h: Math.round(dec.height * 0.8),
      });
      toast.success(`Decoded ${dec.frames.length} frames (${dec.width}×${dec.height}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  const handleRun = async () => {
    if (!decoded || !file) return;
    setBusy(true);
    setProgress(5);
    try {
      if (mode === 'extract') {
        const list: Array<{ url: string; blob: Blob; delay: number; idx: number }> = [];
        for (let i = 0; i < decoded.frames.length; i++) {
          const blob = await frameToPngBlob(decoded.frames[i]);
          list.push({ url: URL.createObjectURL(blob), blob, delay: decoded.frames[i].delay, idx: i + 1 });
          setProgress(Math.round(((i + 1) / decoded.frames.length) * 100));
        }
        setFrameUrls(list);
        toast.success(`Extracted ${list.length} PNG frames.`);
        return;
      }

      if (mode === 'split') {
        const parts = Math.max(2, Math.min(decoded.frames.length, splitParts));
        const chunkSize = Math.ceil(decoded.frames.length / parts);
        const outs: Array<{ label: string; blob: Blob; url: string }> = [];
        for (let p = 0; p < parts; p++) {
          const slice = decoded.frames.slice(p * chunkSize, (p + 1) * chunkSize);
          if (!slice.length) continue;
          const blob = await encodeGifFrames(slice, { width: decoded.width, height: decoded.height, maxColors: 128 });
          outs.push({ label: `part-${p + 1}.gif`, blob, url: URL.createObjectURL(blob) });
          setProgress(Math.round(((p + 1) / parts) * 100));
        }
        setSplitBlobs(outs);
        toast.success(`Split GIF into ${outs.length} parts.`);
        return;
      }

      let frames = decoded.frames;
      let targetW = decoded.width;
      let targetH = decoded.height;

      if (mode === 'compress' || mode === 'optimize') {
        frames = dedupeGifFrames(frames, skipN);
        targetW = Math.max(16, Math.round((decoded.width * scalePct) / 100));
        targetH = Math.max(16, Math.round((decoded.height * scalePct) / 100));
      } else if (mode === 'resize') {
        targetW = Math.max(16, width);
        targetH = Math.max(16, height);
      } else if (mode === 'crop') {
        frames = cropGifFrames(frames, { x: crop.x, y: crop.y, width: crop.w, height: crop.h });
        targetW = Math.max(16, crop.w);
        targetH = Math.max(16, crop.h);
      } else if (mode === 'speed') {
        frames = adjustGifTiming(frames, speed, playMode);
      }

      const blob = await encodeGifFrames(frames, {
        width: targetW,
        height: targetH,
        maxColors,
        preserveTransparency: true,
        onProgress: setProgress,
      });

      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      toast.success(`GIF ready (${formatBytes(blob.size)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/gif,.gif" onFiles={handleFile} title="Drop an animated GIF" compact={Boolean(decoded)} />

      {busy && <ProgressBar value={progress} label="Processing GIF frames locally…" />}

      {decoded && file && (
        <div className="panel-card p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {decoded.width}×{decoded.height}px · {decoded.frames.length} frames · {(decoded.totalDurationMs / 1000).toFixed(2)}s · {formatBytes(file.size)}
            </span>
          </div>

          {(mode === 'compress' || mode === 'optimize') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1">
                <span>Max Colors: <strong>{maxColors}</strong></span>
                <input type="range" min={8} max={256} step={8} value={maxColors} onChange={(e) => setMaxColors(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="space-y-1">
                <span>Scale: <strong>{scalePct}%</strong></span>
                <input type="range" min={25} max={100} step={5} value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="space-y-1">
                <span>Frame Retention</span>
                <select value={skipN} onChange={(e) => setSkipN(Number(e.target.value))} className="input-field">
                  <option value={1}>Keep every frame (smoothest)</option>
                  <option value={2}>Keep 1 of every 2 frames (-50%)</option>
                  <option value={3}>Keep 1 of every 3 frames (-67%)</option>
                </select>
              </label>
            </div>
          )}

          {mode === 'resize' && (
            <div className="grid grid-cols-3 gap-3 items-end">
              <label className="space-y-1">
                <span>Width (px)</span>
                <input
                  type="number"
                  value={width}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setWidth(v);
                    if (lockAspect && decoded.width > 0) setHeight(Math.max(1, Math.round((v * decoded.height) / decoded.width)));
                  }}
                  className="input-field font-mono"
                />
              </label>
              <label className="space-y-1">
                <span>Height (px)</span>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setHeight(v);
                    if (lockAspect && decoded.height > 0) setWidth(Math.max(1, Math.round((v * decoded.width) / decoded.height)));
                  }}
                  className="input-field font-mono"
                />
              </label>
              <label className="flex items-center gap-2 pb-2 cursor-pointer">
                <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
                Lock Aspect Ratio
              </label>
            </div>
          )}

          {mode === 'crop' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <label key={k} className="space-y-1">
                  <span className="uppercase">{k} (px)</span>
                  <input type="number" value={crop[k]} onChange={(e) => setCrop((c) => ({ ...c, [k]: Math.max(0, Number(e.target.value)) }))} className="input-field font-mono" />
                </label>
              ))}
            </div>
          )}

          {mode === 'speed' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span>Speed Multiplier: <strong>{speed}×</strong></span>
                <input type="range" min={0.25} max={4} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="space-y-1">
                <span>Playback Mode</span>
                <select value={playMode} onChange={(e) => setPlayMode(e.target.value as 'normal' | 'reverse' | 'boomerang')} className="input-field">
                  <option value="normal">Normal</option>
                  <option value="reverse">Reverse</option>
                  <option value="boomerang">Boomerang (Forward + Back)</option>
                </select>
              </label>
            </div>
          )}

          {mode === 'split' && (
            <label className="block max-w-xs space-y-1">
              <span>Split into <strong>{splitParts}</strong> equal GIF clips</span>
              <input type="range" min={2} max={Math.min(10, Math.max(2, decoded.frames.length))} value={splitParts} onChange={(e) => setSplitParts(Number(e.target.value))} className="w-full range-slider" />
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button onClick={handleRun} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {mode === 'extract' ? 'Extract All Frames' : mode === 'split' ? 'Split GIF' : 'Process GIF'}
            </button>
          </div>
        </div>
      )}

      {/* Single GIF Result */}
      {outUrl && outBlob && file && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono">
              {formatBytes(file.size)} → <strong>{formatBytes(outBlob.size)}</strong>{' '}
              <span className={formatPercentSaved(file.size, outBlob.size).isSmaller ? 'text-emerald-500 font-semibold' : 'text-amber-500'}>
                ({formatPercentSaved(file.size, outBlob.size).label})
              </span>
            </span>
            <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, 'gif', `-${mode}`))} className="btn-primary !py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Download GIF
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {origUrl && (
              <div className="checkerboard rounded-xl p-3 flex flex-col items-center gap-2">
                <span className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text-soft)' }}>Original</span>
                <img src={origUrl} alt="Original GIF" className="max-h-72 max-w-full" />
              </div>
            )}
            <div className="checkerboard rounded-xl p-3 flex flex-col items-center gap-2">
              <span className="text-[11px] font-semibold uppercase text-emerald-500">Processed</span>
              <img src={outUrl} alt="Processed GIF" className="max-h-72 max-w-full" />
            </div>
          </div>
        </div>
      )}

      {/* Extracted Frames Grid */}
      {frameUrls.length > 0 && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{frameUrls.length} Extracted Frames</p>
            <button
              onClick={() => {
                const timingJson = new Blob([JSON.stringify(frameUrls.map((f) => ({ frame: f.idx, delayMs: f.delay })), null, 2)], { type: 'application/json' });
                downloadAsZip(
                  [
                    ...frameUrls.map((f) => ({ blob: f.blob, filename: `frame-${String(f.idx).padStart(4, '0')}.png` })),
                    { blob: timingJson, filename: 'timings.json' },
                  ],
                  'gif-frames.zip'
                );
              }}
              className="btn-primary !py-1.5 text-xs"
            >
              <Archive className="h-3.5 w-3.5" /> Download All (ZIP)
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-96 overflow-y-auto">
            {frameUrls.map((f) => (
              <div key={f.idx} className="rounded-lg border p-1.5 text-center space-y-1" style={{ borderColor: 'var(--border)' }}>
                <img src={f.url} alt={`Frame ${f.idx}`} className="w-full h-16 object-contain checkerboard rounded" />
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span>#{f.idx} ({f.delay}ms)</span>
                  <button onClick={() => triggerDownload(f.blob, `frame-${f.idx}.png`)} className="text-indigo-400 hover:underline cursor-pointer">Save</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Split Parts */}
      {splitBlobs.length > 0 && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{splitBlobs.length} GIF Segments</p>
            <button onClick={() => downloadAsZip(splitBlobs.map((s) => ({ blob: s.blob, filename: s.label })), 'split-gifs.zip')} className="btn-primary !py-1.5 text-xs">
              <Archive className="h-3.5 w-3.5" /> Download ZIP
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {splitBlobs.map((s) => (
              <div key={s.label} className="rounded-xl border p-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
                <img src={s.url} alt={s.label} className="w-full max-h-40 object-contain checkerboard rounded" />
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono">{s.label} ({formatBytes(s.blob.size)})</span>
                  <button onClick={() => triggerDownload(s.blob, s.label)} className="btn-secondary !py-1 !px-2 text-[11px]">Save</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
