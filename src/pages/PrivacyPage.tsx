import { ShieldCheck, Cpu, HardDrive, AlertTriangle } from 'lucide-react';
import { useSeo } from '@/hooks/useSeo';

export function PrivacyPage() {
  useSeo({
    title: 'Privacy & Local Architecture | ImpToolKit',
    description: 'How ImpToolKit processes every file 100% locally in your browser with zero uploads, zero API keys, and transparent technical limits.',
    canonicalPath: '/privacy',
  });

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-500 px-3 py-1 text-xs font-medium mb-3">
          <ShieldCheck className="h-3.5 w-3.5" /> Verified Client-Side Architecture
        </span>
        <h1 className="text-3xl font-bold tracking-tight">Privacy, Security &amp; Honest Capabilities</h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          ImpToolKit is engineered so your files never leave your device. There are no backend upload endpoints, no API keys, no analytics trackers reading file contents, and no third-party cloud converters.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="panel-card p-5 space-y-2">
          <Cpu className="h-5 w-5 text-indigo-400" />
          <h2 className="font-semibold">Local Processing Engines</h2>
          <ul className="text-xs space-y-1.5 list-disc pl-4" style={{ color: 'var(--text-muted)' }}>
            <li>Images: HTML5 Canvas, UPNG.js, Web Workers, exifr</li>
            <li>Video: Locally hosted FFmpeg.wasm &amp; native HTML5 video</li>
            <li>GIF: gifuct-js decoder + gifenc encoder</li>
            <li>PDF: @cantoo/pdf-lib (with real encryption) &amp; PDF.js</li>
            <li>Docs &amp; Code: SheetJS, mammoth, docx, Terser, marked, Turndown</li>
            <li>Security &amp; Codes: Web Crypto API, SparkMD5, qrcode, jsQR, ZXing</li>
          </ul>
        </div>
        <div className="panel-card p-5 space-y-2">
          <HardDrive className="h-5 w-5 text-cyan-400" />
          <h2 className="font-semibold">Local Storage Policy</h2>
          <ul className="text-xs space-y-1.5 list-disc pl-4" style={{ color: 'var(--text-muted)' }}>
            <li>Theme, favorites, and recent tools stay in localStorage.</li>
            <li>Optional tool presets can be stored in browser IndexedDB.</li>
            <li>Uploaded files live strictly in volatile RAM and object URLs are revoked when cleared.</li>
            <li>No user file is ever stored permanently without your download click.</li>
          </ul>
        </div>
      </div>

      <div className="panel-card p-5 border-amber-500/30 bg-amber-500/[0.06] space-y-2">
        <h2 className="flex items-center gap-2 font-semibold text-amber-500">
          <AlertTriangle className="h-4 w-4" /> Honest Limitations Disclosure
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Because ImpToolKit avoids remote cloud AI servers, a few features have natural browser boundaries:
          Background Removal uses deterministic flood-fill/chroma-key rather than cloud hair-segmentation models;
          Upscaling/Enhancement uses Lanczos-3 resampling + bilateral/unsharp DSP rather than generative AI;
          PDF to Word/Excel extracts selectable text without OCR for scanned images;
          PDF Repair performs best-effort structural rebuild or PDF.js page rescue;
          and FFmpeg.wasm runs single-threaded inside browser memory (best for clips under ~150 MB).
        </p>
      </div>
    </div>
  );
}
