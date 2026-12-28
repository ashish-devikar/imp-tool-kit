export interface BgRemoveOptions {
  targetColor: [number, number, number];
  tolerance: number; // 0 to 150
  feather: number;   // 0 to 40
  mode: 'global' | 'flood';
  seedPoints?: Array<[number, number]>;
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Weighted Euclidean perceptual distance
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

/** Auto-detect dominant corner color as likely background */
export function sampleCornerColor(canvas: HTMLCanvasElement): [number, number, number] {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const pts: Array<[number, number]> = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
  ];
  let r = 0, g = 0, b = 0, n = 0;
  for (const [x, y] of pts) {
    const d = ctx.getImageData(Math.max(0, x), Math.max(0, y), 1, 1).data;
    r += d[0];
    g += d[1];
    b += d[2];
    n++;
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}

/** Local chroma-key & contiguous flood-fill background remover with smooth feathering */
export function removeBackgroundLocal(src: HTMLCanvasElement, opts: BgRemoveOptions): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);

  const w = out.width;
  const h = out.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const [tr, tg, tb] = opts.targetColor;
  const tol = Math.max(1, opts.tolerance);
  const feath = Math.max(0, opts.feather);

  if (opts.mode === 'global') {
    for (let i = 0; i < d.length; i += 4) {
      const dist = colorDist(d[i], d[i + 1], d[i + 2], tr, tg, tb);
      if (dist <= tol) {
        d[i + 3] = 0;
      } else if (feath > 0 && dist < tol + feath) {
        const factor = (dist - tol) / feath;
        d[i + 3] = Math.round(d[i + 3] * factor);
      }
    }
  } else {
    // Flood-fill from corners (or custom click seed points)
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const seeds: Array<[number, number]> =
      opts.seedPoints && opts.seedPoints.length > 0
        ? opts.seedPoints
        : [
            [0, 0],
            [w - 1, 0],
            [0, h - 1],
            [w - 1, h - 1],
          ];

    for (const [sx, sy] of seeds) {
      const cx = Math.min(w - 1, Math.max(0, Math.round(sx)));
      const cy = Math.min(h - 1, Math.max(0, Math.round(sy)));
      const p = cy * w + cx;
      if (!visited[p]) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    }

    while (head < tail) {
      const p = queue[head++];
      const idx = p * 4;
      const dist = colorDist(d[idx], d[idx + 1], d[idx + 2], tr, tg, tb);

      if (dist <= tol + feath) {
        if (dist <= tol) {
          d[idx + 3] = 0;
        } else {
          const factor = (dist - tol) / Math.max(1, feath);
          d[idx + 3] = Math.round(d[idx + 3] * factor);
        }

        const x = p % w;
        const y = (p - x) / w;
        if (dist <= tol) {
          if (x > 0 && !visited[p - 1]) { visited[p - 1] = 1; queue[tail++] = p - 1; }
          if (x < w - 1 && !visited[p + 1]) { visited[p + 1] = 1; queue[tail++] = p + 1; }
          if (y > 0 && !visited[p - w]) { visited[p - w] = 1; queue[tail++] = p - w; }
          if (y < h - 1 && !visited[p + w]) { visited[p + w] = 1; queue[tail++] = p + w; }
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}
