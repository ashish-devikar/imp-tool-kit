/// <reference lib="webworker" />

export type ImageWorkerRequest =
  | {
      id: string;
      type: 'upscale';
      data: Uint8ClampedArray;
      width: number;
      height: number;
      scale: 2 | 4;
      sharpen: number;
    }
  | {
      id: string;
      type: 'enhance';
      data: Uint8ClampedArray;
      width: number;
      height: number;
      sharpen: number;
      clarity: number;
      denoise: number;
    }
  | {
      id: string;
      type: 'blur';
      data: Uint8ClampedArray;
      width: number;
      height: number;
      radius: number;
    }
  | {
      id: string;
      type: 'convolve';
      data: Uint8ClampedArray;
      width: number;
      height: number;
      kernel: number[];
      divisor: number;
      offset: number;
      mix: number;
    };

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

// Separable box-blur approximation of Gaussian blur (3 passes = accurate Gaussian)
function boxBlurPass(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number,
  horizontal: boolean
) {
  const r = Math.max(1, Math.min(40, Math.round(radius)));
  const inv = 1 / (r * 2 + 1);
  if (horizontal) {
    for (let y = 0; y < h; y++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      const rowOff = y * w * 4;
      for (let x = -r; x <= r; x++) {
        const cx = Math.min(w - 1, Math.max(0, x));
        const i = rowOff + cx * 4;
        sr += src[i];
        sg += src[i + 1];
        sb += src[i + 2];
        sa += src[i + 3];
      }
      for (let x = 0; x < w; x++) {
        const o = rowOff + x * 4;
        dst[o] = sr * inv;
        dst[o + 1] = sg * inv;
        dst[o + 2] = sb * inv;
        dst[o + 3] = sa * inv;

        const addX = Math.min(w - 1, x + r + 1);
        const subX = Math.max(0, x - r);
        const ai = rowOff + addX * 4;
        const si = rowOff + subX * 4;
        sr += src[ai] - src[si];
        sg += src[ai + 1] - src[si + 1];
        sb += src[ai + 2] - src[si + 2];
        sa += src[ai + 3] - src[si + 3];
      }
    }
  } else {
    for (let x = 0; x < w; x++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let y = -r; y <= r; y++) {
        const cy = Math.min(h - 1, Math.max(0, y));
        const i = (cy * w + x) * 4;
        sr += src[i];
        sg += src[i + 1];
        sb += src[i + 2];
        sa += src[i + 3];
      }
      for (let y = 0; y < h; y++) {
        const o = (y * w + x) * 4;
        dst[o] = sr * inv;
        dst[o + 1] = sg * inv;
        dst[o + 2] = sb * inv;
        dst[o + 3] = sa * inv;

        const addY = Math.min(h - 1, y + r + 1);
        const subY = Math.max(0, y - r);
        const ai = (addY * w + x) * 4;
        const si = (subY * w + x) * 4;
        sr += src[ai] - src[si];
        sg += src[ai + 1] - src[si + 1];
        sb += src[ai + 2] - src[si + 2];
        sa += src[ai + 3] - src[si + 3];
      }
    }
  }
}

function gaussianBlur(data: Uint8ClampedArray, w: number, h: number, radius: number): Uint8ClampedArray {
  const tmp = new Uint8ClampedArray(data.length);
  const out = new Uint8ClampedArray(data);
  const r = Math.max(1, Math.round(radius / 2));
  for (let p = 0; p < 3; p++) {
    boxBlurPass(out, tmp, w, h, r, true);
    boxBlurPass(tmp, out, w, h, r, false);
  }
  return out;
}

function unsharpMask(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  amount: number,
  radius = 2
): Uint8ClampedArray {
  const blurred = gaussianBlur(src, w, h, radius);
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    out[i] = clampByte(src[i] + (src[i] - blurred[i]) * amount);
    out[i + 1] = clampByte(src[i + 1] + (src[i + 1] - blurred[i + 1]) * amount);
    out[i + 2] = clampByte(src[i + 2] + (src[i + 2] - blurred[i + 2]) * amount);
    out[i + 3] = src[i + 3];
  }
  return out;
}

// Fast edge-preserving bilateral approximation for denoise
function edgePreserveDenoise(src: Uint8ClampedArray, w: number, h: number, strength: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const sigma = 12 + strength * 35;
  const inv2Sigma2 = 1 / (2 * sigma * sigma);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const cr = src[idx], cg = src[idx + 1], cb = src[idx + 2];
      let sr = 0, sg = 0, sb = 0, sw = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = Math.min(h - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.min(w - 1, Math.max(0, x + dx));
          const n = (ny * w + nx) * 4;
          const dr = src[n] - cr;
          const dg = src[n + 1] - cg;
          const db = src[n + 2] - cb;
          const dist = dr * dr + dg * dg + db * db;
          const weight = Math.exp(-dist * inv2Sigma2);
          sr += src[n] * weight;
          sg += src[n + 1] * weight;
          sb += src[n + 2] * weight;
          sw += weight;
        }
      }
      out[idx] = clampByte(sr / sw);
      out[idx + 1] = clampByte(sg / sw);
      out[idx + 2] = clampByte(sb / sw);
      out[idx + 3] = src[idx + 3];
    }
  }
  return out;
}

// Lanczos-3 kernel for sharp resampling
function lanczosWeight(x: number, a = 3): number {
  if (x === 0) return 1;
  if (Math.abs(x) >= a) return 0;
  const px = Math.PI * x;
  return (a * Math.sin(px) * Math.sin(px / a)) / (px * px);
}

function lanczosUpscale(src: Uint8ClampedArray, sw: number, sh: number, scale: 2 | 4): {
  data: Uint8ClampedArray;
  width: number;
  height: number;
} {
  const dw = sw * scale;
  const dh = sh * scale;
  const a = 3;

  // Horizontal pass
  const tmp = new Float32Array(dw * sh * 4);
  for (let x = 0; x < dw; x++) {
    const cx = (x + 0.5) / scale - 0.5;
    const start = Math.floor(cx - a + 1);
    const end = Math.floor(cx + a);
    const weights: number[] = [];
    let wSum = 0;
    for (let ix = start; ix <= end; ix++) {
      const w = lanczosWeight(cx - ix, a);
      weights.push(w);
      wSum += w;
    }
    for (let y = 0; y < sh; y++) {
      let r = 0, g = 0, b = 0, al = 0;
      for (let k = 0; k < weights.length; k++) {
        const ix = Math.min(sw - 1, Math.max(0, start + k));
        const si = (y * sw + ix) * 4;
        const wt = weights[k];
        r += src[si] * wt;
        g += src[si + 1] * wt;
        b += src[si + 2] * wt;
        al += src[si + 3] * wt;
      }
      const ti = (y * dw + x) * 4;
      tmp[ti] = r / wSum;
      tmp[ti + 1] = g / wSum;
      tmp[ti + 2] = b / wSum;
      tmp[ti + 3] = al / wSum;
    }
  }

  // Vertical pass
  const out = new Uint8ClampedArray(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const cy = (y + 0.5) / scale - 0.5;
    const start = Math.floor(cy - a + 1);
    const end = Math.floor(cy + a);
    const weights: number[] = [];
    let wSum = 0;
    for (let iy = start; iy <= end; iy++) {
      const w = lanczosWeight(cy - iy, a);
      weights.push(w);
      wSum += w;
    }
    for (let x = 0; x < dw; x++) {
      let r = 0, g = 0, b = 0, al = 0;
      for (let k = 0; k < weights.length; k++) {
        const iy = Math.min(sh - 1, Math.max(0, start + k));
        const ti = (iy * dw + x) * 4;
        const wt = weights[k];
        r += tmp[ti] * wt;
        g += tmp[ti + 1] * wt;
        b += tmp[ti + 2] * wt;
        al += tmp[ti + 3] * wt;
      }
      const oi = (y * dw + x) * 4;
      out[oi] = clampByte(r / wSum);
      out[oi + 1] = clampByte(g / wSum);
      out[oi + 2] = clampByte(b / wSum);
      out[oi + 3] = clampByte(al / wSum);
    }
  }

  return { data: out, width: dw, height: dh };
}

function convolve3x3(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  kernel: number[],
  divisor: number,
  offset: number,
  mix: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const div = divisor === 0 ? 1 : divisor;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const py = Math.min(h - 1, Math.max(0, y + ky));
        for (let kx = -1; kx <= 1; kx++) {
          const px = Math.min(w - 1, Math.max(0, x + kx));
          const ki = (ky + 1) * 3 + (kx + 1);
          const si = (py * w + px) * 4;
          const kv = kernel[ki];
          r += src[si] * kv;
          g += src[si + 1] * kv;
          b += src[si + 2] * kv;
        }
      }
      const oi = (y * w + x) * 4;
      const nr = r / div + offset;
      const ng = g / div + offset;
      const nb = b / div + offset;
      out[oi] = clampByte(src[oi] * (1 - mix) + nr * mix);
      out[oi + 1] = clampByte(src[oi + 1] * (1 - mix) + ng * mix);
      out[oi + 2] = clampByte(src[oi + 2] * (1 - mix) + nb * mix);
      out[oi + 3] = src[oi + 3];
    }
  }
  return out;
}

self.onmessage = (event: MessageEvent<ImageWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'upscale') {
      const upscaled = lanczosUpscale(msg.data, msg.width, msg.height, msg.scale);
      const finalData =
        msg.sharpen > 0
          ? unsharpMask(upscaled.data, upscaled.width, upscaled.height, msg.sharpen, 2)
          : upscaled.data;
      self.postMessage(
        { id: msg.id, ok: true, data: finalData, width: upscaled.width, height: upscaled.height },
        [finalData.buffer]
      );
      return;
    }

    if (msg.type === 'enhance') {
      let current: Uint8ClampedArray = msg.data;
      if (msg.denoise > 0) {
        current = edgePreserveDenoise(current, msg.width, msg.height, msg.denoise);
      }
      if (msg.clarity > 0) {
        // Large-radius unsharp mask gives local micro-contrast / clarity
        current = unsharpMask(current, msg.width, msg.height, msg.clarity * 0.55, 8);
      }
      if (msg.sharpen > 0) {
        current = unsharpMask(current, msg.width, msg.height, msg.sharpen, 2);
      }
      self.postMessage(
        { id: msg.id, ok: true, data: current, width: msg.width, height: msg.height },
        [current.buffer]
      );
      return;
    }

    if (msg.type === 'blur') {
      const out = gaussianBlur(msg.data, msg.width, msg.height, msg.radius);
      self.postMessage({ id: msg.id, ok: true, data: out, width: msg.width, height: msg.height }, [out.buffer]);
      return;
    }

    if (msg.type === 'convolve') {
      const out = convolve3x3(msg.data, msg.width, msg.height, msg.kernel, msg.divisor, msg.offset, msg.mix);
      self.postMessage({ id: msg.id, ok: true, data: out, width: msg.width, height: msg.height }, [out.buffer]);
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
