import UPNG from 'upng-js';

export interface PngCompressOptions {
  /** 0 = lossless, 2–256 = max palette colors (smaller = more compression) */
  colors: number;
  width?: number;
  height?: number;
}

export async function compressPngBuffer(
  rgbaBuffer: ArrayBuffer,
  width: number,
  height: number,
  colors = 128
): Promise<Blob> {
  const cnum = colors <= 0 ? 0 : Math.min(256, Math.max(2, Math.round(colors)));
  const compressed = UPNG.encode([rgbaBuffer], width, height, cnum);
  return new Blob([compressed], { type: 'image/png' });
}

export function canvasToPngQuantized(canvas: HTMLCanvasElement, colors = 128): Promise<Blob> {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Clone underlying buffer cleanly for UPNG
  const copy = imgData.data.slice().buffer;
  return compressPngBuffer(copy, canvas.width, canvas.height, colors);
}
