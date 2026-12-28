import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { Document, Packer, Paragraph, TextRun, PageBreak } from 'docx';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { openPdfJsDocument, renderPdfPageToCanvas, extractPdfStructuredText } from './core';
import { loadImageElement } from '../image/engine';

export async function pdfToImages(
  file: File,
  format: 'image/jpeg' | 'image/png',
  scale = 2,
  quality = 0.9,
  onProgress?: (pct: number) => void
): Promise<Array<{ page: number; blob: Blob; width: number; height: number }>> {
  const doc = await openPdfJsDocument(await file.arrayBuffer());
  const out: Array<{ page: number; blob: Blob; width: number; height: number }> = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const canvas = await renderPdfPageToCanvas(doc, p, scale);
    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Image encode failed'))), format, quality)
    );
    out.push({ page: p, blob, width: canvas.width, height: canvas.height });
    onProgress?.(Math.round((p / doc.numPages) * 100));
  }
  await doc.destroy();
  return out;
}

export interface ImagesToPdfOptions {
  pageSize: 'a4' | 'letter' | 'fit';
  orientation: 'portrait' | 'landscape';
  marginPt: number;
}

export async function imagesToPdf(
  files: File[],
  opts: ImagesToPdfOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const pdf = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const { img, cleanup } = await loadImageElement(file);
    try {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;

      // Embed JPG directly when possible; otherwise flatten cleanly onto white PNG/JPG
      let embedded;
      if (file.type === 'image/jpeg') {
        embedded = await pdf.embedJpg(await file.arrayBuffer());
      } else if (file.type === 'image/png') {
        embedded = await pdf.embedPng(await file.arrayBuffer());
      } else {
        const c = document.createElement('canvas');
        c.width = iw;
        c.height = ih;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, iw, ih);
        ctx.drawImage(img, 0, 0);
        const pngBlob = await new Promise<Blob>((res, rej) =>
          c.toBlob((b) => (b ? res(b) : rej(new Error('Canvas encode failed'))), 'image/png')
        );
        embedded = await pdf.embedPng(await pngBlob.arrayBuffer());
      }

      if (opts.pageSize === 'fit') {
        const pw = iw + opts.marginPt * 2;
        const ph = ih + opts.marginPt * 2;
        const page = pdf.addPage([pw, ph]);
        page.drawImage(embedded, { x: opts.marginPt, y: opts.marginPt, width: iw, height: ih });
      } else {
        const baseW = opts.pageSize === 'letter' ? 612 : 595.28;
        const baseH = opts.pageSize === 'letter' ? 792 : 841.89;
        const pw = opts.orientation === 'landscape' ? baseH : baseW;
        const ph = opts.orientation === 'landscape' ? baseW : baseH;
        const availW = Math.max(10, pw - opts.marginPt * 2);
        const availH = Math.max(10, ph - opts.marginPt * 2);
        const scale = Math.min(availW / iw, availH / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const page = pdf.addPage([pw, ph]);
        page.drawImage(embedded, {
          x: (pw - dw) / 2,
          y: (ph - dh) / 2,
          width: dw,
          height: dh,
        });
      }
    } finally {
      cleanup();
    }
    onProgress?.(Math.round(((i + 1) / files.length) * 100));
  }

  const bytes = await pdf.save({ useObjectStreams: true });
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function pdfToDocx(file: File): Promise<{ blob: Blob; pageCount: number; charCount: number }> {
  const pages = await extractPdfStructuredText(file);
  const children: Paragraph[] = [];
  let charCount = 0;

  pages.forEach((p, idx) => {
    if (idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    for (const line of p.lines) {
      charCount += line.length;
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 22, font: 'Calibri' })],
          spacing: { after: 100 },
        })
      );
    }
    if (p.lines.length === 0) {
      children.push(new Paragraph({ children: [new TextRun({ text: `[Page ${p.pageNumber} — no selectable text found (may be a scanned image)]`, italics: true, color: '888888' })] }));
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  return { blob, pageCount: pages.length, charCount };
}

export async function pdfToXlsx(file: File): Promise<{ blob: Blob; sheetCount: number; rowCount: number }> {
  const pages = await extractPdfStructuredText(file);
  const wb = XLSX.utils.book_new();
  let totalRows = 0;
  pages.forEach((p) => {
    const sheetData = p.rows.length > 0 ? p.rows : [['No selectable text found on this page']];
    totalRows += sheetData.length;
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, `Page ${p.pageNumber}`.slice(0, 31));
  });
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return {
    blob: new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    sheetCount: pages.length,
    rowCount: totalRows,
  };
}

/** Wrap text safely into PDF lines for TXT/DOCX -> PDF generation */
function wrapTextForPdf(text: string, maxCharsPerLine: number): string[] {
  const result: string[] = [];
  for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
    if (!rawLine.trim()) {
      result.push('');
      continue;
    }
    const words = rawLine.split(/\s+/);
    let current = '';
    for (const w of words) {
      if (!current) {
        current = w;
      } else if (current.length + 1 + w.length <= maxCharsPerLine) {
        current += ` ${w}`;
      } else {
        result.push(current);
        current = w;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

/** Strip characters unsupported by PDF Standard WinAnsi font while preserving readable ASCII */
function toWinAnsiSafe(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\t/g, '    ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

export async function textToPdf(
  text: string,
  opts: { pageSize?: 'a4' | 'letter'; fontSize?: number; marginPt?: number; title?: string } = {}
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  if (opts.title) pdf.setTitle(opts.title);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontSize = opts.fontSize ?? 11;
  const lineHeight = fontSize * 1.42;
  const margin = opts.marginPt ?? 48;
  const pw = opts.pageSize === 'letter' ? 612 : 595.28;
  const ph = opts.pageSize === 'letter' ? 792 : 841.89;
  const maxWidth = pw - margin * 2;
  const avgCharW = fontSize * 0.52;
  const lines = wrapTextForPdf(toWinAnsiSafe(text), Math.max(20, Math.floor(maxWidth / avgCharW)));

  let page = pdf.addPage([pw, ph]);
  let y = ph - margin - fontSize;

  for (const line of lines) {
    if (y < margin) {
      page = pdf.addPage([pw, ph]);
      y = ph - margin - fontSize;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.1, 0.12, 0.16) });
    }
    y -= lineHeight;
  }

  const bytes = await pdf.save({ useObjectStreams: true });
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function docxToPdf(file: File): Promise<{ blob: Blob; previewText: string }> {
  const buf = await file.arrayBuffer();
  const extracted = await mammoth.extractRawText({ arrayBuffer: buf });
  const text = extracted.value || '(Empty DOCX document)';
  const blob = await textToPdf(text, { title: file.name.replace(/\.docx$/i, '') });
  return { blob, previewText: text };
}

export async function docxToText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const extracted = await mammoth.extractRawText({ arrayBuffer: buf });
  return extracted.value;
}
