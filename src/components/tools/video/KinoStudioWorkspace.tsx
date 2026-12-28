import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Undo2,
  Redo2,
  Save,
  FolderOpen,
  FilePlus,
  Download,
  ChevronDown,
  Scissors,
  MousePointer2,
  Copy,
  SlidersHorizontal,
  Film,
  Sparkles,
  ImagePlus,
  Link2,
  Type,
  Layers,
  Music,
  Trash2,
  Loader2,
  Ban,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { StudioInspector } from './StudioInspector';
import type { SelectionTarget } from './StudioTimeline';
import {
  computeStudioTimeline,
  createHistoryState,
  DEFAULT_COLOR_GRADE,
  getExportDimensions,
  pushHistory,
  redoHistory,
  undoHistory,
  type AudioTrack,
  type ExportResolution,
  type MediaClip,
  type OverlayClip,
  type ReferenceStyleReport,
  type StudioAspectId,
  type StudioProject,
  type TextClip,
} from '@/lib/video/studioTypes';
import { getStudioTemplate, STUDIO_TEMPLATES, type StudioTemplate } from '@/lib/video/studioTemplates';
import { analyzeAudioFile } from '@/lib/video/beatDetect';
import { analyzeReferenceVideo, classifyUrlAccessibility } from '@/lib/video/referenceAnalyzer';
import {
  createGrainCanvas,
  createStudioParticles,
  estimateExportSizeMB,
  renderStudioFrame,
  type LoadedMediaMap,
} from '@/lib/video/studioRenderer';
import {
  COLOR_LOOK_PRESETS,
  DEFAULT_INTRO_OUTRO,
  DIRECTOR_STYLES,
  drawBrandLogo,
  exportProjectWavAudio,
  formatHhMmSs,
  formatSmpteTimecode,
  generateCmx3600Edl,
  generateFcpXml,
  renderSlateFrame,
  serializeProjectFile,
  type IntroOutroConfig,
  type IntroSlateStyle,
} from '@/lib/video/kinoExtras';
import {
  deleteStudioProject,
  listStudioProjects,
  loadStudioProject,
  saveStudioProject,
} from '@/lib/video/studioStorage';
import { runFFmpegJob } from '@/lib/video/ffmpegClient';
import { downloadText, formatBytes, makeId, triggerDownload } from '@/lib/format';
import { loadImageElement } from '@/lib/image/engine';
import { probeNativeVideo } from '@/lib/video/nativeVideo';

type LeftPaneTab = 'media' | 'styles' | 'reference' | 'text' | 'overlays';
type InspectorTab = 'clip' | 'project' | 'intro';
type ToolCursor = 'select' | 'razor';
type ExportFormatChoice = 'mp4' | 'webm' | 'wav';

const STICKERS = ['🔥', '✨', '❤️', '🎬', '⭐', '🎉', '💫', '🚀', '📸', '💎'];

function createEmptyProject(): StudioProject {
  const tpl = STUDIO_TEMPLATES[0];
  return {
    id: makeId('kino'),
    name: 'Kino_Studio_Master',
    updatedAt: Date.now(),
    templateId: tpl.id,
    aspect: '16:9',
    customWidth: 1920,
    customHeight: 1080,
    resolution: '1080p',
    fps: 30,
    letterbox: false,
    particles: 'dust',
    lightLeak: false,
    beatSyncEnabled: false,
    motionBlurLook: true,
    mediaClips: [],
    textClips: [],
    overlayClips: [],
    audioTracks: [],
    globalGrade: { ...COLOR_LOOK_PRESETS[0].grade },
  };
}

export function KinoStudioWorkspace() {
  const [history, setHistory] = useState(() => createHistoryState<StudioProject>(createEmptyProject()));
  const project = history.present;
  const [selection, setSelection] = useState<SelectionTarget>({ type: 'global' });

  // Pane & tool UI states
  const [leftTab, setLeftTab] = useState<LeftPaneTab>('media');
  const [mediaSubTab, setMediaSubTab] = useState<'all' | 'smart'>('all');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('project');
  const [toolCursor, setToolCursor] = useState<ToolCursor>('select');
  const [zoom, setZoom] = useState(1.5); // 1x..8x (maps to px/sec)

  // Kino-specific configs
  const [directorStyleId, setDirectorStyleId] = useState('showreel');
  const [colorLookId, setColorLookId] = useState('natural');
  const [targetDuration, setTargetDuration] = useState('auto');
  const [customDurSec, setCustomDurSec] = useState(30);
  const [colorTuneOpen, setColorTuneOpen] = useState(false);
  const [tune, setTune] = useState({ exposure: 0, brightness: 0, contrast: 0 });
  const [introOutro, setIntroOutro] = useState<IntroOutroConfig>(DEFAULT_INTRO_OUTRO);

  // Playback
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playTime, setPlayTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mutedPreview, setMutedPreview] = useState(false);
  const rafRef = useRef(0);
  const playStartRef = useRef(0);
  const grainRef = useRef<HTMLCanvasElement | null>(null);
  const mediaMapRef = useRef<LoadedMediaMap>({ images: new Map(), videos: new Map(), overlayImages: new Map() });
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const slateImagesRef = useRef<{ intro?: HTMLImageElement | null; outro?: HTMLImageElement | null; logo?: HTMLImageElement | null }>({});

  // Reference analyzer
  const [refUrl, setRefUrl] = useState('');
  const [refBusy, setRefBusy] = useState(false);
  const [refPct, setRefPct] = useState(0);
  const [refStatus, setRefStatus] = useState('');
  const [refNotice, setRefNotice] = useState<string | null>(null);
  const [refReport, setRefReport] = useState<ReferenceStyleReport | null>(null);

  // Export & modals
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportName, setExportName] = useState('Kino_Studio_Master');
  const [exportFormat, setExportFormat] = useState<ExportFormatChoice>('mp4');
  const [exportRes, setExportRes] = useState<ExportResolution>('1080p');
  const [exportFps, setExportFps] = useState<30 | 60>(30);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const [openVaultModal, setOpenVaultModal] = useState(false);
  const [savedProjects, setSavedProjects] = useState<Array<{ id: string; name: string; updatedAt: number; clipCount: number }>>([]);
  const toast = useToast();

  useEffect(() => {
    grainRef.current = createGrainCanvas(256);
    return () => {
      cancelAnimationFrame(rafRef.current);
      audioElsRef.current.forEach((a) => { a.pause(); a.src = ''; });
    };
  }, []);

  const timeline = useMemo(() => computeStudioTimeline(project.mediaClips), [project.mediaClips]);
  const introDur = introOutro.introEnabled ? Math.max(1, introOutro.introDurationSec) : 0;
  const outroDur = introOutro.outroEnabled ? Math.max(1, introOutro.outroDurationSec) : 0;
  const totalDur = introDur + timeline.totalDurationSec + outroDur;
  const pxPerSec = 36 * zoom;

  const dims = useMemo(
    () => getExportDimensions(project.aspect, exportRes, project.customWidth, project.customHeight),
    [project.aspect, exportRes, project.customWidth, project.customHeight]
  );
  const previewDims = useMemo(() => {
    const scale = 540 / Math.max(1, Math.min(dims.width, dims.height));
    return { width: Math.max(240, Math.round(dims.width * scale)), height: Math.max(240, Math.round(dims.height * scale)) };
  }, [dims]);
  const particles = useMemo(() => createStudioParticles(project.particles), [project.particles]);

  const effectiveProject = useMemo<StudioProject>(() => {
    const expMul = Math.pow(2, tune.exposure / 100);
    const briOff = 1 + tune.brightness / 100;
    const conOff = 1 + tune.contrast / 100;
    return {
      ...project,
      globalGrade: {
        ...project.globalGrade,
        brightness: Math.max(0.4, Math.min(1.8, project.globalGrade.brightness * expMul * briOff)),
        contrast: Math.max(0.4, Math.min(2.0, project.globalGrade.contrast * conOff)),
      },
    };
  }, [project, tune]);

  const commit = useCallback((fn: (p: StudioProject) => StudioProject) => {
    setHistory((h) => pushHistory(h, fn(h.present)));
  }, []);

  const updateProject = useCallback((patch: Partial<StudioProject>) => {
    commit((p) => ({ ...p, ...patch }));
  }, [commit]);

  // Cache images & videos cleanly
  useEffect(() => {
    const map = mediaMapRef.current;
    for (const c of project.mediaClips) {
      if (c.kind === 'image' && c.objectUrl && !map.images.has(c.id)) {
        const img = new Image();
        img.src = c.objectUrl;
        img.onload = () => { map.images.set(c.id, img); setPlayTime((t) => t); };
      }
      if (c.kind === 'video' && c.objectUrl && !map.videos.has(c.id)) {
        const v = document.createElement('video');
        v.src = c.objectUrl; v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.onloadeddata = () => { map.videos.set(c.id, v); setPlayTime((t) => t); };
      }
    }
    for (const o of project.overlayClips) {
      if ((o.kind === 'pip' || (o.kind === 'watermark' && o.file)) && o.content && !map.overlayImages.has(o.id)) {
        const img = new Image();
        img.src = o.content;
        img.onload = () => { map.overlayImages.set(o.id, img); };
      }
    }
  }, [project.mediaClips, project.overlayClips]);

  // Paint frame helper (shared by preview & export!)
  const paintCompositeAt = useCallback(
    (ctx: CanvasRenderingContext2D, cw: number, ch: number, timeSec: number, energy = 0) => {
      if (introDur > 0 && timeSec < introDur) {
        renderSlateFrame(ctx, cw, ch, timeSec / introDur, 'intro', introOutro, slateImagesRef.current.intro);
        drawBrandLogo(ctx, cw, ch, slateImagesRef.current.logo, introOutro.logoPosition);
        return;
      }
      const seqEnd = introDur + timeline.totalDurationSec;
      if (outroDur > 0 && timeSec >= seqEnd) {
        renderSlateFrame(ctx, cw, ch, (timeSec - seqEnd) / outroDur, 'outro', introOutro, slateImagesRef.current.outro);
        drawBrandLogo(ctx, cw, ch, slateImagesRef.current.logo, introOutro.logoPosition);
        return;
      }
      const seqT = Math.max(0, timeSec - introDur);
      if (effectiveProject.mediaClips.length > 0) {
        renderStudioFrame(ctx, cw, ch, seqT, effectiveProject, mediaMapRef.current, particles, grainRef.current, energy);
        drawBrandLogo(ctx, cw, ch, slateImagesRef.current.logo, introOutro.logoPosition);
      } else {
        ctx.fillStyle = '#07090e';
        ctx.fillRect(0, 0, cw, ch);
      }
    },
    [effectiveProject, introDur, outroDur, introOutro, particles, timeline.totalDurationSec]
  );

  // Live preview render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const beat = project.beatSyncEnabled ? Math.max(0, Math.sin(playTime * 6.8)) * 0.4 : 0;
    paintCompositeAt(ctx, canvas.width, canvas.height, playTime, beat);
  }, [playTime, paintCompositeAt, previewDims, project.beatSyncEnabled]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || totalDur <= 0) {
      cancelAnimationFrame(rafRef.current);
      audioElsRef.current.forEach((a) => a.pause());
      return;
    }

    if (!mutedPreview) {
      for (const tr of project.audioTracks) {
        if (!tr.objectUrl || tr.muted) continue;
        let el = audioElsRef.current.get(tr.id);
        if (!el) {
          el = new Audio(tr.objectUrl);
          audioElsRef.current.set(tr.id, el);
        }
        el.volume = tr.volume;
        const offset = Math.max(0, playTime - introDur - tr.startSec + tr.trimStartSec);
        if (offset < tr.durationSec) {
          el.currentTime = Math.min(Math.max(0, tr.sourceDurationSec - 0.1), offset);
          el.play().catch(() => {});
        }
      }
    }

    playStartRef.current = performance.now() - playTime * 1000;
    const step = () => {
      const elapsed = (performance.now() - playStartRef.current) / 1000;
      if (elapsed >= totalDur) {
        setPlayTime(0);
        setIsPlaying(false);
        return;
      }
      setPlayTime(elapsed);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafRef.current);
      audioElsRef.current.forEach((a) => a.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, mutedPreview]);

  // Keyboard shortcuts (Space, V, C, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); if (totalDur > 0) setIsPlaying((p) => !p); }
      else if (e.key.toLowerCase() === 'v') setToolCursor('select');
      else if (e.key.toLowerCase() === 'c') setToolCursor('razor');
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault(); setHistory((h) => undoHistory(h));
      } else if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault(); setHistory((h) => redoHistory(h));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [totalDur]);

  // Upload media into pool
  const handleImportMedia = async (files: File[]) => {
    const tpl = getStudioTemplate(project.templateId);
    const added: MediaClip[] = [];
    for (const f of files) {
      const isVid = f.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(f.name);
      const isImg = f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|bmp)$/i.test(f.name);
      if (!isVid && !isImg) continue;
      try {
        if (isImg) {
          const { img, cleanup } = await loadImageElement(f);
          const url = URL.createObjectURL(f);
          const id = makeId('clip');
          const cached = new Image(); cached.src = url;
          mediaMapRef.current.images.set(id, cached);
          const idx = project.mediaClips.length + added.length;
          added.push({
            id, kind: 'image', name: f.name, file: f, objectUrl: url,
            naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
            sourceDurationSec: tpl.slideDurationSec, durationSec: tpl.slideDurationSec,
            trimStartSec: 0, speed: 1, reverse: false, volume: 1, muted: false,
            fitMode: 'blur-fit', rotation: 0, flipH: false, flipV: false,
            crop: { x: 0, y: 0, w: 1, h: 1 },
            motion: tpl.motionSequence[idx % tpl.motionSequence.length],
            motionIntensity: tpl.motionIntensity,
            transitionIn: idx === 0 ? 'none' : tpl.transitionSequence[idx % tpl.transitionSequence.length],
            transitionSec: tpl.transitionSec,
            colorGrade: { ...DEFAULT_COLOR_GRADE, vignette: 0, grain: 0, glow: 0 },
          });
          cleanup();
        } else {
          const meta = await probeNativeVideo(f);
          const url = URL.createObjectURL(f);
          const id = makeId('clip');
          const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
          mediaMapRef.current.videos.set(id, v);
          added.push({
            id, kind: 'video', name: f.name, file: f, objectUrl: url,
            naturalWidth: meta.width, naturalHeight: meta.height,
            sourceDurationSec: meta.duration || 5, durationSec: Math.min(15, meta.duration || 5),
            trimStartSec: 0, speed: 1, reverse: false, volume: 1, muted: false,
            fitMode: 'cover', rotation: 0, flipH: false, flipV: false,
            crop: { x: 0, y: 0, w: 1, h: 1 },
            motion: 'static', motionIntensity: 0.4,
            transitionIn: project.mediaClips.length + added.length === 0 ? 'none' : 'crossfade',
            transitionSec: 0.5,
            colorGrade: { ...DEFAULT_COLOR_GRADE, vignette: 0, grain: 0, glow: 0 },
          });
        }
      } catch (err) {
        toast.error(`Skipped ${f.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (added.length) {
      commit((p) => ({ ...p, mediaClips: [...p.mediaClips, ...added] }));
      setSelection({ type: 'media', id: added[0].id });
      setInspectorTab('clip');
      toast.success(`Imported ${added.length} item(s) to Media Pool & V1 timeline.`);
    }
  };

  // Smart Cuts: auto-slice active video or balance photo durations to fit target/beat
  const handleGenerateSmartCuts = () => {
    if (!project.mediaClips.length) { toast.error('Import photos or videos first.'); return; }
    const tpl = getStudioTemplate(project.templateId);
    const beatDur = project.audioTracks[0]?.bpm ? Math.max(1.2, Math.min(3.2, (60 / project.audioTracks[0].bpm) * 4)) : tpl.slideDurationSec;
    commit((p) => {
      const next: MediaClip[] = [];
      p.mediaClips.forEach((c, idx) => {
        if (c.kind === 'video' && c.sourceDurationSec > beatDur * 2) {
          const segCount = Math.min(6, Math.floor(c.sourceDurationSec / beatDur));
          for (let s = 0; s < segCount; s++) {
            const newId = s === 0 ? c.id : makeId('clip');
            if (s > 0) {
              const v = document.createElement('video'); v.src = c.objectUrl || ''; v.muted = true; v.playsInline = true;
              mediaMapRef.current.videos.set(newId, v);
            }
            next.push({
              ...c, id: newId, name: `${c.name} #${s + 1}`,
              trimStartSec: Number((s * beatDur).toFixed(2)),
              durationSec: Number(beatDur.toFixed(2)),
              transitionIn: s === 0 && idx === 0 ? 'none' : tpl.transitionSequence[(idx + s) % tpl.transitionSequence.length],
              motion: tpl.motionSequence[(idx + s) % tpl.motionSequence.length],
            });
          }
        } else {
          next.push({
            ...c,
            durationSec: Number(beatDur.toFixed(2)),
            transitionIn: idx === 0 ? 'none' : tpl.transitionSequence[idx % tpl.transitionSequence.length],
            motion: tpl.motionSequence[idx % tpl.motionSequence.length],
          });
        }
      });
      return { ...p, mediaClips: next, beatSyncEnabled: Boolean(project.audioTracks[0]?.bpm) };
    });
    setMediaSubTab('smart');
    toast.success(`Smart Cuts generated at ~${beatDur.toFixed(1)}s pacing!`);
  };

  // Upload audio track
  const handleAddAudio = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    try {
      const analysis = await analyzeAudioFile(f);
      const url = URL.createObjectURL(f);
      const track: AudioTrack = {
        id: makeId('aud'), name: f.name, file: f, objectUrl: url,
        sourceDurationSec: analysis.durationSec, startSec: 0, trimStartSec: 0,
        durationSec: analysis.durationSec, volume: 0.85, fadeInSec: 0.5, fadeOutSec: 1.5,
        muted: false, bpm: analysis.bpm, beatTimes: analysis.beatTimes, waveform: analysis.waveform,
      };
      commit((p) => ({ ...p, audioTracks: [...p.audioTracks, track] }));
      setSelection({ type: 'audio', id: track.id });
      setInspectorTab('clip');
      toast.success(`Audio added to A1 · ~${analysis.bpm} BPM (${analysis.beatTimes.length} beats).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const applyDirectorStyle = (id: string) => {
    setDirectorStyleId(id);
    const ds = DIRECTOR_STYLES.find((d) => d.id === id);
    if (!ds) return;
    const tpl = getStudioTemplate(ds.templateId);
    const look = COLOR_LOOK_PRESETS.find((l) => l.id === ds.gradeId) ?? COLOR_LOOK_PRESETS[0];
    setColorLookId(look.id);
    commit((p) => ({
      ...p,
      templateId: tpl.id,
      aspect: ds.aspect,
      letterbox: tpl.letterbox,
      particles: tpl.particles,
      lightLeak: tpl.lightLeak,
      beatSyncEnabled: tpl.beatSync,
      motionBlurLook: tpl.motionBlurLook,
      globalGrade: { ...look.grade },
      mediaClips: p.mediaClips.map((c, idx) => ({
        ...c,
        durationSec: c.kind === 'image' ? tpl.slideDurationSec : c.durationSec,
        transitionIn: idx === 0 ? 'none' : tpl.transitionSequence[idx % tpl.transitionSequence.length],
        motion: tpl.motionSequence[idx % tpl.motionSequence.length],
      })),
    }));
    toast.success(`Director Style: ${ds.name}`);
  };

  const applyColorLook = (id: string) => {
    setColorLookId(id);
    const look = COLOR_LOOK_PRESETS.find((l) => l.id === id);
    if (look) {
      updateProject({ globalGrade: { ...look.grade } });
      toast.success(`Applied ${look.name} LUT grade.`);
    }
  };

  const applyTemplate = (tpl: StudioTemplate) => {
    commit((p) => {
      const nextMedia = p.mediaClips.map((c, idx) => ({
        ...c,
        durationSec: c.kind === 'image' ? tpl.slideDurationSec : c.durationSec,
        transitionIn: idx === 0 ? 'none' : tpl.transitionSequence[idx % tpl.transitionSequence.length],
        transitionSec: tpl.transitionSec,
        motion: tpl.motionSequence[idx % tpl.motionSequence.length],
        motionIntensity: tpl.motionIntensity,
      }));
      return {
        ...p, templateId: tpl.id, aspect: tpl.recommendedAspect, letterbox: tpl.letterbox,
        particles: tpl.particles, lightLeak: tpl.lightLeak, beatSyncEnabled: tpl.beatSync,
        motionBlurLook: tpl.motionBlurLook, globalGrade: { ...tpl.grade }, mediaClips: nextMedia,
      };
    });
    setIntroOutro((io) => ({ ...io, introTitle: tpl.defaultTitle, introSubtitle: tpl.defaultSubtitle, outroHeadline: tpl.defaultOutro }));
    toast.success(`Template "${tpl.name}" applied.`);
  };

  const fitTargetDuration = (sec: number) => {
    if (!project.mediaClips.length || sec <= 0) return;
    const perClip = Math.max(1, Number((sec / project.mediaClips.length).toFixed(2)));
    commit((p) => ({
      ...p,
      mediaClips: p.mediaClips.map((c) => ({ ...c, durationSec: perClip })),
    }));
    toast.success(`Adjusted sequence to ~${sec}s (${perClip}s per clip).`);
  };

  // Split clip at exact time (used by both Split @ Head and Razor cutter!)
  const splitClipAtTime = (targetTime: number) => {
    const seqT = Math.max(0, targetTime - introDur);
    const it = timeline.items.find((x) => seqT > x.startSec + 0.25 && seqT < x.endSec - 0.25);
    if (!it) {
      toast.info('Click or scrub inside a clip (0.25s from edges) to split.');
      return;
    }
    const leftDur = Number((seqT - it.startSec).toFixed(2));
    const rightDur = Number((it.endSec - seqT).toFixed(2));
    const rightClip: MediaClip = {
      ...it.clip, id: makeId('clip'), name: `${it.clip.name} (2)`,
      durationSec: rightDur,
      trimStartSec: it.clip.kind === 'video' ? it.clip.trimStartSec + leftDur * it.clip.speed : 0,
      transitionIn: 'none',
    };
    if (it.clip.kind === 'image') {
      const img = mediaMapRef.current.images.get(it.clip.id);
      if (img) mediaMapRef.current.images.set(rightClip.id, img);
    } else {
      const v = document.createElement('video'); v.src = it.clip.objectUrl || ''; v.muted = true; v.playsInline = true;
      mediaMapRef.current.videos.set(rightClip.id, v);
    }
    commit((p) => {
      const copy = [...p.mediaClips];
      copy[it.index] = { ...it.clip, durationSec: leftDur };
      copy.splice(it.index + 1, 0, rightClip);
      return { ...p, mediaClips: copy };
    });
    toast.success('Cut created!');
  };

  const handleDuplicateSelected = () => {
    if (selection.type !== 'media') return;
    const idx = project.mediaClips.findIndex((c) => c.id === selection.id);
    if (idx < 0) return;
    const orig = project.mediaClips[idx];
    const dup: MediaClip = { ...orig, id: makeId('clip'), name: `${orig.name} copy` };
    if (orig.kind === 'image') {
      const img = mediaMapRef.current.images.get(orig.id);
      if (img) mediaMapRef.current.images.set(dup.id, img);
    } else {
      const v = document.createElement('video'); v.src = orig.objectUrl || ''; v.muted = true; v.playsInline = true;
      mediaMapRef.current.videos.set(dup.id, v);
    }
    commit((p) => ({
      ...p,
      mediaClips: [...p.mediaClips.slice(0, idx + 1), dup, ...p.mediaClips.slice(idx + 1)],
    }));
    toast.success('Clip duplicated.');
  };

  const handleDeleteSelected = () => {
    if (selection.type === 'media') commit((p) => ({ ...p, mediaClips: p.mediaClips.filter((c) => c.id !== selection.id) }));
    else if (selection.type === 'text') commit((p) => ({ ...p, textClips: p.textClips.filter((c) => c.id !== selection.id) }));
    else if (selection.type === 'overlay') commit((p) => ({ ...p, overlayClips: p.overlayClips.filter((c) => c.id !== selection.id) }));
    else if (selection.type === 'audio') commit((p) => ({ ...p, audioTracks: p.audioTracks.filter((c) => c.id !== selection.id) }));
    setSelection({ type: 'global' });
  };

  const handleAddText = (label = 'TITLE HEADLINE') => {
    const tc: TextClip = {
      id: makeId('txt'), text: label, subtext: '',
      startSec: Number(Math.max(0, playTime - introDur).toFixed(1)),
      endSec: Number(Math.max(3, Math.min(timeline.totalDurationSec || 4, Math.max(0, playTime - introDur) + 3)).toFixed(1)),
      x: 0.5, y: 0.5, fontSize: 64, fontFamily: 'Inter, system-ui, sans-serif', fontWeight: '900',
      color: '#ffffff', accentColor: '#3b82f6', bgColor: 'transparent', align: 'center', animation: 'slide-up', uppercase: true,
    };
    commit((p) => ({ ...p, textClips: [...p.textClips, tc] }));
    setSelection({ type: 'text', id: tc.id });
    setInspectorTab('clip');
  };

  // Reference video analysis
  const handleAnalyzeRef = async (source: File | string) => {
    setRefNotice(null);
    if (typeof source === 'string') {
      const check = classifyUrlAccessibility(source);
      if (check.kind !== 'direct-video') { setRefNotice(check.message); return; }
      setRefNotice(check.message);
    }
    setRefBusy(true); setRefPct(5);
    try {
      const r = await analyzeReferenceVideo(source, (p, s) => { setRefPct(p); setRefStatus(s); });
      setRefReport(r);
      toast.success(`Reference analyzed (~${r.detectedScenes} scenes, ${r.avgSceneDurationSec}s avg).`);
    } catch (err) {
      setRefNotice(err instanceof Error ? err.message : String(err));
    } finally { setRefBusy(false); }
  };

  const handleApplyRefStyle = () => {
    if (!refReport) return;
    const tpl = getStudioTemplate(refReport.suggestedTemplateId);
    commit((p) => ({
      ...p,
      aspect: refReport.aspectPreset,
      templateId: tpl.id,
      referenceAnalysis: refReport,
      beatSyncEnabled: Boolean(refReport.bpm && refReport.bpm > 90),
      particles: tpl.particles,
      lightLeak: refReport.warmth > 8,
      globalGrade: {
        ...p.globalGrade,
        brightness: Math.max(0.85, Math.min(1.18, refReport.avgBrightness + 0.52)),
        contrast: Math.max(0.9, Math.min(1.38, 0.9 + refReport.avgContrast * 0.26)),
        saturation: refReport.isMonochrome ? 0 : Math.max(0.6, Math.min(1.45, 0.7 + refReport.avgSaturation)),
        grayscale: refReport.isMonochrome ? 0.95 : 0,
        temperature: refReport.warmth,
        vignette: refReport.hasVignette ? 0.55 : 0.2,
      },
      mediaClips: p.mediaClips.map((c, idx) => ({
        ...c,
        durationSec: c.kind === 'image' ? Math.max(1.4, Math.min(6, refReport.avgSceneDurationSec)) : c.durationSec,
        transitionIn: idx === 0 ? 'none' : refReport.estimatedTransition,
        motion: refReport.estimatedMotion,
      })),
    }));
    toast.success('Applied reference editing style to your timeline!');
  };

  // Master Export (WebM, MP4 via FFmpeg, WAV, Poster PNG/JPG, EDL, FCP XML, .itkproj)
  const runPosterExport = (mime: 'image/png' | 'image/jpeg') => {
    const c = canvasRef.current;
    if (!c) return;
    c.toBlob((b) => {
      if (b) {
        triggerDownload(b, `${exportName || 'kino-poster'}.${mime === 'image/png' ? 'png' : 'jpg'}`);
        toast.success(`Saved ${mime === 'image/png' ? 'PNG Poster' : 'JPEG Frame'}.`);
      }
    }, mime, 0.94);
    setQuickMenuOpen(false);
  };

  const handleStartMasterExport = async () => {
    if (exportFormat === 'wav') {
      setExporting(true); setExportPct(35); setExportStatus('Mixing 16-bit PCM WAV audio…');
      try {
        const wav = await exportProjectWavAudio(project, Math.max(2, totalDur));
        triggerDownload(wav, `${exportName || 'kino-audio'}.wav`);
        toast.success(`Downloaded WAV (${formatBytes(wav.size)}).`);
        setExportModalOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      } finally { setExporting(false); }
      return;
    }

    if (totalDur <= 0) { toast.error('Add photos, videos, or enable an Intro/Outro slate first.'); return; }
    setIsPlaying(false);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExporting(true); setExportPct(2); setExportStatus('Preparing Kino Studio renderer…');

    try {
      const expCanvas = document.createElement('canvas');
      expCanvas.width = dims.width; expCanvas.height = dims.height;
      const ctx = expCanvas.getContext('2d')!;
      const stream = expCanvas.captureStream(exportFps);
      const tracks: MediaStreamTrack[] = [...stream.getVideoTracks()];

      let audioCtx: AudioContext | null = null;
      const audioSrcs: AudioBufferSourceNode[] = [];
      const usableAudio = project.audioTracks.filter((a) => !a.muted && a.file);
      if (usableAudio.length) {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        for (const tr of usableAudio) {
          if (!tr.file) continue;
          const buf = await audioCtx.decodeAudioData(await tr.file.arrayBuffer());
          const src = audioCtx.createBufferSource(); src.buffer = buf;
          const gain = audioCtx.createGain();
          const startAt = audioCtx.currentTime + introDur + tr.startSec;
          const dur = Math.max(0.2, Math.min(tr.durationSec, totalDur - introDur - tr.startSec, buf.duration - tr.trimStartSec));
          gain.gain.setValueAtTime(Math.max(0.001, tr.volume), startAt);
          if (tr.fadeOutSec > 0.05) {
            gain.gain.setValueAtTime(Math.max(0.001, tr.volume), Math.max(startAt, startAt + dur - tr.fadeOutSec));
            gain.gain.linearRampToValueAtTime(0.001, startAt + dur);
          }
          src.connect(gain); gain.connect(dest);
          src.start(startAt, tr.trimStartSec, dur);
          audioSrcs.push(src);
        }
        tracks.push(...dest.stream.getAudioTracks());
      }

      const combined = new MediaStream(tracks);
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const bps = exportRes === '4k' ? 16_000_000 : exportRes === '1440p' ? 9_000_000 : exportRes === '1080p' ? 5_800_000 : 3_200_000;
      const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: bps });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };

      const webmBlob = await new Promise<Blob>((resolve, reject) => {
        let raf = 0; let finished = false;
        const clean = () => {
          cancelAnimationFrame(raf);
          stream.getTracks().forEach((t) => t.stop());
          audioSrcs.forEach((s) => { try { s.stop(); } catch { /* ignore */ } });
          if (audioCtx) audioCtx.close().catch(() => {});
        };
        ctrl.signal.addEventListener('abort', () => {
          if (finished) return; finished = true;
          try { recorder.stop(); } catch { /* ignore */ } clean();
          reject(new DOMException('Cancelled', 'AbortError'));
        }, { once: true });
        recorder.onstop = () => {
          if (finished) return; finished = true; clean();
          resolve(new Blob(chunks, { type: mimeType }));
        };
        recorder.start(200);
        const t0 = performance.now();
        const tick = () => {
          if (finished) return;
          const elapsed = (performance.now() - t0) / 1000;
          const beat = project.beatSyncEnabled ? Math.max(0, Math.sin(elapsed * 6.8)) * 0.4 : 0;
          paintCompositeAt(ctx, dims.width, dims.height, elapsed, beat);
          setExportPct(Math.min(exportFormat === 'mp4' ? 60 : 98, Math.round((elapsed / totalDur) * (exportFormat === 'mp4' ? 58 : 96))));
          setExportStatus(`Rendering ${elapsed.toFixed(1)}s / ${totalDur.toFixed(1)}s…`);
          if (elapsed >= totalDur) { try { recorder.stop(); } catch { /* ignore */ } return; }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      });

      if (exportFormat === 'webm') {
        triggerDownload(webmBlob, `${exportName || 'kino-master'}.webm`);
        toast.success(`Exported WebM (${formatBytes(webmBlob.size)})!`);
      } else {
        setExportStatus('Encoding H.264/AAC MP4 via local FFmpeg.wasm…');
        const { blob: mp4Blob } = await runFFmpegJob({
          inputFile: new File([webmBlob], 'master.webm', { type: webmBlob.type }),
          inputExt: 'webm', outputExt: 'mp4', outputMime: 'video/mp4',
          signal: ctrl.signal,
          onProgress: (p, s) => { setExportPct(60 + Math.round(p * 0.4)); if (s) setExportStatus(s); },
          argsBuilder: (inN, outN) => ['-i', inN, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-y', outN],
        });
        triggerDownload(mp4Blob, `${exportName || 'kino-master'}.mp4`);
        toast.success(`Exported H.264 MP4 (${formatBytes(mp4Blob.size)})!`);
      }
      setExportModalOpen(false);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally { setExporting(false); abortRef.current = null; }
  };

  const estMB = estimateExportSizeMB(totalDur, dims.width, dims.height, project.audioTracks.some((a) => !a.muted));

  const uploadHelperImage = (files: File[], target: 'intro' | 'outro' | 'logo') => {
    const f = files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image(); img.src = url;
    img.onload = () => {
      slateImagesRef.current[target] = img;
      setIntroOutro((prev) => ({
        ...prev,
        ...(target === 'intro' ? { introBackdropUrl: url } : target === 'outro' ? { outroBackdropUrl: url } : { logoUrl: url }),
      }));
      toast.success(`Uploaded ${target} image.`);
    };
  };

  return (
    <div className="space-y-3">
      {/* Top Kino Studio Action Bar */}
      <div className="panel-card px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-2.5 py-1 font-bold text-[11px] shrink-0">
            <Film className="h-3.5 w-3.5" /> KINO STUDIO
          </span>
          <input value={project.name} onChange={(e) => { updateProject({ name: e.target.value }); setExportName(e.target.value); }} className="input-field !py-1 !w-44 font-semibold text-xs" aria-label="Project name" />
          <button onClick={() => setHistory((h) => undoHistory(h))} disabled={!history.past.length} className="btn-secondary !p-1.5" title="Undo (Ctrl+Z)"><Undo2 className="h-3.5 w-3.5" /></button>
          <button onClick={() => setHistory((h) => redoHistory(h))} disabled={!history.future.length} className="btn-secondary !p-1.5" title="Redo (Ctrl+Y)"><Redo2 className="h-3.5 w-3.5" /></button>
          <button onClick={() => { setHistory(createHistoryState(createEmptyProject())); setIntroOutro(DEFAULT_INTRO_OUTRO); setTune({ exposure: 0, brightness: 0, contrast: 0 }); setSelection({ type: 'global' }); setPlayTime(0); toast.info('Started new project.'); }} className="btn-secondary !py-1 !px-2 text-[11px]"><FilePlus className="h-3.5 w-3.5" /> New</button>
          <button onClick={async () => { await saveStudioProject(project); toast.success('Saved to local IndexedDB Vault.'); }} className="btn-secondary !py-1 !px-2 text-[11px]"><Save className="h-3.5 w-3.5" /> Save</button>
          <button onClick={async () => { setSavedProjects(await listStudioProjects()); setOpenVaultModal(true); }} className="btn-secondary !py-1 !px-2 text-[11px]"><FolderOpen className="h-3.5 w-3.5" /> Open</button>
        </div>

        {/* Split Export CTA */}
        <div className="relative flex items-center">
          <button onClick={() => setExportModalOpen(true)} className="btn-primary !rounded-r-none !py-1.5 !px-3.5 text-xs">
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          <button onClick={() => setQuickMenuOpen((v) => !v)} className="btn-primary !rounded-l-none !border-l !border-white/25 !py-1.5 !px-2 text-xs" aria-label="Quick export formats">
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {quickMenuOpen && (
            <div className="absolute left-0 sm:left-auto sm:right-0 top-10 z-40 w-52 max-w-[calc(100vw-2rem)] rounded-xl border p-1.5 shadow-xl text-xs space-y-0.5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}>
              <button onClick={() => { setExportFormat('mp4'); setExportModalOpen(true); setQuickMenuOpen(false); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">H.264 MP4 (Universal)</button>
              <button onClick={() => { setExportFormat('webm'); setExportModalOpen(true); setQuickMenuOpen(false); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">WebM VP9 (Instant)</button>
              <button onClick={() => { setExportFormat('wav'); setExportModalOpen(true); setQuickMenuOpen(false); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">WAV Audio (16-bit PCM)</button>
              <div className="border-t my-1" style={{ borderColor: 'var(--border)' }} />
              <button onClick={() => runPosterExport('image/png')} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">PNG Poster Frame</button>
              <button onClick={() => runPosterExport('image/jpeg')} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">JPEG Frame Capture</button>
              <div className="border-t my-1" style={{ borderColor: 'var(--border)' }} />
              <button onClick={() => { downloadText(generateCmx3600Edl(project, exportFps), `${exportName}.edl`); setQuickMenuOpen(false); toast.success('Exported CMX 3600 EDL.'); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">CMX 3600 EDL (.edl)</button>
              <button onClick={() => { downloadText(generateFcpXml(project, dims.width, dims.height, exportFps), `${exportName}.xml`, 'application/xml'); setQuickMenuOpen(false); toast.success('Exported FCP XML.'); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">FCP XML (.xml)</button>
              <button onClick={() => { downloadText(serializeProjectFile(project, introOutro), `${exportName}.itkproj`, 'application/json'); setQuickMenuOpen(false); toast.success('Saved .itkproj file.'); }} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 cursor-pointer">Kino Project (.itkproj)</button>
            </div>
          )}
        </div>
      </div>

      {/* 3-Column Upper Studio (Media Pool | Preview Monitor | Inspector) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT PANE: Media Pool / Styles / Reference / Text / Overlays */}
        <div className="lg:col-span-3 panel-card overflow-hidden">
          <div className="flex overflow-x-auto border-b text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            {(
              [
                ['media', 'Pool', Film],
                ['styles', 'Styles', Sparkles],
                ['reference', 'Ref', Link2],
                ['text', 'Text', Type],
                ['overlays', 'FX', Layers],
              ] as const
            ).map(([id, label, Icon]) => (
              <button key={id} onClick={() => setLeftTab(id)} className={`flex-1 flex flex-col xl:flex-row items-center justify-center gap-0.5 xl:gap-1 px-1 py-2 border-b-2 cursor-pointer text-[9px] xl:text-[10px] ${leftTab === id ? 'border-blue-500 text-blue-400' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                <Icon className="h-3.5 w-3.5 shrink-0" /> <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-3 space-y-3 max-h-[440px] overflow-y-auto text-xs">
            {leftTab === 'media' && (
              <>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg" style={{ backgroundColor: 'var(--surface-2)' }}>
                  <button onClick={() => setMediaSubTab('all')} className={`rounded-md py-1 text-[11px] font-medium cursor-pointer ${mediaSubTab === 'all' ? 'bg-blue-600 text-white' : ''}`}>All Media ({project.mediaClips.length})</button>
                  <button onClick={handleGenerateSmartCuts} className={`rounded-md py-1 text-[11px] font-medium cursor-pointer ${mediaSubTab === 'smart' ? 'bg-indigo-600 text-white' : 'hover:text-indigo-400'}`}>Smart Cuts</button>
                </div>
                <Dropzone compact multiple accept="image/*,video/*" onFiles={handleImportMedia} title="Import Videos & Photos" subtitle="Drop clips or photos here" />
                <div className="space-y-1.5">
                  {project.mediaClips.map((c, idx) => (
                    <button key={c.id} onClick={() => { setSelection({ type: 'media', id: c.id }); setInspectorTab('clip'); }} className={`w-full flex items-center gap-2 rounded-lg border p-1.5 text-left cursor-pointer ${selection.type === 'media' && selection.id === c.id ? 'border-blue-500 bg-blue-500/10' : ''}`} style={selection.type === 'media' && selection.id === c.id ? undefined : { borderColor: 'var(--border)' }}>
                      {c.kind === 'image' && c.objectUrl ? <img src={c.objectUrl} alt="" className="h-8 w-8 rounded object-cover shrink-0" /> : <div className="h-8 w-8 rounded bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0"><Film className="h-3.5 w-3.5" /></div>}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[11px]">{idx + 1}. {c.name}</p>
                        <p className="text-[10px] font-mono opacity-65">{c.durationSec.toFixed(1)}s · {c.transitionIn}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {leftTab === 'styles' && (
              <div className="grid grid-cols-1 gap-2">
                {STUDIO_TEMPLATES.map((tpl) => (
                  <button key={tpl.id} onClick={() => applyTemplate(tpl)} className={`rounded-xl border overflow-hidden text-left cursor-pointer ${project.templateId === tpl.id ? 'ring-2 ring-blue-500 border-blue-500' : 'hover:border-blue-500/40'}`} style={{ borderColor: project.templateId === tpl.id ? undefined : 'var(--border)' }}>
                    <div className="h-11 px-2.5 flex items-center justify-between" style={{ background: tpl.gradient }}>
                      <span className="text-[11px] font-bold text-white drop-shadow">{tpl.name}</span>
                      <span className="text-[8px] font-bold bg-black/60 text-white px-1 rounded">{tpl.badge}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'reference' && (
              <div className="space-y-2.5">
                <div className="flex gap-1.5">
                  <input value={refUrl} onChange={(e) => setRefUrl(e.target.value)} placeholder="Direct .mp4/.webm URL" className="input-field !py-1.5 text-[11px]" />
                  <button onClick={() => handleAnalyzeRef(refUrl)} disabled={refBusy || !refUrl.trim()} className="btn-secondary !py-1.5 !px-2 text-[11px]">Check</button>
                </div>
                <Dropzone compact accept="video/*" onFiles={(fs) => fs[0] && handleAnalyzeRef(fs[0])} title="Upload Reference Video" subtitle="Extracts cuts, palette & BPM locally" />
                {refBusy && <ProgressBar value={refPct} label={refStatus} />}
                {refNotice && <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-500 flex gap-1.5"><AlertTriangle className="h-4 w-4 shrink-0" /><span>{refNotice}</span></div>}
                {refReport && (
                  <div className="rounded-xl border p-2.5 space-y-2" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-emerald-500 font-bold flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> {refReport.detectedScenes} scenes · {refReport.avgSceneDurationSec}s avg</p>
                    <div className="flex gap-1">{refReport.dominantPalette.map((c) => <div key={c} className="h-4 flex-1 rounded" style={{ backgroundColor: c }} />)}</div>
                    <button onClick={handleApplyRefStyle} className="btn-primary w-full !py-1.5 text-[11px]">Apply Reference Style</button>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'text' && (
              <div className="space-y-2">
                <button onClick={() => handleAddText('CINEMATIC TITLE')} className="btn-primary w-full !py-1.5 text-xs">+ Add Title Slate</button>
                <button onClick={() => handleAddText('Subtitle / Caption')} className="btn-secondary w-full !py-1.5 text-xs">+ Add Subtitle</button>
                {project.textClips.map((t) => (
                  <button key={t.id} onClick={() => { setSelection({ type: 'text', id: t.id }); setInspectorTab('clip'); }} className="w-full rounded-lg border p-2 text-left text-[11px] cursor-pointer" style={{ borderColor: 'var(--border)' }}>
                    <p className="font-semibold truncate">{t.text}</p>
                    <p className="text-[10px] font-mono opacity-65">{t.startSec}s–{t.endSec}s</p>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'overlays' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-5 gap-1">
                  {STICKERS.map((s) => (
                    <button key={s} onClick={() => {
                      const ov: OverlayClip = { id: makeId('ov'), kind: 'sticker', name: s, content: s, startSec: 0, endSec: Math.max(4, timeline.totalDurationSec), x: 0.82, y: 0.2, scale: 0.14, opacity: 1, rotation: 0 };
                      commit((p) => ({ ...p, overlayClips: [...p.overlayClips, ov] })); setSelection({ type: 'overlay', id: ov.id }); setInspectorTab('clip');
                    }} className="h-8 rounded-lg border text-base hover:bg-indigo-500/10 cursor-pointer" style={{ borderColor: 'var(--border)' }}>{s}</button>
                  ))}
                </div>
                <Dropzone compact accept="image/*" onFiles={(fs) => {
                  const f = fs[0]; if (!f) return;
                  const url = URL.createObjectURL(f); const id = makeId('ov'); const img = new Image(); img.src = url;
                  mediaMapRef.current.overlayImages.set(id, img);
                  commit((p) => ({ ...p, overlayClips: [...p.overlayClips, { id, kind: 'pip', name: f.name, content: url, file: f, startSec: 0, endSec: Math.max(4, timeline.totalDurationSec), x: 0.78, y: 0.24, scale: 0.26, opacity: 1, rotation: 0 }] }));
                  setSelection({ type: 'overlay', id }); setInspectorTab('clip');
                }} title="+ Add PiP / Logo Overlay" />
              </div>
            )}
          </div>
        </div>

        {/* CENTER STAGE: Preview Monitor & Transport */}
        <div className="lg:col-span-6 panel-card p-3 space-y-2.5">
          <div className="rounded-xl bg-[#07090e] flex items-center justify-center overflow-hidden min-h-[290px] max-h-[410px] relative">
            {totalDur === 0 && !project.mediaClips.length ? (
              <div className="p-8 text-center space-y-2.5 text-slate-400">
                <Film className="h-9 w-9 mx-auto opacity-45" />
                <p className="text-sm font-semibold text-white/85">Studio Master Project Empty</p>
                <p className="text-xs opacity-75">Import videos or photos to start cutting, grading &amp; scoring</p>
                <button onClick={() => setLeftTab('media')} className="btn-primary !py-1.5 text-xs"><ImagePlus className="h-3.5 w-3.5" /> Import Videos &amp; Photos</button>
              </div>
            ) : (
              <canvas ref={canvasRef} width={previewDims.width} height={previewDims.height} className="max-h-[400px] max-w-full w-auto h-auto" />
            )}
            <span className="absolute top-2.5 right-2.5 rounded-md bg-black/70 text-white/90 px-2 py-0.5 text-[10px] font-mono">{project.aspect}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {formatHhMmSs(playTime)} / {formatHhMmSs(totalDur)}
            </span>
            <div className="flex items-center gap-1.5">
              <button onClick={() => { setIsPlaying(false); setPlayTime(0); }} className="btn-secondary !p-1.5" title="Restart 00:00"><RotateCcw className="h-3.5 w-3.5" /></button>
              <button onClick={() => {
                setIsPlaying(false);
                const prev = [...timeline.items].reverse().find((it) => it.startSec + introDur < playTime - 0.1);
                setPlayTime(prev ? prev.startSec + introDur : 0);
              }} className="btn-secondary !p-1.5" title="Previous cut"><SkipBack className="h-3.5 w-3.5" /></button>
              <button onClick={() => setIsPlaying((p) => !p)} disabled={totalDur <= 0} className="btn-primary !py-1.5 !px-4 text-xs">
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button onClick={() => {
                setIsPlaying(false);
                const next = timeline.items.find((it) => it.startSec + introDur > playTime + 0.1);
                setPlayTime(next ? next.startSec + introDur : totalDur);
              }} className="btn-secondary !p-1.5" title="Next cut"><SkipForward className="h-3.5 w-3.5" /></button>
              <button onClick={() => setMutedPreview((m) => !m)} className="btn-secondary !p-1.5" title="Mute preview">
                {mutedPreview ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {project.mediaClips.length} Cuts
            </span>
          </div>
        </div>

        {/* RIGHT PANE: 3-Tab Pro Inspector */}
        <div className="lg:col-span-3 panel-card overflow-hidden">
          <div className="grid grid-cols-3 border-b text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            {(
              [
                ['clip', 'Clip'],
                ['project', 'Project'],
                ['intro', 'Intro/Out'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} onClick={() => setInspectorTab(id)} className={`py-2.5 border-b-2 cursor-pointer ${inspectorTab === id ? 'border-blue-500 text-blue-400' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="p-3 max-h-[440px] overflow-y-auto text-xs space-y-3">
            {inspectorTab === 'clip' && (
              selection.type === 'global' && !project.mediaClips.length ? (
                <p className="text-center py-8 opacity-65">Select a clip on the timeline to edit speed, motion, transitions, crop &amp; color.</p>
              ) : (
                <StudioInspector
                  project={project}
                  selection={selection}
                  onUpdateProject={updateProject}
                  onUpdateMedia={(id, patch) => commit((p) => ({ ...p, mediaClips: p.mediaClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
                  onMoveMedia={(id, dir) => commit((p) => {
                    const idx = p.mediaClips.findIndex((c) => c.id === id); const t = idx + dir;
                    if (idx < 0 || t < 0 || t >= p.mediaClips.length) return p;
                    const copy = [...p.mediaClips]; [copy[idx], copy[t]] = [copy[t], copy[idx]];
                    return { ...p, mediaClips: copy };
                  })}
                  onUpdateText={(id, patch) => commit((p) => ({ ...p, textClips: p.textClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
                  onUpdateOverlay={(id, patch) => commit((p) => ({ ...p, overlayClips: p.overlayClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
                  onUpdateAudio={(id, patch) => commit((p) => ({ ...p, audioTracks: p.audioTracks.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
                  onSyncClipsToBeats={(audId) => {
                    const tr = project.audioTracks.find((a) => a.id === audId);
                    if (!tr || !tr.beatTimes.length) return;
                    const step = (tr.bpm ?? 120) >= 115 ? 4 : 2;
                    commit((p) => ({
                      ...p, beatSyncEnabled: true,
                      mediaClips: p.mediaClips.map((c, idx) => {
                        const b1 = tr.beatTimes[idx * step] ?? idx * 2;
                        const b2 = tr.beatTimes[(idx + 1) * step] ?? b1 + 2;
                        return c.kind === 'image' ? { ...c, durationSec: Math.max(1.2, Math.min(6, Number((b2 - b1).toFixed(2)))) } : c;
                      }),
                    }));
                    toast.success(`Synced cuts to ~${tr.bpm} BPM!`);
                  }}
                />
              )
            )}

            {inspectorTab === 'project' && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>Director Style</span>
                  <select value={directorStyleId} onChange={(e) => applyDirectorStyle(e.target.value)} className="input-field !py-1.5">
                    {DIRECTOR_STYLES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>Color Look Grade</span>
                  <select value={colorLookId} onChange={(e) => applyColorLook(e.target.value)} className="input-field !py-1.5">
                    {COLOR_LOOK_PRESETS.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.subtitle}</option>)}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>Aspect Ratio</span>
                  <div className="grid grid-cols-5 gap-1">
                    {(['16:9', '9:16', '4:5', '1:1', '21:9'] as StudioAspectId[]).map((a) => (
                      <button key={a} onClick={() => updateProject({ aspect: a })} className={`rounded-md py-1 text-[10px] font-mono border cursor-pointer ${project.aspect === a ? 'bg-blue-600 text-white border-blue-600' : ''}`} style={project.aspect === a ? undefined : { borderColor: 'var(--border)' }}>{a}</button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>FPS</span>
                    <select value={exportFps} onChange={(e) => setExportFps(Number(e.target.value) as 30 | 60)} className="input-field !py-1.5">
                      <option value={30}>30 FPS</option>
                      <option value={60}>60 FPS</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold uppercase text-[10px]" style={{ color: 'var(--text-soft)' }}>Target Duration</span>
                    <select value={targetDuration} onChange={(e) => {
                      const val = e.target.value; setTargetDuration(val);
                      if (val !== 'auto' && val !== 'custom') fitTargetDuration(Number(val));
                    }} className="input-field !py-1.5">
                      <option value="auto">Auto</option>
                      <option value="15">15s</option>
                      <option value="30">30s</option>
                      <option value="40">40s</option>
                      <option value="60">1m</option>
                      <option value="90">1m 30s</option>
                      <option value="custom">Custom...</option>
                    </select>
                  </label>
                </div>

                {targetDuration === 'custom' && (
                  <div className="flex gap-1.5">
                    <input type="number" min={5} max={600} value={customDurSec} onChange={(e) => setCustomDurSec(Number(e.target.value))} className="input-field !py-1 font-mono" />
                    <button onClick={() => fitTargetDuration(customDurSec)} className="btn-primary !py-1 !px-2.5 text-[11px]">Apply</button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                  <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.letterbox} onChange={(e) => updateProject({ letterbox: e.target.checked })} />Letterbox</label>
                  <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.lightLeak} onChange={(e) => updateProject({ lightLeak: e.target.checked })} />Light Leak</label>
                  <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.beatSyncEnabled} onChange={(e) => updateProject({ beatSyncEnabled: e.target.checked })} />Beat Pulse</label>
                  <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.motionBlurLook} onChange={(e) => updateProject({ motionBlurLook: e.target.checked })} />Motion Blur</label>
                </div>
              </div>
            )}

            {inspectorTab === 'intro' && (
              <div className="space-y-3">
                {/* Intro Opener */}
                <div className="rounded-xl border p-2.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <label className="flex items-center justify-between font-semibold cursor-pointer">
                    <span>Custom Intro Opener</span>
                    <input type="checkbox" checked={introOutro.introEnabled} onChange={(e) => setIntroOutro((s) => ({ ...s, introEnabled: e.target.checked }))} />
                  </label>
                  {introOutro.introEnabled && (
                    <div className="space-y-2">
                      <select value={introOutro.introStyle} onChange={(e) => setIntroOutro((s) => ({ ...s, introStyle: e.target.value as IntroSlateStyle }))} className="input-field !py-1 text-[11px]">
                        <option value="anamorphic-reveal">Cinema Anamorphic Reveal</option>
                        <option value="cyber-glitch">Cyber RGB Glitch Opener</option>
                        <option value="luxury-editorial">Luxury Editorial Slate</option>
                      </select>
                      <input value={introOutro.introTitle} onChange={(e) => setIntroOutro((s) => ({ ...s, introTitle: e.target.value }))} placeholder="Intro Title" className="input-field !py-1" />
                      <input value={introOutro.introSubtitle} onChange={(e) => setIntroOutro((s) => ({ ...s, introSubtitle: e.target.value }))} placeholder="Subtitle / Tagline" className="input-field !py-1" />
                      <label className="block">Duration: {introOutro.introDurationSec.toFixed(1)}s<input type="range" min={1} max={6} step={0.1} value={introOutro.introDurationSec} onChange={(e) => setIntroOutro((s) => ({ ...s, introDurationSec: Number(e.target.value) }))} className="w-full range-slider" /></label>
                      <Dropzone compact accept="image/*" onFiles={(fs) => uploadHelperImage(fs, 'intro')} title="+ Intro Backdrop Image" />
                    </div>
                  )}
                </div>

                {/* Outro End-Screen */}
                <div className="rounded-xl border p-2.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <label className="flex items-center justify-between font-semibold cursor-pointer">
                    <span>Custom Outro End-Screen</span>
                    <input type="checkbox" checked={introOutro.outroEnabled} onChange={(e) => setIntroOutro((s) => ({ ...s, outroEnabled: e.target.checked }))} />
                  </label>
                  {introOutro.outroEnabled && (
                    <div className="space-y-2">
                      <input value={introOutro.outroHeadline} onChange={(e) => setIntroOutro((s) => ({ ...s, outroHeadline: e.target.value }))} placeholder="Outro Headline" className="input-field !py-1" />
                      <input value={introOutro.outroHandle} onChange={(e) => setIntroOutro((s) => ({ ...s, outroHandle: e.target.value }))} placeholder="@handle / website" className="input-field !py-1" />
                      <label className="block">Duration: {introOutro.outroDurationSec.toFixed(1)}s<input type="range" min={1} max={6} step={0.1} value={introOutro.outroDurationSec} onChange={(e) => setIntroOutro((s) => ({ ...s, outroDurationSec: Number(e.target.value) }))} className="w-full range-slider" /></label>
                      <Dropzone compact accept="image/*" onFiles={(fs) => uploadHelperImage(fs, 'outro')} title="+ Outro Backdrop Image" />
                    </div>
                  )}
                </div>

                {/* Brand Logo */}
                <div className="rounded-xl border p-2.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <p className="font-semibold">Brand Logo / Watermark</p>
                  <Dropzone compact accept="image/png,image/svg+xml,image/webp" onFiles={(fs) => uploadHelperImage(fs, 'logo')} title={introOutro.logoUrl ? 'Logo Loaded (Replace)' : 'Upload Logo (PNG/SVG)'} />
                  <div className="grid grid-cols-5 gap-1">
                    {([['top-right', 'T-R'], ['top-left', 'T-L'], ['bottom-right', 'B-R'], ['bottom-left', 'B-L'], ['off', 'Off']] as const).map(([pos, label]) => (
                      <button key={pos} onClick={() => setIntroOutro((s) => ({ ...s, logoPosition: pos }))} className={`rounded py-1 text-[10px] border cursor-pointer ${introOutro.logoPosition === pos ? 'bg-blue-600 text-white border-blue-600' : ''}`} style={introOutro.logoPosition === pos ? undefined : { borderColor: 'var(--border)' }}>{label}</button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM MULTI-TRACK NLE TIMELINE */}
      <div className="panel-card overflow-hidden">
        {/* Toolbar */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b text-xs" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setToolCursor('select')} className={`btn-secondary !py-1 !px-2 text-[11px] ${toolCursor === 'select' ? '!border-blue-500 !text-blue-400' : ''}`} title="Select (V)"><MousePointer2 className="h-3 w-3" /> Select</button>
            <button onClick={() => setToolCursor('razor')} className={`btn-secondary !py-1 !px-2 text-[11px] ${toolCursor === 'razor' ? '!border-rose-500 !bg-rose-500/15 !text-rose-400' : ''}`} title="Cutter / Razor (C)"><Scissors className="h-3 w-3" /> Cutter (C)</button>
            <button onClick={() => splitClipAtTime(playTime)} disabled={!project.mediaClips.length} className="btn-secondary !py-1 !px-2 text-[11px]">Split @ Head</button>
            <button onClick={handleDuplicateSelected} disabled={selection.type !== 'media'} className="btn-secondary !py-1 !px-2 text-[11px]"><Copy className="h-3 w-3" /> Duplicate</button>
            <button onClick={() => setColorTuneOpen((v) => !v)} className={`btn-secondary !py-1 !px-2 text-[11px] ${colorTuneOpen ? '!border-blue-500 !text-blue-400' : ''}`}><SlidersHorizontal className="h-3 w-3" /> Color Tune</button>
            {selection.type !== 'global' && <button onClick={handleDeleteSelected} className="btn-secondary !py-1 !px-2 text-[11px] text-red-400"><Trash2 className="h-3 w-3" /> Delete</button>}
            {introOutro.introEnabled && <span className="rounded-full bg-indigo-500/15 text-indigo-400 px-2 py-0.5 text-[10px] font-semibold">+Intro ({introDur.toFixed(1)}s)</span>}
            {introOutro.outroEnabled && <span className="rounded-full bg-purple-500/15 text-purple-400 px-2 py-0.5 text-[10px] font-semibold">+Outro ({outroDur.toFixed(1)}s)</span>}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>Zoom {zoom.toFixed(1)}×</span>
            <input type="range" min={1} max={6} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="range-slider w-20" />
          </div>

          {/* Floating Color Tune Popover */}
          {colorTuneOpen && (
            <div className="absolute left-4 top-11 z-40 w-64 rounded-xl border p-3 shadow-2xl space-y-2.5 text-xs" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}>
              <div className="flex items-center justify-between">
                <span className="font-bold">Sequence Color Tune</span>
                <button onClick={() => setTune({ exposure: 0, brightness: 0, contrast: 0 })} className="text-[11px] text-blue-400 hover:underline cursor-pointer">Reset</button>
              </div>
              {(['exposure', 'brightness', 'contrast'] as const).map((k) => (
                <label key={k} className="block space-y-0.5 capitalize">
                  <div className="flex justify-between"><span>{k}</span><span className="font-mono">{tune[k]}</span></div>
                  <input type="range" min={-100} max={100} value={tune[k]} onChange={(e) => setTune((t) => ({ ...t, [k]: Number(e.target.value) }))} className="w-full range-slider" />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Multi-Track Scrollable Lanes */}
        <div className="flex overflow-x-auto">
          <div className="w-24 shrink-0 border-r text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
            <div className="h-6 border-b px-2 flex items-center" style={{ borderColor: 'var(--border)' }}>Ruler</div>
            <div className="h-12 border-b px-2 flex items-center" style={{ borderColor: 'var(--border)' }}>V1 Video</div>
            <div className="h-8 border-b px-2 flex items-center" style={{ borderColor: 'var(--border)' }}>T1 Titles</div>
            <div className="h-8 border-b px-2 flex items-center" style={{ borderColor: 'var(--border)' }}>FX Overlay</div>
            <div className="h-12 px-2 flex items-center">A1 Audio</div>
          </div>

          <div className="relative flex-1 min-w-0" style={{ width: `${Math.max(760, Math.ceil(Math.max(12, totalDur + 2) * pxPerSec))}px` }}>
            {/* Ruler */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setIsPlaying(false);
                setPlayTime(Math.max(0, Math.min(totalDur || 1, (e.clientX - rect.left) / pxPerSec)));
              }}
              className="relative h-6 border-b cursor-pointer"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              {Array.from({ length: Math.ceil(Math.max(12, totalDur + 2)) + 1 }, (_, s) => (
                s % 2 === 0 && (
                  <span key={s} className="absolute top-0 bottom-0 border-l pl-1 text-[9px] font-mono" style={{ left: `${s * pxPerSec}px`, borderColor: 'var(--border-strong)', color: 'var(--text-soft)' }}>
                    {formatSmpteTimecode(s, 30).slice(3, 8)}
                  </span>
                )
              ))}
              {project.audioTracks[0]?.beatTimes.map((b, i) => (
                <span key={i} className="absolute bottom-0 w-1 h-2 bg-pink-500 rounded-t" style={{ left: `${(introDur + b) * pxPerSec}px` }} />
              ))}
            </div>

            {/* V1 Video & Photo Track */}
            <div className={`relative h-12 border-b p-1 ${toolCursor === 'razor' ? 'cursor-crosshair' : ''}`} style={{ borderColor: 'var(--border)' }}>
              {introDur > 0 && (
                <div className="absolute top-1 bottom-1 rounded-md bg-indigo-500/30 border border-indigo-400/60 px-2 text-[9px] font-bold flex items-center text-indigo-300" style={{ left: 0, width: `${introDur * pxPerSec}px` }}>INTRO</div>
              )}
              {timeline.items.map((it) => (
                <button
                  key={it.clip.id}
                  onClick={(e) => {
                    if (toolCursor === 'razor') {
                      const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                      splitClipAtTime((e.clientX - rect.left) / pxPerSec);
                    } else {
                      setSelection({ type: 'media', id: it.clip.id });
                      setInspectorTab('clip');
                    }
                  }}
                  className={`absolute top-1 bottom-1 rounded-lg border px-2 flex items-center gap-1.5 text-[10px] font-medium overflow-hidden cursor-pointer ${selection.type === 'media' && selection.id === it.clip.id ? 'ring-2 ring-blue-500 border-blue-400 z-10' : 'border-blue-500/40'}`}
                  style={{ left: `${(introDur + it.startSec) * pxPerSec}px`, width: `${Math.max(36, it.clip.durationSec * pxPerSec)}px`, backgroundColor: it.clip.kind === 'video' ? 'rgba(59,130,246,0.28)' : 'rgba(99,102,241,0.25)' }}
                >
                  {it.clip.kind === 'image' && it.clip.objectUrl && <img src={it.clip.objectUrl} alt="" className="h-7 w-7 rounded object-cover shrink-0" />}
                  <span className="truncate">{it.clip.name}</span>
                </button>
              ))}
              {outroDur > 0 && (
                <div className="absolute top-1 bottom-1 rounded-md bg-purple-500/30 border border-purple-400/60 px-2 text-[9px] font-bold flex items-center text-purple-300" style={{ left: `${(introDur + timeline.totalDurationSec) * pxPerSec}px`, width: `${outroDur * pxPerSec}px` }}>OUTRO</div>
              )}
            </div>

            {/* T1 Titles */}
            <div className="relative h-8 border-b p-0.5" style={{ borderColor: 'var(--border)' }}>
              {project.textClips.map((tc) => (
                <button key={tc.id} onClick={() => { setSelection({ type: 'text', id: tc.id }); setInspectorTab('clip'); }} className={`absolute top-1 bottom-1 rounded px-2 text-[10px] truncate border cursor-pointer ${selection.type === 'text' && selection.id === tc.id ? 'ring-2 ring-amber-400 border-amber-400' : 'border-amber-500/40'}`} style={{ left: `${(introDur + tc.startSec) * pxPerSec}px`, width: `${Math.max(36, (tc.endSec - tc.startSec) * pxPerSec)}px`, backgroundColor: 'rgba(245,158,11,0.24)' }}>{tc.text}</button>
              ))}
            </div>

            {/* FX Overlays */}
            <div className="relative h-8 border-b p-0.5" style={{ borderColor: 'var(--border)' }}>
              {project.overlayClips.map((ov) => (
                <button key={ov.id} onClick={() => { setSelection({ type: 'overlay', id: ov.id }); setInspectorTab('clip'); }} className={`absolute top-1 bottom-1 rounded px-2 text-[10px] truncate border cursor-pointer ${selection.type === 'overlay' && selection.id === ov.id ? 'ring-2 ring-cyan-400 border-cyan-400' : 'border-cyan-500/40'}`} style={{ left: `${(introDur + ov.startSec) * pxPerSec}px`, width: `${Math.max(36, (ov.endSec - ov.startSec) * pxPerSec)}px`, backgroundColor: 'rgba(6,182,212,0.24)' }}>{ov.name}</button>
              ))}
            </div>

            {/* A1 Audio */}
            <div className="relative h-12 p-1 flex items-center gap-2">
              {project.audioTracks.length === 0 ? (
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white px-3 py-1.5 text-[11px] font-medium cursor-pointer ml-1">
                  <Music className="h-3.5 w-3.5" /> Upload Audio File
                  <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg" className="hidden" onChange={(e) => { if (e.target.files?.length) handleAddAudio(Array.from(e.target.files)); e.target.value = ''; }} />
                </label>
              ) : (
                project.audioTracks.map((au) => (
                  <button key={au.id} onClick={() => { setSelection({ type: 'audio', id: au.id }); setInspectorTab('clip'); }} className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center text-[10px] overflow-hidden cursor-pointer ${selection.type === 'audio' && selection.id === au.id ? 'ring-2 ring-emerald-400 border-emerald-400' : 'border-emerald-500/40'}`} style={{ left: `${(introDur + au.startSec) * pxPerSec}px`, width: `${Math.max(60, au.durationSec * pxPerSec)}px`, backgroundColor: 'rgba(16,185,129,0.22)' }}>
                    <div className="absolute inset-0 flex items-center gap-[2px] px-1 opacity-45 pointer-events-none">
                      {au.waveform.slice(0, 64).map((w, i) => <div key={i} className="flex-1 bg-emerald-400 rounded-full" style={{ height: `${Math.max(12, Math.round(w * 90))}%` }} />)}
                    </div>
                    <span className="relative z-10 truncate font-medium">{au.name}{au.bpm ? ` · ${au.bpm} BPM` : ''}</span>
                  </button>
                ))
              )}
            </div>

            {/* Playhead */}
            <div className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-rose-500 z-20" style={{ left: `${playTime * pxPerSec}px` }} />
          </div>
        </div>
      </div>

      {/* EXPORT MASTER VIDEO MODAL */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => !exporting && setExportModalOpen(false)}>
          <div className="panel-card w-full max-w-xl p-5 space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Export Master Video</h3>
              <button onClick={() => !exporting && setExportModalOpen(false)} className="p-1 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>File Name</span>
              <input value={exportName} onChange={(e) => setExportName(e.target.value)} className="input-field font-mono" />
            </label>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['mp4', 'H.264 MP4', 'Universal social & web'],
                  ['webm', 'WebM VP9', 'Instant browser render'],
                  ['wav', 'WAV Audio', '16-bit PCM stereo mix'],
                ] as const
              ).map(([fmt, title, desc]) => (
                <button key={fmt} onClick={() => setExportFormat(fmt)} className={`rounded-xl border p-2.5 text-left cursor-pointer ${exportFormat === fmt ? 'border-blue-500 bg-blue-500/10' : ''}`} style={exportFormat === fmt ? undefined : { borderColor: 'var(--border)' }}>
                  <p className="font-bold">{title}</p>
                  <p className="text-[10px] opacity-70 mt-0.5">{desc}</p>
                </button>
              ))}
            </div>

            {exportFormat !== 'wav' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>Resolution</span>
                  <select value={exportRes} onChange={(e) => setExportRes(e.target.value as ExportResolution)} className="input-field">
                    <option value="720p">720p HD (Fastest)</option>
                    <option value="1080p">1080p FHD (Recommended)</option>
                    <option value="1440p">1440p 2K Studio</option>
                    <option value="4k">2160p 4K (Device permitting)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>Frame Rate</span>
                  <select value={exportFps} onChange={(e) => setExportFps(Number(e.target.value) as 30 | 60)} className="input-field">
                    <option value={30}>30 FPS (Standard Web)</option>
                    <option value={60}>60 FPS (Smooth)</option>
                  </select>
                </label>
              </div>
            )}

            <div className="rounded-xl p-3 flex flex-wrap justify-between gap-2 font-mono text-[11px]" style={{ backgroundColor: 'var(--surface-2)' }}>
              <span>Duration: {formatHhMmSs(totalDur)}</span>
              <span>Aspect: {project.aspect}</span>
              <span>{dims.width}×{dims.height}</span>
              <span>Est. ~{estMB} MB</span>
            </div>

            {exporting && <ProgressBar value={exportPct} label={exportStatus} />}

            <div className="flex justify-end gap-2">
              {exporting ? (
                <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-red-500"><Ban className="h-3.5 w-3.5" /> Cancel</button>
              ) : (
                <button onClick={() => setExportModalOpen(false)} className="btn-secondary">Cancel</button>
              )}
              <button onClick={handleStartMasterExport} disabled={exporting} className="btn-primary">
                {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Start Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OPEN PROJECT VAULT MODAL */}
      {openVaultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setOpenVaultModal(false)}>
          <div className="panel-card w-full max-w-md p-5 space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-base">Local IndexedDB Vault</h3>
            {savedProjects.length === 0 ? (
              <p className="py-6 text-center opacity-70">No saved projects yet. Click Save to store your timeline locally.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {savedProjects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border p-2.5" style={{ borderColor: 'var(--border)' }}>
                    <button onClick={async () => {
                      const loaded = await loadStudioProject(p.id);
                      if (loaded) {
                        mediaMapRef.current.images.clear(); mediaMapRef.current.videos.clear();
                        setHistory(createHistoryState(loaded)); setOpenVaultModal(false); toast.success(`Opened "${loaded.name}".`);
                      }
                    }} className="text-left flex-1 cursor-pointer">
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-[10px] opacity-65">{p.clipCount} clip(s) · {new Date(p.updatedAt).toLocaleString()}</p>
                    </button>
                    <button onClick={async () => { await deleteStudioProject(p.id); setSavedProjects(await listStudioProjects()); }} className="text-red-400 p-1 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end"><button onClick={() => setOpenVaultModal(false)} className="btn-secondary">Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
