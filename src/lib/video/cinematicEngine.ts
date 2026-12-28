import { loadImageElement } from '../image/engine';

export type CinematicStyleId =
  | 'cinematic-film'
  | 'reels-dynamic'
  | 'luxury-wedding'
  | 'cyber-neon'
  | 'polaroid-story'
  | 'minimal-clean'
  | 'travel-vlog'
  | 'noir-drama';

export type AspectPresetId = '16:9' | '9:16' | '1:1' | '4:5';
export type TransitionType = 'auto' | 'crossfade' | 'zoom-in' | 'slide-left' | 'slide-up' | 'flash' | 'wipe' | 'fade-black';
export type MotionType = 'auto' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'mix';
export type FitMode = 'blur-fit' | 'cover';

export interface CinematicTemplate {
  id: CinematicStyleId;
  name: string;
  tagline: string;
  badge: string;
  previewGradient: string;
  accentColor: string;
  defaultTransition: Exclude<TransitionType, 'auto'>;
  defaultMotion: Exclude<MotionType, 'auto'>;
  defaultSlideSec: number;
  defaultTransitionSec: number;
  cssFilter: string;
  letterbox: boolean;
  filmGrain: number;   // 0..1
  vignette: number;    // 0..1
  particles: 'none' | 'bokeh' | 'dust' | 'neon';
  beatPulse: boolean;
  lightLeak: boolean;
  polaroidFrame: boolean;
  hairlineFrame: boolean;
  titleFont: string;
  overlayTint: string;
}

export const CINEMATIC_TEMPLATES: CinematicTemplate[] = [
  {
    id: 'cinematic-film',
    name: 'Cinema Film',
    tagline: 'Letterbox bars, golden light leaks, film grain & smooth pans',
    badge: 'MOVIE',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #3b2f2f 45%, #b45309 100%)',
    accentColor: '#f59e0b',
    defaultTransition: 'crossfade',
    defaultMotion: 'mix',
    defaultSlideSec: 4.0,
    defaultTransitionSec: 0.9,
    cssFilter: 'contrast(1.08) saturate(0.95) sepia(0.08)',
    letterbox: true,
    filmGrain: 0.16,
    vignette: 0.55,
    particles: 'dust',
    beatPulse: false,
    lightLeak: true,
    polaroidFrame: false,
    hairlineFrame: false,
    titleFont: 'Georgia, "Times New Roman", serif',
    overlayTint: 'rgba(245, 158, 11, 0.08)',
  },
  {
    id: 'reels-dynamic',
    name: 'Reels / Shorts Beat',
    tagline: 'High-energy beat pulse, zoom punches & modern social look',
    badge: 'VIRAL',
    previewGradient: 'linear-gradient(135deg, #4f46e5 0%, #ec4899 55%, #f97316 100%)',
    accentColor: '#ec4899',
    defaultTransition: 'zoom-in',
    defaultMotion: 'zoom-in',
    defaultSlideSec: 2.5,
    defaultTransitionSec: 0.5,
    cssFilter: 'contrast(1.12) saturate(1.22)',
    letterbox: false,
    filmGrain: 0.04,
    vignette: 0.25,
    particles: 'none',
    beatPulse: true,
    lightLeak: false,
    polaroidFrame: false,
    hairlineFrame: false,
    titleFont: 'Inter, system-ui, sans-serif',
    overlayTint: 'rgba(236, 72, 153, 0.06)',
  },
  {
    id: 'luxury-wedding',
    name: 'Luxury Memory',
    tagline: 'Warm champagne grade, floating bokeh & silky slow dissolves',
    badge: 'SOFT',
    previewGradient: 'linear-gradient(135deg, #451a03 0%, #92400e 45%, #fcd34d 100%)',
    accentColor: '#fbbf24',
    defaultTransition: 'crossfade',
    defaultMotion: 'zoom-out',
    defaultSlideSec: 4.5,
    defaultTransitionSec: 1.2,
    cssFilter: 'brightness(1.04) contrast(1.02) saturate(0.92) sepia(0.14)',
    letterbox: false,
    filmGrain: 0.06,
    vignette: 0.35,
    particles: 'bokeh',
    beatPulse: false,
    lightLeak: true,
    polaroidFrame: false,
    hairlineFrame: true,
    titleFont: 'Georgia, "Times New Roman", serif',
    overlayTint: 'rgba(251, 191, 36, 0.07)',
  },
  {
    id: 'cyber-neon',
    name: 'Neon Cyber',
    tagline: 'Vibrant cyan/magenta glow, audio-reactive pulses & flash cuts',
    badge: 'NEON',
    previewGradient: 'linear-gradient(135deg, #090b10 0%, #312e81 45%, #06b6d4 100%)',
    accentColor: '#22d3ee',
    defaultTransition: 'flash',
    defaultMotion: 'zoom-in',
    defaultSlideSec: 2.8,
    defaultTransitionSec: 0.45,
    cssFilter: 'contrast(1.18) saturate(1.35)',
    letterbox: false,
    filmGrain: 0.08,
    vignette: 0.5,
    particles: 'neon',
    beatPulse: true,
    lightLeak: false,
    polaroidFrame: false,
    hairlineFrame: false,
    titleFont: '"JetBrains Mono", monospace',
    overlayTint: 'rgba(6, 182, 212, 0.09)',
  },
  {
    id: 'polaroid-story',
    name: 'Retro Polaroid',
    tagline: 'Floating instant-photo frame, vintage tone & nostalgic dust',
    badge: 'RETRO',
    previewGradient: 'linear-gradient(135deg, #292524 0%, #78716c 55%, #fef3c7 100%)',
    accentColor: '#e7e5e4',
    defaultTransition: 'slide-left',
    defaultMotion: 'pan-right',
    defaultSlideSec: 3.8,
    defaultTransitionSec: 0.7,
    cssFilter: 'contrast(0.96) saturate(0.82) sepia(0.22) brightness(1.03)',
    letterbox: false,
    filmGrain: 0.14,
    vignette: 0.3,
    particles: 'dust',
    beatPulse: false,
    lightLeak: true,
    polaroidFrame: true,
    hairlineFrame: false,
    titleFont: 'Georgia, serif',
    overlayTint: 'rgba(214, 211, 209, 0.05)',
  },
  {
    id: 'minimal-clean',
    name: 'Editorial Minimal',
    tagline: 'Modern magazine layout with clean border & smooth fades',
    badge: 'CLEAN',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #334155 55%, #6366f1 100%)',
    accentColor: '#818cf8',
    defaultTransition: 'fade-black',
    defaultMotion: 'zoom-in',
    defaultSlideSec: 3.5,
    defaultTransitionSec: 0.8,
    cssFilter: 'contrast(1.05) saturate(1.0)',
    letterbox: false,
    filmGrain: 0.02,
    vignette: 0.18,
    particles: 'none',
    beatPulse: false,
    lightLeak: false,
    polaroidFrame: false,
    hairlineFrame: true,
    titleFont: 'Inter, system-ui, sans-serif',
    overlayTint: 'rgba(99, 102, 241, 0.03)',
  },
  {
    id: 'travel-vlog',
    name: 'Travel Montage',
    tagline: 'Vivid sun-kissed look, crisp wipe cuts & energetic drift',
    badge: 'VLOG',
    previewGradient: 'linear-gradient(135deg, #0369a1 0%, #0d9488 55%, #facc15 100%)',
    accentColor: '#2dd4bf',
    defaultTransition: 'wipe',
    defaultMotion: 'mix',
    defaultSlideSec: 3.2,
    defaultTransitionSec: 0.65,
    cssFilter: 'contrast(1.1) saturate(1.25) brightness(1.03)',
    letterbox: false,
    filmGrain: 0.04,
    vignette: 0.22,
    particles: 'none',
    beatPulse: true,
    lightLeak: true,
    polaroidFrame: false,
    hairlineFrame: false,
    titleFont: 'Inter, system-ui, sans-serif',
    overlayTint: 'rgba(20, 184, 166, 0.06)',
  },
  {
    id: 'noir-drama',
    name: 'Noir Drama',
    tagline: 'High-contrast monochrome cinema with heavy vignette & grain',
    badge: 'B&W',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #27272a 55%, #71717a 100%)',
    accentColor: '#e4e4e7',
    defaultTransition: 'fade-black',
    defaultMotion: 'pan-left',
    defaultSlideSec: 4.2,
    defaultTransitionSec: 1.0,
    cssFilter: 'grayscale(1) contrast(1.28) brightness(0.95)',
    letterbox: true,
    filmGrain: 0.24,
    vignette: 0.68,
    particles: 'dust',
    beatPulse: false,
    lightLeak: false,
    polaroidFrame: false,
    hairlineFrame: false,
    titleFont: 'Georgia, "Times New Roman", serif',
    overlayTint: 'rgba(0, 0, 0, 0.05)',
  },
];

export function getCinematicTemplate(id: CinematicStyleId): CinematicTemplate {
  return CINEMATIC_TEMPLATES.find((t) => t.id === id) ?? CINEMATIC_TEMPLATES[0];
}

export function getAspectDimensions(preset: AspectPresetId, hd = false): { width: number; height: number; label: string } {
  switch (preset) {
    case '9:16':
      return hd ? { width: 1080, height: 1920, label: '9:16 Full HD' } : { width: 720, height: 1280, label: '9:16 Reels/Shorts' };
    case '1:1':
      return hd ? { width: 1080, height: 1080, label: '1:1 Full HD' } : { width: 720, height: 720, label: '1:1 Square' };
    case '4:5':
      return hd ? { width: 864, height: 1080, label: '4:5 Full HD' } : { width: 720, height: 900, label: '4:5 Portrait' };
    case '16:9':
    default:
      return hd ? { width: 1920, height: 1080, label: '16:9 Full HD' } : { width: 1280, height: 720, label: '16:9 Cinema HD' };
  }
}

export interface TimelineSegment {
  slideIndex: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  transitionInSec: number;
}

export function buildTimeline(
  slideCount: number,
  slideDurationSec: number,
  transitionSec: number,
  targetTotalSec?: number
): { segments: TimelineSegment[]; totalDurationSec: number } {
  if (slideCount <= 0) return { segments: [], totalDurationSec: 0 };
  const safeTrans = slideCount > 1 ? Math.min(transitionSec, slideDurationSec * 0.45) : 0;

  let effectiveSlide = Math.max(1.2, slideDurationSec);
  if (targetTotalSec && targetTotalSec > 0) {
    if (slideCount === 1) {
      effectiveSlide = Math.max(2, targetTotalSec);
    } else {
      effectiveSlide = Math.max(1.2, (targetTotalSec + safeTrans * (slideCount - 1)) / slideCount);
    }
  }

  const finalTrans = slideCount > 1 ? Math.min(safeTrans, effectiveSlide * 0.42) : 0;
  const segments: TimelineSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < slideCount; i++) {
    const startSec = i === 0 ? 0 : cursor - finalTrans;
    const endSec = startSec + effectiveSlide;
    segments.push({
      slideIndex: i,
      startSec,
      endSec,
      durationSec: effectiveSlide,
      transitionInSec: i === 0 ? 0 : finalTrans,
    });
    cursor = endSec;
  }

  return { segments, totalDurationSec: cursor };
}

export interface CinematicRenderSettings {
  styleId: CinematicStyleId;
  aspect: AspectPresetId;
  hd: boolean;
  fitMode: FitMode;
  transition: TransitionType;
  motion: MotionType;
  slideDurationSec: number;
  transitionSec: number;
  syncToSong: boolean;
  songStartSec: number;
  songVolume: number; // 0..1
  fadeOutAudio: boolean;
  grainOverride: number;    // 0..1
  vignetteOverride: number; // 0..1
  showParticles: boolean;
  showLightLeak: boolean;
  openingTitle: string;
  openingSubtitle: string;
  endingText: string;
  fps: 24 | 30;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  hue: number;
}

export function createParticles(count: number, kind: CinematicTemplate['particles']): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random(),
      y: Math.random(),
      r: kind === 'bokeh' ? 14 + Math.random() * 34 : kind === 'neon' ? 2 + Math.random() * 5 : 1 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * (kind === 'neon' ? 0.08 : 0.02),
      vy: kind === 'dust' ? -0.015 - Math.random() * 0.025 : -0.008 - Math.random() * 0.02,
      alpha: kind === 'bokeh' ? 0.08 + Math.random() * 0.16 : 0.18 + Math.random() * 0.45,
      hue: kind === 'neon' ? (Math.random() > 0.5 ? 190 : 315) : 42,
    });
  }
  return list;
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function pickMotionForSlide(motion: MotionType, idx: number, tpl: CinematicTemplate): Exclude<MotionType, 'auto' | 'mix'> {
  const eff = motion === 'auto' ? tpl.defaultMotion : motion;
  if (eff !== 'mix') return eff;
  const order: Array<Exclude<MotionType, 'auto' | 'mix'>> = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
  return order[idx % order.length];
}

function drawSlideImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
  progress: number, // 0..1 across slide
  motion: Exclude<MotionType, 'auto' | 'mix'>,
  tpl: CinematicTemplate,
  fitMode: FitMode,
  beatEnergy: number,
  slideIdx: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;

  // Ambient blurred background fill for blur-fit or polaroid mode
  if (fitMode === 'blur-fit' || tpl.polaroidFrame) {
    ctx.save();
    ctx.filter = `blur(28px) brightness(0.48) ${tpl.cssFilter}`;
    const bgScale = Math.max(cw / iw, ch / ih) * 1.15;
    const bw = iw * bgScale;
    const bh = ih * bgScale;
    ctx.drawImage(img, (cw - bw) / 2, (ch - bh) / 2, bw, bh);
    ctx.restore();
  }

  // Motion zoom & pan calculation
  const eased = easeInOut(progress);
  const pulseBoost = tpl.beatPulse ? beatEnergy * 0.045 : 0;
  let scale = 1.0 + pulseBoost;
  let offX = 0;
  let offY = 0;
  if (motion === 'zoom-in') scale = 1.0 + eased * 0.14 + pulseBoost;
  else if (motion === 'zoom-out') scale = 1.14 - eased * 0.14 + pulseBoost;
  else if (motion === 'pan-left') { scale = 1.12 + pulseBoost; offX = (0.5 - eased) * cw * 0.06; }
  else if (motion === 'pan-right') { scale = 1.12 + pulseBoost; offX = (eased - 0.5) * cw * 0.06; }

  ctx.save();
  ctx.translate(cw / 2 + offX, ch / 2 + offY);

  if (tpl.polaroidFrame) {
    const tilt = ((slideIdx % 2 === 0 ? -1 : 1) * (1.8 + Math.sin(progress * Math.PI) * 0.8) * Math.PI) / 180;
    ctx.rotate(tilt);
    const frameW = Math.min(cw * 0.72, ch * 0.68);
    const frameH = frameW * 1.14;
    const pad = frameW * 0.055;
    const bottomPad = frameW * 0.17;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(-frameW / 2, -frameH / 2, frameW, frameH);
    ctx.shadowBlur = 0;

    const photoW = frameW - pad * 2;
    const photoH = frameH - pad - bottomPad;
    const ps = Math.max(photoW / iw, photoH / ih);
    ctx.beginPath();
    ctx.rect(-photoW / 2, -frameH / 2 + pad, photoW, photoH);
    ctx.clip();
    ctx.filter = tpl.cssFilter;
    const dw = iw * ps * (1 + eased * 0.06);
    const dh = ih * ps * (1 + eased * 0.06);
    ctx.drawImage(img, -dw / 2, -frameH / 2 + pad + (photoH - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }

  ctx.filter = tpl.cssFilter;
  if (fitMode === 'cover') {
    const s = Math.max(cw / iw, ch / ih) * scale;
    ctx.drawImage(img, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
  } else {
    const s = Math.min(cw / iw, ch / ih) * scale * 0.96;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24;
    ctx.drawImage(img, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
  }
  ctx.restore();
}

export function renderCinematicFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  timeSec: number,
  images: HTMLImageElement[],
  timeline: { segments: TimelineSegment[]; totalDurationSec: number },
  settings: CinematicRenderSettings,
  particles: Particle[],
  grainCanvas: HTMLCanvasElement | null,
  beatEnergy = 0
): void {
  const tpl = getCinematicTemplate(settings.styleId);
  const transitionKind = settings.transition === 'auto' ? tpl.defaultTransition : settings.transition;

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, cw, ch);

  if (!images.length || !timeline.segments.length) return;

  // Find active segment(s) at timeSec
  const t = Math.max(0, Math.min(timeline.totalDurationSec - 0.001, timeSec));
  let curSeg = timeline.segments[0];
  let prevSeg: TimelineSegment | null = null;

  for (let i = 0; i < timeline.segments.length; i++) {
    const s = timeline.segments[i];
    if (t >= s.startSec && t <= s.endSec) {
      curSeg = s;
      if (i > 0 && t < s.startSec + s.transitionInSec) {
        prevSeg = timeline.segments[i - 1];
      }
    }
  }

  const curProgress = Math.max(0, Math.min(1, (t - curSeg.startSec) / Math.max(0.1, curSeg.durationSec)));
  const curMotion = pickMotionForSlide(settings.motion, curSeg.slideIndex, tpl);

  if (prevSeg && curSeg.transitionInSec > 0) {
    const tr = easeInOut((t - curSeg.startSec) / curSeg.transitionInSec);
    const prevProgress = Math.max(0, Math.min(1, (t - prevSeg.startSec) / Math.max(0.1, prevSeg.durationSec)));
    const prevMotion = pickMotionForSlide(settings.motion, prevSeg.slideIndex, tpl);

    // Draw outgoing slide
    ctx.save();
    if (transitionKind === 'slide-left') ctx.translate(-tr * cw, 0);
    else if (transitionKind === 'slide-up') ctx.translate(0, -tr * ch);
    else if (transitionKind === 'fade-black') ctx.globalAlpha = Math.max(0, 1 - tr * 2);
    else if (transitionKind === 'crossfade' || transitionKind === 'flash') ctx.globalAlpha = 1 - tr;
    drawSlideImage(ctx, images[prevSeg.slideIndex], cw, ch, prevProgress, prevMotion, tpl, settings.fitMode, beatEnergy, prevSeg.slideIndex);
    ctx.restore();

    // Draw incoming slide
    ctx.save();
    if (transitionKind === 'slide-left') ctx.translate((1 - tr) * cw, 0);
    else if (transitionKind === 'slide-up') ctx.translate(0, (1 - tr) * ch);
    else if (transitionKind === 'zoom-in') {
      const z = 1.25 - tr * 0.25;
      ctx.globalAlpha = tr;
      ctx.translate(cw / 2, ch / 2);
      ctx.scale(z, z);
      ctx.translate(-cw / 2, -ch / 2);
    } else if (transitionKind === 'wipe') {
      ctx.beginPath();
      ctx.rect(0, 0, tr * cw, ch);
      ctx.clip();
    } else if (transitionKind === 'fade-black') {
      ctx.globalAlpha = Math.max(0, (tr - 0.5) * 2);
    } else {
      ctx.globalAlpha = tr;
    }
    drawSlideImage(ctx, images[curSeg.slideIndex], cw, ch, curProgress, curMotion, tpl, settings.fitMode, beatEnergy, curSeg.slideIndex);
    ctx.restore();

    if (transitionKind === 'flash') {
      const flashAlpha = Math.sin(tr * Math.PI) * 0.72;
      ctx.fillStyle = tpl.id === 'cyber-neon' ? `rgba(34,211,238,${flashAlpha})` : `rgba(255,255,255,${flashAlpha})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  } else {
    drawSlideImage(ctx, images[curSeg.slideIndex], cw, ch, curProgress, curMotion, tpl, settings.fitMode, beatEnergy, curSeg.slideIndex);
  }

  // Subtle style tint
  ctx.fillStyle = tpl.overlayTint;
  ctx.fillRect(0, 0, cw, ch);

  // Beat-reactive glow edge for energetic templates
  if (tpl.beatPulse && beatEnergy > 0.15) {
    const grad = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, tpl.id === 'cyber-neon' ? `rgba(6,182,212,${beatEnergy * 0.28})` : `rgba(236,72,153,${beatEnergy * 0.22})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Light leak sweep
  if (settings.showLightLeak) {
    const sweep = (Math.sin(timeSec * 0.65) + 1) / 2;
    const lx = sweep * cw * 1.1 - cw * 0.1;
    const leak = ctx.createRadialGradient(lx, ch * 0.22, 10, lx, ch * 0.22, cw * 0.55);
    leak.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    leak.addColorStop(0.5, 'rgba(249, 115, 22, 0.08)');
    leak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // Floating particles (bokeh / dust / neon sparks)
  if (settings.showParticles && tpl.particles !== 'none') {
    ctx.save();
    for (const p of particles) {
      const px = ((p.x + p.vx * timeSec) % 1 + 1) % 1;
      const py = ((p.y + p.vy * timeSec) % 1 + 1) % 1;
      ctx.beginPath();
      ctx.arc(px * cw, py * ch, p.r * (cw / 1280), 0, Math.PI * 2);
      ctx.fillStyle =
        tpl.particles === 'neon'
          ? `hsla(${p.hue}, 95%, 65%, ${p.alpha})`
          : tpl.particles === 'bokeh'
          ? `hsla(${p.hue}, 90%, 76%, ${p.alpha})`
          : `rgba(255,255,255,${p.alpha * 0.5})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Vignette
  const vig = settings.vignetteOverride;
  if (vig > 0.01) {
    const grad = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, vig)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Film grain overlay
  if (settings.grainOverride > 0.01 && grainCanvas) {
    ctx.save();
    ctx.globalAlpha = settings.grainOverride * 0.45;
    ctx.globalCompositeOperation = 'overlay';
    const ox = Math.floor(Math.random() * 64);
    const oy = Math.floor(Math.random() * 64);
    ctx.drawImage(grainCanvas, -ox, -oy, cw + 64, ch + 64);
    ctx.restore();
  }

  // Editorial hairline border
  if (tpl.hairlineFrame) {
    const pad = Math.min(cw, ch) * 0.04;
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = Math.max(1.5, cw / 640);
    ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);
  }

  // Cinema letterbox bars
  if (tpl.letterbox) {
    const barH = Math.round(ch * 0.095);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, barH);
    ctx.fillRect(0, ch - barH, cw, barH);
  }

  // Opening title overlay (first 3.2s)
  if ((settings.openingTitle.trim() || settings.openingSubtitle.trim()) && timeSec < 3.4) {
    const fadeIn = Math.min(1, timeSec / 0.65);
    const fadeOut = timeSec > 2.55 ? Math.max(0, 1 - (timeSec - 2.55) / 0.85) : 1;
    const alpha = Math.min(fadeIn, fadeOut);
    const yDrift = (1 - easeInOut(Math.min(1, timeSec / 0.8))) * 22;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;

    const titleSize = Math.round(Math.min(cw, ch) * 0.075);
    if (settings.openingTitle.trim()) {
      ctx.font = `700 ${titleSize}px ${tpl.titleFont}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(settings.openingTitle.trim(), cw / 2, ch / 2 - titleSize * 0.25 + yDrift, cw * 0.84);
    }
    if (settings.openingSubtitle.trim()) {
      const subSize = Math.round(titleSize * 0.36);
      ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = tpl.accentColor;
      ctx.fillText(settings.openingSubtitle.trim().toUpperCase(), cw / 2, ch / 2 + titleSize * 0.45 + yDrift, cw * 0.82);
    }
    ctx.restore();
  }

  // Ending text overlay (last 2.6s)
  const remaining = timeline.totalDurationSec - timeSec;
  if (settings.endingText.trim() && timeline.totalDurationSec > 4 && remaining < 2.6) {
    const fadeIn = Math.min(1, (2.6 - remaining) / 0.6);
    ctx.save();
    ctx.globalAlpha = fadeIn;
    ctx.fillStyle = `rgba(0,0,0,${fadeIn * 0.55})`;
    ctx.fillRect(0, 0, cw, ch);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sz = Math.round(Math.min(cw, ch) * 0.065);
    ctx.font = `700 ${sz}px ${tpl.titleFont}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(settings.endingText.trim(), cw / 2, ch / 2, cw * 0.84);
    ctx.restore();
  }

  // Final fade to black (last 0.45s)
  if (remaining < 0.45) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, 1 - remaining / 0.45)})`;
    ctx.fillRect(0, 0, cw, ch);
  }
}

export function createGrainTexture(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 90 + Math.random() * 80;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function pickSupportedRecorderMime(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
}

export async function renderCinematicVideoWebM(opts: {
  imageFiles: File[];
  audioFile: File | null;
  audioDurationSec: number;
  settings: CinematicRenderSettings;
  onProgress: (pct: number, status: string) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; durationSec: number; width: number; height: number }> {
  const { imageFiles, audioFile, audioDurationSec, settings, onProgress, signal } = opts;
  if (imageFiles.length === 0) throw new Error('Upload at least one image first.');
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support MediaRecorder video export. Try Chrome, Edge, or Firefox.');
  }

  onProgress(2, 'Decoding images…');
  const loaded = await Promise.all(imageFiles.map((f) => loadImageElement(f)));
  const images = loaded.map((l) => l.img);

  const dims = getAspectDimensions(settings.aspect, settings.hd);
  const tpl = getCinematicTemplate(settings.styleId);

  const availSongSec = audioFile && audioDurationSec > settings.songStartSec
    ? audioDurationSec - settings.songStartSec
    : 0;
  const timeline = buildTimeline(
    images.length,
    settings.slideDurationSec,
    settings.transitionSec,
    settings.syncToSong && availSongSec > 1 ? availSongSec : undefined
  );

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d')!;
  const grainCanvas = createGrainTexture(256);
  const particles = createParticles(tpl.particles === 'bokeh' ? 22 : 48, tpl.particles);

  const videoStream = canvas.captureStream(settings.fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  // Set up synchronized Web Audio graph when a song is provided
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let freqData: Uint8Array | null = null;
  let gainNode: GainNode | null = null;

  if (audioFile) {
    try {
      onProgress(6, 'Decoding song audio track…');
      audioCtx = new AudioContext();
      const audioBuf = await audioCtx.decodeAudioData(await audioFile.arrayBuffer());
      const dest = audioCtx.createMediaStreamDestination();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      gainNode = audioCtx.createGain();
      gainNode.gain.setValueAtTime(Math.max(0.01, settings.songVolume), audioCtx.currentTime);

      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = audioBuf;
      audioSource.connect(gainNode);
      gainNode.connect(analyser);
      analyser.connect(dest);

      // Schedule gentle fade out at the end
      if (settings.fadeOutAudio && timeline.totalDurationSec > 2) {
        const endAt = audioCtx.currentTime + timeline.totalDurationSec;
        gainNode.gain.setValueAtTime(Math.max(0.01, settings.songVolume), Math.max(audioCtx.currentTime, endAt - 1.8));
        gainNode.gain.linearRampToValueAtTime(0.001, endAt);
      }

      tracks.push(...dest.stream.getAudioTracks());
    } catch (err) {
      if (audioCtx) await audioCtx.close().catch(() => {});
      audioCtx = null;
      throw new Error(`Could not decode audio file: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const combined = new MediaStream(tracks);
  const mimeType = pickSupportedRecorderMime();
  const bitrate = settings.hd ? 5_500_000 : 3_200_000;
  const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Paint initial frame before starting recorder
  renderCinematicFrame(ctx, dims.width, dims.height, 0, images, timeline, settings, particles, grainCanvas, 0);

  return new Promise<{ blob: Blob; durationSec: number; width: number; height: number }>((resolve, reject) => {
    let rafId = 0;
    let finished = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      loaded.forEach((l) => l.cleanup());
      videoStream.getTracks().forEach((t) => t.stop());
      try { audioSource?.stop(); } catch { /* ignore */ }
      if (audioCtx) audioCtx.close().catch(() => {});
    };

    const onAbort = () => {
      if (finished) return;
      finished = true;
      try { recorder.stop(); } catch { /* ignore */ }
      cleanup();
      reject(new DOMException('Video render cancelled.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    recorder.onerror = (e) => {
      if (finished) return;
      finished = true;
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      reject(new Error(`Recorder error: ${(e as unknown as { error?: Error }).error?.message || 'Unknown'}`));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      const blob = new Blob(chunks, { type: mimeType });
      onProgress(100, 'Cinematic video complete!');
      resolve({ blob, durationSec: timeline.totalDurationSec, width: dims.width, height: dims.height });
    };

    recorder.start(200);
    if (audioSource && audioCtx) {
      const startOff = Math.max(0, Math.min(Math.max(0, audioDurationSec - 0.5), settings.songStartSec));
      audioSource.start(audioCtx.currentTime, startOff, timeline.totalDurationSec + 0.1);
    }

    const t0 = performance.now();
    const tick = () => {
      if (finished) return;
      const elapsed = (performance.now() - t0) / 1000;

      let energy = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>);
        let sum = 0;
        const bins = Math.min(12, freqData.length);
        for (let i = 0; i < bins; i++) sum += freqData[i];
        energy = sum / (bins * 255);
      }

      renderCinematicFrame(ctx, dims.width, dims.height, elapsed, images, timeline, settings, particles, grainCanvas, energy);

      const pct = Math.min(99, 8 + Math.round((elapsed / Math.max(0.5, timeline.totalDurationSec)) * 90));
      const rem = Math.max(0, timeline.totalDurationSec - elapsed);
      onProgress(pct, `Rendering video… ${elapsed.toFixed(1)}s / ${timeline.totalDurationSec.toFixed(1)}s (~${rem.toFixed(0)}s left)`);

      if (elapsed >= timeline.totalDurationSec) {
        try { recorder.stop(); } catch { /* ignore */ }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });
}
