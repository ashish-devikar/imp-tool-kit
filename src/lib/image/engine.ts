import { canvasToPngQuantized } from './pngQuant';
import { replaceExtension } from '../format';

export type ImageOutputFormat = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | 'image/bmp';
export type CompressionPreset = 'original' | 'balanced' | 'maximum';

export interface ImageTransformOptions {
  outputFormat?: ImageOutputFormat | 'auto';
  quality?: number; // 0.05 to 1
  preset?: CompressionPreset;
  width?: number;
  height?: number;
  fit?: 'contain' | 'cover' | 'fill' | 'stretch';
  maintainAspect?: boolean;
  rotateDeg?: number;
  flipH?: boolean;
  flipV?: boolean;
  backgroundColor?: string;
  crop?: { x: number; y: number; width: number; height: number };
  pngColors?: number; // for PNG quantization
}

let cachedAvifSupport: boolean | null = null;

export async function checkAvifEncodeSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  try {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/avif', 0.5));
    cachedAvifSupport = Boolean(blob && blob.type === 'image/avif' && blob.size > 0);
  } catch {
    cachedAvifSupport = false;
  }
  return cachedAvifSupport;
}

export async function checkWebpEncodeSupport(): Promise<boolean> {
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/webp', 0.5));
    return Boolean(blob && blob.type === 'image/webp');
  } catch {
    return false;
  }
}

export function extFromMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    case 'image/bmp':
      return 'bmp';
    case 'image/gif':
      return 'gif';
    case 'image/svg+xml':
      return 'svg';
    default:
      return 'png';
  }
}

export function resolvePresetParams(preset: CompressionPreset, customQuality?: number): {
  quality: number;
  pngColors: number;
} {
  if (typeof customQuality === 'number') {
    const q = Math.min(1, Math.max(0.05, customQuality));
    const pngColors = q >= 0.95 ? 0 : Math.max(8, Math.min(256, Math.round(q * 256)));
    return { quality: q, pngColors };
  }
  switch (preset) {
    case 'original':
      return { quality: 0.95, pngColors: 0 };
    case 'maximum':
      return { quality: 0.55, pngColors: 64 };
    case 'balanced':
    default:
      return { quality: 0.8, pngColors: 160 };
  }
}

export async function loadImageElement(source: Blob | File | string): Promise<{
  img: HTMLImageElement;
  cleanup: () => void;
}> {
  const isUrl = typeof source === 'string';
  const url = isUrl ? source : URL.createObjectURL(source);
  const img = new Image();
  img.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to decode image. The file may be corrupted or use an unsupported codec.'));
    img.src = url;
  });

  return {
    img,
    cleanup: () => {
      if (!isUrl) URL.revokeObjectURL(url);
    },
  };
}

export function encodeBmpFromCanvas(canvas: HTMLCanvasElement): Blob {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const data = ctx.getImageData(0, 0, w, h).data;
  const rowSize = Math.floor((24 * w + 31) / 32) * 4;
  const pixelArraySize = rowSize * h;
  const fileSize = 54 + pixelArraySize;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42);
  view.setUint8(1, 0x4d);
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, w, true);
  view.setInt32(22, h, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  // Bottom-up BGR rows
  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < w; x++) {
      const si = (srcY * w + x) * 4;
      const di = dstRow + x * 3;
      const a = data[si + 3] / 255;
      view.setUint8(di, Math.round(data[si + 2] * a + 255 * (1 - a)));
      view.setUint8(di + 1, Math.round(data[si + 1] * a + 255 * (1 - a)));
      view.setUint8(di + 2, Math.round(data[si] * a + 255 * (1 - a)));
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ImageOutputFormat,
  quality = 0.82,
  pngColors = 0
): Promise<{ blob: Blob; actualMime: ImageOutputFormat; fallbackNote?: string }> {
  if (format === 'image/bmp') {
    return { blob: encodeBmpFromCanvas(canvas), actualMime: 'image/bmp' };
  }

  if (format === 'image/png') {
    if (pngColors > 0 && pngColors < 256) {
      const blob = await canvasToPngQuantized(canvas, pngColors);
      return { blob, actualMime: 'image/png' };
    }
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed in this browser.');
    return { blob, actualMime: 'image/png' };
  }

  if (format === 'image/avif') {
    const supported = await checkAvifEncodeSupport();
    if (!supported) {
      const fallback = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', quality));
      if (!fallback) throw new Error('Neither AVIF nor WebP encoding is supported in this browser.');
      return {
        blob: fallback,
        actualMime: 'image/webp',
        fallbackNote: 'Your browser lacks native AVIF encoding; saved as WebP instead. Chrome 120+ or Firefox 113+ supports AVIF export.',
      };
    }
  }

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, format, quality));
  if (!blob) throw new Error(`Encoding to ${format} failed in this browser.`);

  const actualMime = (blob.type as ImageOutputFormat) || format;
  if (format === 'image/avif' && actualMime !== 'image/avif') {
    return {
      blob,
      actualMime,
      fallbackNote: `Browser returned ${actualMime} because native AVIF encoding is unavailable.`,
    };
  }
  return { blob, actualMime };
}

export async function transformImage(
  file: File,
  opts: ImageTransformOptions = {},
  onProgress?: (pct: number) => void
): Promise<{
  blob: Blob;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  note?: string;
}> {
  onProgress?.(15);
  const { img, cleanup } = await loadImageElement(file);
  try {
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) throw new Error('Image has zero dimensions.');

    // Crop source rectangle
    const sx = opts.crop ? Math.max(0, Math.round(opts.crop.x)) : 0;
    const sy = opts.crop ? Math.max(0, Math.round(opts.crop.y)) : 0;
    const sw = opts.crop ? Math.min(origW - sx, Math.max(1, Math.round(opts.crop.width))) : origW;
    const sh = opts.crop ? Math.min(origH - sy, Math.max(1, Math.round(opts.crop.height))) : origH;

    // Target size
    const maintainAspect = opts.maintainAspect !== false;
    let tw = opts.width && opts.width > 0 ? Math.round(opts.width) : sw;
    let th = opts.height && opts.height > 0 ? Math.round(opts.height) : sh;

    if (maintainAspect && (opts.width || opts.height)) {
      const ratio = sw / sh;
      if (opts.width && !opts.height) {
        th = Math.max(1, Math.round(opts.width / ratio));
      } else if (!opts.width && opts.height) {
        tw = Math.max(1, Math.round(opts.height * ratio));
      } else if (opts.fit === 'contain' || !opts.fit) {
        const scale = Math.min(tw / sw, th / sh);
        tw = Math.max(1, Math.round(sw * scale));
        th = Math.max(1, Math.round(sh * scale));
      }
    }

    onProgress?.(40);

    // Rotation bounding box
    const rad = ((opts.rotateDeg ?? 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const canvasW = Math.max(1, Math.round(tw * cos + th * sin));
    const canvasH = Math.max(1, Math.round(tw * sin + th * cos));

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Determine output MIME
    let targetMime: ImageOutputFormat = 'image/jpeg';
    if (opts.outputFormat && opts.outputFormat !== 'auto') {
      targetMime = opts.outputFormat;
    } else if (file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/avif' || file.type === 'image/jpeg') {
      targetMime = file.type;
    }

    // Fill background for formats without transparency or when explicitly requested
    const needsOpaqueBg = targetMime === 'image/jpeg' || targetMime === 'image/bmp';
    if (opts.backgroundColor && opts.backgroundColor !== 'transparent') {
      ctx.fillStyle = opts.backgroundColor;
      ctx.fillRect(0, 0, canvasW, canvasH);
    } else if (needsOpaqueBg) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    ctx.save();
    ctx.translate(canvasW / 2, canvasH / 2);
    if (rad !== 0) ctx.rotate(rad);
    ctx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);

    if (opts.fit === 'cover' && opts.width && opts.height) {
      const srcRatio = sw / sh;
      const dstRatio = tw / th;
      let csx = sx, csy = sy, csw = sw, csh = sh;
      if (srcRatio > dstRatio) {
        csw = sh * dstRatio;
        csx = sx + (sw - csw) / 2;
      } else {
        csh = sw / dstRatio;
        csy = sy + (sh - csh) / 2;
      }
      ctx.drawImage(img, csx, csy, csw, csh, -tw / 2, -th / 2, tw, th);
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, -tw / 2, -th / 2, tw, th);
    }
    ctx.restore();

    onProgress?.(70);

    const { quality, pngColors } = resolvePresetParams(opts.preset ?? 'balanced', opts.quality);
    const usePngColors = opts.pngColors !== undefined ? opts.pngColors : pngColors;
    const { blob, actualMime, fallbackNote } = await canvasToBlob(canvas, targetMime, quality, usePngColors);

    onProgress?.(95);

    const ext = extFromMime(actualMime);
    return {
      blob,
      filename: replaceExtension(file.name, ext),
      mimeType: actualMime,
      width: canvasW,
      height: canvasH,
      originalWidth: origW,
      originalHeight: origH,
      note: fallbackNote,
    };
  } finally {
    cleanup();
  }
}

export async function imageFileToCanvas(file: Blob, maxDimension?: number): Promise<{
  canvas: HTMLCanvasElement;
  originalWidth: number;
  originalHeight: number;
}> {
  const { img, cleanup } = await loadImageElement(file);
  try {
    const ow = img.naturalWidth || img.width;
    const oh = img.naturalHeight || img.height;
    let w = ow;
    let h = oh;
    if (maxDimension && Math.max(ow, oh) > maxDimension) {
      const scale = maxDimension / Math.max(ow, oh);
      w = Math.max(1, Math.round(ow * scale));
      h = Math.max(1, Math.round(oh * scale));
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, originalWidth: ow, originalHeight: oh };
  } finally {
    cleanup();
  }
}
