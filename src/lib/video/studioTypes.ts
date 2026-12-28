export type StudioAspectId = '9:16' | '16:9' | '1:1' | '4:5' | '21:9' | 'custom';
export type ExportResolution = '720p' | '1080p' | '1440p' | '4k';
export type ExportFormat = 'webm' | 'mp4';

export type StudioTransition =
  | 'none'
  | 'crossfade'
  | 'zoom-in'
  | 'zoom-out'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'wipe'
  | 'flash'
  | 'fade-black'
  | 'blur-dissolve';

export type StudioMotion =
  | 'static'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'parallax-3d'
  | 'ken-burns-mix';

export type TextAnimation = 'none' | 'fade' | 'slide-up' | 'zoom-in' | 'typewriter' | 'pop' | 'glow';

export interface ColorGradeSettings {
  brightness: number;  // 0.5 .. 1.6 (default 1)
  contrast: number;    // 0.5 .. 1.8 (default 1)
  saturation: number;  // 0 .. 2.0 (default 1)
  sepia: number;       // 0 .. 1
  grayscale: number;   // 0 .. 1
  temperature: number; // -40 .. 40 (cool .. warm)
  blur: number;        // 0 .. 12 px
  sharpen: number;     // 0 .. 1 (visual clarity boost)
  vignette: number;    // 0 .. 1
  grain: number;       // 0 .. 0.6
  glow: number;        // 0 .. 1
}

export const DEFAULT_COLOR_GRADE: ColorGradeSettings = {
  brightness: 1,
  contrast: 1.05,
  saturation: 1.05,
  sepia: 0,
  grayscale: 0,
  temperature: 0,
  blur: 0,
  sharpen: 0.1,
  vignette: 0.35,
  grain: 0.08,
  glow: 0.1,
};

export interface MediaClip {
  id: string;
  kind: 'image' | 'video';
  name: string;
  file?: File | Blob;
  objectUrl?: string;
  naturalWidth: number;
  naturalHeight: number;
  sourceDurationSec: number; // for videos
  durationSec: number;       // timeline duration
  trimStartSec: number;
  speed: number;             // 0.25 .. 4
  reverse: boolean;
  volume: number;            // 0 .. 1 (for video audio)
  muted: boolean;
  fitMode: 'blur-fit' | 'cover' | 'contain';
  rotation: number;          // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  crop: { x: number; y: number; w: number; h: number }; // normalized 0..1
  motion: StudioMotion;
  motionIntensity: number;   // 0 .. 1
  transitionIn: StudioTransition;
  transitionSec: number;
  colorGrade: ColorGradeSettings;
  chromaKeyEnabled?: boolean;
  chromaKeyColor?: string;
  chromaKeyTolerance?: number;
  chromaBgColor?: string;
}

export interface TextClip {
  id: string;
  text: string;
  subtext?: string;
  startSec: number;
  endSec: number;
  x: number;          // normalized 0..1
  y: number;          // normalized 0..1
  fontSize: number;   // relative px at 1080 height
  fontFamily: string;
  fontWeight: '500' | '700' | '900';
  color: string;
  accentColor: string;
  bgColor: string;    // empty or rgba
  align: 'left' | 'center' | 'right';
  animation: TextAnimation;
  uppercase: boolean;
}

export interface OverlayClip {
  id: string;
  kind: 'sticker' | 'watermark' | 'pip' | 'frame';
  name: string;
  content: string; // emoji, text, frame style id, or image objectUrl
  file?: File | Blob;
  startSec: number;
  endSec: number;
  x: number;       // normalized 0..1
  y: number;       // normalized 0..1
  scale: number;   // 0.05 .. 1.0
  opacity: number; // 0.05 .. 1.0
  rotation: number;
}

export interface AudioTrack {
  id: string;
  name: string;
  file?: File | Blob;
  objectUrl?: string;
  sourceDurationSec: number;
  startSec: number;
  trimStartSec: number;
  durationSec: number;
  volume: number;     // 0 .. 1
  fadeInSec: number;
  fadeOutSec: number;
  muted: boolean;
  bpm?: number;
  beatTimes: number[];
  waveform: number[]; // normalized 0..1 peaks
}

export interface ReferenceStyleReport {
  sourceName: string;
  sourceKind: 'file' | 'url';
  width: number;
  height: number;
  durationSec: number;
  aspectPreset: StudioAspectId;
  detectedScenes: number;
  avgSceneDurationSec: number;
  sceneCutTimes: number[];
  estimatedTransition: StudioTransition;
  estimatedMotion: StudioMotion;
  dominantPalette: string[];
  avgBrightness: number;
  avgSaturation: number;
  avgContrast: number;
  warmth: number; // -40..40
  isMonochrome: boolean;
  hasVignette: boolean;
  suggestedTextY: number; // 0.2 top, 0.5 center, 0.78 bottom
  suggestedTemplateId: string;
  bpm?: number;
  beatTimes: number[];
  notes: string[];
}

export interface StudioProject {
  id: string;
  name: string;
  updatedAt: number;
  templateId: string;
  aspect: StudioAspectId;
  customWidth: number;
  customHeight: number;
  resolution: ExportResolution;
  fps: 24 | 30;
  letterbox: boolean;
  particles: 'none' | 'bokeh' | 'dust' | 'neon' | 'sparkle' | 'confetti';
  lightLeak: boolean;
  beatSyncEnabled: boolean;
  motionBlurLook: boolean;
  mediaClips: MediaClip[];
  textClips: TextClip[];
  overlayClips: OverlayClip[];
  audioTracks: AudioTrack[];
  globalGrade: ColorGradeSettings;
  referenceAnalysis?: ReferenceStyleReport;
}

export interface ComputedTimelineClip {
  clip: MediaClip;
  index: number;
  startSec: number;
  endSec: number;
  transitionInSec: number;
}

export function computeStudioTimeline(clips: MediaClip[]): {
  items: ComputedTimelineClip[];
  totalDurationSec: number;
} {
  if (!clips.length) return { items: [], totalDurationSec: 0 };
  const items: ComputedTimelineClip[] = [];
  let cursor = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const dur = Math.max(0.5, clip.durationSec);
    const trans = i === 0 || clip.transitionIn === 'none'
      ? 0
      : Math.min(clip.transitionSec, dur * 0.42, (items[i - 1]?.clip.durationSec ?? dur) * 0.42);
    const startSec = i === 0 ? 0 : Math.max(0, cursor - trans);
    const endSec = startSec + dur;
    items.push({ clip, index: i, startSec, endSec, transitionInSec: trans });
    cursor = endSec;
  }
  return { items, totalDurationSec: Math.max(0.5, cursor) };
}

export function getExportDimensions(
  aspect: StudioAspectId,
  resolution: ExportResolution,
  customW = 1080,
  customH = 1920
): { width: number; height: number } {
  const shortSide =
    resolution === '4k' ? 2160 : resolution === '1440p' ? 1440 : resolution === '1080p' ? 1080 : 720;
  const ensureEven = (n: number) => Math.max(240, Math.round(n / 2) * 2);
  switch (aspect) {
    case '9:16':
      return { width: ensureEven(shortSide), height: ensureEven((shortSide * 16) / 9) };
    case '1:1':
      return { width: ensureEven(shortSide), height: ensureEven(shortSide) };
    case '4:5':
      return { width: ensureEven(shortSide), height: ensureEven((shortSide * 5) / 4) };
    case '21:9':
      return { width: ensureEven((shortSide * 21) / 9), height: ensureEven(shortSide) };
    case 'custom': {
      const ratio = Math.max(0.3, Math.min(3.5, customW / Math.max(1, customH)));
      return ratio >= 1
        ? { width: ensureEven(shortSide * ratio), height: ensureEven(shortSide) }
        : { width: ensureEven(shortSide), height: ensureEven(shortSide / ratio) };
    }
    case '16:9':
    default:
      return { width: ensureEven((shortSide * 16) / 9), height: ensureEven(shortSide) };
  }
}

export function createHistoryState<T>(initial: T) {
  return { past: [] as T[], present: initial, future: [] as T[] };
}

export function pushHistory<T>(
  state: { past: T[]; present: T; future: T[] },
  next: T,
  maxDepth = 30
) {
  return {
    past: [...state.past.slice(-(maxDepth - 1)), state.present],
    present: next,
    future: [] as T[],
  };
}

export function undoHistory<T>(state: { past: T[]; present: T; future: T[] }) {
  if (!state.past.length) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: { past: T[]; present: T; future: T[] }) {
  if (!state.future.length) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}
