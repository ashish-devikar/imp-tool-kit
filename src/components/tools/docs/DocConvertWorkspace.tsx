import { useState } from 'react';
import { Copy, Download } from 'lucide-react';
import type * as XLSX from 'xlsx';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { csvToXlsxBlob, parseCsvPreview, readXlsxSheets, xlsxSheetToCsv } from '@/lib/docs/converters';
import { docxToText, textToPdf } from '@/lib/pdf/convert';
import { copyToClipboard, downloadText, replaceExtension, triggerDownload } from '@/lib/format';

export function DocConvertWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'docx-to-txt' | 'txt-to-pdf' | 'csv-to-xlsx' | 'xlsx-to-csv') || 'csv-to-xlsx';
  const [text, setText] = useState(
    mode === 'csv-to-xlsx' ? 'Name,Role,City\nAlex,Designer,Pune\nPriya,Engineer,Mumbai\nSam,Writer,Bengaluru' : ''
  );
  const [filename, setFilename] = useState('output');
  const [sheetName, setSheetName] = useState('Sheet1');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [delimiter, setDelimiter] = useState(',');
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [fontSize, setFontSize] = useState(11);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFilename(f.name);
    try {
      if (mode === 'docx-to-txt') {
        const extracted = await docxToText(f);
        setText(extracted);
        toast.success('Extracted text from DOCX.');
      } else if (mode === 'txt-to-pdf' || mode === 'csv-to-xlsx') {
        setText(await f.text());
      } else if (mode === 'xlsx-to-csv') {
        const res = await readXlsxSheets(f);
        setWorkbook(res.workbook);
        setSheetNames(res.sheetNames);
        setSelectedSheet(res.sheetNames[0] || '');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  if (mode === 'csv-to-xlsx') {
    const preview = text.trim() ? parseCsvPreview(text) : null;
    return (
      <div className="space-y-5">
        <Dropzone compact accept=".csv,.tsv,.txt,text/csv" onFiles={handleFile} title="Drop a CSV/TSV file or edit rows below" />
        <div className="panel-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-2">
              <span>Sheet Name:</span>
              <input value={sheetName} onChange={(e) => setSheetName(e.target.value)} className="input-field !w-36" />
            </label>
            <button
              onClick={() => {
                const { blob, rowCount } = csvToXlsxBlob(text, sheetName);
                triggerDownload(blob, replaceExtension(filename, 'xlsx'));
                toast.success(`Exported ${rowCount} rows to XLSX.`);
              }}
              disabled={!text.trim()}
              className="btn-primary text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
            </button>
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="input-field font-mono text-xs" />
          {preview && preview.headers.length > 0 && (
            <div className="overflow-auto max-h-64 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-xs">
                <thead style={{ backgroundColor: 'var(--surface-2)' }}>
                  <tr>{preview.headers.map((h, i) => <th key={i} className="text-left px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {preview.rows.slice(0, 25).map((r, ri) => (
                    <tr key={ri}>{r.map((c, ci) => <td key={ci} className="px-3 py-1.5 whitespace-nowrap">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'xlsx-to-csv') {
    const out = workbook && selectedSheet ? xlsxSheetToCsv(workbook, selectedSheet, delimiter) : null;
    return (
      <div className="space-y-5">
        <Dropzone accept=".xlsx,.xls,.ods" onFiles={handleFile} title="Drop an Excel (.xlsx/.xls/.ods) workbook" compact={Boolean(workbook)} />
        {workbook && out && (
          <div className="panel-card p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select value={selectedSheet} onChange={(e) => setSelectedSheet(e.target.value)} className="input-field !w-auto">
                  {sheetNames.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className="input-field !w-auto">
                  <option value=",">Comma (,)</option>
                  <option value=";">Semicolon (;)</option>
                  <option value={"\t"}>Tab (TSV)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={async () => { if (await copyToClipboard(out.csv)) toast.success('Copied CSV.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
                <button onClick={() => downloadText(out.csv, replaceExtension(filename, delimiter === '\t' ? 'tsv' : 'csv'), 'text/csv')} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Download</button>
              </div>
            </div>
            <textarea value={out.csv} readOnly rows={8} className="input-field font-mono text-xs" />
          </div>
        )}
      </div>
    );
  }

  if (mode === 'txt-to-pdf') {
    return (
      <div className="space-y-5">
        <Dropzone compact accept=".txt,.md,.log,text/plain" onFiles={handleFile} title="Drop a TXT file or type/paste text below" />
        <div className="panel-card p-4 space-y-3 text-xs">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder="Enter or paste text to turn into a PDF..." className="input-field font-mono text-xs" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')} className="input-field !w-auto">
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </select>
              <label className="flex items-center gap-2">
                <span>Font {fontSize}pt</span>
                <input type="range" min={8} max={20} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="range-slider w-24" />
              </label>
            </div>
            <button
              onClick={async () => {
                const blob = await textToPdf(text || ' ', { pageSize, fontSize });
                triggerDownload(blob, replaceExtension(filename, 'pdf'));
                toast.success('Exported PDF.');
              }}
              className="btn-primary"
            >
              <Download className="h-4 w-4" /> Convert to PDF
            </button>
          </div>
        </div>
      </div>
    );
  }

  // docx-to-txt
  return (
    <div className="space-y-5">
      <Dropzone accept=".docx" onFiles={handleFile} title="Drop a Word (.docx) file to extract plain text" compact={Boolean(text)} />
      {text && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex justify-end gap-2">
            <button onClick={async () => { if (await copyToClipboard(text)) toast.success('Copied text.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
            <button onClick={() => downloadText(text, replaceExtension(filename, 'txt'))} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Save .txt</button>
          </div>
          <textarea value={text} readOnly rows={12} className="input-field font-mono text-xs" />
        </div>
      )}
    </div>
  );
}
