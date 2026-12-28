import { useEffect, useRef, useState } from 'react';
import { Play, Download, Ban, Loader2, Cpu } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { BatchQueue } from '@/components/ui/BatchQueue';
import { useBatchQueue } from '@/hooks/useBatchQueue';
import { useToast } from '@/components/ui/Toast';
import { checkWebCodecsSupport, runFFmpegJob, runFFmpegMultiPassGif } from '@/lib/video/ffmpegClient';
import { probeNativeVideo, type NativeVideoMetadata } from '@/lib/video/nativeVideo';
import {
  buildAudioExtractArgs,
  buildCompressArgs,
  buildCropArgs,
  buildMuteArgs,
  buildResizeArgs,
  buildRotateArgs,
  buildSpeedArgs,
  buildTrimArgs,
  videoMimeForExt,
  type VideoFormat,
  type VideoPreset,
} from '@/lib/video/commands';
import { formatBytes, formatDuration, formatPercentSaved, replaceExtension, splitFilename, triggerDownload } from '@/lib/format';

export function VideoStudioWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as string) || 'compress';
  const defaultTarget = (preset?.targetFormat as VideoFormat) || 'mp4';

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<NativeVideoMetadata | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outExt, setOutExt] = useState<string>(defaultTarget);
  const abortRef = useRef<AbortController | null>(null);

  // Controls
  const [compPreset, setCompPreset] = useState<VideoPreset>('balanced');
  const [targetFormat, setTargetFormat] = useState<VideoFormat>(defaultTarget);
  const [maxWidth, setMaxWidth] = useState<number>(0);
  const [bitrateKbps, setBitrateKbps] = useState<number>(0);
  const [resizeW, setResizeW] = useState(1280);
  const [resizeH, setResizeH] = useState(720);
  const [keepAspect, setKeepAspect] = useState(true);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [accurateTrim, setAccurateTrim] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 640, h: 480 });
  const [gifFps, setGifFps] = useState(12);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifStart, setGifStart] = useState(0);
  const [gifDur, setGifDur] = useState(5);
  const [mp3Bitrate, setMp3Bitrate] = useState(192);
  const [rotateMode, setRotateMode] = useState<'90cw' | '90ccw' | '180' | 'fliph' | 'flipv'>('90cw');
  const [speed, setSpeed] = useState(1.5);
  const [keepAudio, setKeepAudio] = useState(true);

  const batch = useBatchQueue(1); // Sequential for WASM safety
  const toast = useToast();
  const webCodecs = checkWebCodecsSupport();

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
  }, [previewUrl, outUrl]);

  const handleSingleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setOutBlob(null);
    if (outUrl) URL.revokeObjectURL(outUrl);
    setOutUrl(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(f));
    try {
      const m = await probeNativeVideo(f);
      setMeta(m);
      setTrimEnd(Number(m.duration.toFixed(1)) || 10);
      setGifDur(Math.min(6, Math.max(1, Number(m.duration.toFixed(1)) || 5)));
      setResizeW(m.width || 1280);
      setResizeH(m.height || 720);
      setCrop({ x: Math.round(m.width * 0.1), y: Math.round(m.height * 0.1), w: Math.round(m.width * 0.8), h: Math.round(m.height * 0.8) });
    } catch {
      setMeta(null);
    }
  };

  const handleBulkCompress = async () => {
    if (!batch.items.length) return;
    batch.resetStatuses();
    const snap = batch.items.map((i) => ({ ...i, status: 'pending' as const, progress: 0, result: undefined, error: undefined }));
    const res = await batch.processAll(async (f, onP, sig) => {
      const inExt = splitFilename(f.name).ext || 'mp4';
      const { blob } = await runFFmpegJob({
        inputFile: f,
        inputExt: inExt,
        outputExt: targetFormat,
        outputMime: videoMimeForExt(targetFormat),
        signal: sig,
        onProgress: (p) => onP(p),
        argsBuilder: (inN, outN) =>
          buildCompressArgs(inN, outN, { preset: compPreset, maxWidth, bitrateKbps, format: targetFormat }),
      });
      return {
        blob,
        filename: replaceExtension(f.name, targetFormat, '-compressed'),
        mimeType: videoMimeForExt(targetFormat),
      };
    }, snap);
    if (res.succeeded) toast.success(`Compressed ${res.succeeded} video(s).`);
  };

  const handleRun = async () => {
    if (!file) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setProgress(5);
    setStatusText('Preparing FFmpeg.wasm…');
    try {
      const inExt = splitFilename(file.name).ext || 'mp4';

      if (mode === 'to-gif') {
        const blob = await runFFmpegMultiPassGif(
          file,
          inExt,
          { start: gifStart, duration: gifDur, fps: gifFps, width: gifWidth },
          (p, s) => { setProgress(p); if (s) setStatusText(s); },
          ctrl.signal
        );
        if (outUrl) URL.revokeObjectURL(outUrl);
        setOutBlob(blob);
        setOutUrl(URL.createObjectURL(blob));
        setOutExt('gif');
        toast.success(`Created animated GIF (${formatBytes(blob.size)}).`);
        return;
      }

      let finalExt = mode === 'to-mp3' ? 'mp3' : mode === 'mute' ? inExt : mode === 'convert' || mode === 'compress' ? targetFormat : 'mp4';
      const { blob } = await runFFmpegJob({
        inputFile: file,
        inputExt: inExt,
        outputExt: finalExt,
        outputMime: videoMimeForExt(finalExt),
        signal: ctrl.signal,
        onProgress: (p, s) => { setProgress(p); if (s) setStatusText(s); },
        argsBuilder: (inN, outN) => {
          switch (mode) {
            case 'compress':
            case 'convert':
              return buildCompressArgs(inN, outN, { preset: compPreset, maxWidth, bitrateKbps, format: targetFormat });
            case 'resize':
              return buildResizeArgs(inN, outN, resizeW, resizeH, keepAspect);
            case 'trim':
              return buildTrimArgs(inN, outN, trimStart, trimEnd, accurateTrim);
            case 'crop':
              return buildCropArgs(inN, outN, { x: crop.x, y: crop.y, width: crop.w, height: crop.h });
            case 'to-mp3':
              return buildAudioExtractArgs(inN, outN, mp3Bitrate);
            case 'rotate':
              return buildRotateArgs(inN, outN, rotateMode);
            case 'mute':
              return buildMuteArgs(inN, outN);
            case 'speed':
              return buildSpeedArgs(inN, outN, speed, keepAudio);
            default:
              return buildCompressArgs(inN, outN, { preset: compPreset, format: targetFormat });
          }
        },
      });
      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      setOutExt(finalExt);
      toast.success(`Done! Output size: ${formatBytes(blob.size)}.`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      } else {
        toast.info('Video job cancelled.');
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  if (mode === 'bulk-compress') {
    return (
      <div className="space-y-5">
        <Dropzone accept="video/*" multiple onFiles={(fs) => batch.addFiles(fs)} title="Drop multiple videos to compress sequentially" />
        <div className="panel-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs items-end">
          <label className="space-y-1">
            <span>Compression Preset</span>
            <select value={compPreset} onChange={(e) => setCompPreset(e.target.value as VideoPreset)} className="input-field">
              <option value="original">Original (CRF 20)</option>
              <option value="balanced">Balanced (CRF 26)</option>
              <option value="maximum">Maximum (CRF 32)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Resolution Cap</span>
            <select value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} className="input-field">
              <option value={0}>Keep Original</option>
              <option value={1280}>720p (max 1280w)</option>
              <option value={854}>480p (max 854w)</option>
              <option value={640}>360p (max 640w)</option>
            </select>
          </label>
          <button onClick={handleBulkCompress} disabled={!batch.items.length || batch.isRunning} className="btn-primary h-[38px]">
            <Play className="h-4 w-4" /> Compress Queue ({batch.items.length})
          </button>
        </div>
        <BatchQueue
          items={batch.items}
          stats={batch.stats}
          isRunning={batch.isRunning}
          zipProgress={batch.zipProgress}
          onDownloadItem={batch.downloadItem}
          onDownloadZip={() => batch.downloadZip('imptoolkit-videos.zip')}
          onRemoveItem={batch.removeItem}
          onClearAll={batch.clearAll}
          onCancel={batch.cancelAll}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--border)' }}>
          <Cpu className="h-3 w-3 text-indigo-400" />
          Engine: Locally hosted FFmpeg.wasm (~31 MB cached on first run)
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--border)' }}>
          WebCodecs: {webCodecs.supported ? 'Available' : 'Fallback to WASM'}
        </span>
      </div>

      <Dropzone accept="video/*" onFiles={handleSingleFile} title="Drop a video file (recommended under 150 MB)" compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-4 space-y-4 text-xs">
          {previewUrl && (
            <video src={previewUrl} controls className="w-full max-h-[300px] rounded-xl bg-black" />
          )}

          {meta && (
            <p className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {file.name} · {meta.width}×{meta.height} · {formatDuration(meta.duration)} · {formatBytes(file.size)}
            </p>
          )}

          {(mode === 'compress' || mode === 'convert') && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span>Preset</span>
                <select value={compPreset} onChange={(e) => setCompPreset(e.target.value as VideoPreset)} className="input-field">
                  <option value="original">Original Quality</option>
                  <option value="balanced">Balanced</option>
                  <option value="maximum">Maximum Compression</option>
                </select>
              </label>
              <label className="space-y-1">
                <span>Output Format</span>
                <select value={targetFormat} onChange={(e) => setTargetFormat(e.target.value as VideoFormat)} className="input-field">
                  <option value="mp4">MP4 (H.264/AAC)</option>
                  <option value="webm">WebM (VP8/Vorbis)</option>
                  <option value="mov">MOV</option>
                  <option value="mkv">MKV</option>
                  <option value="avi">AVI</option>
                </select>
              </label>
              <label className="space-y-1">
                <span>Max Resolution</span>
                <select value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} className="input-field">
                  <option value={0}>Keep Original</option>
                  <option value={1920}>1080p (1920w)</option>
                  <option value={1280}>720p (1280w)</option>
                  <option value={854}>480p (854w)</option>
                  <option value={640}>360p (640w)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span>Custom Bitrate (kbps, 0=auto)</span>
                <input type="number" min={0} max={20000} step={100} value={bitrateKbps} onChange={(e) => setBitrateKbps(Number(e.target.value))} className="input-field font-mono" />
              </label>
            </div>
          )}

          {mode === 'resize' && (
            <div className="grid grid-cols-3 gap-3 items-end">
              <label className="space-y-1"><span>Width (px)</span><input type="number" value={resizeW} onChange={(e) => setResizeW(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="space-y-1"><span>Height (px)</span><input type="number" value={resizeH} onChange={(e) => setResizeH(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="flex items-center gap-2 pb-2 cursor-pointer"><input type="checkbox" checked={keepAspect} onChange={(e) => setKeepAspect(e.target.checked)} />Keep aspect ratio</label>
            </div>
          )}

          {mode === 'trim' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1"><span>Start (sec)</span><input type="number" min={0} step={0.1} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="space-y-1"><span>End (sec)</span><input type="number" min={0.1} step={0.1} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="flex items-center gap-2 pb-2 cursor-pointer"><input type="checkbox" checked={accurateTrim} onChange={(e) => setAccurateTrim(e.target.checked)} />Frame-accurate re-encode</label>
            </div>
          )}

          {mode === 'crop' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <label key={k} className="space-y-1"><span className="uppercase">{k} (px)</span><input type="number" value={crop[k]} onChange={(e) => setCrop((c) => ({ ...c, [k]: Math.max(0, Number(e.target.value)) }))} className="input-field font-mono" /></label>
              ))}
            </div>
          )}

          {mode === 'to-gif' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1">Start (sec)<input type="number" min={0} step={0.5} value={gifStart} onChange={(e) => setGifStart(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="space-y-1">Duration (sec)<input type="number" min={0.5} max={30} step={0.5} value={gifDur} onChange={(e) => setGifDur(Number(e.target.value))} className="input-field font-mono" /></label>
              <label className="space-y-1">FPS ({gifFps})<input type="range" min={5} max={24} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value))} className="w-full range-slider" /></label>
              <label className="space-y-1">Width (px)<input type="number" min={120} max={1200} step={20} value={gifWidth} onChange={(e) => setGifWidth(Number(e.target.value))} className="input-field font-mono" /></label>
            </div>
          )}

          {mode === 'to-mp3' && (
            <label className="block max-w-xs space-y-1">
              <span>Audio Bitrate</span>
              <select value={mp3Bitrate} onChange={(e) => setMp3Bitrate(Number(e.target.value))} className="input-field">
                <option value={128}>128 kbps (Compact)</option>
                <option value={192}>192 kbps (Balanced)</option>
                <option value={256}>256 kbps (High)</option>
                <option value={320}>320 kbps (Max)</option>
              </select>
            </label>
          )}

          {mode === 'rotate' && (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['90cw', 'Rotate 90° CW'],
                  ['90ccw', 'Rotate 90° CCW'],
                  ['180', 'Rotate 180°'],
                  ['fliph', 'Flip Horizontal'],
                  ['flipv', 'Flip Vertical'],
                ] as const
              ).map(([m, label]) => (
                <button key={m} onClick={() => setRotateMode(m)} className={rotateMode === m ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>{label}</button>
              ))}
            </div>
          )}

          {mode === 'speed' && (
            <div className="flex flex-wrap items-center gap-6">
              <label className="space-y-1 flex-1 max-w-xs">
                <span>Speed: <strong>{speed}×</strong></span>
                <input type="range" min={0.25} max={4} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={keepAudio} onChange={(e) => setKeepAudio(e.target.checked)} />
                Keep &amp; tempo-sync audio
              </label>
            </div>
          )}

          {busy && <ProgressBar value={progress} label={statusText} />}

          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            {busy && (
              <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
                <Ban className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
            <button onClick={handleRun} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {busy ? 'Processing Locally…' : 'Start Processing'}
            </button>
          </div>
        </div>
      )}

      {outUrl && outBlob && file && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono">
              {formatBytes(file.size)} → <strong>{formatBytes(outBlob.size)}</strong> ({formatPercentSaved(file.size, outBlob.size).label})
            </span>
            <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, outExt, `-${mode}`))} className="btn-primary !py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Download {outExt.toUpperCase()}
            </button>
          </div>
          {outExt === 'mp3' ? (
            <audio src={outUrl} controls className="w-full" />
          ) : outExt === 'gif' ? (
            <img src={outUrl} alt="Converted GIF" className="max-h-96 mx-auto rounded-xl" />
          ) : (
            <video src={outUrl} controls className="w-full max-h-96 rounded-xl bg-black" />
          )}
        </div>
      )}
    </div>
  );
}
