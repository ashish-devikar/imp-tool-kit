import type { ImageWorkerRequest } from '@/workers/imageWorker';

let workerInstance: Worker | null = null;
const pending = new Map<string, { resolve: (val: { data: Uint8ClampedArray; width: number; height: number }) => void; reject: (err: Error) => void }>();

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../../workers/imageWorker.ts', import.meta.url), { type: 'module' });
    workerInstance.onmessage = (event) => {
      const msg = event.data as { id: string; ok: boolean; data?: Uint8ClampedArray; width?: number; height?: number; error?: string };
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok && msg.data && msg.width && msg.height) {
        entry.resolve({ data: msg.data, width: msg.width, height: msg.height });
      } else {
        entry.reject(new Error(msg.error || 'Image worker operation failed.'));
      }
    };
    workerInstance.onerror = (err) => {
      for (const [, p] of pending) p.reject(new Error(err.message || 'Worker crashed.'));
      pending.clear();
      workerInstance?.terminate();
      workerInstance = null;
    };
  }
  return workerInstance;
}

function callWorker(req: ImageWorkerRequest): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const worker = getWorker();
  return new Promise((resolve, reject) => {
    pending.set(req.id, { resolve, reject });
    worker.postMessage(req, [req.data.buffer]);
  });
}

export async function runWorkerUpscale(
  canvas: HTMLCanvasElement,
  scale: 2 | 4,
  sharpen = 0.35
): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const copy = new Uint8ClampedArray(img.data);
  const id = `up_${Date.now()}_${Math.random()}`;
  const res = await callWorker({ id, type: 'upscale', data: copy, width: canvas.width, height: canvas.height, scale, sharpen });
  const out = document.createElement('canvas');
  out.width = res.width;
  out.height = res.height;
  out.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
  return out;
}

export async function runWorkerEnhance(
  canvas: HTMLCanvasElement,
  opts: { sharpen: number; clarity: number; denoise: number }
): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const copy = new Uint8ClampedArray(img.data);
  const id = `en_${Date.now()}_${Math.random()}`;
  const res = await callWorker({ id, type: 'enhance', data: copy, width: canvas.width, height: canvas.height, ...opts });
  const out = document.createElement('canvas');
  out.width = res.width;
  out.height = res.height;
  out.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
  return out;
}

export async function runWorkerBlur(canvas: HTMLCanvasElement, radius: number): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const copy = new Uint8ClampedArray(img.data);
  const id = `bl_${Date.now()}_${Math.random()}`;
  const res = await callWorker({ id, type: 'blur', data: copy, width: canvas.width, height: canvas.height, radius });
  const out = document.createElement('canvas');
  out.width = res.width;
  out.height = res.height;
  out.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
  return out;
}

export async function runWorkerConvolve(
  canvas: HTMLCanvasElement,
  kernel: number[],
  divisor = 1,
  offset = 0,
  mix = 1
): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const copy = new Uint8ClampedArray(img.data);
  const id = `cv_${Date.now()}_${Math.random()}`;
  const res = await callWorker({ id, type: 'convolve', data: copy, width: canvas.width, height: canvas.height, kernel, divisor, offset, mix });
  const out = document.createElement('canvas');
  out.width = res.width;
  out.height = res.height;
  out.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), 0, 0);
  return out;
}

export interface AdjustmentParams {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  exposure: number;   // -100 to 100
  saturation: number; // -100 to 100
  hue: number;        // -180 to 180
  gamma: number;      // 0.2 to 3.0
  warmth: number;     // -100 to 100
}

export const DEFAULT_ADJUSTMENTS: AdjustmentParams = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  saturation: 0,
  hue: 0,
  gamma: 1,
  warmth: 0,
};

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function applyAdjustmentsToCanvas(src: HTMLCanvasElement, params: AdjustmentParams): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.filter = `hue-rotate(${params.hue}deg)`;
  ctx.drawImage(src, 0, 0);
  ctx.filter = 'none';

  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const expFactor = Math.pow(2, params.exposure / 50);
  const bOff = params.brightness * 2.55;
  const cFactor = (259 * (params.contrast * 2.55 + 255)) / (255 * (259 - params.contrast * 2.55));
  const satFactor = 1 + params.saturation / 100;
  const invGamma = 1 / Math.max(0.1, params.gamma);
  const wShift = params.warmth * 0.6;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * expFactor + bOff + wShift;
    let g = d[i + 1] * expFactor + bOff;
    let b = d[i + 2] * expFactor + bOff - wShift;

    r = cFactor * (r - 128) + 128;
    g = cFactor * (g - 128) + 128;
    b = cFactor * (b - 128) + 128;

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = luma + (r - luma) * satFactor;
    g = luma + (g - luma) * satFactor;
    b = luma + (b - luma) * satFactor;

    if (params.gamma !== 1) {
      r = 255 * Math.pow(Math.max(0, r / 255), invGamma);
      g = 255 * Math.pow(Math.max(0, g / 255), invGamma);
      b = 255 * Math.pow(Math.max(0, b / 255), invGamma);
    }

    d[i] = clamp255(r);
    d[i + 1] = clamp255(g);
    d[i + 2] = clamp255(b);
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export type FilterPresetId =
  | 'none'
  | 'grayscale'
  | 'sepia'
  | 'vintage'
  | 'vivid'
  | 'cool'
  | 'warm'
  | 'noir'
  | 'invert'
  | 'vignette'
  | 'sharpen'
  | 'emboss'
  | 'edge'
  | 'posterize'
  | 'pixelate'
  | 'duotone';

export async function applyFilterPreset(
  src: HTMLCanvasElement,
  preset: FilterPresetId,
  intensity = 1
): Promise<HTMLCanvasElement> {
  const mix = Math.min(1, Math.max(0, intensity));
  if (preset === 'none' || mix === 0) {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0);
    return c;
  }

  if (preset === 'sharpen') {
    return runWorkerConvolve(src, [0, -1, 0, -1, 5, -1, 0, -1, 0], 1, 0, mix);
  }
  if (preset === 'emboss') {
    return runWorkerConvolve(src, [-2, -1, 0, -1, 1, 1, 0, 1, 2], 1, 128, mix);
  }
  if (preset === 'edge') {
    return runWorkerConvolve(src, [-1, -1, -1, -1, 8, -1, -1, -1, -1], 1, 0, mix);
  }

  if (preset === 'pixelate') {
    const blockSize = Math.max(2, Math.round(4 + mix * 28));
    const sw = Math.max(1, Math.round(src.width / blockSize));
    const sh = Math.max(1, Math.round(src.height / blockSize));
    const tiny = document.createElement('canvas');
    tiny.width = sw;
    tiny.height = sh;
    tiny.getContext('2d')!.drawImage(src, 0, 0, sw, sh);
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(tiny, 0, 0, src.width, src.height);
    return out;
  }

  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);

  if (preset === 'vignette') {
    const cx = out.width / 2;
    const cy = out.height / 2;
    const rad = Math.max(cx, cy) * 1.15;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.35, cx, cy, rad);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${0.78 * mix})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);
    return out;
  }

  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const levels = Math.max(2, Math.round(12 - mix * 9));

  for (let i = 0; i < d.length; i += 4) {
    const sr = d[i], sg = d[i + 1], sb = d[i + 2];
    let r = sr, g = sg, b = sb;
    const luma = 0.299 * sr + 0.587 * sg + 0.114 * sb;

    switch (preset) {
      case 'grayscale':
        r = g = b = luma;
        break;
      case 'sepia':
        r = sr * 0.393 + sg * 0.769 + sb * 0.189;
        g = sr * 0.349 + sg * 0.686 + sb * 0.168;
        b = sr * 0.272 + sg * 0.534 + sb * 0.131;
        break;
      case 'vintage':
        r = sr * 0.9 + 28;
        g = sg * 0.85 + 18;
        b = sb * 0.7 + 12;
        break;
      case 'vivid':
        r = luma + (sr - luma) * 1.55;
        g = luma + (sg - luma) * 1.55;
        b = luma + (sb - luma) * 1.55;
        break;
      case 'cool':
        r = sr - 18;
        g = sg + 4;
        b = sb + 28;
        break;
      case 'warm':
        r = sr + 28;
        g = sg + 8;
        b = sb - 22;
        break;
      case 'noir': {
        const c = (luma - 128) * 1.55 + 118;
        r = g = b = c;
        break;
      }
      case 'invert':
        r = 255 - sr;
        g = 255 - sg;
        b = 255 - sb;
        break;
      case 'posterize': {
        const step = 255 / (levels - 1);
        r = Math.round(sr / step) * step;
        g = Math.round(sg / step) * step;
        b = Math.round(sb / step) * step;
        break;
      }
      case 'duotone': {
        const t = luma / 255;
        // indigo shadow -> cyan highlight
        r = 35 + t * (56 - 35);
        g = 20 + t * (219 - 20);
        b = 98 + t * (245 - 98);
        break;
      }
    }

    d[i] = clamp255(sr * (1 - mix) + r * mix);
    d[i + 1] = clamp255(sg * (1 - mix) + g * mix);
    d[i + 2] = clamp255(sb * (1 - mix) + b * mix);
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export interface WatermarkOptions {
  mode: 'text' | 'image';
  text?: string;
  fontSize?: number;
  color?: string;
  opacity: number; // 0 to 1
  rotation: number; // deg
  position: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tile';
  margin: number;
  logoImg?: HTMLImageElement | null;
  logoScale?: number; // % of image width
}

export function applyWatermarkToCanvas(src: HTMLCanvasElement, opts: WatermarkOptions): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.02, opts.opacity));
  const rad = (opts.rotation * Math.PI) / 180;

  if (opts.mode === 'text' && opts.text?.trim()) {
    const size = Math.max(10, opts.fontSize ?? Math.round(Math.min(src.width, src.height) * 0.06));
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = opts.color || '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = Math.max(2, size * 0.12);

    const metrics = ctx.measureText(opts.text);
    const tw = metrics.width;
    const th = size;

    if (opts.position === 'tile') {
      const stepX = Math.max(tw + size * 2, 160);
      const stepY = Math.max(th * 4, 120);
      for (let y = -stepY; y < out.height + stepY; y += stepY) {
        for (let x = -stepX; x < out.width + stepX; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rad);
          ctx.fillText(opts.text, 0, 0);
          ctx.restore();
        }
      }
    } else {
      const { x, y } = computePosition(opts.position, out.width, out.height, tw, th, opts.margin);
      ctx.translate(x, y);
      ctx.rotate(rad);
      ctx.fillText(opts.text, 0, 0);
    }
  } else if (opts.mode === 'image' && opts.logoImg) {
    const lw = Math.max(16, Math.round(out.width * ((opts.logoScale ?? 22) / 100)));
    const lh = Math.round((lw * opts.logoImg.naturalHeight) / Math.max(1, opts.logoImg.naturalWidth));
    if (opts.position === 'tile') {
      const stepX = lw * 1.8;
      const stepY = lh * 1.8;
      for (let y = 0; y < out.height + stepY; y += stepY) {
        for (let x = 0; x < out.width + stepX; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rad);
          ctx.drawImage(opts.logoImg, -lw / 2, -lh / 2, lw, lh);
          ctx.restore();
        }
      }
    } else {
      const { x, y } = computePosition(opts.position, out.width, out.height, lw, lh, opts.margin);
      ctx.translate(x, y);
      ctx.rotate(rad);
      ctx.drawImage(opts.logoImg, -lw / 2, -lh / 2, lw, lh);
    }
  }

  ctx.restore();
  return out;
}

function computePosition(
  pos: WatermarkOptions['position'],
  cw: number,
  ch: number,
  tw: number,
  th: number,
  margin: number
): { x: number; y: number } {
  switch (pos) {
    case 'top-left':
      return { x: margin + tw / 2, y: margin + th / 2 };
    case 'top-right':
      return { x: cw - margin - tw / 2, y: margin + th / 2 };
    case 'bottom-left':
      return { x: margin + tw / 2, y: ch - margin - th / 2 };
    case 'bottom-right':
      return { x: cw - margin - tw / 2, y: ch - margin - th / 2 };
    case 'center':
    default:
      return { x: cw / 2, y: ch / 2 };
  }
}
