export type DetectedPlatformId =
  | 'direct'
  | 'hls'
  | 'youtube'
  | 'instagram'
  | 'facebook'
  | 'twitter'
  | 'tiktok'
  | 'vimeo'
  | 'unsupported';

export interface PlatformDetection {
  valid: boolean;
  platform: DetectedPlatformId;
  label: string;
  canDirectFetch: boolean;
  reason?: string;
  normalizedUrl: string;
}

export interface RealQualityOption {
  id: string;
  label: string;        // e.g. "1080p Full HD", "720p HD", "Original (Source)"
  height?: number;
  width?: number;
  bandwidthKbps?: number;
  estimatedBytes?: number;
  url: string;
  format: string;       // mp4, webm, hls, mov, etc.
  kind: 'direct' | 'hls-variant';
}

export interface VideoUrlInfo {
  url: string;
  title: string;
  platform: PlatformDetection;
  mimeType: string;
  format: string;
  width?: number;
  height?: number;
  durationSec?: number;
  sizeBytes?: number;
  thumbnailDataUrl?: string;
  qualities: RealQualityOption[];
  corsReadable: boolean;
  note?: string;
}

export function formatQualityLabel(height?: number, width?: number): string {
  if (!height || height <= 0) return 'Original Quality';
  if (height >= 2000) return `2160p 4K${width ? ` (${width}×${height})` : ''}`;
  if (height >= 1350) return `1440p 2K${width ? ` (${width}×${height})` : ''}`;
  if (height >= 980) return `1080p Full HD${width ? ` (${width}×${height})` : ''}`;
  if (height >= 660) return `720p HD${width ? ` (${width}×${height})` : ''}`;
  if (height >= 440) return `480p${width ? ` (${width}×${height})` : ''}`;
  if (height >= 320) return `360p${width ? ` (${width}×${height})` : ''}`;
  if (height >= 210) return `240p${width ? ` (${width}×${height})` : ''}`;
  return `144p${width ? ` (${width}×${height})` : ''}`;
}

export function detectVideoPlatform(rawUrl: string): PlatformDetection {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, platform: 'unsupported', label: 'Empty URL', canDirectFetch: false, reason: 'Paste a valid video URL starting with https:// or http://.', normalizedUrl: '' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, platform: 'unsupported', label: 'Invalid URL', canDirectFetch: false, reason: 'Please enter a valid complete URL (including https://).', normalizedUrl: '' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, platform: 'unsupported', label: 'Unsupported Scheme', canDirectFetch: false, reason: 'Only http:// and https:// video links are supported.', normalizedUrl: '' };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  const restrictionMsg = (name: string) =>
    `${name} restricts direct browser downloading via CORS, platform terms, and access/DRM protections. ImpToolKit never bypasses platform restrictions or collects passwords/cookies. To download content you own or have permission to save, use ${name}'s official download option, then drop the file into our Video to MP4 Converter.`;

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    return { valid: true, platform: 'youtube', label: 'YouTube', canDirectFetch: false, reason: restrictionMsg('YouTube'), normalizedUrl: parsed.href };
  }
  if (host.includes('instagram.com')) {
    return { valid: true, platform: 'instagram', label: 'Instagram', canDirectFetch: false, reason: restrictionMsg('Instagram'), normalizedUrl: parsed.href };
  }
  if (host.includes('facebook.com') || host.includes('fb.watch') || host.includes('fb.com')) {
    return { valid: true, platform: 'facebook', label: 'Facebook', canDirectFetch: false, reason: restrictionMsg('Facebook'), normalizedUrl: parsed.href };
  }
  if (host.includes('twitter.com') || host.includes('x.com') || host.includes('t.co')) {
    return { valid: true, platform: 'twitter', label: 'X (Twitter)', canDirectFetch: false, reason: restrictionMsg('X (Twitter)'), normalizedUrl: parsed.href };
  }
  if (host.includes('tiktok.com')) {
    return { valid: true, platform: 'tiktok', label: 'TikTok', canDirectFetch: false, reason: restrictionMsg('TikTok'), normalizedUrl: parsed.href };
  }
  if (host.includes('vimeo.com')) {
    return { valid: true, platform: 'vimeo', label: 'Vimeo', canDirectFetch: false, reason: restrictionMsg('Vimeo'), normalizedUrl: parsed.href };
  }

  if (path.endsWith('.m3u8')) {
    return { valid: true, platform: 'hls', label: 'Direct HLS Playlist (.m3u8)', canDirectFetch: true, normalizedUrl: parsed.href };
  }
  if (/\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi|3gp)(\?|$)/i.test(parsed.pathname + parsed.search)) {
    return { valid: true, platform: 'direct', label: 'Direct Video File', canDirectFetch: true, normalizedUrl: parsed.href };
  }

  return {
    valid: true,
    platform: 'direct',
    label: 'Generic Video URL',
    canDirectFetch: true,
    note: undefined,
    reason: undefined,
    normalizedUrl: parsed.href,
  } as PlatformDetection;
}

export function extractFilenameFromUrl(rawUrl: string, fallbackExt = 'mp4'): string {
  try {
    const parsed = new URL(rawUrl);
    const seg = decodeURIComponent(parsed.pathname.split('/').pop() || '');
    const clean = seg.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
    if (clean && clean.includes('.')) return clean;
    if (clean) return `${clean}.${fallbackExt}`;
  } catch {
    // ignore
  }
  return `video.${fallbackExt}`;
}

export interface ParsedHlsPlaylist {
  isMaster: boolean;
  isEncrypted: boolean;
  variants: RealQualityOption[];
  segmentUrls: string[];
  totalDurationSec: number;
}

/** Parse real HLS (.m3u8) master or media playlist — detects DRM (#EXT-X-KEY) and refuses encrypted streams */
export function parseHlsPlaylist(manifestText: string, baseUrl: string): ParsedHlsPlaylist {
  const lines = manifestText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const isEncrypted = lines.some((l) => l.startsWith('#EXT-X-KEY:') && !l.includes('METHOD=NONE'));
  const isMaster = lines.some((l) => l.startsWith('#EXT-X-STREAM-INF:'));

  const resolveUrl = (ref: string) => {
    try {
      return new URL(ref, baseUrl).href;
    } catch {
      return ref;
    }
  };

  if (isMaster) {
    const variants: RealQualityOption[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.startsWith('#EXT-X-STREAM-INF:')) continue;
      const next = lines[i + 1];
      if (!next || next.startsWith('#')) continue;
      const bwMatch = line.match(/BANDWIDTH=(\d+)/);
      const resMatch = line.match(/RESOLUTION=(\d+)x(\d+)/);
      const width = resMatch ? parseInt(resMatch[1], 10) : undefined;
      const height = resMatch ? parseInt(resMatch[2], 10) : undefined;
      const bandwidthKbps = bwMatch ? Math.round(parseInt(bwMatch[1], 10) / 1000) : undefined;
      variants.push({
        id: `hls_${variants.length}_${height || bandwidthKbps || i}`,
        label: height ? formatQualityLabel(height, width) : bandwidthKbps ? `${bandwidthKbps} kbps` : `Stream ${variants.length + 1}`,
        width,
        height,
        bandwidthKbps,
        url: resolveUrl(next),
        format: 'mp4',
        kind: 'hls-variant',
      });
    }
    variants.sort((a, b) => (b.height ?? b.bandwidthKbps ?? 0) - (a.height ?? a.bandwidthKbps ?? 0));
    return { isMaster: true, isEncrypted, variants, segmentUrls: [], totalDurationSec: 0 };
  }

  // Media playlist
  const segmentUrls: string[] = [];
  let totalDurationSec = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#EXTINF:')) {
      const dur = parseFloat(line.replace('#EXTINF:', '').split(',')[0]);
      if (Number.isFinite(dur)) totalDurationSec += dur;
    } else if (!line.startsWith('#')) {
      segmentUrls.push(resolveUrl(line));
    }
  }
  return { isMaster: false, isEncrypted, variants: [], segmentUrls, totalDurationSec };
}

/** Probe a direct CORS-accessible video URL or unencrypted HLS playlist */
export async function probeVideoUrl(rawUrl: string): Promise<VideoUrlInfo> {
  const detection = detectVideoPlatform(rawUrl);
  if (!detection.valid) throw new Error(detection.reason || 'Invalid URL.');
  if (!detection.canDirectFetch) {
    throw new Error(detection.reason || 'Platform restricts direct browser downloading.');
  }

  const title = extractFilenameFromUrl(detection.normalizedUrl).replace(/\.[^.]+$/, '') || 'video';

  // Handle HLS (.m3u8) manifest
  if (detection.platform === 'hls') {
    const res = await fetch(detection.normalizedUrl);
    if (!res.ok) throw new Error(`Server returned HTTP ${res.status} loading HLS playlist.`);
    const text = await res.text();
    const parsed = parseHlsPlaylist(text, detection.normalizedUrl);
    if (parsed.isEncrypted) {
      throw new Error('This HLS stream is encrypted/DRM-protected (#EXT-X-KEY). ImpToolKit cannot bypass DRM or encryption.');
    }
    if (parsed.isMaster && parsed.variants.length > 0) {
      return {
        url: detection.normalizedUrl,
        title,
        platform: detection,
        mimeType: 'application/vnd.apple.mpegurl',
        format: 'hls',
        qualities: parsed.variants,
        corsReadable: true,
        note: `Found ${parsed.variants.length} real unencrypted stream quality variant(s) in this HLS manifest.`,
      };
    }
    return {
      url: detection.normalizedUrl,
      title,
      platform: detection,
      mimeType: 'application/vnd.apple.mpegurl',
      format: 'hls',
      durationSec: parsed.totalDurationSec,
      qualities: [{
        id: 'hls_source',
        label: 'Source Stream (HLS → MP4)',
        url: detection.normalizedUrl,
        format: 'mp4',
        kind: 'hls-variant',
      }],
      corsReadable: true,
      note: `${parsed.segmentUrls.length} unencrypted segment(s) ready to fetch and remux to MP4 locally.`,
    };
  }

  // Probe HTTP headers (best-effort CORS HEAD check)
  let mimeType = '';
  let sizeBytes: number | undefined;
  let corsReadable = false;
  try {
    const head = await fetch(detection.normalizedUrl, { method: 'HEAD' });
    if (head.ok) {
      corsReadable = true;
      mimeType = head.headers.get('content-type')?.split(';')[0] || '';
      const len = head.headers.get('content-length');
      if (len && /^\d+$/.test(len)) sizeBytes = parseInt(len, 10);
    }
  } catch {
    corsReadable = false;
  }

  const extMatch = detection.normalizedUrl.split('?')[0].match(/\.([a-z0-9]{2,5})$/i);
  const format = extMatch ? extMatch[1].toLowerCase() : mimeType.split('/')[1] || 'mp4';

  // Probe resolution, duration & poster thumbnail via HTML5 <video>
  let width: number | undefined;
  let height: number | undefined;
  let durationSec: number | undefined;
  let thumbnailDataUrl: string | undefined;

  try {
    const meta = await new Promise<{ w: number; h: number; dur: number; thumb?: string }>((resolve, reject) => {
      const v = document.createElement('video');
      v.crossOrigin = 'anonymous';
      v.muted = true;
      v.preload = 'metadata';
      const timer = setTimeout(() => reject(new Error('Metadata timeout')), 9000);
      v.onloadedmetadata = () => {
        const w = v.videoWidth;
        const h = v.videoHeight;
        const dur = Number.isFinite(v.duration) ? v.duration : 0;
        if (dur > 0.2) {
          v.currentTime = Math.min(1, dur * 0.15);
          v.onseeked = () => {
            clearTimeout(timer);
            let thumb: string | undefined;
            try {
              const c = document.createElement('canvas');
              c.width = Math.min(480, w || 320);
              c.height = Math.round((c.width * (h || 180)) / Math.max(1, w || 320));
              c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
              thumb = c.toDataURL('image/jpeg', 0.8);
            } catch {
              // Tainted canvas if server omits CORS header
            }
            v.src = '';
            resolve({ w, h, dur, thumb });
          };
        } else {
          clearTimeout(timer);
          v.src = '';
          resolve({ w, h, dur });
        }
      };
      v.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Cannot load video metadata (CORS restricted or unsupported codec).'));
      };
      v.src = detection.normalizedUrl;
    });
    width = meta.w || undefined;
    height = meta.h || undefined;
    durationSec = meta.dur || undefined;
    thumbnailDataUrl = meta.thumb;
  } catch {
    if (!corsReadable) {
      throw new Error(
        'This URL blocked browser inspection via CORS or could not be decoded. Download the permitted file directly in your browser (or open the link in a new tab), then drop it into the Video to MP4 Converter.'
      );
    }
  }

  return {
    url: detection.normalizedUrl,
    title,
    platform: detection,
    mimeType: mimeType || `video/${format}`,
    format,
    width,
    height,
    durationSec,
    sizeBytes,
    thumbnailDataUrl,
    corsReadable,
    qualities: [
      {
        id: 'source',
        label: formatQualityLabel(height, width),
        width,
        height,
        estimatedBytes: sizeBytes,
        url: detection.normalizedUrl,
        format,
        kind: 'direct',
      },
    ],
    note: corsReadable
      ? 'Showing the real source quality available at this URL (no fake quality options).'
      : 'Server limits cross-origin byte inspection; direct browser link download may still work if permitted.',
  };
}

/** Stream a direct CORS-accessible URL with real byte progress & cancellation */
export async function downloadUrlWithProgress(
  url: string,
  onProgress: (pct: number, loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Download failed with HTTP ${res.status}.`);
  const total = Number(res.headers.get('content-length') || 0);
  const contentType = res.headers.get('content-type')?.split(';')[0] || 'video/mp4';

  if (!res.body) {
    const blob = await res.blob();
    onProgress(100, blob.size, blob.size);
    return blob;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : Math.min(95, Math.round(loaded / (512 * 1024)));
      onProgress(pct, loaded, total);
    }
  }
  onProgress(100, loaded, total || loaded);
  return new Blob(chunks as BlobPart[], { type: contentType });
}

export interface Mp4ConvertSettings {
  resolutionHeight: number; // 0 = original, 360, 480, 720, 1080, 1440, 2160
  crf: number;              // 18 (high) .. 32 (max compress), 0 = use custom bitrate
  videoBitrateKbps: number; // 0 = use CRF
  audioBitrateKbps: number; // 0 = mute, 64..320
  fps: number;              // 0 = original, 24, 25, 30, 60
  streamCopy: boolean;      // try fast lossless remux if already H.264/AAC
}

export function buildMp4ConvertArgs(inName: string, outName: string, s: Mp4ConvertSettings): string[] {
  if (s.streamCopy && s.resolutionHeight === 0 && s.fps === 0 && s.audioBitrateKbps !== 0) {
    return ['-i', inName, '-c', 'copy', '-movflags', '+faststart', '-y', outName];
  }
  const args: string[] = ['-i', inName];
  const filters: string[] = [];
  if (s.resolutionHeight > 0) {
    filters.push(`scale=-2:'min(${s.resolutionHeight},ih)'`);
  }
  if (s.fps > 0) {
    filters.push(`fps=${s.fps}`);
  }
  if (filters.length) {
    args.push('-vf', filters.join(','));
  }

  args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p');
  if (s.videoBitrateKbps > 0) {
    args.push('-b:v', `${s.videoBitrateKbps}k`);
  } else {
    args.push('-crf', String(Math.min(36, Math.max(16, s.crf))));
  }

  if (s.audioBitrateKbps <= 0) {
    args.push('-an');
  } else {
    args.push('-c:a', 'aac', '-b:a', `${s.audioBitrateKbps}k`);
  }
  args.push('-movflags', '+faststart', '-y', outName);
  return args;
}

export function buildAvMergeArgs(videoName: string, audioName: string, outName: string): string[] {
  return [
    '-i', videoName,
    '-i', audioName,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    '-y', outName,
  ];
}
