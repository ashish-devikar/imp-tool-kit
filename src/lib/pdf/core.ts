import * as pdfjsLib from 'pdfjs-dist';

let configured = false;

export function ensurePdfJsWorker(): void {
  if (configured) return;
  if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${window.location.origin}/vendor/pdfjs/pdf.worker.min.mjs`;
  }
  configured = true;
}

export async function openPdfJsDocument(
  data: ArrayBuffer | Uint8Array,
  password?: string
): Promise<pdfjsLib.PDFDocumentProxy> {
  ensurePdfJsWorker();
  const copy = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const task = pdfjsLib.getDocument({
    data: copy,
    password: password || undefined,
    cMapUrl: typeof window !== 'undefined' ? `${window.location.origin}/vendor/pdfjs/cmaps/` : undefined,
    cMapPacked: true,
    useSystemFonts: true,
  });
  return task.promise;
}

export async function renderPdfPageToCanvas(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 1.5
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

export async function renderPdfThumbnails(
  file: File,
  maxThumbWidth = 180,
  password?: string
): Promise<{
  pageCount: number;
  thumbnails: Array<{ page: number; dataUrl: string; width: number; height: number }>;
}> {
  const buf = await file.arrayBuffer();
  const doc = await openPdfJsDocument(buf, password);
  const thumbnails: Array<{ page: number; dataUrl: string; width: number; height: number }> = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = Math.min(1, maxThumbWidth / Math.max(1, vp1.width));
    const canvas = await renderPdfPageToCanvas(doc, p, scale);
    thumbnails.push({
      page: p,
      dataUrl: canvas.toDataURL('image/jpeg', 0.72),
      width: vp1.width,
      height: vp1.height,
    });
  }
  await doc.destroy();
  return { pageCount: thumbnails.length, thumbnails };
}

export interface PdfExtractedPage {
  pageNumber: number;
  text: string;
  lines: string[];
  rows: string[][];
}

/** Extract text items grouped by Y coordinate into readable lines and approximate table rows */
export async function extractPdfStructuredText(
  file: File,
  password?: string
): Promise<PdfExtractedPage[]> {
  const buf = await file.arrayBuffer();
  const doc = await openPdfJsDocument(buf, password);
  const pages: PdfExtractedPage[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    type Item = { str: string; x: number; y: number; w: number };
    const items: Item[] = [];
    for (const raw of content.items) {
      if ('str' in raw && raw.str.trim()) {
        const tx = raw.transform;
        items.push({
          str: raw.str,
          x: tx[4],
          y: tx[5],
          w: raw.width || 0,
        });
      }
    }

    // Group items by similar Y (top-to-bottom descending Y in PDF coordinates)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lineGroups: Item[][] = [];
    const yTol = 4.5;
    for (const item of items) {
      const last = lineGroups[lineGroups.length - 1];
      if (last && Math.abs(last[0].y - item.y) <= yTol) {
        last.push(item);
      } else {
        lineGroups.push([item]);
      }
    }

    const lines: string[] = [];
    const rows: string[][] = [];
    for (const grp of lineGroups) {
      grp.sort((a, b) => a.x - b.x);
      lines.push(grp.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim());

      // Cluster horizontally separated items into table cells
      const cells: string[] = [];
      let cur = grp[0].str;
      let prevEnd = grp[0].x + grp[0].w;
      for (let i = 1; i < grp.length; i++) {
        const gap = grp[i].x - prevEnd;
        if (gap > 14) {
          cells.push(cur.trim());
          cur = grp[i].str;
        } else {
          cur += (gap > 2 ? ' ' : '') + grp[i].str;
        }
        prevEnd = grp[i].x + grp[i].w;
      }
      cells.push(cur.trim());
      rows.push(cells);
    }

    pages.push({
      pageNumber: p,
      text: lines.join('\n'),
      lines,
      rows,
    });
  }

  await doc.destroy();
  return pages;
}
