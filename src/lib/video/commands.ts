export type VideoFormat = 'mp4' | 'webm' | 'mov' | 'avi' | 'mkv';
export type VideoPreset = 'original' | 'balanced' | 'maximum';

export function buildCompressArgs(
  inName: string,
  outName: string,
  opts: { preset: VideoPreset; maxWidth?: number; crf?: number; bitrateKbps?: number; format?: VideoFormat }
): string[] {
  const fmt = opts.format ?? 'mp4';
  const crf =
    opts.crf ??
    (opts.preset === 'original' ? 20 : opts.preset === 'maximum' ? 32 : 26);

  const args: string[] = ['-i', inName];
  if (opts.maxWidth && opts.maxWidth > 0) {
    args.push('-vf', `scale='min(${opts.maxWidth},iw)':-2`);
  }

  if (fmt === 'webm') {
    args.push('-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '4', '-crf', String(Math.min(50, crf + 6)));
    if (opts.bitrateKbps && opts.bitrateKbps > 0) {
      args.push('-b:v', `${opts.bitrateKbps}k`);
    } else {
      args.push('-b:v', opts.preset === 'maximum' ? '600k' : opts.preset === 'balanced' ? '1200k' : '2500k');
    }
    args.push('-c:a', 'libvorbis', '-q:a', '4');
  } else {
    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p');
    if (opts.bitrateKbps && opts.bitrateKbps > 0) {
      args.push('-b:v', `${opts.bitrateKbps}k`);
    } else {
      args.push('-crf', String(crf));
    }
    args.push('-c:a', 'aac', '-b:a', opts.preset === 'maximum' ? '96k' : '128k');
    if (fmt === 'mp4' || fmt === 'mov') {
      args.push('-movflags', '+faststart');
    }
  }
  args.push('-y', outName);
  return args;
}

export function buildResizeArgs(
  inName: string,
  outName: string,
  width: number,
  height: number,
  keepAspect: boolean
): string[] {
  const evenW = Math.max(2, Math.floor(width / 2) * 2);
  const evenH = Math.max(2, Math.floor(height / 2) * 2);
  const vf = keepAspect
    ? `scale=${evenW}:-2`
    : `scale=${evenW}:${evenH}`;
  return ['-i', inName, '-vf', vf, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-y', outName];
}

export function buildTrimArgs(
  inName: string,
  outName: string,
  startSec: number,
  endSec: number,
  reencode = false
): string[] {
  const duration = Math.max(0.1, endSec - startSec);
  if (!reencode) {
    return ['-ss', startSec.toFixed(3), '-i', inName, '-t', duration.toFixed(3), '-c', 'copy', '-y', outName];
  }
  return [
    '-ss', startSec.toFixed(3),
    '-i', inName,
    '-t', duration.toFixed(3),
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    '-y', outName,
  ];
}

export function buildCropArgs(
  inName: string,
  outName: string,
  crop: { x: number; y: number; width: number; height: number }
): string[] {
  const w = Math.max(2, Math.floor(crop.width / 2) * 2);
  const h = Math.max(2, Math.floor(crop.height / 2) * 2);
  const x = Math.max(0, Math.floor(crop.x / 2) * 2);
  const y = Math.max(0, Math.floor(crop.y / 2) * 2);
  return ['-i', inName, '-vf', `crop=${w}:${h}:${x}:${y}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-y', outName];
}

export function buildAudioExtractArgs(inName: string, outName: string, bitrateKbps = 192): string[] {
  return ['-i', inName, '-vn', '-acodec', 'libmp3lame', '-b:a', `${bitrateKbps}k`, '-y', outName];
}

export function buildRotateArgs(
  inName: string,
  outName: string,
  mode: '90cw' | '90ccw' | '180' | 'fliph' | 'flipv'
): string[] {
  const filterMap: Record<typeof mode, string> = {
    '90cw': 'transpose=1',
    '90ccw': 'transpose=2',
    '180': 'transpose=2,transpose=2',
    fliph: 'hflip',
    flipv: 'vflip',
  };
  return ['-i', inName, '-vf', filterMap[mode], '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-y', outName];
}

export function buildMuteArgs(inName: string, outName: string): string[] {
  return ['-i', inName, '-c', 'copy', '-an', '-y', outName];
}

/** Build chained atempo filters because FFmpeg atempo accepts [0.5, 2.0] per stage */
export function buildAtempoChain(speed: number): string {
  const parts: string[] = [];
  let remaining = Math.min(8, Math.max(0.125, speed));
  while (remaining > 2.0) {
    parts.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    parts.push('atempo=0.5');
    remaining /= 0.5;
  }
  parts.push(`atempo=${remaining.toFixed(3)}`);
  return parts.join(',');
}

export function buildSpeedArgs(inName: string, outName: string, speed: number, keepAudio = true): string[] {
  const clamped = Math.min(4, Math.max(0.25, speed));
  const vFilter = `setpts=${(1 / clamped).toFixed(4)}*PTS`;
  if (!keepAudio) {
    return ['-i', inName, '-filter:v', vFilter, '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-y', outName];
  }
  const aFilter = buildAtempoChain(clamped);
  return [
    '-i', inName,
    '-filter:v', vFilter,
    '-filter:a', aFilter,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    '-y', outName,
  ];
}

export function videoMimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'webm': return 'video/webm';
    case 'mov': return 'video/quicktime';
    case 'avi': return 'video/x-msvideo';
    case 'mkv': return 'video/x-matroska';
    case 'mp3': return 'audio/mpeg';
    case 'gif': return 'image/gif';
    default: return 'video/mp4';
  }
}
