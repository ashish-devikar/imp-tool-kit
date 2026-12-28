export interface NativeVideoMetadata {
  width: number;
  height: number;
  duration: number;
  aspectRatio: string;
  size: number;
  mimeType: string;
  filename: string;
  hasVideo: boolean;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export async function probeNativeVideo(file: File): Promise<NativeVideoMetadata> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out reading video metadata.')), 15000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Browser could not decode this video format/codec. Try MP4 (H.264) or WebM.'));
      };
      video.src = url;
    });

    const w = video.videoWidth;
    const h = video.videoHeight;
    const d = gcd(w, h);
    return {
      width: w,
      height: h,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      aspectRatio: w && h ? `${w / d}:${h / d}` : 'unknown',
      size: file.size,
      mimeType: file.type || 'video/unknown',
      filename: file.name,
      hasVideo: w > 0 && h > 0,
    };
  } finally {
    video.src = '';
    URL.revokeObjectURL(url);
  }
}

export async function captureVideoFrame(
  file: File,
  timeSec: number,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92
): Promise<{ blob: Blob; width: number; height: number; time: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not decode video.'));
      video.src = url;
    });

    const clamped = Math.min(Math.max(0, timeSec), Math.max(0, video.duration - 0.05));
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve();
      video.onerror = () => reject(new Error('Failed seeking video frame.'));
      video.currentTime = clamped;
    });

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1;
    canvas.height = video.videoHeight || 1;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Frame encoding failed'))), format, quality)
    );
    return { blob, width: canvas.width, height: canvas.height, time: clamped };
  } finally {
    video.src = '';
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFrames(
  file: File,
  timestamps: number[],
  format: 'image/png' | 'image/jpeg' = 'image/jpeg',
  quality = 0.9,
  maxWidth = 0,
  onProgress?: (pct: number) => void
): Promise<Array<{ blob: Blob; time: number; width: number; height: number; index: number }>> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not load video for frame extraction.'));
      video.src = url;
    });

    const ow = video.videoWidth || 1;
    const oh = video.videoHeight || 1;
    let cw = ow;
    let ch = oh;
    if (maxWidth > 0 && ow > maxWidth) {
      cw = maxWidth;
      ch = Math.max(1, Math.round((oh * maxWidth) / ow));
    }
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;

    const results: Array<{ blob: Blob; time: number; width: number; height: number; index: number }> = [];
    for (let i = 0; i < timestamps.length; i++) {
      const t = Math.min(Math.max(0, timestamps[i]), Math.max(0, video.duration - 0.02));
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.onseeked = done;
        video.currentTime = t;
      });
      ctx.drawImage(video, 0, 0, cw, ch);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encode failed'))), format, quality)
      );
      results.push({ blob, time: t, width: cw, height: ch, index: i + 1 });
      onProgress?.(Math.round(((i + 1) / timestamps.length) * 100));
    }
    return results;
  } finally {
    video.src = '';
    URL.revokeObjectURL(url);
  }
}
