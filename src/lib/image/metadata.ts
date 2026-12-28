import exifr from 'exifr';

export interface ImageMetadataReport {
  width?: number;
  height?: number;
  fileSize: number;
  mimeType: string;
  entries: Array<{ group: string; key: string; value: string }>;
  hasGps: boolean;
  hasExif: boolean;
}

function formatMetaValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  if (ArrayBuffer.isView(val)) return `[Binary ${(val as Uint8Array).byteLength} bytes]`;
  if (Array.isArray(val)) return val.slice(0, 12).map(String).join(', ');
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val).slice(0, 200);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

export async function readImageMetadata(file: File): Promise<ImageMetadataReport> {
  const entries: ImageMetadataReport['entries'] = [];
  let hasGps = false;
  let hasExif = false;
  let width: number | undefined;
  let height: number | undefined;

  try {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = url;
      });
      if (img.naturalWidth) {
        width = img.naturalWidth;
        height = img.naturalHeight;
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    // ignore decode issues
  }

  try {
    const parsed = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
      jfif: true,
      ihdr: true,
      mergeOutput: false,
    });

    if (parsed && typeof parsed === 'object') {
      for (const [group, data] of Object.entries(parsed)) {
        if (!data || typeof data !== 'object') continue;
        if (group.toLowerCase() === 'gps') hasGps = true;
        if (['ifd0', 'exif', 'tiff', 'iptc', 'xmp'].includes(group.toLowerCase())) hasExif = true;

        for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
          const formatted = formatMetaValue(value);
          if (formatted) {
            entries.push({ group: group.toUpperCase(), key, value: formatted });
          }
        }
      }
    }
  } catch {
    // File may contain no EXIF/metadata
  }

  return {
    width,
    height,
    fileSize: file.size,
    mimeType: file.type || 'unknown',
    entries,
    hasGps,
    hasExif,
  };
}

/**
 * Losslessly strips EXIF/IPTC/XMP/COM segments from JPEG files without re-encoding pixels.
 * Keeps APP0 (JFIF) and APP14 (Adobe color transform) only when needed.
 */
export function stripJpegMetadataLossless(buffer: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('Not a valid JPEG buffer.');
  }

  const chunks: Uint8Array[] = [bytes.slice(0, 2)]; // SOI
  let pos = 2;

  while (pos < bytes.length - 1) {
    if (bytes[pos] !== 0xff) {
      chunks.push(bytes.slice(pos));
      break;
    }
    const marker = bytes[pos + 1];

    // Start of Scan -> copy remainder verbatim (image pixel stream)
    if (marker === 0xda) {
      chunks.push(bytes.slice(pos));
      break;
    }
    // End of Image
    if (marker === 0xd9) {
      chunks.push(bytes.slice(pos, pos + 2));
      break;
    }
    // Restart markers / fill bytes
    if (marker === 0xff) {
      pos++;
      continue;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      chunks.push(bytes.slice(pos, pos + 2));
      pos += 2;
      continue;
    }

    if (pos + 4 > bytes.length) break;
    const len = (bytes[pos + 2] << 8) | bytes[pos + 3];
    const segEnd = pos + 2 + len;

    // Strip APP1..APP13, APP15 (EXIF/XMP/ICC-optional/IPTC) and COM (0xFE)
    const isStripMarker =
      (marker >= 0xe1 && marker <= 0xed) || marker === 0xef || marker === 0xfe;

    if (!isStripMarker) {
      chunks.push(bytes.slice(pos, Math.min(bytes.length, segEnd)));
    }
    pos = segEnd;
  }

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

export async function removeImageMetadata(file: File): Promise<{
  blob: Blob;
  method: 'lossless-jpeg' | 'canvas-reencode';
  removedBytes: number;
}> {
  if (file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name)) {
    try {
      const buf = await file.arrayBuffer();
      const cleaned = stripJpegMetadataLossless(buf);
      const blob = new Blob([cleaned.buffer.slice(cleaned.byteOffset, cleaned.byteOffset + cleaned.byteLength) as ArrayBuffer], { type: 'image/jpeg' });
      return {
        blob,
        method: 'lossless-jpeg',
        removedBytes: Math.max(0, file.size - blob.size),
      };
    } catch {
      // fall through to canvas re-encode
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Could not decode image to strip metadata.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const mime = file.type === 'image/webp' ? 'image/webp' : file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Re-encoding failed'))), mime, 0.94)
    );
    return {
      blob,
      method: 'canvas-reencode',
      removedBytes: Math.max(0, file.size - blob.size),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
