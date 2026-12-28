import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[vendor] Missing source file: ${src}`);
    return false;
  }
  ensureDir(path.dirname(dest));
  if (fs.existsSync(dest)) {
    const sStat = fs.statSync(src);
    const dStat = fs.statSync(dest);
    if (sStat.size === dStat.size) return true;
  }
  fs.copyFileSync(src, dest);
  console.log(`[vendor] Copied ${path.relative(root, dest)}`);
  return true;
}

// 1. Copy FFmpeg.wasm single-threaded core locally (zero external CDN dependency)
const ffmpegCandidates = [
  path.join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm'),
  path.join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'umd'),
];
const ffmpegSrc = ffmpegCandidates.find((d) => fs.existsSync(path.join(d, 'ffmpeg-core.wasm')));
if (ffmpegSrc) {
  const ffmpegDest = path.join(root, 'public', 'vendor', 'ffmpeg');
  copyFile(path.join(ffmpegSrc, 'ffmpeg-core.js'), path.join(ffmpegDest, 'ffmpeg-core.js'));
  copyFile(path.join(ffmpegSrc, 'ffmpeg-core.wasm'), path.join(ffmpegDest, 'ffmpeg-core.wasm'));
} else {
  console.warn('[vendor] @ffmpeg/core dist files not found yet.');
}

// 2. Copy PDF.js worker locally
const pdfjsWorker = path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
const pdfjsDest = path.join(root, 'public', 'vendor', 'pdfjs', 'pdf.worker.min.mjs');
if (!copyFile(pdfjsWorker, pdfjsDest)) {
  const alt = path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.mjs');
  copyFile(alt, pdfjsDest);
}

// 3. Copy PDF.js standard fonts / cmaps if present (optional, keeps rendering crisp)
const cmapsSrc = path.join(root, 'node_modules', 'pdfjs-dist', 'cmaps');
if (fs.existsSync(cmapsSrc)) {
  const cmapsDest = path.join(root, 'public', 'vendor', 'pdfjs', 'cmaps');
  if (!fs.existsSync(cmapsDest)) {
    fs.cpSync(cmapsSrc, cmapsDest, { recursive: true });
    console.log('[vendor] Copied public/vendor/pdfjs/cmaps');
  }
}
