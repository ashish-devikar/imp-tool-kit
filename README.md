# ImpToolKit — All-in-One Local Browser Tools Platform

A fast, responsive, privacy-first online tools platform featuring **134 working browser-based tools** across Image, Video (including **Online Video Downloader**, **Video to MP4 Converter**, **Kino Studio – Cinematic Video Creator**, **Advanced Cinematic Video Creator**, **Reference Video Style Matcher**, and **Pro Multi-Track Video Editor**), GIF, PDF, Documents & Code, and Developer Utilities.

**Zero API keys. Zero external processing servers. Zero cloud uploads.** Everything runs directly inside the user's browser using HTML5 Canvas, Web Workers, WebAssembly (locally hosted FFmpeg.wasm), Web Crypto, PDF.js, `@cantoo/pdf-lib`, `gifenc`, `gifuct-js`, `UPNG.js`, SheetJS, `docx`, `mammoth`, `Terser`, `marked`, `Turndown`, `qrcode`, `jsQR`, `JsBarcode`, and `@zxing/browser`.

## Features

- **134 Functional Tools** organized into 6 categories:
  - **Image Tools (30):** Compressor, Bulk Compressor, JPG/PNG/WebP/AVIF Compressors, SVG Optimizer, Resizer, Bulk Resizer, Cropper, Rotator, Flipper, Format Converter, Image to JPG/PNG/WebP/AVIF, Quality Enhancer (Web Worker DSP), Upscaler 2×/4× (Lanczos-3 Worker), Background Remover (local Magic Wand / Chroma-Key), Metadata Viewer & Lossless Remover, Color Picker + K-Means Palette, Image↔Base64, Watermark Tool, Blur/Privacy Redaction, Brightness/Contrast Adjuster, 15+ Filters & Effects, Collage Maker.
  - **Video Tools (22):**
    - **Online Video Downloader** (`/tools/online-video-downloader`) — Detects YouTube, Instagram, Facebook, X/Twitter, TikTok, Vimeo, direct CORS video URLs (`.mp4`/`.webm`/`.mov`), and unencrypted HLS (`.m3u8`) manifests. Shows **only real available qualities** (never fakes resolutions or bypasses DRM/logins/cookies), streams downloads with live byte progress & cancel, and includes a lossless **Audio + Video Stream Merger** (`FFmpeg.wasm`).
    - **Video to MP4 Converter** (`/tools/video-to-mp4-converter`) — Upload `WebM`, `MOV`, `MKV`, `AVI`, `FLV`, `WMV`, `M4V`, `MPEG`, `3GP`, `MP4` (or a direct CORS URL) and transcode locally to universal **H.264/AAC MP4** with resolution (`Original`–`4K`), CRF / custom video bitrate, audio bitrate (`64`–`320 kbps` or mute), FPS (`24`/`25`/`30`/`60`), fast lossless remux option, live logs, progress bar & preview.
    - **Kino Studio – Cinematic Video Creator** (`/tools/kino-studio`) — Full 4-pane browser NLE inspired by pro showreel workflows: Media Pool + Smart Cuts, 5 Director Styles, 6 LUT Color Looks, 16 Cinematic Templates, Intro/Outro Title Slates (3 animated styles + backdrop images), Brand Logo watermark corners, Select (`V`) & Razor Cutter (`C`) tools, Sequence Color Tune popover (`Exposure`/`Brightness`/`Contrast`), 3-tab Inspector (`Clip`, `Project`, `Intro/Out`), multi-track timeline (`V1`, `T1`, `FX`, `A1` waveform & beat markers), IndexedDB Vault + `.itkproj`, and **Export Master Modal** supporting **MP4 (H.264), WebM VP9, instant 16-bit PCM WAV audio, PNG/JPG posters, CMX 3600 EDL, and FCP XML** (`720p`/`1080p`/`1440p`/`4K*`, `30`/`60` FPS).
    - **Cinematic Video Creator** (`/tools/cinematic-video-creator`) — 16 distinct Instagram-trending templates, 3D parallax zoom, Ken Burns, film grain, light leaks, bokeh/confetti/neon particles, beat-synced transitions, editable animated titles, multi-track timeline, IndexedDB Save/Open, Undo/Redo, and 720p/1080p/4K WebM & MP4 export.
    - **Reference Video Style Matcher** (`/tools/reference-video-creator`) — Upload a reference video (or direct CORS `.mp4`/`.webm` link) to analyze aspect ratio, scene cuts, transitions, motion, color palette, warmth, vignette, text placement & BPM, then apply that editing style to your own photos in the editable timeline.
    - **Pro Multi-Track Video Editor** (`/tools/video-editor`) — Mix videos + photos + multi-track audio waveforms, split at playhead, reorder, trim, speed (0.25×–4×), reverse (FFmpeg), crop/rotate/flip, color grading, chroma-key background replace, stickers/frames/watermarks/PiP, frame PNG extraction, and best-effort `deshake` stabilization.
    - Plus Video Compressor, Bulk Compressor, Format Converter, MP4↔WebM, Resizer, Trimmer, Cropper, Video→GIF (two-pass palette), Video→MP3, Instant Thumbnail Extractor, Metadata Viewer, Rotator, Lossless Muter, Speed Controller (chained `atempo`), Frame Extractor (ZIP).
  - **GIF Tools (11):** Compressor, Resizer, Cropper, GIF→MP4, MP4→GIF, GIF→WebP, Frame Extractor (ZIP), Speed/Reverse/Boomerang, Optimizer, Splitter (ZIP), GIF Maker.
  - **PDF Tools (22):** Compressor, Merge, Split, Extract Pages, Delete Pages, Rearrange Pages, Rotate, PDF→JPG/PNG, JPG/PNG→PDF, PDF→Word (DOCX), Word→PDF, PDF→Excel (XLSX), Metadata Viewer & Editor, Watermark, Page Numbers, Protect PDF (real encryption via `@cantoo/pdf-lib`), Unlock PDF (with authorization + known password), Page Organizer, Best-Effort Repair.
  - **Document & File Conversion Tools (22):** DOCX↔PDF, DOCX→TXT, TXT→PDF, CSV↔XLSX, JSON/XML/HTML/CSS/JS Formatters, Validators & Minifiers (`Terser`), Markdown↔HTML, File Extension Checker, MIME Type Checker, File Metadata Viewer (hex dump + SHA-256), Universal File Converter.
  - **Developer & Utility Tools (27):** QR Generator & Scanner (image + webcam), Barcode Generator & Reader, UUID v4/v7 Generator, CSPRNG Password Generator, Text Case Converter, Word & Character Counters, Lorem Ipsum Generator, URL/Base64/HTML Entity Codecs, Color Converter / HEX↔RGB / WCAG Contrast, CSS Gradient / Box Shadow / Border Radius Generators, Image to Data URI, Timestamp Converter, Unit Converter, Aspect Ratio Calculator, File Hash & SHA-256 Generators, Regex Tester, Diff Checker.
- **Universal Batch Studio (`/batch`)** with per-file progress, retry failed items, total storage saved, and one-click ZIP export.
- **Installable Offline PWA** powered by `vite-plugin-pwa` (Workbox).
- **SEO Pre-rendered Static Pages** generated post-build for every tool route (`dist/tools/<slug>/index.html`, `sitemap.xml`, `robots.txt`).
- **Dark & Light Themes** with persistent preferences, pinned favorites, and recently used tools.
- **Self-Hosted Fonts** (`@fontsource/inter`, `@fontsource/jetbrains-mono`) and locally copied WASM/worker vendor files — zero external CDN dependency.

## Development

```bash
npm install
npm run dev
```

`npm run dev` automatically runs `scripts/copy-vendor-assets.mjs` to copy `ffmpeg-core.js`, `ffmpeg-core.wasm`, and `pdf.worker.min.mjs` from `node_modules` into `public/vendor/` (ignored by git).

## Testing

```bash
npm test
```

## Production Build

```bash
npm run build
npm run preview
```

## Deployment (Vercel)

Configured via `vercel.json` with zero backend routes or API dependencies:
1. Push this repository to GitHub (`main` branch).
2. Import `ashish-devikar/imp-tool-kit` in Vercel.
3. Framework preset: **Vite** · Build command: `npm run build` · Output directory: `dist`.

## Honest Browser Limitations

Because all processing occurs locally without remote cloud AI services:
- **Background Removal:** Deterministic flood-fill / perceptual chroma-key (excellent on solid/studio/logo backgrounds, not cloud hair-segmentation).
- **Upscaler & Quality Enhancer:** Lanczos-3 interpolation + bilateral/unsharp DSP in Web Workers (no generative hallucination).
- **PDF→Word / PDF→Excel:** Extracts selectable text & coordinate-clustered tables (no OCR for scanned image PDFs).
- **PDF Repair:** Best-effort structural rebuild with PDF.js page-rescue fallback.
- **FFmpeg.wasm:** Single-threaded WASM runs inside browser memory (recommended for clips under ~150 MB).
- **AVIF Export:** Depends on native browser Canvas encoder support (automatically falls back to WebP with an explicit warning if unsupported).
