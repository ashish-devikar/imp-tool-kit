import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import TurndownService from 'turndown';

export function parseCsvPreview(csvText: string): {
  headers: string[];
  rows: string[][];
  delimiter: string;
} {
  const res = Papa.parse<string[]>(csvText.trim(), { skipEmptyLines: true });
  const data = res.data || [];
  const headers = data[0] ?? [];
  const rows = data.slice(1);
  return { headers, rows, delimiter: res.meta.delimiter || ',' };
}

export function csvToXlsxBlob(csvText: string, sheetName = 'Sheet1'): { blob: Blob; rowCount: number } {
  const parsed = Papa.parse<string[]>(csvText.trim(), { skipEmptyLines: true });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(parsed.data || []);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31) || 'Sheet1');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return {
    blob: new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    rowCount: parsed.data?.length ?? 0,
  };
}

export async function readXlsxSheets(file: File): Promise<{
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  return { sheetNames: workbook.SheetNames, workbook };
}

export function xlsxSheetToCsv(workbook: XLSX.WorkBook, sheetName: string, delimiter = ','): {
  csv: string;
  previewRows: string[][];
} {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const csv = XLSX.utils.sheet_to_csv(sheet, { FS: delimiter });
  const previewRows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' }).slice(0, 50);
  return { csv, previewRows };
}

export function markdownToHtml(md: string, fullDocument = false): string {
  const rawHtml = marked.parse(md, { async: false, gfm: true, breaks: true }) as string;
  const safeHtml = typeof window !== 'undefined' ? DOMPurify.sanitize(rawHtml) : rawHtml;
  if (!fullDocument) return safeHtml;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Markdown Export</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1.25rem; line-height: 1.65; color: #0f172a; }
    pre { background: #0f172a; color: #e2e8f0; padding: 1rem; border-radius: 0.5rem; overflow-x: auto; }
    code { font-family: ui-monospace, monospace; background: #f1f5f9; padding: 0.15rem 0.35rem; border-radius: 0.25rem; }
    pre code { background: none; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
    th, td { border: 1px solid #cbd5e1; padding: 0.5rem 0.75rem; text-align: left; }
    th { background: #f8fafc; }
    blockquote { border-left: 4px solid #6366f1; margin: 1rem 0; padding-left: 1rem; color: #475569; }
  </style>
</head>
<body>
${safeHtml}
</body>
</html>`;
}

export function htmlToMarkdown(html: string): string {
  const service = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  });
  return service.turndown(html);
}
