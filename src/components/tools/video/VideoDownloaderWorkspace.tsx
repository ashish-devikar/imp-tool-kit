import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Ban,
  ShieldCheck,
  Film,
  Merge,
  ArrowRight,
  Info,
} from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import {
  buildAvMergeArgs,
  detectVideoPlatform,
  downloadUrlWithProgress,
  extractFilenameFromUrl,
  parseHlsPlaylist,
  probeVideoUrl,
  type PlatformDetection,
  type RealQualityOption,
  type VideoUrlInfo,
} from '@/lib/video/urlDownloader';
import { getFFmpeg, runFFmpegJob } from '@/lib/video/ffmpegClient';
import { formatBytes, formatDuration, splitFilename, triggerDownload } from '@/lib/format';

const SUPPORTED_BADGES = [
  { label: 'Direct MP4 / WebM / MOV', status: 'ok' },
  { label: 'Unencrypted HLS (.m3u8)', status: 'ok' },
  { label: 'YouTube / Instagram / FB / X / TikTok', status: 'restricted' },
];

export function VideoDownloaderWorkspace() {
  const [urlInput, setUrlInput] = useState('');
  const [detection, setDetection] = useState<PlatformDetection | null>(null);
  const [probing, setProbing] = useState(false);
  const [info, setInfo] = useState<VideoUrlInfo | null>(null);
  const [selectedQualityId, setSelectedQualityId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Download state
  const [downloading, setDownloading] = useState(false);
  const [dlPct, setDlPct] = useState(0);
  const [dlStatus, setDlStatus] = useState('');
  const [convertToMp4, setConvertToMp4] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Separate Audio + Video stream merger
  const [mergeVideo, setMergeVideo] = useState<File | null>(null);
  const [mergeAudio, setMergeAudio] = useState<File | null>(null);
  const [merging, setMerging] = useState(false);
  const [mergePct, setMergePct] = useState(0);
  const [mergeStatus, setMergeStatus] = useState('');
  const toast = useToast();

  useEffect(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setDetection(null);
      return;
    }
    setDetection(detectVideoPlatform(trimmed));
  }, [urlInput]);

  const handleDetect = async () => {
    setError(null);
    setInfo(null);
    setSelectedQualityId('');
    const det = detectVideoPlatform(urlInput);
    setDetection(det);

    if (!det.valid) {
      setError(det.reason || 'Invalid URL.');
      return;
    }
    if (!det.canDirectFetch) {
      setError(det.reason || `${det.label} restricts third-party browser downloading.`);
      return;
    }

    setProbing(true);
    try {
      const res = await probeVideoUrl(det.normalizedUrl);
      setInfo(res);
      setSelectedQualityId(res.qualities[0]?.id || '');
      toast.success(`Detected ${res.qualities.length} available quality option(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setProbing(false);
    }
  };

  const selectedQuality: RealQualityOption | undefined =
    info?.qualities.find((q) => q.id === selectedQualityId) ?? info?.qualities[0];

  const handleDownload = async () => {
    if (!info || !selectedQuality) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setDownloading(true);
    setDlPct(2);
    setDlStatus('Connecting to video source…');
    setError(null);

    try {
      let resultBlob: Blob;
      let outName = extractFilenameFromUrl(selectedQuality.url, selectedQuality.format || 'mp4');

      if (selectedQuality.kind === 'hls-variant') {
        setDlStatus('Fetching HLS playlist segments…');
        const plRes = await fetch(selectedQuality.url, { signal: ctrl.signal });
        if (!plRes.ok) throw new Error(`HTTP ${plRes.status} loading stream playlist.`);
        const parsed = parseHlsPlaylist(await plRes.text(), selectedQuality.url);
        if (parsed.isEncrypted) {
          throw new Error('Encrypted/DRM HLS streams cannot be downloaded.');
        }
        if (!parsed.segmentUrls.length) {
          throw new Error('No media segments found in the playlist.');
        }

        const segBuffers: Uint8Array[] = [];
        for (let i = 0; i < parsed.segmentUrls.length; i++) {
          if (ctrl.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
          const sr = await fetch(parsed.segmentUrls[i], { signal: ctrl.signal });
          if (!sr.ok) throw new Error(`Failed downloading segment ${i + 1} (HTTP ${sr.status}).`);
          segBuffers.push(new Uint8Array(await sr.arrayBuffer()));
          setDlPct(5 + Math.round(((i + 1) / parsed.segmentUrls.length) * 60));
          setDlStatus(`Downloading segment ${i + 1} / ${parsed.segmentUrls.length}…`);
        }

        // Concatenate TS segments and remux cleanly into playable MP4 via local FFmpeg.wasm
        const totalLen = segBuffers.reduce((s, b) => s + b.byteLength, 0);
        const merged = new Uint8Array(totalLen);
        let off = 0;
        for (const b of segBuffers) { merged.set(b, off); off += b.byteLength; }

        setDlStatus('Remuxing segments to MP4 locally via FFmpeg.wasm…');
        await getFFmpeg((p, s) => { setDlPct(65 + Math.round(p * 0.1)); if (s) setDlStatus(s); });
        const { blob } = await runFFmpegJob({
          inputFile: new File([merged], 'stream.ts', { type: 'video/mp2t' }),
          inputExt: 'ts',
          outputExt: 'mp4',
          outputMime: 'video/mp4',
          signal: ctrl.signal,
          onProgress: (p, s) => { setDlPct(75 + Math.round(p * 0.25)); if (s) setDlStatus(s); },
          argsBuilder: (inN, outN) => ['-i', inN, '-c', 'copy', '-movflags', '+faststart', '-y', outN],
        });
        resultBlob = blob;
        outName = `${info.title || 'stream'}.mp4`;
      } else {
        resultBlob = await downloadUrlWithProgress(
          selectedQuality.url,
          (pct, loaded, total) => {
            setDlPct(convertToMp4 ? Math.round(pct * 0.6) : pct);
            setDlStatus(
              total > 0
                ? `Downloading ${formatBytes(loaded)} / ${formatBytes(total)} (${pct}%)`
                : `Downloaded ${formatBytes(loaded)}…`
            );
          },
          ctrl.signal
        );

        if (convertToMp4 && selectedQuality.format !== 'mp4') {
          setDlStatus('Converting downloaded video to MP4 via local FFmpeg.wasm…');
          const { blob } = await runFFmpegJob({
            inputFile: new File([resultBlob], outName, { type: resultBlob.type }),
            inputExt: selectedQuality.format || 'webm',
            outputExt: 'mp4',
            outputMime: 'video/mp4',
            signal: ctrl.signal,
            onProgress: (p, s) => { setDlPct(60 + Math.round(p * 0.4)); if (s) setDlStatus(s); },
            argsBuilder: (inN, outN) => ['-i', inN, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-y', outN],
          });
          resultBlob = blob;
          outName = outName.replace(/\.[^.]+$/, '') + '.mp4';
        }
      }

      triggerDownload(resultBlob, outName);
      toast.success(`Downloaded ${outName} (${formatBytes(resultBlob.size)})!`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        toast.error(msg);
      } else {
        toast.info('Download cancelled.');
      }
    } finally {
      setDownloading(false);
      abortRef.current = null;
    }
  };

  const handleMergeAv = async () => {
    if (!mergeVideo || !mergeAudio) {
      toast.error('Please select both a video file and an audio file.');
      return;
    }
    setMerging(true);
    setMergePct(5);
    setMergeStatus('Loading local FFmpeg.wasm…');
    try {
      const audName = `aud_${Date.now()}.${splitFilename(mergeAudio.name).ext || 'm4a'}`;
      const audBytes = new Uint8Array(await mergeAudio.arrayBuffer());
      const { blob } = await runFFmpegJob({
        inputFile: mergeVideo,
        inputExt: splitFilename(mergeVideo.name).ext || 'mp4',
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        extraFiles: [{ name: audName, data: audBytes }],
        onProgress: (p, s) => { setMergePct(p); if (s) setMergeStatus(s); },
        argsBuilder: (inN, outN) => buildAvMergeArgs(inN, audName, outN),
      });
      triggerDownload(blob, `${splitFilename(mergeVideo.name).base}-merged.mp4`);
      toast.success(`Merged Audio + Video into MP4 (${formatBytes(blob.size)})!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section A: Download Video From Link */}
      <section className="panel-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base">A. Download Video From Link</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Paste a direct CORS-accessible video link or unencrypted HLS (<code>.m3u8</code>) stream. Social platform links are detected honestly without bypassing restrictions.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-500 px-2.5 py-1 text-[11px] font-medium">
            <ShieldCheck className="h-3.5 w-3.5" /> No API · No Cookies · No DRM Bypass
          </span>
        </div>

        {/* Platform capability pills */}
        <div className="flex flex-wrap gap-2 text-[11px]">
          {SUPPORTED_BADGES.map((b) => (
            <span
              key={b.label}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                b.status === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-500'
              }`}
            >
              {b.status === 'ok' ? <CheckCircle2 className="h-3 w-3" /> : <Info className="h-3 w-3" />}
              {b.label}
            </span>
          ))}
        </div>

        {/* URL input + Detect CTA */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleDetect()}
              placeholder="https://example.com/sample-video.mp4 or playlist.m3u8"
              className="input-field font-mono text-xs sm:text-sm !pr-28"
            />
            {detection && detection.valid && (
              <span
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                  detection.canDirectFetch ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {detection.label}
              </span>
            )}
          </div>
          <button onClick={handleDetect} disabled={probing || !urlInput.trim()} className="btn-primary shrink-0">
            {probing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Detect Video
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-500 leading-relaxed">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p>{error}</p>
              {detection?.valid && !detection.canDirectFetch && (
                <a href={detection.normalizedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline font-semibold">
                  Open official link <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Real Detected Video Card & Actual Available Qualities */}
        {info && (
          <div className="rounded-2xl border p-4 space-y-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <div className="flex flex-col sm:flex-row gap-4">
              {info.thumbnailDataUrl ? (
                <img src={info.thumbnailDataUrl} alt={info.title} className="w-full sm:w-52 h-32 object-cover rounded-xl bg-black border" style={{ borderColor: 'var(--border)' }} />
              ) : (
                <div className="w-full sm:w-52 h-32 rounded-xl bg-black/50 flex items-center justify-center text-slate-400">
                  <Film className="h-8 w-8" />
                </div>
              )}

              <div className="flex-1 space-y-2 text-xs">
                <h3 className="font-bold text-sm break-all">{info.title}</h3>
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono" style={{ color: 'var(--text-muted)' }}>
                  <span>Format: {info.format.toUpperCase()}</span>
                  {info.width && info.height && <span>{info.width}×{info.height}</span>}
                  {info.durationSec ? <span>{formatDuration(info.durationSec)}</span> : null}
                  {info.sizeBytes ? <span>{formatBytes(info.sizeBytes)}</span> : null}
                </div>
                {info.note && <p style={{ color: 'var(--text-muted)' }}>{info.note}</p>}

                {/* Only real detected qualities */}
                <div className="space-y-1.5 pt-1">
                  <p className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>
                    Available Qualities ({info.qualities.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {info.qualities.map((q) => (
                      <button
                        key={q.id}
                        onClick={() => setSelectedQualityId(q.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                          selectedQualityId === q.id ? 'bg-indigo-600 text-white border-indigo-600' : ''
                        }`}
                        style={selectedQualityId === q.id ? undefined : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        {q.label}
                        {q.bandwidthKbps ? ` · ${q.bandwidthKbps} kbps` : ''}
                        {q.estimatedBytes ? ` · ${formatBytes(q.estimatedBytes)}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {downloading && <ProgressBar value={dlPct} label={dlStatus} />}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              {selectedQuality?.kind === 'direct' && selectedQuality.format !== 'mp4' ? (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={convertToMp4} onChange={(e) => setConvertToMp4(e.target.checked)} />
                  <span>Auto-convert to MP4 (H.264/AAC via local FFmpeg.wasm)</span>
                </label>
              ) : <span />}

              <div className="flex flex-wrap items-center gap-2">
                {downloading && (
                  <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
                    <Ban className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
                {!info.corsReadable && selectedQuality && (
                  <a href={selectedQuality.url} target="_blank" rel="noopener noreferrer" download className="btn-secondary text-xs">
                    <ExternalLink className="h-3.5 w-3.5" /> Direct Link
                  </a>
                )}
                <button onClick={handleDownload} disabled={downloading || !selectedQuality} className="btn-primary">
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {downloading ? 'Downloading…' : 'Download Selected Quality'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Separate Audio + Video Stream Merger */}
      <section className="panel-card p-5 space-y-4">
        <div>
          <h2 className="font-bold text-base flex items-center gap-2">
            <Merge className="h-4 w-4 text-indigo-400" />
            Merge Separate Video &amp; Audio Streams (Local FFmpeg.wasm)
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Have a separate muted video file and audio track? Remux them into one playable MP4 losslessly (video stream-copied, audio encoded AAC 192 kbps).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Dropzone compact accept="video/*" onFiles={(fs) => setMergeVideo(fs[0] ?? null)} title={mergeVideo ? `Video: ${mergeVideo.name}` : 'Drop Video Track'} subtitle={mergeVideo ? formatBytes(mergeVideo.size) : 'MP4, WebM, MOV, MKV'} />
          <Dropzone compact accept="audio/*,.m4a,.mp3,.aac,.wav,.ogg" onFiles={(fs) => setMergeAudio(fs[0] ?? null)} title={mergeAudio ? `Audio: ${mergeAudio.name}` : 'Drop Audio Track'} subtitle={mergeAudio ? formatBytes(mergeAudio.size) : 'M4A, MP3, AAC, WAV, OGG'} />
        </div>

        {merging && <ProgressBar value={mergePct} label={mergeStatus} />}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/tools/video-to-mp4-converter" className="text-xs font-medium text-indigo-400 hover:underline flex items-center gap-1">
            Need Section B: Convert Video to MP4? Open MP4 Converter <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button onClick={handleMergeAv} disabled={merging || !mergeVideo || !mergeAudio} className="btn-primary text-xs">
            {merging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Merge className="h-4 w-4" />}
            Merge Into MP4
          </button>
        </div>
      </section>
    </div>
  );
}
