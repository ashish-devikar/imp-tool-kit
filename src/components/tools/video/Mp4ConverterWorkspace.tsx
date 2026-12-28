import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Play, Loader2, Ban, ArrowRight, ChevronDown } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import {
  buildMp4ConvertArgs,
  detectVideoPlatform,
  downloadUrlWithProgress,
  extractFilenameFromUrl,
  type Mp4ConvertSettings,
} from '@/lib/video/urlDownloader';
import { runFFmpegJob } from '@/lib/video/ffmpegClient';
import { formatBytes, formatPercentSaved, replaceExtension, splitFilename, triggerDownload } from '@/lib/format';

const QUALITY_PRESETS: Array<{ id: string; label: string; crf: number; hint: string }> = [
  { id: 'high', label: 'High Quality', crf: 19, hint: 'CRF 19 — sharp detail' },
  { id: 'balanced', label: 'Balanced', crf: 24, hint: 'CRF 24 — recommended' },
  { id: 'small', label: 'Compact', crf: 29, hint: 'CRF 29 — smallest size' },
];

export function Mp4ConverterWorkspace() {
  const [sourceTab, setSourceTab] = useState<'file' | 'url'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [settings, setSettings] = useState<Mp4ConvertSettings>({
    resolutionHeight: 0,
    crf: 24,
    videoBitrateKbps: 0,
    audioBitrateKbps: 128,
    fps: 0,
    streamCopy: false,
  });
  const [presetId, setPresetId] = useState('balanced');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [origBytes, setOrigBytes] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const toast = useToast();

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);

  const handleConvert = async () => {
    setLogs([]);
    setOutBlob(null);
    if (outUrl) URL.revokeObjectURL(outUrl);
    setOutUrl(null);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setProgress(3);

    try {
      let inputFile = file;

      if (sourceTab === 'url') {
        const det = detectVideoPlatform(urlInput);
        if (!det.valid) throw new Error(det.reason || 'Invalid URL.');
        if (!det.canDirectFetch) throw new Error(det.reason || 'Platform restricts browser downloading.');
        setStatus('Downloading permitted video URL locally…');
        const downloaded = await downloadUrlWithProgress(
          det.normalizedUrl,
          (p, loaded, total) => {
            setProgress(Math.round(p * 0.35));
            setStatus(total > 0 ? `Fetching ${formatBytes(loaded)} / ${formatBytes(total)}` : `Fetched ${formatBytes(loaded)}…`);
          },
          ctrl.signal
        );
        const fname = extractFilenameFromUrl(det.normalizedUrl, 'webm');
        inputFile = new File([downloaded], fname, { type: downloaded.type || 'video/webm' });
        setFile(inputFile);
      }

      if (!inputFile) {
        throw new Error('Please upload a video file or enter a direct video URL first.');
      }

      setOrigBytes(inputFile.size);
      const inExt = splitFilename(inputFile.name).ext || 'webm';
      setStatus('Loading local FFmpeg.wasm…');

      const { blob } = await runFFmpegJob({
        inputFile,
        inputExt: inExt,
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        signal: ctrl.signal,
        onLog: (line) => setLogs((prev) => [...prev.slice(-30), line]),
        onProgress: (p, s) => {
          const offset = sourceTab === 'url' ? 35 : 0;
          const span = sourceTab === 'url' ? 65 : 100;
          setProgress(offset + Math.round((p / 100) * span));
          if (s) setStatus(s);
        },
        argsBuilder: (inN, outN) => buildMp4ConvertArgs(inN, outN, settings),
      });

      setOutBlob(blob);
      setOutUrl(URL.createObjectURL(blob));
      toast.success(`Converted to MP4 (${formatBytes(blob.size)})!`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      } else {
        toast.info('Conversion cancelled.');
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-5">
      <div className="panel-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base">B. Convert Video to MP4 (H.264 + AAC)</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Convert WebM, MOV, MKV, AVI, FLV, WMV, M4V, MPEG &amp; 3GP locally via FFmpeg.wasm — zero uploads.
            </p>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setSourceTab('file')} className={sourceTab === 'file' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Upload File</button>
            <button onClick={() => setSourceTab('url')} className={sourceTab === 'url' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>From Direct URL</button>
          </div>
        </div>

        {sourceTab === 'file' ? (
          <Dropzone
            compact
            accept="video/*,.webm,.mov,.mkv,.avi,.flv,.wmv,.m4v,.mpeg,.mpg,.3gp,.mp4"
            onFiles={(fs) => { setFile(fs[0] ?? null); setOutBlob(null); }}
            title={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Drop a video file to convert to MP4'}
            subtitle="Supports WebM, MOV, MKV, AVI, FLV, WMV, M4V, MPEG, 3GP"
          />
        ) : (
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/clip.webm (direct CORS-accessible URL)"
            className="input-field font-mono text-xs sm:text-sm"
          />
        )}

        {/* Quality Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {QUALITY_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setPresetId(p.id);
                setSettings((s) => ({ ...s, crf: p.crf, videoBitrateKbps: 0, streamCopy: false }));
              }}
              className={`rounded-xl border p-3 text-left cursor-pointer ${
                !settings.streamCopy && settings.videoBitrateKbps === 0 && presetId === p.id
                  ? 'border-indigo-500 bg-indigo-500/10'
                  : 'hover:border-indigo-500/40'
              }`}
              style={!settings.streamCopy && settings.videoBitrateKbps === 0 && presetId === p.id ? undefined : { borderColor: 'var(--border)' }}
            >
              <p className="font-semibold">{p.label}</p>
              <p className="text-[11px] opacity-75">{p.hint}</p>
            </button>
          ))}
        </div>

        {/* Fine Output Controls */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Resolution</span>
            <select value={settings.resolutionHeight} onChange={(e) => setSettings((s) => ({ ...s, resolutionHeight: Number(e.target.value) }))} className="input-field">
              <option value={0}>Keep Original</option>
              <option value={2160}>2160p 4K</option>
              <option value={1440}>1440p 2K</option>
              <option value={1080}>1080p Full HD</option>
              <option value={720}>720p HD</option>
              <option value={480}>480p</option>
              <option value={360}>360p</option>
            </select>
          </label>

          <label className="space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Video Bitrate (kbps, 0=CRF)</span>
            <input type="number" min={0} max={25000} step={100} value={settings.videoBitrateKbps} onChange={(e) => setSettings((s) => ({ ...s, videoBitrateKbps: Math.max(0, Number(e.target.value)), streamCopy: false }))} className="input-field font-mono" />
          </label>

          <label className="space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Audio Bitrate</span>
            <select value={settings.audioBitrateKbps} onChange={(e) => setSettings((s) => ({ ...s, audioBitrateKbps: Number(e.target.value) }))} className="input-field">
              <option value={320}>320 kbps (Studio)</option>
              <option value={256}>256 kbps (High)</option>
              <option value={192}>192 kbps (Crisp)</option>
              <option value={128}>128 kbps (Standard)</option>
              <option value={96}>96 kbps (Compact)</option>
              <option value={64}>64 kbps (Small)</option>
              <option value={0}>No Audio (Mute)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Frame Rate (FPS)</span>
            <select value={settings.fps} onChange={(e) => setSettings((s) => ({ ...s, fps: Number(e.target.value) }))} className="input-field">
              <option value={0}>Keep Original</option>
              <option value={24}>24 FPS (Cinema)</option>
              <option value={25}>25 FPS (PAL)</option>
              <option value={30}>30 FPS (Standard)</option>
              <option value={60}>60 FPS (Smooth)</option>
            </select>
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" checked={settings.streamCopy} onChange={(e) => setSettings((s) => ({ ...s, streamCopy: e.target.checked }))} />
          <span>Fast lossless remux (copies streams verbatim when source is already H.264/AAC compatible)</span>
        </label>

        {busy && <ProgressBar value={progress} label={status} />}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <Link to="/tools/online-video-downloader" className="text-xs font-medium text-indigo-400 hover:underline flex items-center gap-1">
            Have a video link? Open Online Video Downloader <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <div className="flex gap-2">
            {busy && (
              <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
                <Ban className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
            <button onClick={handleConvert} disabled={busy || (sourceTab === 'file' ? !file : !urlInput.trim())} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {busy ? 'Converting…' : 'Convert to MP4'}
            </button>
          </div>
        </div>

        {logs.length > 0 && (
          <div className="text-xs">
            <button onClick={() => setShowLogs((v) => !v)} className="inline-flex items-center gap-1 text-indigo-400 hover:underline cursor-pointer">
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showLogs ? 'rotate-180' : ''}`} />
              {showLogs ? 'Hide' : 'Show'} FFmpeg Processing Logs
            </button>
            {showLogs && (
              <pre className="mt-2 rounded-xl border p-3 font-mono text-[10px] max-h-40 overflow-auto whitespace-pre-wrap" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                {logs.join('\n')}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Output Preview & Download */}
      {outBlob && outUrl && file && (
        <div className="panel-card p-5 space-y-3 border-emerald-500/30 bg-emerald-500/[0.05]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono">
              {formatBytes(origBytes)} → <strong>{formatBytes(outBlob.size)}</strong>{' '}
              <span className={formatPercentSaved(origBytes, outBlob.size).isSmaller ? 'text-emerald-500 font-semibold' : 'text-amber-500'}>
                ({formatPercentSaved(origBytes, outBlob.size).label})
              </span>
            </span>
            <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, 'mp4', '-converted'))} className="btn-primary text-xs">
              <Download className="h-4 w-4" /> Download MP4
            </button>
          </div>
          <video src={outUrl} controls className="w-full max-h-96 rounded-xl bg-black" />
        </div>
      )}
    </div>
  );
}
