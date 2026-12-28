import { extractDominantPalette } from '../image/colorExtract';
import { analyzeAudioFile } from './beatDetect';
import type { ReferenceStyleReport, StudioAspectId, StudioMotion, StudioTransition } from './studioTypes';

function meanAbsoluteFrameDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < a.length; i += 16) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    n += 3;
  }
  return n ? sum / n : 0;
}

function measureFrameStats(img: ImageData, w: number, h: number) {
  const d = img.data;
  let sumLuma = 0, sumSat = 0, sumWarmth = 0, sumLumaSq = 0;
  let cornerLuma = 0, cornerN = 0, centerLuma = 0, centerN = 0;
  let topEdge = 0, botEdge = 0, midEdge = 0;
  let count = 0;

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      sumLuma += luma;
      sumLumaSq += luma * luma;
      sumSat += sat;
      sumWarmth += (r - b);
      count++;

      const inCorner = (x < w * 0.18 || x > w * 0.82) && (y < h * 0.18 || y > h * 0.82);
      const inCenter = x > w * 0.3 && x < w * 0.7 && y > h * 0.3 && y < h * 0.7;
      if (inCorner) { cornerLuma += luma; cornerN++; }
      if (inCenter) { centerLuma += luma; centerN++; }

      // Simple horizontal gradient for text region hint
      if (x + 2 < w) {
        const ni = i + 8;
        const grad = Math.abs(luma - (0.299 * d[ni] + 0.587 * d[ni + 1] + 0.114 * d[ni + 2]));
        if (y < h * 0.28) topEdge += grad;
        else if (y > h * 0.72) botEdge += grad;
        else midEdge += grad;
      }
    }
  }

  const avgLuma = sumLuma / Math.max(1, count);
  const variance = Math.max(0, sumLumaSq / Math.max(1, count) - avgLuma * avgLuma);
  const stdLuma = Math.sqrt(variance);
  return {
    avgLuma,
    avgSat: sumSat / Math.max(1, count),
    avgWarmth: sumWarmth / Math.max(1, count),
    contrast: stdLuma / 64,
    hasVignette: centerN > 0 && cornerN > 0 ? cornerLuma / cornerN < (centerLuma / centerN) * 0.72 : false,
    topEdge,
    midEdge,
    botEdge,
  };
}

function classifyAspect(w: number, h: number): StudioAspectId {
  const r = w / Math.max(1, h);
  if (r < 0.65) return '9:16';
  if (r < 0.88) return '4:5';
  if (r < 1.15) return '1:1';
  return '16:9';
}

export function classifyUrlAccessibility(rawUrl: string): {
  kind: 'direct-video' | 'social-restricted' | 'invalid';
  message: string;
} {
  const url = rawUrl.trim();
  if (!url) return { kind: 'invalid', message: 'Paste a direct MP4/WebM video URL or upload a file.' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { kind: 'invalid', message: 'That does not look like a valid URL.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host.includes('instagram.com') ||
    host.includes('youtube.com') ||
    host.includes('youtu.be') ||
    host.includes('tiktok.com') ||
    host.includes('facebook.com') ||
    host.includes('twitter.com') ||
    host.includes('x.com')
  ) {
    return {
      kind: 'social-restricted',
      message: `${host} blocks direct browser frame access via CORS and copyright restrictions. Download your own permitted clip and upload the video file directly for full local style analysis.`,
    };
  }
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(parsed.pathname + parsed.search)) {
    return {
      kind: 'direct-video',
      message: 'Direct video URL detected. Attempting browser-side CORS load…',
    };
  }
  return {
    kind: 'direct-video',
    message: 'Attempting to load URL as a CORS-accessible HTML5 video…',
  };
}

/** Locally analyze a reference video's visual rhythm, cuts, transitions, grading, and audio beats */
export async function analyzeReferenceVideo(
  source: File | string,
  onProgress?: (pct: number, status: string) => void
): Promise<ReferenceStyleReport> {
  const isFile = source instanceof File;
  const url = isFile ? URL.createObjectURL(source) : source;
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;

  try {
    onProgress?.(5, 'Loading reference video metadata…');
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out loading video. If this is a link, please upload the file directly.')), 15000);
      video.onloadedmetadata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(new Error('Cannot read this video source (unsupported codec or CORS blocked). Please upload an MP4 or WebM file directly.')); };
      video.src = url;
    });

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const duration = Number.isFinite(video.duration) ? video.duration : 10;
    const sampleMaxSec = Math.min(duration, 45);
    const sampleCount = Math.min(36, Math.max(10, Math.round(sampleMaxSec * 1.1)));
    const step = sampleMaxSec / sampleCount;

    const sw = 128;
    const sh = Math.max(72, Math.round((sw * vh) / Math.max(1, vw)));
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d')!;

    const frameStats: ReturnType<typeof measureFrameStats>[] = [];
    const diffs: Array<{ t: number; diff: number; lumaJump: number }> = [];
    let prevData: Uint8ClampedArray | null = null;
    let prevLuma = 0;
    let paletteCanvas: HTMLCanvasElement | null = null;

    for (let i = 0; i < sampleCount; i++) {
      const t = Math.min(Math.max(0, duration - 0.05), i * step);
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.onseeked = done;
        video.currentTime = t;
      });
      ctx.drawImage(video, 0, 0, sw, sh);
      const img = ctx.getImageData(0, 0, sw, sh);
      const st = measureFrameStats(img, sw, sh);
      frameStats.push(st);

      if (i === Math.floor(sampleCount / 2)) {
        paletteCanvas = document.createElement('canvas');
        paletteCanvas.width = sw;
        paletteCanvas.height = sh;
        paletteCanvas.getContext('2d')!.drawImage(canvas, 0, 0);
      }

      if (prevData) {
        const diff = meanAbsoluteFrameDiff(prevData, img.data);
        diffs.push({ t, diff, lumaJump: Math.abs(st.avgLuma - prevLuma) });
      }
      prevData = img.data.slice();
      prevLuma = st.avgLuma;
      onProgress?.(10 + Math.round(((i + 1) / sampleCount) * 65), `Analyzing scene ${i + 1}/${sampleCount}…`);
    }

    // Scene cut detection via adaptive threshold on frame-to-frame MAD
    const avgDiff = diffs.reduce((s, d) => s + d.diff, 0) / Math.max(1, diffs.length);
    const cutThreshold = Math.max(22, avgDiff * 1.48);
    const sceneCutTimes: number[] = [];
    let flashSpikes = 0;
    let darkDips = 0;

    for (const d of diffs) {
      if (d.diff >= cutThreshold) {
        if (!sceneCutTimes.length || d.t - sceneCutTimes[sceneCutTimes.length - 1] >= 0.8) {
          sceneCutTimes.push(Number(d.t.toFixed(2)));
        }
        if (d.lumaJump > 42) flashSpikes++;
      }
    }
    for (const st of frameStats) {
      if (st.avgLuma < 18) darkDips++;
    }

    const detectedScenes = Math.max(1, sceneCutTimes.length + 1);
    const avgSceneDurationSec = Number((sampleMaxSec / detectedScenes).toFixed(2));

    // Averages across video
    const avgBrightness = frameStats.reduce((s, x) => s + x.avgLuma, 0) / Math.max(1, frameStats.length) / 255;
    const avgSaturation = frameStats.reduce((s, x) => s + x.avgSat, 0) / Math.max(1, frameStats.length);
    const avgContrast = frameStats.reduce((s, x) => s + x.contrast, 0) / Math.max(1, frameStats.length);
    const rawWarmth = frameStats.reduce((s, x) => s + x.avgWarmth, 0) / Math.max(1, frameStats.length);
    const warmth = Math.max(-35, Math.min(35, Math.round(rawWarmth * 0.8)));
    const isMonochrome = avgSaturation < 0.1;
    const hasVignette = frameStats.filter((x) => x.hasVignette).length >= frameStats.length * 0.4;

    // Infer transition & motion
    let estimatedTransition: StudioTransition = 'crossfade';
    if (flashSpikes >= 2) estimatedTransition = 'flash';
    else if (darkDips >= 2) estimatedTransition = 'fade-black';
    else if (avgSceneDurationSec < 2.3) estimatedTransition = 'zoom-in';
    else if (avgSceneDurationSec < 3.4) estimatedTransition = 'slide-left';

    const estimatedMotion: StudioMotion =
      avgDiff > 32 ? 'parallax-3d' : avgDiff > 16 ? 'ken-burns-mix' : 'zoom-in';

    // Text placement hint (pick calmer third)
    const sumTop = frameStats.reduce((s, x) => s + x.topEdge, 0);
    const sumMid = frameStats.reduce((s, x) => s + x.midEdge, 0);
    const sumBot = frameStats.reduce((s, x) => s + x.botEdge, 0);
    const suggestedTextY = sumBot <= sumTop && sumBot <= sumMid ? 0.78 : sumTop <= sumMid ? 0.2 : 0.5;

    const dominantPalette = paletteCanvas ? extractDominantPalette(paletteCanvas, 6) : ['#6366f1', '#0f172a'];
    const aspectPreset = classifyAspect(vw, vh);

    // Choose best matching studio template
    let suggestedTemplateId = 'ig-cinematic-reel';
    if (isMonochrome) suggestedTemplateId = 'emotional-story';
    else if (avgSceneDurationSec < 2.2) suggestedTemplateId = 'beat-sync-reel';
    else if (avgBrightness < 0.36 && avgContrast > 0.9) suggestedTemplateId = 'luxury-car';
    else if (warmth > 14 && avgBrightness > 0.5) suggestedTemplateId = 'romantic-couple';
    else if (avgSaturation > 0.42 && aspectPreset === '9:16') suggestedTemplateId = 'travel-cinematic';
    else if (avgSceneDurationSec > 4.0) suggestedTemplateId = 'wedding-highlights';

    // Audio beat analysis if local file
    let bpm: number | undefined;
    let beatTimes: number[] = [];
    if (isFile) {
      try {
        onProgress?.(84, 'Checking reference audio beats…');
        const audio = await analyzeAudioFile(source);
        bpm = audio.bpm;
        beatTimes = audio.beatTimes;
      } catch {
        // Video may have no audio track or unsupported codec
      }
    }

    onProgress?.(100, 'Reference style analysis complete!');
    const notes: string[] = [
      `Detected ~${detectedScenes} scene(s) averaging ${avgSceneDurationSec}s each.`,
      `Color profile: ${isMonochrome ? 'Monochrome / B&W' : warmth > 8 ? 'Warm Golden' : warmth < -8 ? 'Cool Teal/Blue' : 'Neutral Balanced'} (${Math.round(avgSaturation * 100)}% saturation).`,
      hasVignette ? 'Subtle edge vignette detected and matched.' : 'Clean open corners detected.',
      bpm ? `Estimated reference audio rhythm: ~${bpm} BPM (${beatTimes.length} beats).` : 'No decodable audio rhythm found (you can upload your own song).',
      'Only editing style metadata is extracted — zero copyrighted footage is copied.',
    ];

    return {
      sourceName: isFile ? source.name : source,
      sourceKind: isFile ? 'file' : 'url',
      width: vw,
      height: vh,
      durationSec: duration,
      aspectPreset,
      detectedScenes,
      avgSceneDurationSec,
      sceneCutTimes,
      estimatedTransition,
      estimatedMotion,
      dominantPalette,
      avgBrightness,
      avgSaturation,
      avgContrast,
      warmth,
      isMonochrome,
      hasVignette,
      suggestedTextY,
      suggestedTemplateId,
      bpm,
      beatTimes,
      notes,
    };
  } finally {
    video.src = '';
    if (isFile) URL.revokeObjectURL(url);
  }
}
