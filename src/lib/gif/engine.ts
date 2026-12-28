import { parseGIF, decompressFrames } from 'gifuct-js';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export interface DecodedGifFrame {
  imageData: ImageData;
  delay: number; // milliseconds
}

export interface DecodedGif {
  width: number;
  height: number;
  frames: DecodedGifFrame[];
  totalDurationMs: number;
}

/** Decode an animated GIF into full composited RGBA frames preserving disposal & timing */
export async function decodeGif(file: Blob): Promise<DecodedGif> {
  const buf = await file.arrayBuffer();
  const gif = parseGIF(buf);
  const rawFrames = decompressFrames(gif, true);
  if (!rawFrames.length) {
    throw new Error('Could not decode any frames from this GIF.');
  }

  const width = gif.lsd.width;
  const height = gif.lsd.height;

  const compCanvas = document.createElement('canvas');
  compCanvas.width = width;
  compCanvas.height = height;
  const compCtx = compCanvas.getContext('2d')!;

  const patchCanvas = document.createElement('canvas');
  const patchCtx = patchCanvas.getContext('2d')!;

  const frames: DecodedGifFrame[] = [];
  let totalDurationMs = 0;

  for (const frame of rawFrames) {
    const prevState =
      frame.disposalType === 3 ? compCtx.getImageData(0, 0, width, height) : null;

    patchCanvas.width = Math.max(1, frame.dims.width);
    patchCanvas.height = Math.max(1, frame.dims.height);
    const patchData = new ImageData(new Uint8ClampedArray(frame.patch), frame.dims.width, frame.dims.height);
    patchCtx.putImageData(patchData, 0, 0);

    compCtx.drawImage(patchCanvas, frame.dims.left, frame.dims.top);
    const snapshot = compCtx.getImageData(0, 0, width, height);
    const delay = Math.max(20, frame.delay || 100);
    totalDurationMs += delay;

    frames.push({ imageData: snapshot, delay });

    if (frame.disposalType === 2) {
      compCtx.clearRect(frame.dims.left, frame.dims.top, frame.dims.width, frame.dims.height);
    } else if (frame.disposalType === 3 && prevState) {
      compCtx.putImageData(prevState, 0, 0);
    }
  }

  return { width, height, frames, totalDurationMs };
}

export interface EncodeGifOptions {
  width: number;
  height: number;
  maxColors?: number; // 8–256
  repeat?: number; // 0 = loop forever, -1 = once
  preserveTransparency?: boolean;
  onProgress?: (pct: number) => void;
}

/** Encode RGBA frames into an optimized animated GIF using gifenc */
export async function encodeGifFrames(
  frames: DecodedGifFrame[],
  opts: EncodeGifOptions
): Promise<Blob> {
  if (!frames.length) throw new Error('No frames provided for GIF encoding.');
  const maxColors = Math.min(256, Math.max(4, Math.round(opts.maxColors ?? 128)));
  const format = opts.preserveTransparency !== false ? 'rgba4444' : 'rgb444';
  const gif = GIFEncoder();

  const srcCanvas = document.createElement('canvas');
  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = opts.width;
  dstCanvas.height = opts.height;
  const dstCtx = dstCanvas.getContext('2d')!;

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    let rgba: Uint8ClampedArray;

    if (f.imageData.width === opts.width && f.imageData.height === opts.height) {
      rgba = f.imageData.data;
    } else {
      srcCanvas.width = f.imageData.width;
      srcCanvas.height = f.imageData.height;
      srcCanvas.getContext('2d')!.putImageData(f.imageData, 0, 0);
      dstCtx.clearRect(0, 0, opts.width, opts.height);
      dstCtx.drawImage(srcCanvas, 0, 0, opts.width, opts.height);
      rgba = dstCtx.getImageData(0, 0, opts.width, opts.height).data;
    }

    const hasAlpha = opts.preserveTransparency !== false && checkHasAlpha(rgba);
    const palette = quantize(rgba, maxColors, {
      format: hasAlpha ? 'rgba4444' : format,
      oneBitAlpha: hasAlpha,
    });
    const index = applyPalette(rgba, palette, hasAlpha ? 'rgba4444' : format);

    let transparentIndex = -1;
    if (hasAlpha) {
      transparentIndex = palette.findIndex((c) => c.length >= 4 && c[3] === 0);
    }

    gif.writeFrame(index, opts.width, opts.height, {
      palette,
      delay: Math.max(20, Math.round(f.delay)),
      repeat: i === 0 ? (opts.repeat ?? 0) : undefined,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      dispose: hasAlpha ? 2 : 1,
    });

    if (i % 4 === 0) {
      opts.onProgress?.(Math.round(((i + 1) / frames.length) * 100));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  gif.finish();
  opts.onProgress?.(100);
  const bytes = gif.bytes();
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/gif' });
}

function checkHasAlpha(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 16) {
    if (rgba[i] < 128) return true;
  }
  return false;
}

export function cropGifFrames(
  frames: DecodedGifFrame[],
  crop: { x: number; y: number; width: number; height: number }
): DecodedGifFrame[] {
  const c = document.createElement('canvas');
  const outC = document.createElement('canvas');
  outC.width = Math.max(1, Math.round(crop.width));
  outC.height = Math.max(1, Math.round(crop.height));
  const outCtx = outC.getContext('2d')!;

  return frames.map((f) => {
    c.width = f.imageData.width;
    c.height = f.imageData.height;
    c.getContext('2d')!.putImageData(f.imageData, 0, 0);
    outCtx.clearRect(0, 0, outC.width, outC.height);
    outCtx.drawImage(c, crop.x, crop.y, crop.width, crop.height, 0, 0, outC.width, outC.height);
    return { imageData: outCtx.getImageData(0, 0, outC.width, outC.height), delay: f.delay };
  });
}

export function adjustGifTiming(
  frames: DecodedGifFrame[],
  speedMultiplier: number,
  mode: 'normal' | 'reverse' | 'boomerang' = 'normal'
): DecodedGifFrame[] {
  const mult = Math.max(0.1, Math.min(8, speedMultiplier));
  let seq = frames.map((f) => ({
    imageData: f.imageData,
    delay: Math.max(20, Math.round(f.delay / mult)),
  }));
  if (mode === 'reverse') seq = seq.reverse();
  else if (mode === 'boomerang' && seq.length > 2) {
    seq = [...seq, ...seq.slice(1, -1).reverse()];
  }
  return seq;
}

export function dedupeGifFrames(frames: DecodedGifFrame[], skipEveryN = 1): DecodedGifFrame[] {
  if (skipEveryN <= 1) return frames;
  const out: DecodedGifFrame[] = [];
  let accDelay = 0;
  for (let i = 0; i < frames.length; i++) {
    accDelay += frames[i].delay;
    if (i % skipEveryN === 0) {
      out.push({ imageData: frames[i].imageData, delay: accDelay });
      accDelay = 0;
    }
  }
  if (accDelay > 0 && out.length > 0) {
    out[out.length - 1].delay += accDelay;
  }
  return out;
}

export function frameToPngBlob(frame: DecodedGifFrame): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = frame.imageData.width;
  c.height = frame.imageData.height;
  c.getContext('2d')!.putImageData(frame.imageData, 0, 0);
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  );
}
