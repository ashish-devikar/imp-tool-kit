import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

export type ProgressCallback = (pct: number, status?: string) => void;

export function isFfmpegLoaded(): boolean {
  return ffmpegInstance !== null && ffmpegInstance.loaded;
}

export async function getFFmpeg(onProgress?: ProgressCallback): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) return ffmpegInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    onProgress?.(5, 'Initializing local FFmpeg.wasm engine…');
    const ff = new FFmpeg();

    // Load locally bundled assets (zero external CDN requests)
    const coreURL = `${window.location.origin}/vendor/ffmpeg/ffmpeg-core.js`;
    const wasmURL = `${window.location.origin}/vendor/ffmpeg/ffmpeg-core.wasm`;

    onProgress?.(12, 'Loading local WebAssembly video core (~31 MB, cached offline after first load)…');
    await ff.load({
      coreURL,
      wasmURL,
    });

    ffmpegInstance = ff;
    onProgress?.(20, 'FFmpeg.wasm ready.');
    return ff;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    ffmpegInstance = null;
    throw new Error(
      `Could not load local FFmpeg.wasm engine: ${err instanceof Error ? err.message : String(err)}. Ensure your browser supports WebAssembly and enough RAM is free.`
    );
  }
}

export interface RunFFmpegOptions {
  inputFile: File;
  inputExt: string;
  outputExt: string;
  outputMime: string;
  argsBuilder: (inName: string, outName: string) => string[];
  extraFiles?: Array<{ name: string; data: Uint8Array }>;
  onProgress?: ProgressCallback;
  onLog?: (line: string) => void;
  signal?: AbortSignal;
}

export async function runFFmpegJob(opts: RunFFmpegOptions): Promise<{
  blob: Blob;
  logs: string[];
}> {
  const ff = await getFFmpeg(opts.onProgress);
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inName = `in_${stamp}.${opts.inputExt.replace(/^\./, '') || 'mp4'}`;
  const outName = `out_${stamp}.${opts.outputExt.replace(/^\./, '') || 'mp4'}`;
  const logs: string[] = [];

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.min(98, Math.max(20, 20 + Math.round(progress * 75)));
    opts.onProgress?.(pct, `Processing locally… ${Math.round(Math.min(100, progress * 100))}%`);
  };
  const logHandler = ({ message }: { message: string }) => {
    logs.push(message);
    if (logs.length > 200) logs.shift();
    opts.onLog?.(message);
  };

  ff.on('progress', progressHandler);
  ff.on('log', logHandler);

  const onAbort = () => {
    try {
      ff.terminate();
    } catch {
      // ignore
    }
    ffmpegInstance = null;
    loadPromise = null;
  };
  opts.signal?.addEventListener('abort', onAbort, { once: true });

  try {
    opts.onProgress?.(22, 'Loading file into browser memory…');
    await ff.writeFile(inName, await fetchFile(opts.inputFile));

    if (opts.extraFiles) {
      for (const ef of opts.extraFiles) {
        await ff.writeFile(ef.name, ef.data);
      }
    }

    const args = opts.argsBuilder(inName, outName);
    opts.onProgress?.(26, 'Running FFmpeg command…');
    const code = await ff.exec(args);

    if (opts.signal?.aborted) {
      throw new DOMException('Processing cancelled.', 'AbortError');
    }
    if (code !== 0) {
      const tail = logs.slice(-6).join(' | ');
      throw new Error(`FFmpeg exited with code ${code}. ${tail || 'Codec or option may be unsupported.'}`);
    }

    opts.onProgress?.(97, 'Reading processed output…');
    const data = await ff.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    const copy = bytes.slice();
    const blob = new Blob([copy.buffer as ArrayBuffer], { type: opts.outputMime });
    opts.onProgress?.(100, 'Done.');
    return { blob, logs };
  } finally {
    opts.signal?.removeEventListener('abort', onAbort);
    ff.off('progress', progressHandler);
    ff.off('log', logHandler);
    try {
      await ff.deleteFile(inName);
    } catch {
      // ignore
    }
    try {
      await ff.deleteFile(outName);
    } catch {
      // ignore
    }
  }
}

export async function runFFmpegMultiPassGif(
  inputFile: File,
  inputExt: string,
  params: { start?: number; duration?: number; fps: number; width: number },
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<Blob> {
  const ff = await getFFmpeg(onProgress);
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inName = `in_${stamp}.${inputExt || 'mp4'}`;
  const paletteName = `pal_${stamp}.png`;
  const outName = `out_${stamp}.gif`;

  const progressHandler = ({ progress }: { progress: number }) => {
    optsProgress(Math.min(96, Math.max(25, 25 + Math.round(progress * 70))));
  };
  const optsProgress = (p: number, s?: string) => onProgress?.(p, s);
  ff.on('progress', progressHandler);

  const onAbort = () => {
    try {
      ff.terminate();
    } catch {
      // ignore
    }
    ffmpegInstance = null;
    loadPromise = null;
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    await ff.writeFile(inName, await fetchFile(inputFile));
    const seekArgs: string[] = [];
    if (params.start && params.start > 0) seekArgs.push('-ss', String(params.start));
    if (params.duration && params.duration > 0) seekArgs.push('-t', String(params.duration));

    const vfBase = `fps=${params.fps},scale=${params.width}:-1:flags=lanczos`;
    optsProgress(30, 'Generating optimized GIF color palette (pass 1/2)…');
    const c1 = await ff.exec([...seekArgs, '-i', inName, '-vf', `${vfBase},palettegen=stats_mode=diff`, '-y', paletteName]);
    if (c1 !== 0) throw new Error('GIF palette generation failed.');

    optsProgress(60, 'Encoding animated GIF (pass 2/2)…');
    const c2 = await ff.exec([
      ...seekArgs,
      '-i', inName,
      '-i', paletteName,
      '-lavfi', `${vfBase} [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5`,
      '-y', outName,
    ]);
    if (c2 !== 0) throw new Error('GIF encoding failed.');

    const data = await ff.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    optsProgress(100, 'GIF complete.');
    return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/gif' });
  } finally {
    signal?.removeEventListener('abort', onAbort);
    ff.off('progress', progressHandler);
    for (const f of [inName, paletteName, outName]) {
      try { await ff.deleteFile(f); } catch { /* ignore */ }
    }
  }
}

export function checkWebCodecsSupport(): {
  supported: boolean;
  hasVideoEncoder: boolean;
  hasVideoDecoder: boolean;
} {
  const hasVideoEncoder = typeof (globalThis as Record<string, unknown>).VideoEncoder === 'function';
  const hasVideoDecoder = typeof (globalThis as Record<string, unknown>).VideoDecoder === 'function';
  return { supported: hasVideoEncoder && hasVideoDecoder, hasVideoEncoder, hasVideoDecoder };
}
