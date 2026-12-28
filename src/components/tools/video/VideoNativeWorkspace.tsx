import { useEffect, useState } from 'react';
import { Camera, Download, Archive, Copy, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { captureVideoFrame, extractVideoFrames, probeNativeVideo, type NativeVideoMetadata } from '@/lib/video/nativeVideo';
import { checkWebCodecsSupport } from '@/lib/video/ffmpegClient';
import { inspectFile } from '@/lib/fileInspect';
import { copyToClipboard, downloadAsZip, downloadText, formatBytes, formatDuration, triggerDownload } from '@/lib/format';

export function VideoNativeWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'thumbnail' | 'metadata' | 'frames') || 'thumbnail';
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<NativeVideoMetadata | null>(null);
  const [fileSig, setFileSig] = useState<Awaited<ReturnType<typeof inspectFile>> | null>(null);
  const [seekSec, setSeekSec] = useState(0);
  const [thumbFmt, setThumbFmt] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [captured, setCaptured] = useState<{ blob: Blob; url: string; time: number } | null>(null);
  const [frameCount, setFrameCount] = useState(8);
  const [frames, setFrames] = useState<Array<{ blob: Blob; url: string; time: number; index: number }>>([]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (captured?.url) URL.revokeObjectURL(captured.url);
    frames.forEach((f) => URL.revokeObjectURL(f.url));
  }, [videoUrl, captured, frames]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(f));
    setCaptured(null);
    frames.forEach((fr) => URL.revokeObjectURL(fr.url));
    setFrames([]);
    try {
      const m = await probeNativeVideo(f);
      setMeta(m);
      setSeekSec(Math.min(1, m.duration / 4));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
      setMeta(null);
    }
    if (mode === 'metadata') {
      const sig = await inspectFile(f);
      setFileSig(sig);
    }
  };

  const handleCapture = async () => {
    if (!file) return;
    try {
      const res = await captureVideoFrame(file, seekSec, thumbFmt, 0.94);
      if (captured?.url) URL.revokeObjectURL(captured.url);
      setCaptured({ blob: res.blob, url: URL.createObjectURL(res.blob), time: res.time });
      toast.success(`Captured ${res.width}×${res.height} frame at ${formatDuration(res.time)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExtractFrames = async () => {
    if (!file || !meta) return;
    setBusy(true);
    setProgress(0);
    try {
      const count = Math.max(2, Math.min(60, frameCount));
      const step = meta.duration / count;
      const times = Array.from({ length: count }, (_, i) => i * step + step * 0.1);
      const list = await extractVideoFrames(file, times, thumbFmt, 0.9, 1280, setProgress);
      frames.forEach((fr) => URL.revokeObjectURL(fr.url));
      setFrames(list.map((it) => ({ ...it, url: URL.createObjectURL(it.blob) })));
      toast.success(`Extracted ${list.length} frames.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const codecs = checkWebCodecsSupport();

  return (
    <div className="space-y-5">
      <Dropzone accept="video/*" onFiles={handleFile} title="Drop a video file (instant native processing)" compact={Boolean(file)} />

      {file && meta && mode === 'metadata' && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{file.name}</h3>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const json = JSON.stringify({ ...meta, signature: fileSig?.detected, webCodecs: codecs }, null, 2);
                  if (await copyToClipboard(json)) toast.success('Copied JSON report.');
                }}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy JSON
              </button>
              <button
                onClick={() => downloadText(JSON.stringify({ ...meta, signature: fileSig?.detected, webCodecs: codecs }, null, 2), `${file.name}.metadata.json`, 'application/json')}
                className="btn-primary !py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Save JSON
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ['Resolution', `${meta.width} × ${meta.height}`],
              ['Duration', formatDuration(meta.duration)],
              ['Aspect Ratio', meta.aspectRatio],
              ['File Size', formatBytes(meta.size)],
              ['Browser MIME', meta.mimeType],
              ['Detected Header', fileSig?.detected.label || '—'],
              ['Magic Bytes', fileSig?.magicHex.slice(0, 23) || '—'],
              ['WebCodecs API', codecs.supported ? 'Supported' : 'Unavailable'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border p-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>{k}</p>
                <p className="font-mono font-medium mt-1 break-all">{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {file && videoUrl && meta && mode === 'thumbnail' && (
        <div className="space-y-4">
          <div className="panel-card p-4 space-y-3">
            <video src={videoUrl} controls className="w-full max-h-[380px] rounded-xl bg-black" />
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex-1 min-w-[200px] space-y-1">
                <span>Timestamp: <strong className="font-mono">{formatDuration(seekSec)}</strong> / {formatDuration(meta.duration)}</span>
                <input type="range" min={0} max={Math.max(0.1, meta.duration)} step={0.1} value={seekSec} onChange={(e) => setSeekSec(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <select value={thumbFmt} onChange={(e) => setThumbFmt(e.target.value as 'image/png' | 'image/jpeg')} className="input-field !w-auto">
                <option value="image/png">PNG (Lossless)</option>
                <option value="image/jpeg">JPG</option>
              </select>
              <button onClick={handleCapture} className="btn-primary">
                <Camera className="h-4 w-4" /> Capture Frame
              </button>
            </div>
          </div>
          {captured && (
            <div className="panel-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span>Captured at {formatDuration(captured.time)} ({formatBytes(captured.blob.size)})</span>
                <button onClick={() => triggerDownload(captured.blob, `thumbnail-${Math.round(captured.time)}s.${thumbFmt === 'image/png' ? 'png' : 'jpg'}`)} className="btn-primary !py-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Save Thumbnail
                </button>
              </div>
              <img src={captured.url} alt="Captured thumbnail" className="max-h-96 mx-auto rounded-xl" />
            </div>
          )}
        </div>
      )}

      {file && meta && mode === 'frames' && (
        <div className="space-y-4">
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="space-y-1 flex-1 min-w-[200px]">
              <span>Number of frames to extract: <strong>{frameCount}</strong></span>
              <input type="range" min={2} max={48} value={frameCount} onChange={(e) => setFrameCount(Number(e.target.value))} className="w-full range-slider" />
            </label>
            <select value={thumbFmt} onChange={(e) => setThumbFmt(e.target.value as 'image/png' | 'image/jpeg')} className="input-field !w-auto">
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG</option>
            </select>
            <button onClick={handleExtractFrames} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              Extract Frames
            </button>
          </div>

          {busy && <ProgressBar value={progress} label="Extracting frames locally…" />}

          {frames.length > 0 && (
            <div className="panel-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{frames.length} Extracted Frames</p>
                <button
                  onClick={() => downloadAsZip(frames.map((f) => ({ blob: f.blob, filename: `frame-${String(f.index).padStart(3, '0')}.${thumbFmt === 'image/png' ? 'png' : 'jpg'}` })), 'video-frames.zip')}
                  className="btn-primary !py-1.5 text-xs"
                >
                  <Archive className="h-3.5 w-3.5" /> Download ZIP
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-96 overflow-y-auto">
                {frames.map((f) => (
                  <div key={f.index} className="rounded-lg border p-1.5 space-y-1" style={{ borderColor: 'var(--border)' }}>
                    <img src={f.url} alt="" className="w-full h-20 object-cover rounded" />
                    <div className="flex justify-between text-[10px] font-mono">
                      <span>{formatDuration(f.time)}</span>
                      <button onClick={() => triggerDownload(f.blob, `frame-${f.index}.${thumbFmt === 'image/png' ? 'png' : 'jpg'}`)} className="text-indigo-400 hover:underline cursor-pointer">Save</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
