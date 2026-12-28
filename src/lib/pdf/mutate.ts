import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { openPdfJsDocument, renderPdfPageToCanvas } from './core';
import { hexToRgb } from '../image/colorExtract';

function toPdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function mergePdfs(files: File[], onProgress?: (pct: number) => void): Promise<Blob> {
  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const bytes = await files[i].arrayBuffer();
    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pages = await merged.copyPages(src, src.getPageIndices());
    for (const p of pages) merged.addPage(p);
    onProgress?.(Math.round(((i + 1) / files.length) * 100));
  }
  return toPdfBlob(await merged.save({ useObjectStreams: true }));
}

export async function extractPdfPages(file: File, pageNumbers1Based: number[]): Promise<Blob> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out = await PDFDocument.create();
  const valid = pageNumbers1Based
    .map((p) => p - 1)
    .filter((i) => i >= 0 && i < src.getPageCount());
  if (!valid.length) throw new Error('No valid pages selected.');
  const pages = await out.copyPages(src, valid);
  for (const p of pages) out.addPage(p);
  return toPdfBlob(await out.save({ useObjectStreams: true }));
}

export async function deletePdfPages(file: File, deleteNumbers1Based: number[]): Promise<Blob> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const delSet = new Set(deleteNumbers1Based);
  const keep: number[] = [];
  for (let p = 1; p <= src.getPageCount(); p++) {
    if (!delSet.has(p)) keep.push(p - 1);
  }
  if (!keep.length) throw new Error('Cannot delete all pages from a PDF.');
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, keep);
  for (const p of pages) out.addPage(p);
  return toPdfBlob(await out.save({ useObjectStreams: true }));
}

export interface OrganizerPageSpec {
  sourceIndex: number; // 0-based index, -1 for blank page
  rotation: number;    // extra rotation degrees (0, 90, 180, 270)
}

export async function organizePdfPages(file: File, specs: OrganizerPageSpec[]): Promise<Blob> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out = await PDFDocument.create();
  const refSize = src.getPageCount() > 0 ? src.getPage(0).getSize() : { width: 595, height: 842 };

  for (const spec of specs) {
    if (spec.sourceIndex < 0) {
      out.addPage([refSize.width, refSize.height]);
      continue;
    }
    const [copied] = await out.copyPages(src, [spec.sourceIndex]);
    const existingRot = copied.getRotation().angle;
    copied.setRotation(degrees((existingRot + spec.rotation) % 360));
    out.addPage(copied);
  }
  return toPdfBlob(await out.save({ useObjectStreams: true }));
}

export async function rotatePdf(file: File, angleDeg: number, pages1Based?: number[]): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const targetSet = pages1Based && pages1Based.length > 0 ? new Set(pages1Based) : null;
  doc.getPages().forEach((page, idx) => {
    if (!targetSet || targetSet.has(idx + 1)) {
      const cur = page.getRotation().angle;
      page.setRotation(degrees((cur + angleDeg + 360) % 360));
    }
  });
  return toPdfBlob(await doc.save({ useObjectStreams: true }));
}

export async function splitPdfByGroups(
  file: File,
  groups: number[][]
): Promise<Array<{ label: string; blob: Blob }>> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const results: Array<{ label: string; blob: Blob }> = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i].map((p) => p - 1).filter((idx) => idx >= 0 && idx < src.getPageCount());
    if (!g.length) continue;
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, g);
    for (const p of pages) out.addPage(p);
    const label = g.length === 1 ? `page-${g[0] + 1}` : `part-${i + 1}_p${g[0] + 1}-${g[g.length - 1] + 1}`;
    results.push({ label, blob: toPdfBlob(await out.save({ useObjectStreams: true })) });
  }
  return results;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  pageCount: number;
  pageSize: string;
}

export async function readPdfMetadata(file: File): Promise<PdfMetadataInfo> {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  const first = doc.getPageCount() > 0 ? doc.getPage(0).getSize() : null;
  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    creationDate: doc.getCreationDate()?.toISOString() ?? '',
    modificationDate: doc.getModificationDate()?.toISOString() ?? '',
    pageCount: doc.getPageCount(),
    pageSize: first ? `${Math.round(first.width)} × ${Math.round(first.height)} pt` : '—',
  };
}

export async function updatePdfMetadata(
  file: File,
  meta: Partial<Pick<PdfMetadataInfo, 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'>>
): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  if (meta.title !== undefined) doc.setTitle(meta.title);
  if (meta.author !== undefined) doc.setAuthor(meta.author);
  if (meta.subject !== undefined) doc.setSubject(meta.subject);
  if (meta.keywords !== undefined) {
    doc.setKeywords(meta.keywords.split(',').map((k) => k.trim()).filter(Boolean));
  }
  if (meta.creator !== undefined) doc.setCreator(meta.creator);
  if (meta.producer !== undefined) doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());
  return toPdfBlob(await doc.save({ useObjectStreams: true }));
}

export interface PdfWatermarkOpts {
  text: string;
  opacity: number;
  fontSize: number;
  color: string;
  rotation: number;
  pages1Based?: number[];
}

export async function addPdfWatermark(file: File, opts: PdfWatermarkOpts): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const c = hexToRgb(opts.color) ?? { r: 100, g: 100, b: 120 };
  const color = rgb(c.r / 255, c.g / 255, c.b / 255);
  const target = opts.pages1Based && opts.pages1Based.length > 0 ? new Set(opts.pages1Based) : null;

  doc.getPages().forEach((page, i) => {
    if (target && !target.has(i + 1)) return;
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(opts.text, opts.fontSize);
    page.drawText(opts.text, {
      x: width / 2 - (tw / 2) * Math.cos((opts.rotation * Math.PI) / 180),
      y: height / 2 - (tw / 2) * Math.sin((opts.rotation * Math.PI) / 180),
      size: opts.fontSize,
      font,
      color,
      opacity: Math.min(1, Math.max(0.05, opts.opacity)),
      rotate: degrees(opts.rotation),
    });
  });

  return toPdfBlob(await doc.save({ useObjectStreams: true }));
}

export interface PdfPageNumberOpts {
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
  format: 'number' | 'x-of-y' | 'page-x-of-y';
  startNumber: number;
  fontSize: number;
  margin: number;
  skipFirst: boolean;
  color: string;
}

export async function addPdfPageNumbers(file: File, opts: PdfPageNumberOpts): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const c = hexToRgb(opts.color) ?? { r: 60, g: 60, b: 70 };
  const color = rgb(c.r / 255, c.g / 255, c.b / 255);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    if (opts.skipFirst && idx === 0) return;
    const num = idx + opts.startNumber;
    const label =
      opts.format === 'x-of-y'
        ? `${num} / ${total + opts.startNumber - 1}`
        : opts.format === 'page-x-of-y'
        ? `Page ${num} of ${total + opts.startNumber - 1}`
        : `${num}`;

    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, opts.fontSize);
    const isTop = opts.position.startsWith('top');
    const isLeft = opts.position.endsWith('left');
    const isRight = opts.position.endsWith('right');
    const x = isLeft ? opts.margin : isRight ? width - opts.margin - tw : (width - tw) / 2;
    const y = isTop ? height - opts.margin - opts.fontSize : opts.margin;

    page.drawText(label, { x, y, size: opts.fontSize, font, color });
  });

  return toPdfBlob(await doc.save({ useObjectStreams: true }));
}

export async function protectPdfWithPassword(
  file: File,
  userPassword: string,
  ownerPassword?: string
): Promise<Blob> {
  if (!userPassword.trim()) throw new Error('Please enter a password.');
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const docAny = doc as unknown as { encrypt?: (opts: Record<string, unknown>) => void };
  if (typeof docAny.encrypt === 'function') {
    docAny.encrypt({
      userPassword,
      ownerPassword: ownerPassword || userPassword,
      permissions: {
        printing: 'highResolution',
        modifying: false,
        copying: false,
        annotating: false,
        fillingForms: true,
        contentAccessibility: true,
        documentAssembly: false,
      },
    });
    return toPdfBlob(await doc.save({ useObjectStreams: false }));
  }
  throw new Error('Encryption API unavailable in the loaded pdf-lib build.');
}

export async function unlockPdfWithPassword(
  file: File,
  password: string,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; method: 'structural' | 'rasterized' }> {
  const buf = await file.arrayBuffer();

  // Attempt 1: structural decrypt & re-save without encryption using @cantoo/pdf-lib
  try {
    const doc = await PDFDocument.load(buf, { password } as unknown as { ignoreEncryption?: boolean });
    const bytes = await doc.save({ useObjectStreams: true });
    onProgress?.(100);
    return { blob: toPdfBlob(bytes), method: 'structural' };
  } catch {
    // Fallback: decrypt via PDF.js using the user's known password and re-pack pages
  }

  const pdfJsDoc = await openPdfJsDocument(buf, password);
  const out = await PDFDocument.create();
  for (let p = 1; p <= pdfJsDoc.numPages; p++) {
    const canvas = await renderPdfPageToCanvas(pdfJsDoc, p, 2);
    const jpegBlob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Render failed'))), 'image/jpeg', 0.92)
    );
    const img = await out.embedJpg(await jpegBlob.arrayBuffer());
    const page = out.addPage([canvas.width / 2, canvas.height / 2]);
    page.drawImage(img, { x: 0, y: 0, width: canvas.width / 2, height: canvas.height / 2 });
    onProgress?.(Math.round((p / pdfJsDoc.numPages) * 100));
  }
  await pdfJsDoc.destroy();
  return { blob: toPdfBlob(await out.save({ useObjectStreams: true })), method: 'rasterized' };
}

export async function compressPdf(
  file: File,
  mode: 'structural' | 'balanced' | 'maximum',
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; note: string }> {
  const buf = await file.arrayBuffer();

  if (mode === 'structural') {
    onProgress?.(30);
    const doc = await PDFDocument.load(buf, { ignoreEncryption: false });
    const bytes = await doc.save({ useObjectStreams: true });
    onProgress?.(100);
    return {
      blob: toPdfBlob(bytes),
      note: 'Structural optimization preserved selectable text and vectors.',
    };
  }

  const scale = mode === 'maximum' ? 1.15 : 1.5;
  const quality = mode === 'maximum' ? 0.5 : 0.72;
  const pdfJsDoc = await openPdfJsDocument(buf);
  const out = await PDFDocument.create();

  for (let p = 1; p <= pdfJsDoc.numPages; p++) {
    const jsPage = await pdfJsDoc.getPage(p);
    const vp1 = jsPage.getViewport({ scale: 1 });
    const canvas = await renderPdfPageToCanvas(pdfJsDoc, p, scale);
    const jpeg = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Page compression failed'))), 'image/jpeg', quality)
    );
    const embedded = await out.embedJpg(await jpeg.arrayBuffer());
    const page = out.addPage([vp1.width, vp1.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: vp1.width, height: vp1.height });
    onProgress?.(Math.round((p / pdfJsDoc.numPages) * 100));
  }
  await pdfJsDoc.destroy();

  return {
    blob: toPdfBlob(await out.save({ useObjectStreams: true })),
    note: `Pages re-compressed at ${Math.round(scale * 72)} DPI / ${Math.round(quality * 100)}% JPEG quality (text is rasterized in this mode).`,
  };
}

export async function repairPdfBestEffort(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; report: string; recoveredPages: number }> {
  const buf = await file.arrayBuffer();
  onProgress?.(20);

  // Pass 1: tolerant @cantoo/pdf-lib parse and clean rewrite
  try {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true, throwOnInvalidObject: false } as Record<string, unknown>);
    const out = await PDFDocument.create();
    const indices = doc.getPageIndices();
    const copied = await out.copyPages(doc, indices);
    for (const p of copied) out.addPage(p);
    const bytes = await out.save({ useObjectStreams: true });
    onProgress?.(100);
    return {
      blob: toPdfBlob(bytes),
      recoveredPages: copied.length,
      report: `Rebuilt PDF cross-reference table and object streams cleanly (${copied.length} page(s) recovered structurally).`,
    };
  } catch (err1) {
    // Pass 2: rescue readable pages via PDF.js tolerant renderer
    try {
      const pdfJsDoc = await openPdfJsDocument(buf);
      const out = await PDFDocument.create();
      let recovered = 0;
      for (let p = 1; p <= pdfJsDoc.numPages; p++) {
        try {
          const jsPage = await pdfJsDoc.getPage(p);
          const vp1 = jsPage.getViewport({ scale: 1 });
          const canvas = await renderPdfPageToCanvas(pdfJsDoc, p, 1.8);
          const jpeg = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('Render error'))), 'image/jpeg', 0.9)
          );
          const img = await out.embedJpg(await jpeg.arrayBuffer());
          const page = out.addPage([vp1.width, vp1.height]);
          page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          recovered++;
        } catch {
          // Skip unrecoverable page
        }
        onProgress?.(20 + Math.round((p / pdfJsDoc.numPages) * 80));
      }
      await pdfJsDoc.destroy();
      if (recovered === 0) throw new Error('No readable pages could be rescued from this file.');
      return {
        blob: toPdfBlob(await out.save({ useObjectStreams: true })),
        recoveredPages: recovered,
        report: `Structural repair failed (${err1 instanceof Error ? err1.message : 'corrupt xref'}), so ${recovered}/${pdfJsDoc.numPages} readable page(s) were rescued via PDF.js visual recovery.`,
      };
    } catch (err2) {
      throw new Error(`Best-effort recovery failed: ${err2 instanceof Error ? err2.message : String(err2)}`);
    }
  }
}
