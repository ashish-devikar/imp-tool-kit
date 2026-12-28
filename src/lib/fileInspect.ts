import { splitFilename } from './format';

export interface SignatureMatch {
  mime: string;
  extensions: string[];
  label: string;
  category: 'image' | 'video' | 'audio' | 'document' | 'archive' | 'executable' | 'text' | 'unknown';
  offset?: number;
}

interface MagicRule {
  bytes: number[];
  mask?: number[];
  offset?: number;
  mime: string;
  extensions: string[];
  label: string;
  category: SignatureMatch['category'];
}

const MAGIC_RULES: MagicRule[] = [
  // Images
  { bytes: [0xff, 0xd8, 0xff], mime: 'image/jpeg', extensions: ['jpg', 'jpeg', 'jfif'], label: 'JPEG Image', category: 'image' },
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], mime: 'image/png', extensions: ['png'], label: 'PNG Image', category: 'image' },
  { bytes: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61], mime: 'image/gif', extensions: ['gif'], label: 'GIF87a Animation', category: 'image' },
  { bytes: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], mime: 'image/gif', extensions: ['gif'], label: 'GIF89a Animation', category: 'image' },
  { bytes: [0x42, 0x4d], mime: 'image/bmp', extensions: ['bmp'], label: 'BMP Bitmap', category: 'image' },
  { bytes: [0x00, 0x00, 0x01, 0x00], mime: 'image/x-icon', extensions: ['ico'], label: 'Windows Icon (ICO)', category: 'image' },
  { bytes: [0x49, 0x49, 0x2a, 0x00], mime: 'image/tiff', extensions: ['tif', 'tiff'], label: 'TIFF Image (LE)', category: 'image' },
  { bytes: [0x4d, 0x4d, 0x00, 0x2a], mime: 'image/tiff', extensions: ['tif', 'tiff'], label: 'TIFF Image (BE)', category: 'image' },
  // Documents & Archives
  { bytes: [0x25, 0x50, 0x44, 0x46, 0x2d], mime: 'application/pdf', extensions: ['pdf'], label: 'PDF Document', category: 'document' },
  { bytes: [0x50, 0x4b, 0x03, 0x04], mime: 'application/zip', extensions: ['zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'epub', 'jar', 'apk'], label: 'ZIP / Office Open XML Container', category: 'archive' },
  { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], mime: 'application/x-ole-storage', extensions: ['doc', 'xls', 'ppt', 'msg'], label: 'Legacy MS Office (OLE2)', category: 'document' },
  { bytes: [0x1f, 0x8b], mime: 'application/gzip', extensions: ['gz', 'tgz'], label: 'GZIP Archive', category: 'archive' },
  { bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07], mime: 'application/vnd.rar', extensions: ['rar'], label: 'RAR Archive', category: 'archive' },
  { bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], mime: 'application/x-7z-compressed', extensions: ['7z'], label: '7-Zip Archive', category: 'archive' },
  // Video / Audio
  { bytes: [0x1a, 0x45, 0xdf, 0xa3], mime: 'video/webm', extensions: ['webm', 'mkv', 'mka'], label: 'Matroska / WebM Video', category: 'video' },
  { bytes: [0x49, 0x44, 0x33], mime: 'audio/mpeg', extensions: ['mp3'], label: 'MP3 Audio (ID3)', category: 'audio' },
  { bytes: [0xff, 0xfb], mime: 'audio/mpeg', extensions: ['mp3'], label: 'MP3 Audio Frame', category: 'audio' },
  { bytes: [0x4f, 0x67, 0x67, 0x53], mime: 'audio/ogg', extensions: ['ogg', 'oga', 'ogv'], label: 'Ogg Container', category: 'audio' },
  { bytes: [0x66, 0x4c, 0x61, 0x43], mime: 'audio/flac', extensions: ['flac'], label: 'FLAC Lossless Audio', category: 'audio' },
  // Executables / WASM
  { bytes: [0x00, 0x61, 0x73, 0x6d], mime: 'application/wasm', extensions: ['wasm'], label: 'WebAssembly Binary', category: 'executable' },
  { bytes: [0x4d, 0x5a], mime: 'application/x-msdownload', extensions: ['exe', 'dll'], label: 'Windows PE Executable', category: 'executable' },
  { bytes: [0x7f, 0x45, 0x4c, 0x46], mime: 'application/x-elf', extensions: ['elf', 'so', 'bin'], label: 'ELF Binary', category: 'executable' },
  { bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66], mime: 'application/x-sqlite3', extensions: ['sqlite', 'db'], label: 'SQLite 3 Database', category: 'document' },
];

function matchBytes(buf: Uint8Array, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (buf[offset + i] !== bytes[i]) return false;
  }
  return true;
}

function readAscii(buf: Uint8Array, start: number, len: number): string {
  if (buf.length < start + len) return '';
  let out = '';
  for (let i = 0; i < len; i++) {
    const c = buf[start + i];
    out += c >= 32 && c < 127 ? String.fromCharCode(c) : '.';
  }
  return out;
}

export function detectSignatureFromBytes(header: Uint8Array, filename = ''): SignatureMatch {
  const { ext } = splitFilename(filename);

  // RIFF container checks (WebP, WAV, AVI)
  if (readAscii(header, 0, 4) === 'RIFF') {
    const sub = readAscii(header, 8, 4);
    if (sub === 'WEBP') return { mime: 'image/webp', extensions: ['webp'], label: 'WebP Image', category: 'image' };
    if (sub === 'WAVE') return { mime: 'audio/wav', extensions: ['wav'], label: 'WAV Audio', category: 'audio' };
    if (sub === 'AVI ') return { mime: 'video/x-msvideo', extensions: ['avi'], label: 'AVI Video', category: 'video' };
  }

  // ISO BMFF (ftyp) checks (MP4, MOV, AVIF, HEIC, M4A)
  if (readAscii(header, 4, 4) === 'ftyp') {
    const brand = readAscii(header, 8, 4).toLowerCase();
    if (brand === 'avif' || brand === 'avis') {
      return { mime: 'image/avif', extensions: ['avif'], label: 'AVIF Image', category: 'image' };
    }
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) {
      return { mime: 'image/heic', extensions: ['heic', 'heif'], label: 'HEIF/HEIC Image', category: 'image' };
    }
    if (brand === 'qt  ') {
      return { mime: 'video/quicktime', extensions: ['mov'], label: 'QuickTime Movie (MOV)', category: 'video' };
    }
    if (brand.startsWith('m4a')) {
      return { mime: 'audio/mp4', extensions: ['m4a'], label: 'MPEG-4 Audio (M4A)', category: 'audio' };
    }
    return { mime: 'video/mp4', extensions: ['mp4', 'm4v', 'mov'], label: `MP4 / ISO Media (${brand.trim()})`, category: 'video' };
  }

  // Standard byte signatures
  for (const rule of MAGIC_RULES) {
    if (matchBytes(header, rule.bytes, rule.offset ?? 0)) {
      // Refine OOXML containers based on filename extension if valid ZIP
      if (rule.mime === 'application/zip') {
        if (ext === 'docx') return { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extensions: ['docx'], label: 'Word Document (DOCX)', category: 'document' };
        if (ext === 'xlsx') return { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extensions: ['xlsx'], label: 'Excel Workbook (XLSX)', category: 'document' };
        if (ext === 'pptx') return { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', extensions: ['pptx'], label: 'PowerPoint (PPTX)', category: 'document' };
      }
      return {
        mime: rule.mime,
        extensions: rule.extensions,
        label: rule.label,
        category: rule.category,
      };
    }
  }

  // Text / SVG / XML / JSON / HTML heuristics
  const textSample = readAscii(header, 0, Math.min(header.length, 256)).trimStart().toLowerCase();
  if (textSample.includes('<svg') || (textSample.startsWith('<?xml') && textSample.includes('svg'))) {
    return { mime: 'image/svg+xml', extensions: ['svg'], label: 'SVG Vector Graphic', category: 'image' };
  }
  if (textSample.startsWith('<!doctype html') || textSample.startsWith('<html')) {
    return { mime: 'text/html', extensions: ['html', 'htm'], label: 'HTML Document', category: 'text' };
  }
  if (textSample.startsWith('<?xml')) {
    return { mime: 'application/xml', extensions: ['xml'], label: 'XML Document', category: 'text' };
  }
  if (textSample.startsWith('{') || textSample.startsWith('[')) {
    return { mime: 'application/json', extensions: ['json'], label: 'JSON Data (probable)', category: 'text' };
  }

  // Check if mostly printable UTF-8 ASCII
  let printable = 0;
  const checkLen = Math.min(header.length, 256);
  for (let i = 0; i < checkLen; i++) {
    const b = header[i];
    if ((b >= 32 && b < 127) || b === 9 || b === 10 || b === 13) printable++;
  }
  if (checkLen > 0 && printable / checkLen > 0.92) {
    if (ext === 'csv') return { mime: 'text/csv', extensions: ['csv'], label: 'CSV Text File', category: 'text' };
    if (ext === 'md' || ext === 'markdown') return { mime: 'text/markdown', extensions: ['md', 'markdown'], label: 'Markdown Document', category: 'text' };
    if (ext === 'css') return { mime: 'text/css', extensions: ['css'], label: 'CSS Stylesheet', category: 'text' };
    if (ext === 'js' || ext === 'mjs') return { mime: 'text/javascript', extensions: ['js', 'mjs'], label: 'JavaScript Source', category: 'text' };
    if (ext === 'ts' || ext === 'tsx') return { mime: 'text/typescript', extensions: ['ts', 'tsx'], label: 'TypeScript Source', category: 'text' };
    return { mime: 'text/plain', extensions: ['txt', 'log', 'ini', 'csv', 'md', 'json', 'xml', 'js', 'css', 'html'], label: 'Plain Text File', category: 'text' };
  }

  return { mime: 'application/octet-stream', extensions: [], label: 'Unknown Binary Format', category: 'unknown' };
}

export async function inspectFile(file: File): Promise<{
  filename: string;
  extension: string;
  size: number;
  lastModified: number;
  browserMime: string;
  detected: SignatureMatch;
  extensionMatches: boolean | null;
  hexPreview: string;
  magicHex: string;
}> {
  const slice = file.slice(0, 512);
  const bytes = new Uint8Array(await slice.arrayBuffer());
  const { ext } = splitFilename(file.name);
  const detected = detectSignatureFromBytes(bytes, file.name);

  let extensionMatches: boolean | null = null;
  if (ext && detected.extensions.length > 0) {
    extensionMatches = detected.extensions.includes(ext);
  }

  const magicHex = Array.from(bytes.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  // Build readable 128-byte hex dump
  const dumpLines: string[] = [];
  const dumpLen = Math.min(bytes.length, 128);
  for (let offset = 0; offset < dumpLen; offset += 16) {
    const chunk = bytes.slice(offset, offset + 16);
    const hex = Array.from(chunk)
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join(' ')
      .padEnd(47, ' ');
    const ascii = Array.from(chunk)
      .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.'))
      .join('');
    dumpLines.push(`${offset.toString(16).padStart(4, '0').toUpperCase()}  ${hex}  ${ascii}`);
  }

  return {
    filename: file.name,
    extension: ext || '(none)',
    size: file.size,
    lastModified: file.lastModified,
    browserMime: file.type || '(empty)',
    detected,
    extensionMatches,
    hexPreview: dumpLines.join('\n'),
    magicHex,
  };
}
