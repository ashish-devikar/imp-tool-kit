import { hexToRgb } from '../image/colorExtract';
import {
  computeStudioTimeline,
  getExportDimensions,
  type ColorGradeSettings,
  type MediaClip,
  type OverlayClip,
  type StudioMotion,
  type StudioProject,
  type StudioTransition,
  type TextClip,
} from './studioTypes';

export interface LoadedMediaMap {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
  overlayImages: Map<string, HTMLImageElement>;
}

export interface StudioParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  hue: number;
}

export function createStudioParticles(kind: StudioProject['particles']): StudioParticle[] {
  const count = kind === 'bokeh' ? 22 : kind === 'confetti' ? 54 : kind === 'none' ? 0 : 42;
  return Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: kind === 'bokeh' ? 16 + Math.random() * 34 : kind === 'confetti' ? 4 + Math.random() * 6 : 1.5 + Math.random() * 3.5,
    vx: (Math.random() - 0.5) * (kind === 'neon' ? 0.08 : 0.03),
    vy: kind === 'confetti' ? 0.09 + Math.random() * 0.08 : -0.012 - Math.random() * 0.025,
    alpha: kind === 'bokeh' ? 0.09 + Math.random() * 0.14 : 0.25 + Math.random() * 0.55,
    hue: kind === 'confetti' ? Math.random() * 360 : kind === 'neon' ? (Math.random() > 0.5 ? 190 : 315) : 42,
  }));
}

export function createGrainCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 90 + Math.random() * 80;
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function buildCssFilter(g: ColorGradeSettings): string {
  const parts = [
    `brightness(${g.brightness.toFixed(2)})`,
    `contrast(${(g.contrast + g.sharpen * 0.18).toFixed(2)})`,
    `saturate(${g.saturation.toFixed(2)})`,
  ];
  if (g.sepia > 0.01) parts.push(`sepia(${g.sepia.toFixed(2)})`);
  if (g.grayscale > 0.01) parts.push(`grayscale(${g.grayscale.toFixed(2)})`);
  if (g.blur > 0.05) parts.push(`blur(${g.blur.toFixed(1)}px)`);
  return parts.join(' ');
}

function combineGrades(clip: ColorGradeSettings, global: ColorGradeSettings): ColorGradeSettings {
  return {
    brightness: clip.brightness * global.brightness,
    contrast: clip.contrast * global.contrast,
    saturation: clip.saturation * global.saturation,
    sepia: Math.min(1, clip.sepia + global.sepia),
    grayscale: Math.min(1, clip.grayscale + global.grayscale),
    temperature: Math.max(-45, Math.min(45, clip.temperature + global.temperature)),
    blur: Math.min(16, clip.blur + global.blur),
    sharpen: Math.min(1, Math.max(clip.sharpen, global.sharpen)),
    vignette: Math.min(1, Math.max(clip.vignette, global.vignette)),
    grain: Math.min(0.6, Math.max(clip.grain, global.grain)),
    glow: Math.min(1, Math.max(clip.glow, global.glow)),
  };
}

function resolveMotion(m: StudioMotion, idx: number): Exclude<StudioMotion, 'ken-burns-mix'> {
  if (m !== 'ken-burns-mix') return m;
  const seq: Array<Exclude<StudioMotion, 'ken-burns-mix'>> = ['parallax-3d', 'zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
  return seq[idx % seq.length];
}

function applyChromaKey(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  keyHex: string,
  tolerance: number,
  bgColor: string
) {
  const key = hexToRgb(keyHex) ?? { r: 0, g: 255, b: 0 };
  const bg = hexToRgb(bgColor) ?? { r: 15, g: 23, b: 42 };
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const tol = Math.max(10, tolerance);
  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - key.r;
    const dg = d[i + 1] - key.g;
    const db = d[i + 2] - key.b;
    const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
    if (dist < tol) {
      d[i] = bg.r; d[i + 1] = bg.g; d[i + 2] = bg.b;
    } else if (dist < tol + 24) {
      const a = (dist - tol) / 24;
      d[i] = Math.round(d[i] * a + bg.r * (1 - a));
      d[i + 1] = Math.round(d[i + 1] * a + bg.g * (1 - a));
      d[i + 2] = Math.round(d[i + 2] * a + bg.b * (1 - a));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawMediaSource(
  ctx: CanvasRenderingContext2D,
  clip: MediaClip,
  source: HTMLImageElement | HTMLVideoElement,
  cw: number,
  ch: number,
  progress: number,
  slideIdx: number,
  grade: ColorGradeSettings,
  beatEnergy: number,
  motionBlurLook: boolean
) {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!sw || !sh) return;

  // Source crop rect
  const sx = clip.crop.x * sw;
  const sy = clip.crop.y * sh;
  const cropW = Math.max(1, clip.crop.w * sw);
  const cropH = Math.max(1, clip.crop.h * sh);

  const cssFilter = buildCssFilter(grade);

  // Ambient blurred fill for blur-fit
  if (clip.fitMode === 'blur-fit' && !clip.chromaKeyEnabled) {
    ctx.save();
    ctx.filter = `blur(28px) brightness(0.42) ${cssFilter}`;
    const bScale = Math.max(cw / cropW, ch / cropH) * 1.15;
    ctx.drawImage(source, sx, sy, cropW, cropH, (cw - cropW * bScale) / 2, (ch - cropH * bScale) / 2, cropW * bScale, cropH * bScale);
    ctx.restore();
  } else if (clip.chromaKeyEnabled) {
    ctx.fillStyle = clip.chromaBgColor || '#0f172a';
    ctx.fillRect(0, 0, cw, ch);
  }

  const eased = easeInOut(progress);
  const intensity = Math.max(0, Math.min(1, clip.motionIntensity));
  const motion = resolveMotion(clip.motion, slideIdx);
  const beatBoost = beatEnergy * 0.055;

  let scale = 1 + beatBoost;
  let offX = 0;
  let offY = 0;
  let skewX = 0;

  if (motion === 'zoom-in') {
    scale = 1 + eased * 0.16 * intensity + beatBoost;
  } else if (motion === 'zoom-out') {
    scale = 1 + (1 - eased) * 0.16 * intensity + beatBoost;
  } else if (motion === 'pan-left') {
    scale = 1.14 * (0.95 + 0.1 * intensity) + beatBoost;
    offX = (0.5 - eased) * cw * 0.08 * intensity;
  } else if (motion === 'pan-right') {
    scale = 1.14 * (0.95 + 0.1 * intensity) + beatBoost;
    offX = (eased - 0.5) * cw * 0.08 * intensity;
  } else if (motion === 'parallax-3d') {
    // 3D depth-style dynamic drift + subtle perspective tilt
    scale = 1.04 + eased * 0.18 * intensity + beatBoost;
    offX = Math.sin(eased * Math.PI) * cw * 0.03 * intensity * (slideIdx % 2 === 0 ? 1 : -1);
    offY = Math.cos(eased * Math.PI) * ch * 0.018 * intensity;
    skewX = Math.sin(eased * Math.PI * 2) * 0.012 * intensity;
  }

  const drawPass = (extraAlpha: number, dxExtra: number, scaleExtra: number) => {
    ctx.save();
    ctx.globalAlpha *= extraAlpha;
    ctx.translate(cw / 2 + offX + dxExtra, ch / 2 + offY);
    if (skewX) ctx.transform(1, 0, skewX, 1, 0, 0);
    if (clip.rotation) ctx.rotate((clip.rotation * Math.PI) / 180);
    ctx.scale(clip.flipH ? -1 : 1, clip.flipV ? -1 : 1);
    ctx.filter = cssFilter;

    const s =
      clip.fitMode === 'cover'
        ? Math.max(cw / cropW, ch / cropH) * scale * scaleExtra
        : Math.min(cw / cropW, ch / cropH) * scale * scaleExtra * (clip.fitMode === 'blur-fit' ? 0.96 : 1);
    const dw = cropW * s;
    const dh = cropH * s;
    ctx.drawImage(source, sx, sy, cropW, cropH, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  };

  if (motionBlurLook && (progress < 0.08 || progress > 0.92)) {
    drawPass(0.28, -8, 1.025);
    drawPass(0.28, 8, 0.985);
  }
  drawPass(1, 0, 1);

  if (clip.chromaKeyEnabled) {
    applyChromaKey(ctx, cw, ch, clip.chromaKeyColor || '#00ff00', clip.chromaKeyTolerance ?? 52, clip.chromaBgColor || '#0f172a');
  }
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  tc: TextClip,
  timeSec: number,
  cw: number,
  ch: number
) {
  if (timeSec < tc.startSec || timeSec > tc.endSec) return;
  const dur = Math.max(0.2, tc.endSec - tc.startSec);
  const localT = timeSec - tc.startSec;
  const fadeIn = Math.min(1, localT / 0.35);
  const fadeOut = Math.min(1, (tc.endSec - timeSec) / 0.35);
  const alpha = Math.min(fadeIn, fadeOut);

  let yOffset = 0;
  let scale = 1;
  let renderText = tc.uppercase ? tc.text.toUpperCase() : tc.text;

  if (tc.animation === 'slide-up') yOffset = (1 - easeInOut(Math.min(1, localT / 0.45))) * (ch * 0.05);
  else if (tc.animation === 'zoom-in') scale = 0.72 + easeInOut(Math.min(1, localT / 0.45)) * 0.28;
  else if (tc.animation === 'pop') {
    const p = Math.min(1, localT / 0.3);
    scale = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
  } else if (tc.animation === 'typewriter') {
    const chars = Math.max(1, Math.floor((localT / Math.max(0.4, dur * 0.55)) * renderText.length));
    renderText = renderText.slice(0, chars);
  }

  const fontSize = Math.round((tc.fontSize / 1080) * Math.min(cw, ch));
  const x = tc.x * cw;
  const y = tc.y * ch + yOffset;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.textAlign = tc.align;
  ctx.textBaseline = 'middle';
  ctx.font = `${tc.fontWeight} ${fontSize}px ${tc.fontFamily}`;

  // Optional pill background
  if (tc.bgColor && tc.bgColor !== 'transparent') {
    const metrics = ctx.measureText(renderText);
    const padX = fontSize * 0.5;
    const padY = fontSize * 0.28;
    const boxW = Math.min(cw * 0.9, metrics.width + padX * 2);
    const boxH = fontSize * 1.25 + padY * 2;
    const bx = tc.align === 'center' ? -boxW / 2 : tc.align === 'right' ? -boxW + padX : -padX;
    ctx.fillStyle = tc.bgColor;
    ctx.beginPath();
    ctx.roundRect(bx, -boxH / 2, boxW, boxH, fontSize * 0.28);
    ctx.fill();
  }

  ctx.shadowColor = tc.animation === 'glow' ? tc.accentColor : 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = tc.animation === 'glow' ? fontSize * 0.6 : fontSize * 0.25;
  ctx.fillStyle = tc.color;
  ctx.fillText(renderText, 0, tc.subtext ? -fontSize * 0.35 : 0, cw * 0.88);

  if (tc.subtext?.trim()) {
    const subSz = Math.round(fontSize * 0.42);
    ctx.font = `600 ${subSz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = tc.accentColor;
    ctx.shadowBlur = subSz * 0.3;
    ctx.fillText(tc.uppercase ? tc.subtext.toUpperCase() : tc.subtext, 0, fontSize * 0.52, cw * 0.84);
  }
  ctx.restore();
}

function drawOverlayItem(
  ctx: CanvasRenderingContext2D,
  ov: OverlayClip,
  timeSec: number,
  cw: number,
  ch: number,
  overlayImages: Map<string, HTMLImageElement>
) {
  if (timeSec < ov.startSec || timeSec > ov.endSec) return;
  ctx.save();
  ctx.globalAlpha = ov.opacity;

  if (ov.kind === 'frame') {
    const pad = Math.min(cw, ch) * 0.04;
    ctx.strokeStyle = ov.content === 'gold' ? 'rgba(234,179,8,0.75)' : ov.content === 'neon' ? 'rgba(34,211,238,0.8)' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(2, cw / 400);
    ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);
    ctx.restore();
    return;
  }

  ctx.translate(ov.x * cw, ov.y * ch);
  ctx.rotate((ov.rotation * Math.PI) / 180);

  if (ov.kind === 'sticker') {
    const sz = Math.round(Math.min(cw, ch) * ov.scale);
    ctx.font = `${sz}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ov.content, 0, 0);
  } else if (ov.kind === 'watermark' && !ov.file) {
    const sz = Math.max(14, Math.round(Math.min(cw, ch) * ov.scale * 0.25));
    ctx.font = `700 ${sz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(ov.content, 0, 0);
  } else {
    const img = overlayImages.get(ov.id);
    if (img && img.naturalWidth > 0) {
      const targetW = cw * ov.scale;
      const targetH = (targetW * img.naturalHeight) / img.naturalWidth;
      if (ov.kind === 'pip') {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.roundRect(-targetW / 2, -targetH / 2, targetW, targetH, 14);
        ctx.clip();
      }
      ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      if (ov.kind === 'pip') {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  timeSec: number,
  project: StudioProject,
  mediaMap: LoadedMediaMap,
  particles: StudioParticle[],
  grainCanvas: HTMLCanvasElement | null,
  beatEnergy = 0
): void {
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, cw, ch);

  const timeline = computeStudioTimeline(project.mediaClips);
  if (!timeline.items.length) return;

  const t = Math.max(0, Math.min(timeline.totalDurationSec - 0.001, timeSec));
  let curItem = timeline.items[0];
  let prevItem = null;

  for (let i = 0; i < timeline.items.length; i++) {
    const it = timeline.items[i];
    if (t >= it.startSec && t <= it.endSec) {
      curItem = it;
      if (i > 0 && t < it.startSec + it.transitionInSec) {
        prevItem = timeline.items[i - 1];
      }
    }
  }

  const getSrc = (c: MediaClip) =>
    c.kind === 'video' ? mediaMap.videos.get(c.id) : mediaMap.images.get(c.id);

  const renderItem = (it: typeof curItem, trAlpha = 1, extra?: (ctx: CanvasRenderingContext2D) => void) => {
    const src = getSrc(it.clip);
    if (!src) return;
    const progress = Math.max(0, Math.min(1, (t - it.startSec) / Math.max(0.1, it.clip.durationSec)));
    const grade = combineGrades(it.clip.colorGrade, project.globalGrade);
    ctx.save();
    ctx.globalAlpha = trAlpha;
    extra?.(ctx);
    drawMediaSource(ctx, it.clip, src, cw, ch, progress, it.index, grade, project.beatSyncEnabled ? beatEnergy : 0, project.motionBlurLook);
    ctx.restore();
  };

  if (prevItem && curItem.transitionInSec > 0) {
    const tr = easeInOut((t - curItem.startSec) / curItem.transitionInSec);
    const kind: StudioTransition = curItem.clip.transitionIn;

    renderItem(prevItem, kind === 'fade-black' ? Math.max(0, 1 - tr * 2) : kind === 'slide-left' || kind === 'slide-right' || kind === 'slide-up' ? 1 : 1 - tr, (c) => {
      if (kind === 'slide-left') c.translate(-tr * cw, 0);
      else if (kind === 'slide-right') c.translate(tr * cw, 0);
      else if (kind === 'slide-up') c.translate(0, -tr * ch);
    });

    renderItem(curItem, kind === 'fade-black' ? Math.max(0, (tr - 0.5) * 2) : kind === 'slide-left' || kind === 'slide-right' || kind === 'slide-up' || kind === 'wipe' ? 1 : tr, (c) => {
      if (kind === 'slide-left') c.translate((1 - tr) * cw, 0);
      else if (kind === 'slide-right') c.translate(-(1 - tr) * cw, 0);
      else if (kind === 'slide-up') c.translate(0, (1 - tr) * ch);
      else if (kind === 'zoom-in') {
        const z = 1.28 - tr * 0.28;
        c.translate(cw / 2, ch / 2); c.scale(z, z); c.translate(-cw / 2, -ch / 2);
      } else if (kind === 'zoom-out') {
        const z = 0.78 + tr * 0.22;
        c.translate(cw / 2, ch / 2); c.scale(z, z); c.translate(-cw / 2, -ch / 2);
      } else if (kind === 'wipe') {
        c.beginPath(); c.rect(0, 0, tr * cw, ch); c.clip();
      } else if (kind === 'blur-dissolve') {
        c.filter = `blur(${((1 - tr) * 10).toFixed(1)}px)`;
      }
    });

    if (kind === 'flash') {
      ctx.fillStyle = `rgba(255,255,255,${Math.sin(tr * Math.PI) * 0.75})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  } else {
    renderItem(curItem, 1);
  }

  // Temperature wash
  const temp = project.globalGrade.temperature;
  if (Math.abs(temp) > 1) {
    ctx.fillStyle = temp > 0 ? `rgba(251,146,60,${Math.min(0.22, temp / 190)})` : `rgba(56,189,248,${Math.min(0.22, Math.abs(temp) / 190)})`;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Soft bloom / glow & beat edge
  const glow = Math.max(project.globalGrade.glow, project.beatSyncEnabled ? beatEnergy * 0.55 : 0);
  if (glow > 0.05) {
    const g = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.22, cw / 2, ch / 2, Math.max(cw, ch) * 0.74);
    g.addColorStop(0, `rgba(255,255,255,${glow * 0.09})`);
    g.addColorStop(1, project.particles === 'neon' ? `rgba(6,182,212,${glow * 0.22})` : `rgba(249,115,22,${glow * 0.1})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Light leak sweep
  if (project.lightLeak) {
    const lx = ((Math.sin(timeSec * 0.6) + 1) / 2) * cw;
    const leak = ctx.createRadialGradient(lx, ch * 0.2, 8, lx, ch * 0.2, cw * 0.55);
    leak.addColorStop(0, 'rgba(251,191,36,0.22)');
    leak.addColorStop(0.5, 'rgba(249,115,22,0.08)');
    leak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // Particles
  if (project.particles !== 'none' && particles.length > 0) {
    ctx.save();
    for (const p of particles) {
      const px = ((p.x + p.vx * timeSec) % 1 + 1) % 1;
      const py = ((p.y + p.vy * timeSec) % 1 + 1) % 1;
      ctx.beginPath();
      const rad = p.r * (cw / 1080);
      if (project.particles === 'confetti') {
        ctx.fillStyle = `hsla(${p.hue}, 90%, 62%, ${p.alpha})`;
        ctx.fillRect(px * cw, py * ch, rad * 1.4, rad * 0.8);
      } else {
        ctx.arc(px * cw, py * ch, rad, 0, Math.PI * 2);
        ctx.fillStyle =
          project.particles === 'neon'
            ? `hsla(${p.hue}, 95%, 65%, ${p.alpha})`
            : project.particles === 'bokeh'
            ? `hsla(${p.hue}, 92%, 75%, ${p.alpha})`
            : `rgba(255,255,255,${p.alpha * 0.7})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Vignette
  if (project.globalGrade.vignette > 0.02) {
    const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, project.globalGrade.vignette)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Film grain
  if (project.globalGrade.grain > 0.01 && grainCanvas) {
    ctx.save();
    ctx.globalAlpha = project.globalGrade.grain * 0.45;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(grainCanvas, -Math.floor(Math.random() * 64), -Math.floor(Math.random() * 64), cw + 64, ch + 64);
    ctx.restore();
  }

  // Overlays (PiP, Stickers, Watermarks, Frames)
  for (const ov of project.overlayClips) {
    drawOverlayItem(ctx, ov, timeSec, cw, ch, mediaMap.overlayImages);
  }

  // Letterbox bars
  if (project.letterbox) {
    const bh = Math.round(ch * 0.088);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, bh);
    ctx.fillRect(0, ch - bh, cw, bh);
  }

  // Animated text / titles / captions
  for (const tc of project.textClips) {
    drawTextOverlay(ctx, tc, timeSec, cw, ch);
  }
}

export function estimateExportSizeMB(durationSec: number, width: number, height: number, hasAudio: boolean): number {
  const pixels = width * height;
  const videoBps = pixels >= 3840 * 2160 ? 18_000_000 : pixels >= 1920 * 1080 ? 6_000_000 : 3_200_000;
  const audioBps = hasAudio ? 160_000 : 0;
  return Number((((videoBps + audioBps) * Math.max(1, durationSec)) / 8 / 1024 / 1024).toFixed(1));
}

export async function exportStudioProjectWebM(
  project: StudioProject,
  mediaMap: LoadedMediaMap,
  onProgress: (pct: number, status: string) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; width: number; height: number; durationSec: number }> {
  if (!project.mediaClips.length) throw new Error('Add at least one photo or video clip first.');
  if (typeof MediaRecorder === 'undefined') throw new Error('MediaRecorder is unavailable in this browser.');

  const dims = getExportDimensions(project.aspect, project.resolution, project.customWidth, project.customHeight);
  const timeline = computeStudioTimeline(project.mediaClips);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d')!;
  const grainCanvas = createGrainCanvas(256);
  const particles = createStudioParticles(project.particles);

  const videoStream = canvas.captureStream(project.fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  // Mix all unmuted audio tracks using Web Audio API
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let freqData: Uint8Array | null = null;
  const activeSources: AudioBufferSourceNode[] = [];

  const usableAudio = project.audioTracks.filter((a) => !a.muted && a.file);
  if (usableAudio.length > 0) {
    onProgress(4, 'Mixing audio tracks…');
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.connect(dest);

    for (const track of usableAudio) {
      if (!track.file) continue;
      const decoded = await audioCtx.decodeAudioData(await track.file.arrayBuffer());
      const src = audioCtx.createBufferSource();
      src.buffer = decoded;
      const gain = audioCtx.createGain();
      const startAt = audioCtx.currentTime + Math.max(0, track.startSec);
      const playDur = Math.max(0.2, Math.min(track.durationSec, timeline.totalDurationSec - track.startSec, decoded.duration - track.trimStartSec));
      gain.gain.setValueAtTime(Math.max(0.001, track.volume), startAt);
      if (track.fadeInSec > 0.05) {
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.linearRampToValueAtTime(Math.max(0.001, track.volume), startAt + Math.min(track.fadeInSec, playDur / 2));
      }
      if (track.fadeOutSec > 0.05) {
        const endAt = startAt + playDur;
        gain.gain.setValueAtTime(Math.max(0.001, track.volume), Math.max(startAt, endAt - Math.min(track.fadeOutSec, playDur / 2)));
        gain.gain.linearRampToValueAtTime(0.001, endAt);
      }
      src.connect(gain);
      gain.connect(analyser);
      src.start(startAt, Math.max(0, track.trimStartSec), playDur);
      activeSources.push(src);
    }
    tracks.push(...dest.stream.getAudioTracks());
  }

  // Sync any video clip elements to start playing during export
  const combined = new MediaStream(tracks);
  const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const bps = project.resolution === '4k' ? 14_000_000 : project.resolution === '1080p' ? 5_800_000 : 3_200_000;
  const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: bps });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };

  renderStudioFrame(ctx, dims.width, dims.height, 0, project, mediaMap, particles, grainCanvas, 0);

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let done = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      videoStream.getTracks().forEach((t) => t.stop());
      activeSources.forEach((s) => { try { s.stop(); } catch { /* ignore */ } });
      mediaMap.videos.forEach((v) => { try { v.pause(); } catch { /* ignore */ } });
      if (audioCtx) audioCtx.close().catch(() => {});
    };

    const onAbort = () => {
      if (done) return;
      done = true;
      try { recorder.stop(); } catch { /* ignore */ }
      cleanup();
      reject(new DOMException('Export cancelled.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    recorder.onstop = () => {
      if (done) return;
      done = true;
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      onProgress(100, 'Export complete!');
      resolve({ blob: new Blob(chunks, { type: mimeType }), width: dims.width, height: dims.height, durationSec: timeline.totalDurationSec });
    };

    recorder.start(200);
    const t0 = performance.now();
    const tick = () => {
      if (done) return;
      const elapsed = (performance.now() - t0) / 1000;

      // Keep active video clips synchronized
      for (const it of timeline.items) {
        if (it.clip.kind !== 'video') continue;
        const vid = mediaMap.videos.get(it.clip.id);
        if (!vid) continue;
        if (elapsed >= it.startSec && elapsed <= it.endSec) {
          const target = it.clip.trimStartSec + (elapsed - it.startSec) * it.clip.speed;
          if (vid.paused) {
            vid.playbackRate = Math.min(4, Math.max(0.25, it.clip.speed));
            vid.currentTime = Math.min(Math.max(0, vid.duration - 0.05), target);
            vid.play().catch(() => {});
          } else if (Math.abs(vid.currentTime - target) > 0.35) {
            vid.currentTime = Math.min(Math.max(0, vid.duration - 0.05), target);
          }
        } else if (!vid.paused) {
          vid.pause();
        }
      }

      let energy = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>);
        let sum = 0;
        for (let i = 0; i < Math.min(12, freqData.length); i++) sum += freqData[i];
        energy = sum / (12 * 255);
      }

      renderStudioFrame(ctx, dims.width, dims.height, elapsed, project, mediaMap, particles, grainCanvas, energy);
      const pct = Math.min(99, 6 + Math.round((elapsed / timeline.totalDurationSec) * 93));
      onProgress(pct, `Rendering ${elapsed.toFixed(1)}s / ${timeline.totalDurationSec.toFixed(1)}s`);

      if (elapsed >= timeline.totalDurationSec) {
        try { recorder.stop(); } catch { /* ignore */ }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });
}
