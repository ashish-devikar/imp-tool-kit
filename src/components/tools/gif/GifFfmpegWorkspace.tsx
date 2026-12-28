import { useRef, useState } from 'react';
import { Download, Play, Loader2, Ban } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { runFFmpegJob } from '@/lib/video/ffmpegClient';
import { formatBytes, formatPercentSaved, replaceExtension, triggerDownload } from '@/lib/format';

export function GifFfmpegWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const target = (preset?.target as 'mp4' | 'webp') || 'mp4';
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toast = useToast();

  const handleConvert = async () => {
    if (!file) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setProgress(5);
    try {
      const { blob } = await runFFmpegJob({
        inputFile: file,
        inputExt: 'gif',
        outputExt: target,
        outputMime: target === 'mp4' ? 'video/mp4' : 'image/webp',
        signal: ctrl.signal,
        onProgress: (p, s) => {
          setProgress(p);
          if (s) setStatus(s);
        },
        argsBuilder: (inN, outN) =>
          target === 'mp4'
            ? ['-i', inN, '-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-y', outN]
            : ['-i', inN, '-c:v', 'libwebp', '-loop', '0', '-lossless', '0', '-q:v', '75', '-preset', 'default', '-an', '-y', outN],
      });
      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      toast.success(`Converted GIF → ${target.toUpperCase()} (${formatBytes(blob.size)}).`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/gif,.gif" onFiles={(fs) => { setFile(fs[0] ?? null); setOutBlob(null); }} title={`Drop a GIF to convert to ${target.toUpperCase()}`} compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>Selected: <strong>{file.name}</strong> ({formatBytes(file.size)})</span>
            <div className="flex gap-2">
              {busy && (
                <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
                  <Ban className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
              <button onClick={handleConvert} disabled={busy} className="btn-primary">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Convert to {target.toUpperCase()}
              </button>
            </div>
          </div>
          {busy && <ProgressBar value={progress} label={status || 'Working…'} />}
        </div>
      )}

      {outUrl && outBlob && file && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono">
              {formatBytes(file.size)} → <strong>{formatBytes(outBlob.size)}</strong> ({formatPercentSaved(file.size, outBlob.size).label})
            </span>
            <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, target))} className="btn-primary !py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Download {target.toUpperCase()}
            </button>
          </div>
          <div className="flex justify-center">
            {target === 'mp4' ? (
              <video src={outUrl} controls loop autoPlay muted className="max-h-96 max-w-full rounded-xl" />
            ) : (
              <img src={outUrl} alt="Animated WebP" className="max-h-96 max-w-full rounded-xl checkerboard" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
