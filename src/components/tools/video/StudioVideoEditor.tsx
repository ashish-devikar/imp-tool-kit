import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Undo2,
  Redo2,
  Save,
  FolderOpen,
  Download,
  Film,
  Sparkles,
  ImagePlus,
  Music,
  Type,
  Layers,
  Wand2,
  Link2,
  Camera,
  Loader2,
  Ban,
  CheckCircle2,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { StudioTimeline, type SelectionTarget } from './StudioTimeline';
import { StudioInspector } from './StudioInspector';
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
  exportStudioProjectWebM,
  renderStudioFrame,
  type LoadedMediaMap,
} from '@/lib/video/studioRenderer';
import {
  deleteStudioProject,
  listStudioProjects,
  loadStudioProject,
  saveStudioProject,
} from '@/lib/video/studioStorage';
import { runFFmpegJob } from '@/lib/video/ffmpegClient';
import { formatBytes, formatDuration, makeId, splitFilename, triggerDownload } from '@/lib/format';
import { loadImageElement } from '@/lib/image/engine';
import { probeNativeVideo } from '@/lib/video/nativeVideo';

type LeftTab = 'templates' | 'reference' | 'media' | 'text' | 'overlays' | 'audio' | 'tools';

const STICKER_PRESETS = ['🔥', '✨', '❤️', '🎬', '⭐', '🎉', '💫', '🚀', '📸', '💎', '🎵', '👑'];

function makeInitialProject(): StudioProject {
  const tpl = STUDIO_TEMPLATES[0];
  return {
    id: makeId('proj'),
    name: 'Untitled Cinematic Project',
    updatedAt: Date.now(),
    templateId: tpl.id,
    aspect: tpl.recommendedAspect,
    customWidth: 1080,
    customHeight: 1920,
    resolution: '1080p',
    fps: 30,
    letterbox: tpl.letterbox,
    particles: tpl.particles,
    lightLeak: tpl.lightLeak,
    beatSyncEnabled: tpl.beatSync,
    motionBlurLook: tpl.motionBlurLook,
    mediaClips: [],
    textClips: [],
    overlayClips: [],
    audioTracks: [],
    globalGrade: { ...tpl.grade },
  };
}

export function StudioVideoEditor({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const defaultTab = (preset?.defaultTab as LeftTab) || 'templates';
  const [leftTab, setLeftTab] = useState<LeftTab>(defaultTab);
  const [history, setHistory] = useState(() => createHistoryState<StudioProject>(makeInitialProject()));
  const project = history.present;
  const [selection, setSelection] = useState<SelectionTarget>({ type: 'global' });

  // Playback state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playTime, setPlayTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomPx, setZoomPx] = useState(52);
  const rafRef = useRef(0);
  const playStartRef = useRef(0);
  const grainRef = useRef<HTMLCanvasElement | null>(null);
  const previewAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const mediaMapRef = useRef<LoadedMediaMap>({
    images: new Map(),
    videos: new Map(),
    overlayImages: new Map(),
  });

  // Reference analyzer state
  const [refUrl, setRefUrl] = useState('');
  const [refBusy, setRefBusy] = useState(false);
  const [refPct, setRefPct] = useState(0);
  const [refStatus, setRefStatus] = useState('');
  const [refReport, setRefReport] = useState<ReferenceStyleReport | null>(null);
  const [refNotice, setRefNotice] = useState<string | null>(null);

  // Project modal
  const [openModal, setOpenModal] = useState(false);
  const [savedList, setSavedList] = useState<Array<{ id: string; name: string; updatedAt: number; clipCount: number }>>([]);

  // Export & FFmpeg tools state
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportWebm, setExportWebm] = useState<Blob | null>(null);
  const [exportWebmUrl, setExportWebmUrl] = useState<string | null>(null);
  const [mp4Busy, setMp4Busy] = useState(false);
  const [mp4Pct, setMp4Pct] = useState(0);
  const [toolBusy, setToolBusy] = useState(false);
  const [toolStatus, setToolStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const toast = useToast();

  useEffect(() => {
    grainRef.current = createGrainCanvas(256);
    return () => {
      cancelAnimationFrame(rafRef.current);
      previewAudiosRef.current.forEach((a) => { a.pause(); a.src = ''; });
      if (exportWebmUrl) URL.revokeObjectURL(exportWebmUrl);
    };
  }, [exportWebmUrl]);

  const timeline = useMemo(() => computeStudioTimeline(project.mediaClips), [project.mediaClips]);
  const particles = useMemo(() => createStudioParticles(project.particles), [project.particles]);
  const dims = useMemo(
    () => getExportDimensions(project.aspect, project.resolution, project.customWidth, project.customHeight),
    [project.aspect, project.resolution, project.customWidth, project.customHeight]
  );

  // Preview resolution keeps editing silky smooth
  const previewDims = useMemo(() => {
    const scale = 540 / Math.max(1, Math.min(dims.width, dims.height));
    return {
      width: Math.max(240, Math.round(dims.width * scale)),
      height: Math.max(240, Math.round(dims.height * scale)),
    };
  }, [dims]);

  // Project mutation helper with Undo/Redo history
  const commitProject = useCallback((updater: (prev: StudioProject) => StudioProject) => {
    setHistory((h) => pushHistory(h, updater(h.present)));
  }, []);

  const updateProject = useCallback((patch: Partial<StudioProject>) => {
    commitProject((p) => ({ ...p, ...patch }));
  }, [commitProject]);

  // Keep loaded HTMLImageElement / HTMLVideoElement cache synced with project clips
  useEffect(() => {
    const map = mediaMapRef.current;
    for (const clip of project.mediaClips) {
      if (clip.kind === 'image' && clip.objectUrl && !map.images.has(clip.id)) {
        const img = new Image();
        img.src = clip.objectUrl;
        img.onload = () => {
          map.images.set(clip.id, img);
          setPlayTime((t) => t); // trigger repaint
        };
      }
      if (clip.kind === 'video' && clip.objectUrl && !map.videos.has(clip.id)) {
        const v = document.createElement('video');
        v.src = clip.objectUrl;
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.onloadeddata = () => {
          map.videos.set(clip.id, v);
          setPlayTime((t) => t);
        };
      }
    }
    for (const ov of project.overlayClips) {
      if ((ov.kind === 'pip' || (ov.kind === 'watermark' && ov.file)) && ov.content && !map.overlayImages.has(ov.id)) {
        const img = new Image();
        img.src = ov.content;
        img.onload = () => { map.overlayImages.set(ov.id, img); };
      }
    }
  }, [project.mediaClips, project.overlayClips]);

  // Paint preview canvas frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Seek video clips smoothly when paused/scrubbing
    if (!isPlaying) {
      for (const it of timeline.items) {
        if (it.clip.kind !== 'video') continue;
        const vid = mediaMapRef.current.videos.get(it.clip.id);
        if (vid && playTime >= it.startSec && playTime <= it.endSec) {
          const target = Math.min(Math.max(0, vid.duration - 0.05), it.clip.trimStartSec + (playTime - it.startSec) * it.clip.speed);
          if (Math.abs(vid.currentTime - target) > 0.08) vid.currentTime = target;
        }
      }
    }

    const fakeBeat = project.beatSyncEnabled
      ? Math.max(0, Math.sin(playTime * 6.8)) * 0.45
      : 0;
    renderStudioFrame(ctx, canvas.width, canvas.height, playTime, project, mediaMapRef.current, particles, grainRef.current, fakeBeat);
  }, [playTime, project, timeline.items, particles, isPlaying, previewDims]);

  // Live Playback Loop with synced Audio Tracks
  useEffect(() => {
    if (!isPlaying || !timeline.items.length) {
      cancelAnimationFrame(rafRef.current);
      previewAudiosRef.current.forEach((a) => a.pause());
      return;
    }

    for (const track of project.audioTracks) {
      if (!track.objectUrl || track.muted) continue;
      let el = previewAudiosRef.current.get(track.id);
      if (!el) {
        el = new Audio(track.objectUrl);
        previewAudiosRef.current.set(track.id, el);
      }
      el.volume = Math.max(0, Math.min(1, track.volume));
      const offset = playTime - track.startSec + track.trimStartSec;
      if (offset >= 0 && offset < track.durationSec) {
        el.currentTime = Math.min(Math.max(0, track.sourceDurationSec - 0.1), offset);
        el.play().catch(() => {});
      }
    }

    playStartRef.current = performance.now() - playTime * 1000;
    const tick = () => {
      const elapsed = (performance.now() - playStartRef.current) / 1000;
      if (elapsed >= timeline.totalDurationSec) {
        setPlayTime(0);
        setIsPlaying(false);
        return;
      }
      for (const it of timeline.items) {
        if (it.clip.kind !== 'video') continue;
        const vid = mediaMapRef.current.videos.get(it.clip.id);
        if (!vid) continue;
        if (elapsed >= it.startSec && elapsed <= it.endSec) {
          const target = it.clip.trimStartSec + (elapsed - it.startSec) * it.clip.speed;
          if (vid.paused) {
            vid.playbackRate = Math.min(4, Math.max(0.25, it.clip.speed));
            vid.currentTime = Math.min(Math.max(0, vid.duration - 0.05), target);
            vid.play().catch(() => {});
          }
        } else if (!vid.paused) {
          vid.pause();
        }
      }
      setPlayTime(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      previewAudiosRef.current.forEach((a) => a.pause());
      mediaMapRef.current.videos.forEach((v) => v.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  // Apply Template (updates REAL style, transitions, motions, titles & grading)
  const applyTemplate = (tpl: StudioTemplate, generateTitles = true) => {
    commitProject((p) => {
      const nextMedia = p.mediaClips.map((c, idx) => ({
        ...c,
        durationSec: c.kind === 'image' ? tpl.slideDurationSec : c.durationSec,
        transitionIn: idx === 0 ? 'none' : tpl.transitionSequence[idx % tpl.transitionSequence.length],
        transitionSec: tpl.transitionSec,
        motion: tpl.motionSequence[idx % tpl.motionSequence.length],
        motionIntensity: tpl.motionIntensity,
      }));
      const tl = computeStudioTimeline(nextMedia);
      const nextTexts: TextClip[] = generateTitles
        ? [
            {
              id: makeId('txt'),
              text: tpl.defaultTitle,
              subtext: tpl.defaultSubtitle,
              startSec: 0.2,
              endSec: Math.min(Math.max(2.8, tl.totalDurationSec * 0.4), 3.4),
              x: 0.5,
              y: 0.5,
              fontSize: 68,
              fontFamily: tpl.fontFamily,
              fontWeight: '900',
              color: '#ffffff',
              accentColor: tpl.accentColor,
              bgColor: 'transparent',
              align: 'center',
              animation: tpl.titleAnimation,
              uppercase: true,
            },
            ...(tl.totalDurationSec >= 5
              ? [
                  {
                    id: makeId('txt'),
                    text: tpl.defaultOutro,
                    subtext: '',
                    startSec: Math.max(3.5, tl.totalDurationSec - 2.3),
                    endSec: tl.totalDurationSec,
                    x: 0.5,
                    y: 0.5,
                    fontSize: 58,
                    fontFamily: tpl.fontFamily,
                    fontWeight: '700' as const,
                    color: '#ffffff',
                    accentColor: tpl.accentColor,
                    bgColor: 'transparent',
                    align: 'center' as const,
                    animation: 'fade' as const,
                    uppercase: true,
                  },
                ]
              : []),
          ]
        : p.textClips;

      return {
        ...p,
        templateId: tpl.id,
        aspect: tpl.recommendedAspect,
        letterbox: tpl.letterbox,
        particles: tpl.particles,
        lightLeak: tpl.lightLeak,
        beatSyncEnabled: tpl.beatSync,
        motionBlurLook: tpl.motionBlurLook,
        globalGrade: { ...tpl.grade },
        mediaClips: nextMedia,
        textClips: nextTexts,
      };
    });
    toast.success(`Applied "${tpl.name}" template.`);
  };

  // Upload images or video clips
  const handleAddMedia = async (files: File[]) => {
    const tpl = getStudioTemplate(project.templateId);
    const added: MediaClip[] = [];

    for (const f of files) {
      const isVid = f.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(f.name);
      const isImg = f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|bmp)$/i.test(f.name);
      if (!isVid && !isImg) {
        toast.error(`Unsupported media: ${f.name}`);
        continue;
      }

      try {
        if (isImg) {
          const { img, cleanup } = await loadImageElement(f);
          const url = URL.createObjectURL(f);
          const id = makeId('clip');
          const cached = new Image();
          cached.src = url;
          mediaMapRef.current.images.set(id, cached);
          const idx = project.mediaClips.length + added.length;
          added.push({
            id,
            kind: 'image',
            name: f.name,
            file: f,
            objectUrl: url,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            sourceDurationSec: tpl.slideDurationSec,
            durationSec: tpl.slideDurationSec,
            trimStartSec: 0,
            speed: 1,
            reverse: false,
            volume: 1,
            muted: false,
            fitMode: 'blur-fit',
            rotation: 0,
            flipH: false,
            flipV: false,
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
          const v = document.createElement('video');
          v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
          mediaMapRef.current.videos.set(id, v);
          added.push({
            id,
            kind: 'video',
            name: f.name,
            file: f,
            objectUrl: url,
            naturalWidth: meta.width,
            naturalHeight: meta.height,
            sourceDurationSec: meta.duration || 5,
            durationSec: Math.min(15, meta.duration || 5),
            trimStartSec: 0,
            speed: 1,
            reverse: false,
            volume: 1,
            muted: false,
            fitMode: 'cover',
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { x: 0, y: 0, w: 1, h: 1 },
            motion: 'static',
            motionIntensity: 0.4,
            transitionIn: project.mediaClips.length + added.length === 0 ? 'none' : 'crossfade',
            transitionSec: 0.5,
            colorGrade: { ...DEFAULT_COLOR_GRADE, vignette: 0, grain: 0, glow: 0 },
          });
        }
      } catch (err) {
        toast.error(`Failed loading ${f.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (added.length) {
      commitProject((p) => {
        const nextMedia = [...p.mediaClips, ...added];
        return { ...p, mediaClips: nextMedia };
      });
      setSelection({ type: 'media', id: added[0].id });
      toast.success(`Added ${added.length} clip(s) to timeline.`);
    }
  };

  // Upload audio track + real beat detection
  const handleAddAudio = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    try {
      toast.info('Analyzing song waveform & beat rhythm…');
      const analysis = await analyzeAudioFile(f);
      const url = URL.createObjectURL(f);
      const track: AudioTrack = {
        id: makeId('aud'),
        name: f.name,
        file: f,
        objectUrl: url,
        sourceDurationSec: analysis.durationSec,
        startSec: 0,
        trimStartSec: 0,
        durationSec: analysis.durationSec,
        volume: 0.85,
        fadeInSec: 0.5,
        fadeOutSec: 1.5,
        muted: false,
        bpm: analysis.bpm,
        beatTimes: analysis.beatTimes,
        waveform: analysis.waveform,
      };
      commitProject((p) => ({ ...p, audioTracks: [...p.audioTracks, track] }));
      setSelection({ type: 'audio', id: track.id });
      toast.success(`Song added · ~${analysis.bpm} BPM (${analysis.beatTimes.length} beats detected).`);
    } catch (err) {
      toast.error(`Could not decode audio: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // Beat Sync cuts to audio beats
  const handleBeatSyncCuts = (audioId: string) => {
    const track = project.audioTracks.find((a) => a.id === audioId);
    if (!track || !project.mediaClips.length || !track.beatTimes.length) {
      toast.error('Need media clips and a song with detected beats.');
      return;
    }
    const beats = track.beatTimes.filter((b) => b >= track.trimStartSec);
    // Group every 2–4 beats per photo depending on BPM
    const step = (track.bpm ?? 120) >= 115 ? 4 : 2;
    commitProject((p) => ({
      ...p,
      beatSyncEnabled: true,
      mediaClips: p.mediaClips.map((c, idx) => {
        if (c.kind !== 'image') return c;
        const b1 = beats[idx * step] ?? idx * 2.2;
        const b2 = beats[(idx + 1) * step] ?? b1 + 2.2;
        const dur = Math.max(1.2, Math.min(6, Number((b2 - b1).toFixed(2))));
        return { ...c, durationSec: dur, transitionSec: Math.min(0.45, dur * 0.25) };
      }),
    }));
    toast.success(`Beat-synced ${project.mediaClips.length} scenes to ~${track.bpm} BPM!`);
  };

  // Analyze Reference Video (File or URL)
  const handleAnalyzeRef = async (source: File | string) => {
    setRefNotice(null);
    if (typeof source === 'string') {
      const check = classifyUrlAccessibility(source);
      if (check.kind === 'invalid' || check.kind === 'social-restricted') {
        setRefNotice(check.message);
        return;
      }
      setRefNotice(check.message);
    }
    setRefBusy(true);
    setRefPct(5);
    try {
      const report = await analyzeReferenceVideo(source, (p, s) => {
        setRefPct(p);
        setRefStatus(s);
      });
      setRefReport(report);
      toast.success(`Analyzed reference style (~${report.detectedScenes} scenes, ${report.avgSceneDurationSec}s avg).`);
    } catch (err) {
      setRefNotice(err instanceof Error ? err.message : String(err));
      toast.error('Could not analyze reference video.');
    } finally {
      setRefBusy(false);
    }
  };

  // Apply Reference Style Report onto User's Editable Project
  const handleApplyRefStyle = () => {
    if (!refReport) return;
    const tpl = getStudioTemplate(refReport.suggestedTemplateId);
    commitProject((p) => {
      const nextMedia = p.mediaClips.map((c, idx) => ({
        ...c,
        durationSec: c.kind === 'image' ? Math.max(1.4, Math.min(6, refReport.avgSceneDurationSec)) : c.durationSec,
        transitionIn: idx === 0 ? 'none' : refReport.estimatedTransition,
        transitionSec: refReport.avgSceneDurationSec < 2.3 ? 0.4 : 0.75,
        motion: refReport.estimatedMotion,
      }));
      const tl = computeStudioTimeline(nextMedia);
      return {
        ...p,
        aspect: refReport.aspectPreset,
        templateId: tpl.id,
        referenceAnalysis: refReport,
        beatSyncEnabled: Boolean(refReport.bpm && refReport.bpm > 90),
        particles: tpl.particles,
        lightLeak: refReport.warmth > 8,
        letterbox: refReport.avgSceneDurationSec > 3.6 || refReport.isMonochrome,
        globalGrade: {
          ...p.globalGrade,
          brightness: Math.max(0.85, Math.min(1.18, refReport.avgBrightness + 0.52)),
          contrast: Math.max(0.9, Math.min(1.38, 0.9 + refReport.avgContrast * 0.26)),
          saturation: refReport.isMonochrome ? 0 : Math.max(0.6, Math.min(1.45, 0.7 + refReport.avgSaturation)),
          grayscale: refReport.isMonochrome ? 0.95 : 0,
          temperature: refReport.warmth,
          vignette: refReport.hasVignette ? 0.55 : 0.2,
          grain: refReport.isMonochrome ? 0.16 : 0.08,
        },
        mediaClips: nextMedia,
        textClips: p.textClips.length
          ? p.textClips.map((tc) => ({ ...tc, y: refReport.suggestedTextY }))
          : [
              {
                id: makeId('txt'),
                text: tpl.defaultTitle,
                subtext: 'Matched Reference Style',
                startSec: 0.2,
                endSec: Math.min(Math.max(2.6, tl.totalDurationSec * 0.5), 3.4),
                x: 0.5,
                y: refReport.suggestedTextY,
                fontSize: 64,
                fontFamily: tpl.fontFamily,
                fontWeight: '900',
                color: '#ffffff',
                accentColor: refReport.dominantPalette[0] || tpl.accentColor,
                bgColor: 'transparent',
                align: 'center',
                animation: tpl.titleAnimation,
                uppercase: true,
              },
            ],
      };
    });
    setLeftTab('media');
    toast.success('Applied reference editing style to your timeline! Edit any clip, text, or song before exporting.');
  };

  // Split selected or active clip at playhead
  const handleSplitAtPlayhead = () => {
    const it = timeline.items.find((x) => playTime > x.startSec + 0.3 && playTime < x.endSec - 0.3);
    if (!it) {
      toast.info('Move playhead inside a clip (at least 0.3s from its edges) to split.');
      return;
    }
    const leftDur = Number((playTime - it.startSec).toFixed(2));
    const rightDur = Number((it.endSec - playTime).toFixed(2));
    const rightClip: MediaClip = {
      ...it.clip,
      id: makeId('clip'),
      name: `${it.clip.name} (2)`,
      durationSec: rightDur,
      trimStartSec: it.clip.kind === 'video' ? it.clip.trimStartSec + leftDur * it.clip.speed : 0,
      transitionIn: 'none',
    };
    if (it.clip.kind === 'image') {
      const img = mediaMapRef.current.images.get(it.clip.id);
      if (img) mediaMapRef.current.images.set(rightClip.id, img);
    } else {
      const vid = document.createElement('video');
      vid.src = it.clip.objectUrl || ''; vid.muted = true; vid.playsInline = true;
      mediaMapRef.current.videos.set(rightClip.id, vid);
    }
    commitProject((p) => {
      const copy = [...p.mediaClips];
      copy[it.index] = { ...it.clip, durationSec: leftDur };
      copy.splice(it.index + 1, 0, rightClip);
      return { ...p, mediaClips: copy };
    });
    toast.success('Split clip at playhead.');
  };

  const handleDeleteSelected = () => {
    if (selection.type === 'media') {
      commitProject((p) => ({ ...p, mediaClips: p.mediaClips.filter((c) => c.id !== selection.id) }));
    } else if (selection.type === 'text') {
      commitProject((p) => ({ ...p, textClips: p.textClips.filter((c) => c.id !== selection.id) }));
    } else if (selection.type === 'overlay') {
      commitProject((p) => ({ ...p, overlayClips: p.overlayClips.filter((c) => c.id !== selection.id) }));
    } else if (selection.type === 'audio') {
      commitProject((p) => ({ ...p, audioTracks: p.audioTracks.filter((c) => c.id !== selection.id) }));
    }
    setSelection({ type: 'global' });
  };

  const addTextClip = (label = 'New Title') => {
    const tc: TextClip = {
      id: makeId('txt'),
      text: label,
      subtext: '',
      startSec: Number(playTime.toFixed(1)),
      endSec: Number(Math.min(Math.max(playTime + 3, 3), Math.max(playTime + 3, timeline.totalDurationSec)).toFixed(1)),
      x: 0.5,
      y: 0.5,
      fontSize: 64,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontWeight: '700',
      color: '#ffffff',
      accentColor: '#6366f1',
      bgColor: 'rgba(0,0,0,0.45)',
      align: 'center',
      animation: 'slide-up',
      uppercase: false,
    };
    commitProject((p) => ({ ...p, textClips: [...p.textClips, tc] }));
    setSelection({ type: 'text', id: tc.id });
  };

  const addSticker = (emoji: string) => {
    const ov: OverlayClip = {
      id: makeId('ov'),
      kind: 'sticker',
      name: emoji,
      content: emoji,
      startSec: 0,
      endSec: Math.max(4, timeline.totalDurationSec),
      x: 0.8,
      y: 0.2,
      scale: 0.14,
      opacity: 1,
      rotation: 0,
    };
    commitProject((p) => ({ ...p, overlayClips: [...p.overlayClips, ov] }));
    setSelection({ type: 'overlay', id: ov.id });
  };

  const addPipImage = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const id = makeId('ov');
    const img = new Image();
    img.src = url;
    mediaMapRef.current.overlayImages.set(id, img);
    const ov: OverlayClip = {
      id,
      kind: 'pip',
      name: f.name,
      content: url,
      file: f,
      startSec: 0,
      endSec: Math.max(4, timeline.totalDurationSec),
      x: 0.78,
      y: 0.24,
      scale: 0.28,
      opacity: 1,
      rotation: 0,
    };
    commitProject((p) => ({ ...p, overlayClips: [...p.overlayClips, ov] }));
    setSelection({ type: 'overlay', id });
    toast.success('Added Picture-in-Picture overlay.');
  };

  const addFrameOverlay = (style: 'white' | 'gold' | 'neon') => {
    const ov: OverlayClip = {
      id: makeId('ov'),
      kind: 'frame',
      name: `${style} frame`,
      content: style,
      startSec: 0,
      endSec: Math.max(4, timeline.totalDurationSec),
      x: 0.5, y: 0.5, scale: 1, opacity: 0.9, rotation: 0,
    };
    commitProject((p) => ({ ...p, overlayClips: [...p.overlayClips, ov] }));
    setSelection({ type: 'overlay', id: ov.id });
  };

  // Extract current preview frame as high-res PNG
  const handleExtractFramePng = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.toBlob((b) => {
      if (b) {
        triggerDownload(b, `frame-${Math.round(playTime * 100)}ms.png`);
        toast.success('Saved current frame as PNG.');
      }
    }, 'image/png');
  };

  // Reverse selected video clip via local FFmpeg.wasm
  const handleReverseSelectedVideo = async () => {
    if (selection.type !== 'media') return;
    const clip = project.mediaClips.find((c) => c.id === selection.id);
    if (!clip || clip.kind !== 'video' || !(clip.file instanceof File)) {
      toast.error('Select a video clip on the timeline to reverse it.');
      return;
    }
    setToolBusy(true);
    setToolStatus('Reversing clip via local FFmpeg.wasm…');
    try {
      const { blob } = await runFFmpegJob({
        inputFile: clip.file,
        inputExt: splitFilename(clip.name).ext || 'mp4',
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        onProgress: (_, s) => s && setToolStatus(s),
        argsBuilder: (inN, outN) => ['-i', inN, '-vf', 'reverse', '-af', 'areverse', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-y', outN],
      });
      const url = URL.createObjectURL(blob);
      const revFile = new File([blob], `rev-${clip.name}`, { type: 'video/mp4' });
      const v = document.createElement('video');
      v.src = url; v.muted = true; v.playsInline = true;
      mediaMapRef.current.videos.set(clip.id, v);
      commitProject((p) => ({
        ...p,
        mediaClips: p.mediaClips.map((c) => (c.id === clip.id ? { ...c, name: revFile.name, file: revFile, objectUrl: url, reverse: !c.reverse } : c)),
      }));
      toast.success('Video clip reversed!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setToolBusy(false);
      setToolStatus('');
    }
  };

  // Best-effort FFmpeg stabilization (deshake)
  const handleStabilizeSelectedVideo = async () => {
    if (selection.type !== 'media') return;
    const clip = project.mediaClips.find((c) => c.id === selection.id);
    if (!clip || clip.kind !== 'video' || !(clip.file instanceof File)) {
      toast.error('Select a video clip on the timeline to stabilize.');
      return;
    }
    setToolBusy(true);
    setToolStatus('Running local deshake stabilization (best-effort)…');
    try {
      const { blob } = await runFFmpegJob({
        inputFile: clip.file,
        inputExt: splitFilename(clip.name).ext || 'mp4',
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        onProgress: (_, s) => s && setToolStatus(s),
        argsBuilder: (inN, outN) => ['-i', inN, '-vf', 'deshake', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-y', outN],
      });
      const url = URL.createObjectURL(blob);
      const stabFile = new File([blob], `stab-${clip.name}`, { type: 'video/mp4' });
      const v = document.createElement('video');
      v.src = url; v.muted = true; v.playsInline = true;
      mediaMapRef.current.videos.set(clip.id, v);
      commitProject((p) => ({
        ...p,
        mediaClips: p.mediaClips.map((c) => (c.id === clip.id ? { ...c, name: stabFile.name, file: stabFile, objectUrl: url } : c)),
      }));
      toast.success('Best-effort deshake filter applied.');
    } catch (err) {
      toast.error(`Stabilization unavailable in this FFmpeg build: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setToolBusy(false);
      setToolStatus('');
    }
  };

  // Save / Open IndexedDB Projects
  const handleSaveProject = async () => {
    try {
      await saveStudioProject(project);
      toast.success(`Saved "${project.name}" locally in IndexedDB.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleOpenModal = async () => {
    setSavedList(await listStudioProjects());
    setOpenModal(true);
  };

  const handleLoadProject = async (id: string) => {
    const loaded = await loadStudioProject(id);
    if (!loaded) { toast.error('Could not load project.'); return; }
    mediaMapRef.current.images.clear();
    mediaMapRef.current.videos.clear();
    mediaMapRef.current.overlayImages.clear();
    setHistory(createHistoryState(loaded));
    setSelection({ type: 'global' });
    setPlayTime(0);
    setOpenModal(false);
    toast.success(`Opened "${loaded.name}".`);
  };

  // Export Project WebM & MP4
  const handleExport = async () => {
    if (!project.mediaClips.length) {
      toast.error('Upload at least one photo or video clip first.');
      return;
    }
    setIsPlaying(false);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExporting(true);
    setExportPct(2);
    setExportStatus('Starting local render…');
    try {
      const res = await exportStudioProjectWebM(project, mediaMapRef.current, (p, s) => {
        setExportPct(p); setExportStatus(s);
      }, ctrl.signal);
      if (exportWebmUrl) URL.revokeObjectURL(exportWebmUrl);
      setExportWebm(res.blob);
      setExportWebmUrl(URL.createObjectURL(res.blob));
      toast.success(`Rendered ${res.width}×${res.height} (${formatBytes(res.blob.size)})!`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleConvertMp4 = async () => {
    if (!exportWebm) return;
    setMp4Busy(true);
    setMp4Pct(5);
    try {
      const f = new File([exportWebm], 'project.webm', { type: exportWebm.type || 'video/webm' });
      const { blob } = await runFFmpegJob({
        inputFile: f,
        inputExt: 'webm',
        outputExt: 'mp4',
        outputMime: 'video/mp4',
        onProgress: (p) => setMp4Pct(p),
        argsBuilder: (inN, outN) => ['-i', inN, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-y', outN],
      });
      triggerDownload(blob, `${project.name.toLowerCase().replace(/\s+/g, '-') || 'cinematic'}.mp4`);
      toast.success(`Exported MP4 (${formatBytes(blob.size)})!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setMp4Busy(false);
    }
  };

  const estMB = estimateExportSizeMB(timeline.totalDurationSec, dims.width, dims.height, project.audioTracks.some((a) => !a.muted));

  return (
    <div className="space-y-4">
      {/* Top Studio Bar */}
      <div className="panel-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <input
            value={project.name}
            onChange={(e) => updateProject({ name: e.target.value })}
            className="input-field !py-1.5 !w-48 sm:!w-56 font-semibold text-xs"
            aria-label="Project name"
          />
          <button onClick={() => setHistory((h) => undoHistory(h))} disabled={!history.past.length} className="btn-secondary !p-1.5" title="Undo"><Undo2 className="h-3.5 w-3.5" /></button>
          <button onClick={() => setHistory((h) => redoHistory(h))} disabled={!history.future.length} className="btn-secondary !p-1.5" title="Redo"><Redo2 className="h-3.5 w-3.5" /></button>
          <button onClick={handleSaveProject} className="btn-secondary !py-1.5 !px-2.5 text-xs"><Save className="h-3.5 w-3.5" /> Save</button>
          <button onClick={handleOpenModal} className="btn-secondary !py-1.5 !px-2.5 text-xs"><FolderOpen className="h-3.5 w-3.5" /> Open</button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={project.resolution} onChange={(e) => updateProject({ resolution: e.target.value as ExportResolution })} className="input-field !w-auto !py-1.5 text-xs">
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
            <option value="4k">4K (Device permitting)</option>
          </select>
          <span className="hidden xl:inline font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {dims.width}×{dims.height} · ~{estMB} MB
          </span>
          <button onClick={handleExport} disabled={exporting || !project.mediaClips.length} className="btn-primary !py-1.5 !px-3.5 text-xs">
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export Video
          </button>
        </div>
      </div>

      {/* Main 3-Column NLE Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Tools Panel */}
        <div className="lg:col-span-4 panel-card overflow-hidden flex flex-col">
          <div className="flex overflow-x-auto border-b text-[11px] font-medium" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            {(
              [
                ['templates', 'Styles', Sparkles],
                ['reference', 'Ref Video', Link2],
                ['media', 'Media', ImagePlus],
                ['text', 'Text', Type],
                ['overlays', 'FX/PiP', Layers],
                ['audio', 'Audio', Music],
                ['tools', 'Tools', Wand2],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setLeftTab(id)}
                className={`flex items-center gap-1 px-2.5 py-2.5 shrink-0 border-b-2 transition-colors cursor-pointer ${
                  leftTab === id ? 'border-indigo-500 text-indigo-400 bg-indigo-500/[0.06]' : 'border-transparent hover:text-indigo-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-3 max-h-[500px] overflow-y-auto text-xs">
            {/* 16 Cinematic Templates */}
            {leftTab === 'templates' && (
              <div className="space-y-3">
                <p style={{ color: 'var(--text-muted)' }}>
                  Choose from <strong>{STUDIO_TEMPLATES.length} trending styles</strong> — each applies real color grading, motion, transitions, titles &amp; particles.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_TEMPLATES.map((tpl) => {
                    const active = project.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => applyTemplate(tpl)}
                        className={`rounded-xl border overflow-hidden text-left transition-all cursor-pointer ${active ? 'ring-2 ring-indigo-500 border-indigo-500' : 'hover:border-indigo-500/40'}`}
                        style={{ borderColor: active ? undefined : 'var(--border)' }}
                      >
                        <div className="h-14 p-2 flex flex-col justify-between" style={{ background: tpl.gradient }}>
                          <span className="self-end text-[8px] font-bold bg-black/60 text-white px-1 rounded">{tpl.badge}</span>
                          <span className="text-[11px] font-bold text-white drop-shadow leading-tight">{tpl.name}</span>
                        </div>
                        <p className="p-1.5 text-[10px] leading-snug line-clamp-2" style={{ color: 'var(--text-muted)' }}>{tpl.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reference Video Analyzer */}
            {leftTab === 'reference' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.06] p-2.5 text-[11px] leading-relaxed">
                  <strong>Workflow:</strong> Upload a reference video (or paste a direct MP4/WebM link) → Analyze Style → Upload Your Photos → Apply Reference Style → Edit → Export.
                </div>

                <div className="flex gap-1.5">
                  <input
                    value={refUrl}
                    onChange={(e) => setRefUrl(e.target.value)}
                    placeholder="Paste direct .mp4 / .webm URL..."
                    className="input-field !py-1.5 text-[11px]"
                  />
                  <button onClick={() => handleAnalyzeRef(refUrl)} disabled={refBusy || !refUrl.trim()} className="btn-secondary !py-1.5 !px-2.5 shrink-0 text-[11px]">
                    Check URL
                  </button>
                </div>

                <Dropzone
                  compact
                  accept="video/*"
                  onFiles={(fs) => fs[0] && handleAnalyzeRef(fs[0])}
                  title="Upload Reference Video File"
                  subtitle="Analyzes scenes, transitions, palette, warmth, vignette & beats locally"
                />

                {refBusy && <ProgressBar value={refPct} label={refStatus} />}

                {refNotice && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-500">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{refNotice}</span>
                  </div>
                )}

                {refReport && (
                  <div className="rounded-xl border p-3 space-y-2.5" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-500 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Style Extracted</span>
                      <span className="font-mono text-[10px]">{refReport.aspectPreset} · {refReport.width}×{refReport.height}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                      <div>Scenes: <strong>{refReport.detectedScenes}</strong></div>
                      <div>Avg Cut: <strong>{refReport.avgSceneDurationSec}s</strong></div>
                      <div>Transition: <strong>{refReport.estimatedTransition}</strong></div>
                      <div>Motion: <strong>{refReport.estimatedMotion}</strong></div>
                      {refReport.bpm && <div>Rhythm: <strong>~{refReport.bpm} BPM</strong></div>}
                      <div>Tone: <strong>{refReport.isMonochrome ? 'B&W' : refReport.warmth > 8 ? 'Warm' : refReport.warmth < -8 ? 'Cool' : 'Neutral'}</strong></div>
                    </div>
                    <div className="flex gap-1">
                      {refReport.dominantPalette.map((c) => (
                        <div key={c} className="h-5 flex-1 rounded border" style={{ backgroundColor: c, borderColor: 'var(--border)' }} title={c} />
                      ))}
                    </div>
                    <ul className="space-y-1 text-[10px] list-disc pl-3.5" style={{ color: 'var(--text-muted)' }}>
                      {refReport.notes.map((n, i) => <li key={i}>{n}</li>)}
                    </ul>
                    <button onClick={handleApplyRefStyle} className="btn-primary w-full !py-2 text-xs">
                      <Sparkles className="h-3.5 w-3.5" /> Apply Reference Style To My Project
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Media Upload & Clip List */}
            {leftTab === 'media' && (
              <div className="space-y-3">
                <Dropzone
                  compact
                  multiple
                  accept="image/*,video/*"
                  onFiles={handleAddMedia}
                  title="Upload Photos or Video Clips"
                  subtitle="Mix images & videos together on your timeline"
                />
                <div className="space-y-1.5">
                  {project.mediaClips.map((c, idx) => (
                    <button
                      key={c.id}
                      onClick={() => setSelection({ type: 'media', id: c.id })}
                      className={`w-full flex items-center gap-2 rounded-lg border p-2 text-left cursor-pointer ${
                        selection.type === 'media' && selection.id === c.id ? 'border-indigo-500 bg-indigo-500/10' : ''
                      }`}
                      style={selection.type === 'media' && selection.id === c.id ? undefined : { borderColor: 'var(--border)' }}
                    >
                      <span className="font-mono text-[10px] opacity-60 w-4">{idx + 1}</span>
                      {c.kind === 'image' && c.objectUrl ? (
                        <img src={c.objectUrl} alt="" className="h-8 w-8 rounded object-cover shrink-0" />
                      ) : (
                        <div className="h-8 w-8 rounded bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0"><Film className="h-4 w-4" /></div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          {c.kind.toUpperCase()} · {c.durationSec.toFixed(1)}s · {c.transitionIn}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Text & Titles */}
            {leftTab === 'text' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => addTextClip('CINEMATIC TITLE')} className="btn-primary !py-2 text-xs">+ Title</button>
                  <button onClick={() => addTextClip('Subtitle / Caption')} className="btn-secondary !py-2 text-xs">+ Caption</button>
                </div>
                <div className="space-y-1.5">
                  {project.textClips.map((tc) => (
                    <button
                      key={tc.id}
                      onClick={() => setSelection({ type: 'text', id: tc.id })}
                      className={`w-full rounded-lg border p-2 text-left cursor-pointer ${
                        selection.type === 'text' && selection.id === tc.id ? 'border-amber-400 bg-amber-500/10' : ''
                      }`}
                      style={selection.type === 'text' && selection.id === tc.id ? undefined : { borderColor: 'var(--border)' }}
                    >
                      <p className="font-semibold truncate">{tc.text || 'Untitled'}</p>
                      <p className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{tc.startSec.toFixed(1)}s – {tc.endSec.toFixed(1)}s · {tc.animation}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Overlays / Stickers / PiP / Frames */}
            {leftTab === 'overlays' && (
              <div className="space-y-3">
                <p className="font-semibold text-[11px]" style={{ color: 'var(--text-soft)' }}>Stickers</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {STICKER_PRESETS.map((em) => (
                    <button key={em} onClick={() => addSticker(em)} className="h-9 rounded-lg border text-lg hover:bg-indigo-500/10 cursor-pointer" style={{ borderColor: 'var(--border)' }}>{em}</button>
                  ))}
                </div>
                <p className="font-semibold text-[11px] pt-2" style={{ color: 'var(--text-soft)' }}>Frames &amp; Watermarks</p>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => addFrameOverlay('white')} className="btn-secondary !py-1.5 text-[11px]">White Frame</button>
                  <button onClick={() => addFrameOverlay('gold')} className="btn-secondary !py-1.5 text-[11px]">Gold Frame</button>
                  <button onClick={() => addFrameOverlay('neon')} className="btn-secondary !py-1.5 text-[11px]">Neon Frame</button>
                  <button
                    onClick={() => {
                      const ov: OverlayClip = {
                        id: makeId('ov'),
                        kind: 'watermark',
                        name: 'Watermark',
                        content: '@yourhandle',
                        startSec: 0,
                        endSec: Math.max(4, timeline.totalDurationSec),
                        x: 0.5, y: 0.9, scale: 0.14, opacity: 0.7, rotation: 0,
                      };
                      commitProject((p) => ({ ...p, overlayClips: [...p.overlayClips, ov] }));
                      setSelection({ type: 'overlay', id: ov.id });
                    }}
                    className="btn-secondary !py-1.5 text-[11px]"
                  >
                    + Text Watermark
                  </button>
                </div>
                <p className="font-semibold text-[11px] pt-2" style={{ color: 'var(--text-soft)' }}>Picture-in-Picture (PiP) Image / Logo</p>
                <Dropzone compact accept="image/*" onFiles={addPipImage} title="Add PiP Photo or Logo" />
              </div>
            )}

            {/* Audio / Music Studio */}
            {leftTab === 'audio' && (
              <div className="space-y-3">
                <Dropzone
                  compact
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                  onFiles={handleAddAudio}
                  title="Upload Song / Audio Track"
                  subtitle="MP3, WAV, M4A, OGG · Auto-detects BPM & beats"
                />
                {project.audioTracks.map((au) => (
                  <div
                    key={au.id}
                    onClick={() => setSelection({ type: 'audio', id: au.id })}
                    className={`rounded-xl border p-2.5 space-y-2 cursor-pointer ${selection.type === 'audio' && selection.id === au.id ? 'border-emerald-500 bg-emerald-500/10' : ''}`}
                    style={selection.type === 'audio' && selection.id === au.id ? undefined : { borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{au.name}</span>
                      <span className="font-mono text-[10px] text-emerald-400 shrink-0">{au.bpm ? `~${au.bpm} BPM` : ''}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleBeatSyncCuts(au.id); }}
                      className="btn-primary w-full !py-1.5 text-[11px]"
                    >
                      <Sparkles className="h-3 w-3" /> Sync Photo Cuts To Beats
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Advanced Video Editor FFmpeg Tools */}
            {leftTab === 'tools' && (
              <div className="space-y-2.5">
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Quick local processing actions on the currently selected clip or preview frame:
                </p>
                <button onClick={handleSplitAtPlayhead} disabled={!project.mediaClips.length} className="btn-secondary w-full justify-start text-xs">
                  Split Clip at Playhead
                </button>
                <button onClick={handleExtractFramePng} disabled={!project.mediaClips.length} className="btn-secondary w-full justify-start text-xs">
                  <Camera className="h-3.5 w-3.5" /> Extract Current Frame (PNG)
                </button>
                <button onClick={handleReverseSelectedVideo} disabled={toolBusy} className="btn-secondary w-full justify-start text-xs">
                  Reverse Selected Video Clip (FFmpeg)
                </button>
                <button onClick={handleStabilizeSelectedVideo} disabled={toolBusy} className="btn-secondary w-full justify-start text-xs">
                  Stabilize Video Clip — Deshake (Best-Effort)
                </button>
                <button onClick={() => setSelection({ type: 'global' })} className="btn-secondary w-full justify-start text-xs">
                  Edit Global Color Grade &amp; Effects
                </button>
                {toolBusy && <p className="text-[11px] text-indigo-400 flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {toolStatus}</p>}
              </div>
            )}
          </div>
        </div>

        {/* Center Preview Monitor */}
        <div className="lg:col-span-5 panel-card p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1">
              {(['9:16', '16:9', '1:1', '4:5', 'custom'] as StudioAspectId[]).map((a) => (
                <button
                  key={a}
                  onClick={() => updateProject({ aspect: a })}
                  className={`rounded-md px-2 py-0.5 font-mono border cursor-pointer ${project.aspect === a ? 'bg-indigo-600 text-white border-indigo-600' : ''}`}
                  style={project.aspect === a ? undefined : { borderColor: 'var(--border)' }}
                >
                  {a}
                </button>
              ))}
            </div>
            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {formatDuration(playTime)} / {formatDuration(timeline.totalDurationSec)}
            </span>
          </div>

          {project.aspect === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input type="number" value={project.customWidth} onChange={(e) => updateProject({ customWidth: Math.max(240, Number(e.target.value)) })} className="input-field !py-1 !w-24 font-mono" />
              <span>×</span>
              <input type="number" value={project.customHeight} onChange={(e) => updateProject({ customHeight: Math.max(240, Number(e.target.value)) })} className="input-field !py-1 !w-24 font-mono" />
            </div>
          )}

          <div className="rounded-xl bg-black flex items-center justify-center overflow-hidden min-h-[300px] max-h-[430px]">
            {project.mediaClips.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-slate-400">
                <Film className="h-8 w-8 mx-auto opacity-50" />
                <p className="text-sm font-medium">Upload photos/videos or pick a template</p>
                <button onClick={() => setLeftTab('media')} className="btn-primary !py-1.5 text-xs mt-1">
                  <ImagePlus className="h-3.5 w-3.5" /> Add Photos / Videos
                </button>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                width={previewDims.width}
                height={previewDims.height}
                className="max-h-[420px] max-w-full w-auto h-auto"
              />
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button onClick={() => { setIsPlaying(false); setPlayTime(0); }} className="btn-secondary !p-1.5" title="Restart"><RotateCcw className="h-3.5 w-3.5" /></button>
            <button onClick={() => { setIsPlaying(false); setPlayTime((t) => Math.max(0, t - 1 / project.fps)); }} className="btn-secondary !p-1.5" title="Previous frame"><SkipBack className="h-3.5 w-3.5" /></button>
            <button onClick={() => setIsPlaying((p) => !p)} disabled={!project.mediaClips.length} className="btn-primary !py-1.5 !px-5 text-xs">
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button onClick={() => { setIsPlaying(false); setPlayTime((t) => Math.min(timeline.totalDurationSec, t + 1 / project.fps)); }} className="btn-secondary !p-1.5" title="Next frame"><SkipForward className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <div className="lg:col-span-3 panel-card p-3.5 max-h-[540px] overflow-y-auto">
          <div className="flex items-center justify-between mb-3 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Inspector</span>
            {selection.type !== 'global' && (
              <button onClick={() => setSelection({ type: 'global' })} className="text-[11px] text-indigo-400 hover:underline cursor-pointer">
                Global Style
              </button>
            )}
          </div>
          <StudioInspector
            project={project}
            selection={selection}
            onUpdateProject={updateProject}
            onUpdateMedia={(id, patch) => commitProject((p) => ({ ...p, mediaClips: p.mediaClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
            onMoveMedia={(id, dir) =>
              commitProject((p) => {
                const idx = p.mediaClips.findIndex((c) => c.id === id);
                const t = idx + dir;
                if (idx < 0 || t < 0 || t >= p.mediaClips.length) return p;
                const copy = [...p.mediaClips];
                [copy[idx], copy[t]] = [copy[t], copy[idx]];
                return { ...p, mediaClips: copy };
              })
            }
            onUpdateText={(id, patch) => commitProject((p) => ({ ...p, textClips: p.textClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
            onUpdateOverlay={(id, patch) => commitProject((p) => ({ ...p, overlayClips: p.overlayClips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
            onUpdateAudio={(id, patch) => commitProject((p) => ({ ...p, audioTracks: p.audioTracks.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))}
            onSyncClipsToBeats={handleBeatSyncCuts}
          />
        </div>
      </div>

      {/* Bottom Editable Multi-Track Timeline */}
      <StudioTimeline
        project={project}
        playTime={playTime}
        zoomPxPerSec={zoomPx}
        selection={selection}
        onSeek={(t) => { setIsPlaying(false); setPlayTime(t); }}
        onSelect={setSelection}
        onZoomChange={setZoomPx}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDeleteSelected={handleDeleteSelected}
        onAddText={() => addTextClip()}
      />

      {/* Export Progress */}
      {exporting && (
        <div className="panel-card p-4 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <ProgressBar value={exportPct} label={exportStatus} />
          </div>
          <button onClick={() => abortRef.current?.abort()} className="btn-secondary text-xs text-red-500">
            <Ban className="h-3.5 w-3.5" /> Cancel
          </button>
        </div>
      )}

      {/* Exported Video Result */}
      {exportWebmUrl && exportWebm && (
        <div className="panel-card p-5 space-y-3 border-emerald-500/30 bg-emerald-500/[0.04]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-emerald-500">Export Ready — Editable timeline preserved above!</p>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {dims.width}×{dims.height} · {formatBytes(exportWebm.size)} (WebM)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => triggerDownload(exportWebm, `${project.name.toLowerCase().replace(/\s+/g, '-') || 'cinematic'}.webm`)} className="btn-secondary text-xs">
                <Download className="h-3.5 w-3.5" /> Download WebM
              </button>
              <button onClick={handleConvertMp4} disabled={mp4Busy} className="btn-primary text-xs">
                {mp4Busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {mp4Busy ? `Converting MP4 ${mp4Pct}%` : 'Convert & Download MP4'}
              </button>
            </div>
          </div>
          <video src={exportWebmUrl} controls className="w-full max-h-[420px] rounded-xl bg-black" />
        </div>
      )}

      {/* Open Project Modal */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setOpenModal(false)}>
          <div className="panel-card w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-base">Saved Projects (Local IndexedDB)</h3>
            {savedList.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>No saved projects yet. Click Save to store your editable timeline locally.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {savedList.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--border)' }}>
                    <button onClick={() => handleLoadProject(p.id)} className="text-left flex-1 min-w-0 cursor-pointer">
                      <p className="font-semibold truncate">{p.name}</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.clipCount} clip(s) · {new Date(p.updatedAt).toLocaleString()}</p>
                    </button>
                    <button
                      onClick={async () => {
                        await deleteStudioProject(p.id);
                        setSavedList(await listStudioProjects());
                      }}
                      className="text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <button onClick={() => setOpenModal(false)} className="btn-secondary text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
