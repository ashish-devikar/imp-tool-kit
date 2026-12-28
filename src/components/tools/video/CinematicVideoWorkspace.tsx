import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Music,
  ImagePlus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Film,
  Sparkles,
  Loader2,
  Ban,
} from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import {
  buildTimeline,
  CINEMATIC_TEMPLATES,
  createGrainTexture,
  createParticles,
  getAspectDimensions,
  getCinematicTemplate,
  renderCinematicFrame,
  renderCinematicVideoWebM,
  type AspectPresetId,
  type CinematicRenderSettings,
  type CinematicStyleId,
  type FitMode,
  type MotionType,
  type TransitionType,
} from '@/lib/video/cinematicEngine';
import { runFFmpegJob } from '@/lib/video/ffmpegClient';
import { loadImageElement } from '@/lib/image/engine';
import { formatBytes, formatDuration, triggerDownload } from '@/lib/format';

interface PhotoItem {
  id: string;
  file: File;
  url: string;
  img: HTMLImageElement;
}

export function CinematicVideoWorkspace() {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);

  const [settings, setSettings] = useState<CinematicRenderSettings>({
    styleId: 'cinematic-film',
    aspect: '16:9',
    hd: false,
    fitMode: 'blur-fit',
    transition: 'auto',
    motion: 'auto',
    slideDurationSec: 4,
    transitionSec: 0.9,
    syncToSong: true,
    songStartSec: 0,
    songVolume: 0.85,
    fadeOutAudio: true,
    grainOverride: 0.16,
    vignetteOverride: 0.55,
    showParticles: true,
    showLightLeak: true,
    openingTitle: 'Cinematic Memories',
    openingSubtitle: 'Made locally with ImpToolKit',
    endingText: 'The End',
    fps: 30,
  });

  // Live preview state
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const playStartRef = useRef<number>(0);
  const rafPreviewRef = useRef<number>(0);
  const grainRef = useRef<HTMLCanvasElement | null>(null);

  // Render & Export state
  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [renderStatus, setRenderStatus] = useState('');
  const [outWebm, setOutWebm] = useState<Blob | null>(null);
  const [outWebmUrl, setOutWebmUrl] = useState<string | null>(null);
  const [mp4Busy, setMp4Busy] = useState(false);
  const [mp4Pct, setMp4Pct] = useState(0);
  const [mp4Status, setMp4Status] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const toast = useToast();

  useEffect(() => {
    grainRef.current = createGrainTexture(256);
    return () => {
      cancelAnimationFrame(rafPreviewRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (outWebmUrl) URL.revokeObjectURL(outWebmUrl);
    };
  }, [audioUrl, outWebmUrl]);

  const activeTemplate = useMemo(() => getCinematicTemplate(settings.styleId), [settings.styleId]);
  const particles = useMemo(
    () => createParticles(activeTemplate.particles === 'bokeh' ? 20 : 42, activeTemplate.particles),
    [activeTemplate.particles]
  );

  const availSongSec = audioFile && audioDuration > settings.songStartSec ? audioDuration - settings.songStartSec : 0;
  const timeline = useMemo(
    () =>
      buildTimeline(
        photos.length,
        settings.slideDurationSec,
        settings.transitionSec,
        settings.syncToSong && availSongSec > 1 ? Math.min(availSongSec, Math.max(photos.length * 8, 20)) : undefined
      ),
    [photos.length, settings.slideDurationSec, settings.transitionSec, settings.syncToSong, availSongSec]
  );

  const dims = useMemo(() => getAspectDimensions(settings.aspect, settings.hd), [settings.aspect, settings.hd]);

  // Select template & sync style defaults
  const applyTemplate = (id: CinematicStyleId) => {
    const t = getCinematicTemplate(id);
    setSettings((s) => ({
      ...s,
      styleId: id,
      transition: 'auto',
      motion: 'auto',
      slideDurationSec: t.defaultSlideSec,
      transitionSec: t.defaultTransitionSec,
      grainOverride: t.filmGrain,
      vignetteOverride: t.vignette,
      showParticles: t.particles !== 'none',
      showLightLeak: t.lightLeak,
    }));
  };

  // Add images
  const handleAddPhotos = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp)$/i.test(f.name));
    if (!valid.length) {
      toast.error('Please upload valid image files (JPG, PNG, WebP).');
      return;
    }
    const loaded: PhotoItem[] = [];
    for (const f of valid) {
      try {
        const { img } = await loadImageElement(f);
        loaded.push({
          id: `${Date.now()}_${Math.random()}`,
          file: f,
          url: URL.createObjectURL(f),
          img,
        });
      } catch {
        toast.error(`Skipped unreadable image: ${f.name}`);
      }
    }
    setPhotos((prev) => [...prev, ...loaded]);
    setOutWebm(null);
    if (outWebmUrl) URL.revokeObjectURL(outWebmUrl);
    setOutWebmUrl(null);
  };

  // Add song
  const handleAudio = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(f);
    setAudioFile(f);
    setAudioUrl(url);
    const probe = new Audio();
    probe.onloadedmetadata = () => {
      setAudioDuration(Number.isFinite(probe.duration) ? probe.duration : 0);
      toast.success(`Song loaded (${formatDuration(probe.duration || 0)}).`);
    };
    probe.onerror = () => toast.error('Could not read audio duration — try MP3, WAV, or M4A.');
    probe.src = url;
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    setPhotos((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  // Draw preview frame whenever scrubbed or settings change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !photos.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderCinematicFrame(
      ctx,
      canvas.width,
      canvas.height,
      playTime,
      photos.map((p) => p.img),
      timeline,
      settings,
      particles,
      grainRef.current,
      activeTemplate.beatPulse ? 0.35 * (0.5 + 0.5 * Math.sin(playTime * 7.5)) : 0
    );
  }, [playTime, photos, timeline, settings, particles, activeTemplate.beatPulse]);

  // Live preview playback loop
  useEffect(() => {
    if (!isPlaying || !photos.length || timeline.totalDurationSec <= 0) {
      cancelAnimationFrame(rafPreviewRef.current);
      previewAudioRef.current?.pause();
      return;
    }
    const audioEl = previewAudioRef.current;
    if (audioEl && audioUrl) {
      audioEl.volume = Math.max(0, Math.min(1, settings.songVolume));
      audioEl.currentTime = Math.min(Math.max(0, audioDuration - 0.1), settings.songStartSec + playTime);
      audioEl.play().catch(() => {});
    }
    playStartRef.current = performance.now() - playTime * 1000;

    const step = () => {
      const elapsed = (performance.now() - playStartRef.current) / 1000;
      if (elapsed >= timeline.totalDurationSec) {
        setPlayTime(0);
        setIsPlaying(false);
        audioEl?.pause();
        return;
      }
      setPlayTime(elapsed);
      rafPreviewRef.current = requestAnimationFrame(step);
    };
    rafPreviewRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafPreviewRef.current);
      audioEl?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  const handleRender = async () => {
    if (!photos.length) {
      toast.error('Upload at least 1 photo first.');
      return;
    }
    setIsPlaying(false);
    previewAudioRef.current?.pause();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRendering(true);
    setRenderPct(2);
    setRenderStatus('Preparing cinematic renderer…');
    try {
      const res = await renderCinematicVideoWebM({
        imageFiles: photos.map((p) => p.file),
        audioFile,
        audioDurationSec: audioDuration,
        settings,
        signal: ctrl.signal,
        onProgress: (p, s) => {
          setRenderPct(p);
          setRenderStatus(s);
        },
      });
      if (outWebmUrl) URL.revokeObjectURL(outWebmUrl);
      setOutWebm(res.blob);
      setOutWebmUrl(URL.createObjectURL(res.blob));
      toast.success(`Video ready! ${res.width}×${res.height} · ${formatBytes(res.blob.size)}`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      } else {
        toast.info('Rendering cancelled.');
      }
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  const handleDownloadMp4 = async () => {
    if (!outWebm) return;
    setMp4Busy(true);
    setMp4Pct(5);
    setMp4Status('Loading local FFmpeg.wasm…');
    try {
      const webmFile = new File([outWebm], 'cinematic.webm', { type: outWebm.type || 'video/webm' });
      const { blob } = await runFFmpegJob({
        inputFile: webmFile,
        inputExt: 'webm',
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        onProgress: (p, s) => {
          setMp4Pct(p);
          if (s) setMp4Status(s);
        },
        argsBuilder: (inN, outN) => [
          '-i', inN,
          '-c:v', 'libx264',
          '-preset', 'ultrafast',
          '-crf', '22',
          '-pix_fmt', 'yuv420p',
          '-c:a', 'aac',
          '-b:a', '160k',
          '-movflags', '+faststart',
          '-y', outN,
        ],
      });
      triggerDownload(blob, `cinematic-${settings.styleId}.mp4`);
      toast.success(`Downloaded MP4 (${formatBytes(blob.size)})!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setMp4Busy(false);
    }
  };

  const previewW = settings.aspect === '9:16' ? 360 : settings.aspect === '4:5' ? 432 : settings.aspect === '1:1' ? 480 : 640;
  const previewH = settings.aspect === '9:16' ? 640 : settings.aspect === '4:5' ? 540 : settings.aspect === '1:1' ? 480 : 360;

  return (
    <div className="space-y-6">
      {audioUrl && <audio ref={previewAudioRef} src={audioUrl} className="hidden" preload="auto" />}

      {/* Step 1: Upload Images & Song */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          <Dropzone
            compact
            multiple
            accept="image/*"
            onFiles={handleAddPhotos}
            title={photos.length ? `Add more photos (${photos.length} loaded)` : '1. Upload Photos for Your Video'}
            subtitle="JPG, PNG, WebP · Drag multiple photos to build your montage"
          />

          {photos.length > 0 && (
            <div className="panel-card p-3 flex items-center gap-2 overflow-x-auto">
              {photos.map((p, idx) => (
                <div key={p.id} className="relative group shrink-0 w-20 h-20 rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                  <span className="absolute top-1 left-1 rounded bg-black/70 text-white text-[9px] font-mono px-1">{idx + 1}</span>
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 transition-opacity">
                    <button onClick={() => movePhoto(idx, -1)} className="text-white p-0.5 cursor-pointer" title="Move left"><ArrowLeft className="h-3.5 w-3.5" /></button>
                    <button onClick={() => movePhoto(idx, 1)} className="text-white p-0.5 cursor-pointer" title="Move right"><ArrowRight className="h-3.5 w-3.5" /></button>
                    <button onClick={() => removePhoto(p.id)} className="text-red-400 p-0.5 cursor-pointer" title="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
              <button
                onClick={() => {
                  photos.forEach((p) => URL.revokeObjectURL(p.url));
                  setPhotos([]);
                }}
                className="btn-secondary !p-2 shrink-0 text-xs text-red-400"
                title="Clear all photos"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Song Upload */}
        <div className="panel-card p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-soft)' }}>
                <Music className="h-3.5 w-3.5 text-indigo-400" />
                2. Background Song
              </p>
              {audioFile && (
                <button
                  onClick={() => {
                    if (audioUrl) URL.revokeObjectURL(audioUrl);
                    setAudioFile(null);
                    setAudioUrl(null);
                    setAudioDuration(0);
                  }}
                  className="text-[11px] text-red-400 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <Dropzone
              compact
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
              onFiles={handleAudio}
              title={audioFile ? audioFile.name : 'Upload Song / Music'}
              subtitle={audioDuration ? `Duration: ${formatDuration(audioDuration)}` : 'MP3, WAV, M4A, OGG (optional)'}
            />
          </div>

          {audioFile && (
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Start (sec)</span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, Math.floor(audioDuration - 1))}
                    value={settings.songStartSec}
                    onChange={(e) => setSettings((s) => ({ ...s, songStartSec: Math.max(0, Number(e.target.value)) }))}
                    className="input-field font-mono !py-1.5"
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Volume ({Math.round(settings.songVolume * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.songVolume * 100)}
                    onChange={(e) => setSettings((s) => ({ ...s, songVolume: Number(e.target.value) / 100 }))}
                    className="w-full range-slider mt-2"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={settings.syncToSong} onChange={(e) => setSettings((s) => ({ ...s, syncToSong: e.target.checked }))} />
                  <span>Sync to song</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={settings.fadeOutAudio} onChange={(e) => setSettings((s) => ({ ...s, fadeOutAudio: e.target.checked }))} />
                  <span>Smooth fade-out</span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Modern Video Styles Showcase */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            3. Choose Modern Video Style ({CINEMATIC_TEMPLATES.length} Templates)
          </h2>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Active: <strong className="text-indigo-400">{activeTemplate.name}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CINEMATIC_TEMPLATES.map((tpl) => {
            const selected = settings.styleId === tpl.id;
            return (
              <button
                key={tpl.id}
                onClick={() => applyTemplate(tpl.id)}
                className={`group relative rounded-2xl border overflow-hidden text-left transition-all cursor-pointer ${
                  selected ? 'ring-2 ring-indigo-500 border-indigo-500 scale-[1.01]' : 'hover:border-indigo-500/40'
                }`}
                style={{ backgroundColor: 'var(--surface)', borderColor: selected ? undefined : 'var(--border)' }}
              >
                <div className="h-16 sm:h-20 relative p-2.5 flex flex-col justify-between" style={{ background: tpl.previewGradient }}>
                  <span className="self-end rounded-md bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white tracking-wider">
                    {tpl.badge}
                  </span>
                  <span className="font-semibold text-xs text-white drop-shadow">{tpl.name}</span>
                </div>
                <p className="p-2.5 text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  {tpl.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 3: Live Preview + Customization Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Canvas Preview */}
        <div className="lg:col-span-7 panel-card p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
              Live Preview ({dims.width}×{dims.height} · {formatDuration(timeline.totalDurationSec)})
            </span>
            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {formatDuration(playTime)} / {formatDuration(timeline.totalDurationSec)}
            </span>
          </div>

          <div className="rounded-xl overflow-hidden bg-black flex items-center justify-center min-h-[280px] max-h-[460px]">
            {photos.length === 0 ? (
              <div className="p-10 text-center space-y-2 text-slate-400">
                <ImagePlus className="h-8 w-8 mx-auto opacity-60" />
                <p className="text-sm font-medium">Upload photos above to preview your cinematic video</p>
                <p className="text-xs opacity-75">Switch between all 8 modern styles with instant live rendering</p>
              </div>
            ) : (
              <canvas
                ref={previewCanvasRef}
                width={previewW}
                height={previewH}
                className="max-h-[440px] max-w-full w-auto h-auto"
              />
            )}
          </div>

          {photos.length > 0 && (
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="btn-primary !py-1.5 !px-3 text-xs shrink-0"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause' : 'Preview'}
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setPlayTime(0);
                }}
                className="btn-secondary !p-1.5 shrink-0"
                title="Restart preview"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, timeline.totalDurationSec)}
                step={0.05}
                value={playTime}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlayTime(Number(e.target.value));
                }}
                className="flex-1 range-slider"
              />
            </div>
          )}
        </div>

        {/* Controls Panel */}
        <div className="lg:col-span-5 panel-card p-4 space-y-4 text-xs">
          <div className="space-y-2">
            <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Format &amp; Aspect Ratio</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['16:9', '16:9 Cinema / YT'],
                  ['9:16', '9:16 Reels / Shorts'],
                  ['1:1', '1:1 Square Post'],
                  ['4:5', '4:5 Portrait'],
                ] as Array<[AspectPresetId, string]>
              ).map(([a, label]) => (
                <button
                  key={a}
                  onClick={() => setSettings((s) => ({ ...s, aspect: a }))}
                  className={`rounded-lg py-1.5 px-2 border font-medium cursor-pointer ${settings.aspect === a ? 'bg-indigo-600 text-white border-indigo-600' : ''}`}
                  style={settings.aspect === a ? undefined : { borderColor: 'var(--border)' }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={settings.hd} onChange={(e) => setSettings((s) => ({ ...s, hd: e.target.checked }))} />
                <span>Full HD 1080p export</span>
              </label>
              <select value={settings.fitMode} onChange={(e) => setSettings((s) => ({ ...s, fitMode: e.target.value as FitMode }))} className="input-field !w-auto !py-1">
                <option value="blur-fit">Smart Blur Backdrop</option>
                <option value="cover">Cover Fill (Crop)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Transition</span>
              <select value={settings.transition} onChange={(e) => setSettings((s) => ({ ...s, transition: e.target.value as TransitionType }))} className="input-field !py-1.5">
                <option value="auto">Auto (Template)</option>
                <option value="crossfade">Crossfade</option>
                <option value="zoom-in">Zoom Punch</option>
                <option value="slide-left">Slide Left</option>
                <option value="slide-up">Slide Up</option>
                <option value="wipe">Wipe Reveal</option>
                <option value="flash">Flash Cut</option>
                <option value="fade-black">Fade Through Black</option>
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Camera Motion</span>
              <select value={settings.motion} onChange={(e) => setSettings((s) => ({ ...s, motion: e.target.value as MotionType }))} className="input-field !py-1.5">
                <option value="auto">Auto (Template)</option>
                <option value="mix">Dynamic Mix</option>
                <option value="zoom-in">Slow Zoom In</option>
                <option value="zoom-out">Slow Zoom Out</option>
                <option value="pan-left">Pan Left</option>
                <option value="pan-right">Pan Right</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span>Photo Duration: <strong>{settings.slideDurationSec.toFixed(1)}s</strong></span>
              <input type="range" min={1.5} max={8} step={0.1} value={settings.slideDurationSec} onChange={(e) => setSettings((s) => ({ ...s, slideDurationSec: Number(e.target.value) }))} className="w-full range-slider" />
            </label>
            <label className="space-y-1">
              <span>Film Grain: <strong>{Math.round(settings.grainOverride * 100)}%</strong></span>
              <input type="range" min={0} max={45} value={Math.round(settings.grainOverride * 100)} onChange={(e) => setSettings((s) => ({ ...s, grainOverride: Number(e.target.value) / 100 }))} className="w-full range-slider" />
            </label>
            <label className="space-y-1">
              <span>Vignette: <strong>{Math.round(settings.vignetteOverride * 100)}%</strong></span>
              <input type="range" min={0} max={85} value={Math.round(settings.vignetteOverride * 100)} onChange={(e) => setSettings((s) => ({ ...s, vignetteOverride: Number(e.target.value) / 100 }))} className="w-full range-slider" />
            </label>
            <div className="flex flex-col justify-center gap-1.5">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={settings.showParticles} onChange={(e) => setSettings((s) => ({ ...s, showParticles: e.target.checked }))} />Particles / Bokeh</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={settings.showLightLeak} onChange={(e) => setSettings((s) => ({ ...s, showLightLeak: e.target.checked }))} />Light Leaks</label>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Cinematic Titles (Optional)</p>
            <input value={settings.openingTitle} onChange={(e) => setSettings((s) => ({ ...s, openingTitle: e.target.value }))} placeholder="Opening Title" className="input-field !py-1.5" />
            <div className="grid grid-cols-2 gap-2">
              <input value={settings.openingSubtitle} onChange={(e) => setSettings((s) => ({ ...s, openingSubtitle: e.target.value }))} placeholder="Subtitle" className="input-field !py-1.5" />
              <input value={settings.endingText} onChange={(e) => setSettings((s) => ({ ...s, endingText: e.target.value }))} placeholder="Outro Text" className="input-field !py-1.5" />
            </div>
          </div>

          <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
            {rendering && <ProgressBar value={renderPct} label={renderStatus} />}
            <div className="flex gap-2">
              {rendering && (
                <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
                  <Ban className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
              <button
                onClick={handleRender}
                disabled={rendering || photos.length === 0}
                className="btn-primary flex-1 !py-2.5"
              >
                {rendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
                {rendering ? 'Rendering Cinematic Video…' : `Create Video (${formatDuration(timeline.totalDurationSec)})`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Rendered Video Output */}
      {outWebmUrl && outWebm && (
        <div className="panel-card p-5 space-y-4 border-emerald-500/30 bg-emerald-500/[0.04]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-emerald-500">Your Cinematic Video is Ready!</p>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {dims.width}×{dims.height} · {activeTemplate.name} · {formatBytes(outWebm.size)} (WebM)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => triggerDownload(outWebm, `cinematic-${settings.styleId}.webm`)}
                className="btn-secondary text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Download WebM
              </button>
              <button
                onClick={handleDownloadMp4}
                disabled={mp4Busy}
                className="btn-primary text-xs"
              >
                {mp4Busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {mp4Busy ? 'Converting to MP4…' : 'Convert & Download MP4'}
              </button>
            </div>
          </div>

          {mp4Busy && <ProgressBar value={mp4Pct} label={mp4Status} />}

          <video src={outWebmUrl} controls className="w-full max-h-[440px] rounded-xl bg-black" />
        </div>
      )}
    </div>
  );
}
