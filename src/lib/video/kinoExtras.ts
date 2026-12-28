import type { ColorGradeSettings, StudioProject } from './studioTypes';
import { computeStudioTimeline } from './studioTypes';

export interface DirectorStylePreset {
  id: string;
  name: string;
  tagline: string;
  templateId: string;
  targetSec?: number;
  gradeId: string;
  aspect: StudioProject['aspect'];
}

export const DIRECTOR_STYLES: DirectorStylePreset[] = [
  { id: 'showreel', name: 'Modern Showreel', tagline: 'Punchy rhythm, crisp transitions & vibrant contrast', templateId: 'ig-cinematic-reel', gradeId: 'natural', aspect: '16:9' },
  { id: 'event-promo', name: 'Event Promo Commercial', tagline: 'Fast energetic cuts built for teasers & launches', templateId: 'product-promotion', gradeId: 'teal-orange', aspect: '9:16' },
  { id: 'aftermovie', name: 'Club & Event Aftermovie', tagline: 'Bass-synced flash cuts & neon edge pulses', templateId: 'beat-sync-reel', gradeId: 'teal-orange', aspect: '16:9' },
  { id: 'epic-velocity', name: 'Epic Velocity & Bass Impact', tagline: 'High-impact zooms, dark carbon grade & dramatic pacing', templateId: 'luxury-car', gradeId: 'kodak-500t', aspect: '9:16' },
  { id: 'anamorphic', name: 'Anamorphic Cinema Odyssey', tagline: 'Wide 21:9 letterbox scope, golden leaks & film grain', templateId: 'slow-motion-cinematic', gradeId: 'golden-hour', aspect: '21:9' },
];

export interface ColorLookPreset {
  id: string;
  name: string;
  subtitle: string;
  grade: ColorGradeSettings;
}

export const COLOR_LOOK_PRESETS: ColorLookPreset[] = [
  {
    id: 'natural',
    name: 'Natural Tone',
    subtitle: 'True balanced color (Rec.709)',
    grade: { brightness: 1.0, contrast: 1.04, saturation: 1.02, sepia: 0, grayscale: 0, temperature: 0, blur: 0, sharpen: 0.1, vignette: 0.2, grain: 0.03, glow: 0.06 },
  },
  {
    id: 'teal-orange',
    name: 'Teal & Orange',
    subtitle: 'Blockbuster cinema contrast',
    grade: { brightness: 1.01, contrast: 1.18, saturation: 1.2, sepia: 0.03, grayscale: 0, temperature: 12, blur: 0, sharpen: 0.22, vignette: 0.44, grain: 0.09, glow: 0.14 },
  },
  {
    id: 'kodak-500t',
    name: 'Kodak 500T',
    subtitle: 'Rich tungsten cinema stock',
    grade: { brightness: 0.96, contrast: 1.16, saturation: 0.95, sepia: 0.08, grayscale: 0, temperature: -8, blur: 0, sharpen: 0.16, vignette: 0.5, grain: 0.17, glow: 0.16 },
  },
  {
    id: 'prores-clean',
    name: 'ProRes Clean',
    subtitle: 'Crisp commercial broadcast look',
    grade: { brightness: 1.04, contrast: 1.08, saturation: 1.06, sepia: 0, grayscale: 0, temperature: -4, blur: 0, sharpen: 0.28, vignette: 0.12, grain: 0.01, glow: 0.04 },
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    subtitle: 'Warm anamorphic sunset glow',
    grade: { brightness: 1.05, contrast: 1.08, saturation: 1.14, sepia: 0.16, grayscale: 0, temperature: 22, blur: 0, sharpen: 0.12, vignette: 0.36, grain: 0.08, glow: 0.28 },
  },
  {
    id: 'noir-bw',
    name: 'Noir B&W',
    subtitle: '35mm high-contrast monochrome',
    grade: { brightness: 0.95, contrast: 1.32, saturation: 0, sepia: 0, grayscale: 1, temperature: 0, blur: 0, sharpen: 0.2, vignette: 0.65, grain: 0.22, glow: 0.08 },
  },
];

export type IntroSlateStyle = 'anamorphic-reveal' | 'cyber-glitch' | 'luxury-editorial';

export interface IntroOutroConfig {
  introEnabled: boolean;
  introStyle: IntroSlateStyle;
  introTitle: string;
  introSubtitle: string;
  introDurationSec: number;
  introBackdropUrl?: string;
  outroEnabled: boolean;
  outroHeadline: string;
  outroHandle: string;
  outroDurationSec: number;
  outroBackdropUrl?: string;
  logoUrl?: string;
  logoPosition: 'off' | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}

export const DEFAULT_INTRO_OUTRO: IntroOutroConfig = {
  introEnabled: false,
  introStyle: 'anamorphic-reveal',
  introTitle: 'KINO STUDIO',
  introSubtitle: 'CINEMATIC SHOWREEL',
  introDurationSec: 2.5,
  outroEnabled: false,
  outroHeadline: 'THANKS FOR WATCHING',
  outroHandle: '@imptoolkit',
  outroDurationSec: 2.5,
  logoPosition: 'top-right',
};

export function formatSmpteTimecode(seconds: number, fps = 30): string {
  const s = Math.max(0, seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * fps) % fps;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatHhMmSs(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Paint a stylized Intro or Outro slate onto the preview/export canvas */
export function renderSlateFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  progress: number, // 0..1
  kind: 'intro' | 'outro',
  cfg: IntroOutroConfig,
  backdropImg?: HTMLImageElement | null
): void {
  const p = Math.max(0, Math.min(1, progress));
  const fadeIn = Math.min(1, p / 0.28);
  const fadeOut = Math.min(1, (1 - p) / 0.22);
  const alpha = Math.min(fadeIn, fadeOut);

  // Dark rich studio background
  const grad = ctx.createLinearGradient(0, 0, cw, ch);
  if (kind === 'intro' && cfg.introStyle === 'cyber-glitch') {
    grad.addColorStop(0, '#04060e');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#083344');
  } else if (kind === 'intro' && cfg.introStyle === 'luxury-editorial') {
    grad.addColorStop(0, '#09090b');
    grad.addColorStop(0.55, '#1c1917');
    grad.addColorStop(1, '#292524');
  } else {
    grad.addColorStop(0, '#05070d');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#1e293b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  if (backdropImg && backdropImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.filter = 'blur(4px) brightness(0.65)';
    const scale = Math.max(cw / backdropImg.naturalWidth, ch / backdropImg.naturalHeight) * (1 + p * 0.08);
    const dw = backdropImg.naturalWidth * scale;
    const dh = backdropImg.naturalHeight * scale;
    ctx.drawImage(backdropImg, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const title = kind === 'intro' ? cfg.introTitle : cfg.outroHeadline;
  const sub = kind === 'intro' ? cfg.introSubtitle : cfg.outroHandle;
  const mainSz = Math.round(Math.min(cw, ch) * 0.085);
  const subSz = Math.round(mainSz * 0.34);

  if (kind === 'intro' && cfg.introStyle === 'cyber-glitch') {
    const jitter = p < 0.35 ? Math.sin(p * 85) * 6 : 0;
    ctx.font = `900 ${mainSz}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(34,211,238,0.85)';
    ctx.fillText(title.toUpperCase(), cw / 2 - 3 + jitter, ch / 2 - mainSz * 0.16, cw * 0.88);
    ctx.fillStyle = 'rgba(236,72,153,0.85)';
    ctx.fillText(title.toUpperCase(), cw / 2 + 3 - jitter, ch / 2 - mainSz * 0.16, cw * 0.88);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title.toUpperCase(), cw / 2, ch / 2 - mainSz * 0.16, cw * 0.88);
    ctx.font = `600 ${subSz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(sub.toUpperCase(), cw / 2, ch / 2 + mainSz * 0.45, cw * 0.82);
  } else if (kind === 'intro' && cfg.introStyle === 'luxury-editorial') {
    const pad = Math.min(cw, ch) * 0.08;
    ctx.strokeStyle = 'rgba(234,179,8,0.75)';
    ctx.lineWidth = Math.max(1.5, cw / 540);
    ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);
    ctx.font = `700 ${mainSz * 0.92}px Georgia, serif`;
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(title.toUpperCase(), cw / 2, ch / 2 - mainSz * 0.12, cw * 0.78);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(cw / 2 - cw * 0.08 * Math.min(1, p * 2.5), ch / 2 + mainSz * 0.25, cw * 0.16 * Math.min(1, p * 2.5), 2);
    ctx.font = `500 ${subSz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#d6d3d1';
    ctx.fillText(sub.toUpperCase(), cw / 2, ch / 2 + mainSz * 0.52, cw * 0.78);
  } else {
    // Anamorphic reveal / Outro slate
    const zoom = 0.92 + p * 0.12;
    ctx.translate(cw / 2, ch / 2);
    ctx.scale(zoom, zoom);
    ctx.shadowColor = 'rgba(59,130,246,0.65)';
    ctx.shadowBlur = 24;
    ctx.font = `900 ${mainSz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title.toUpperCase(), 0, -mainSz * 0.18, cw * 0.86);
    ctx.shadowBlur = 0;
    ctx.font = `600 ${subSz}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#60a5fa';
    ctx.fillText(sub.toUpperCase(), 0, mainSz * 0.42, cw * 0.82);
  }

  ctx.restore();
}

export function drawBrandLogo(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  logoImg: HTMLImageElement | null | undefined,
  position: IntroOutroConfig['logoPosition']
): void {
  if (!logoImg || !logoImg.naturalWidth || position === 'off') return;
  const maxW = cw * 0.12;
  const w = maxW;
  const h = (w * logoImg.naturalHeight) / logoImg.naturalWidth;
  const pad = Math.min(cw, ch) * 0.04;
  const x = position.endsWith('right') ? cw - pad - w : pad;
  const y = position.startsWith('bottom') ? ch - pad - h : pad;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.drawImage(logoImg, x, y, w, h);
  ctx.restore();
}

/** Generate a real CMX 3600 Edit Decision List (.edl) */
export function generateCmx3600Edl(project: StudioProject, fps = 30): string {
  const tl = computeStudioTimeline(project.mediaClips);
  const lines = [
    `TITLE: ${project.name.toUpperCase().replace(/[^A-Z0-9 _-]/g, '').slice(0, 48) || 'KINO STUDIO'}`,
    `FCM: NON-DROP FRAME`,
    '',
  ];
  tl.items.forEach((it, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const reel = it.clip.name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8).padEnd(8, 'X') || 'CLIP0001';
    const srcIn = formatSmpteTimecode(it.clip.trimStartSec, fps);
    const srcOut = formatSmpteTimecode(it.clip.trimStartSec + it.clip.durationSec * it.clip.speed, fps);
    const recIn = formatSmpteTimecode(it.startSec, fps);
    const recOut = formatSmpteTimecode(it.endSec, fps);
    lines.push(`${num}  ${reel} V     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    lines.push(`* FROM CLIP NAME: ${it.clip.name}`);
  });
  return lines.join('\n') + '\n';
}

/** Generate a real Final Cut Pro XML timeline (.xml) */
export function generateFcpXml(project: StudioProject, width: number, height: number, fps = 30): string {
  const tl = computeStudioTimeline(project.mediaClips);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const totalFrames = Math.round(tl.totalDurationSec * fps);
  const itemsXml = tl.items
    .map((it) => {
      const start = Math.round(it.startSec * fps);
      const end = Math.round(it.endSec * fps);
      const dur = Math.max(1, end - start);
      return `          <clipitem id="${esc(it.clip.id)}">
            <name>${esc(it.clip.name)}</name>
            <duration>${dur}</duration>
            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
            <start>${start}</start>
            <end>${end}</end>
            <in>0</in>
            <out>${dur}</out>
          </clipitem>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
  <sequence>
    <name>${esc(project.name)}</name>
    <duration>${totalFrames}</duration>
    <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
    <media>
      <video>
        <format>
          <samplecharacteristics>
            <width>${width}</width>
            <height>${height}</height>
          </samplecharacteristics>
        </format>
        <track>
${itemsXml}
        </track>
      </video>
    </media>
  </sequence>
</xmeml>
`;
}

/** Encode an AudioBuffer into uncompressed 16-bit PCM WAV Blob */
function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numSamples = buffer.length;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels = Array.from({ length: numChannels }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Mix all unmuted project audio tracks into a real instant 16-bit PCM WAV download */
export async function exportProjectWavAudio(project: StudioProject, totalDurationSec: number): Promise<Blob> {
  const tracks = project.audioTracks.filter((a) => !a.muted && a.file);
  if (!tracks.length) {
    throw new Error('Add at least one unmuted audio track on A1 to export WAV audio.');
  }
  const sampleRate = 44100;
  const dur = Math.max(1, totalDurationSec);
  const offline = new OfflineAudioContext(2, Math.ceil(sampleRate * dur), sampleRate);

  for (const track of tracks) {
    if (!track.file) continue;
    const decoded = await offline.decodeAudioData(await track.file.arrayBuffer());
    const src = offline.createBufferSource();
    src.buffer = decoded;
    const gain = offline.createGain();
    const startAt = Math.max(0, track.startSec);
    const playDur = Math.max(0.2, Math.min(track.durationSec, dur - startAt, decoded.duration - track.trimStartSec));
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
    gain.connect(offline.destination);
    src.start(startAt, Math.max(0, track.trimStartSec), playDur);
  }

  const rendered = await offline.startRendering();
  return audioBufferToWavBlob(rendered);
}

/** Serialize project settings (without raw binary blobs) to a portable .itkproj JSON file */
export function serializeProjectFile(project: StudioProject, introOutro: IntroOutroConfig): string {
  return JSON.stringify(
    {
      format: 'imptoolkit-kino-project',
      version: 1,
      savedAt: new Date().toISOString(),
      project: {
        ...project,
        mediaClips: project.mediaClips.map((c) => ({ ...c, file: undefined, objectUrl: undefined })),
        audioTracks: project.audioTracks.map((a) => ({ ...a, file: undefined, objectUrl: undefined })),
        overlayClips: project.overlayClips.map((o) => ({ ...o, file: undefined })),
      },
      introOutro,
    },
    null,
    2
  );
}
