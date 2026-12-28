import { useState } from 'react';
import { Download, Loader2, FileText } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { docxToPdf, pdfToDocx, pdfToXlsx } from '@/lib/pdf/convert';
import { formatBytes, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfOfficeWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'pdf-to-docx' | 'docx-to-pdf' | 'pdf-to-xlsx') || 'pdf-to-docx';
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outExt, setOutExt] = useState(mode === 'docx-to-pdf' ? 'pdf' : mode === 'pdf-to-xlsx' ? 'xlsx' : 'docx');
  const toast = useToast();

  const accept = mode === 'docx-to-pdf' ? '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf,.pdf';
  const label = mode === 'docx-to-pdf' ? 'DOCX → PDF' : mode === 'pdf-to-xlsx' ? 'PDF → Excel (XLSX)' : 'PDF → Word (DOCX)';

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    setSummary(null);
    setOutBlob(null);
    try {
      if (mode === 'pdf-to-docx') {
        const res = await pdfToDocx(file);
        setOutBlob(res.blob);
        setOutExt('docx');
        setSummary(`Extracted ${res.charCount.toLocaleString()} characters across ${res.pageCount} page(s) into Word (.docx).`);
      } else if (mode === 'pdf-to-xlsx') {
        const res = await pdfToXlsx(file);
        setOutBlob(res.blob);
        setOutExt('xlsx');
        setSummary(`Created ${res.sheetCount} sheet(s) containing ${res.rowCount} extracted row(s).`);
      } else {
        const res = await docxToPdf(file);
        setOutBlob(res.blob);
        setOutExt('pdf');
        setSummary(`Converted ${res.previewText.length.toLocaleString()} characters into a paginated PDF.`);
      }
      toast.success(`${label} conversion finished.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept={accept} onFiles={(fs) => { setFile(fs[0] ?? null); setOutBlob(null); setSummary(null); }} title={`Drop a ${mode === 'docx-to-pdf' ? 'DOCX' : 'PDF'} file for ${label}`} compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <p className="font-semibold text-sm">{file.name}</p>
            <p className="font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{formatBytes(file.size)}</p>
          </div>
          <button onClick={handleConvert} disabled={busy} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Convert ({label})
          </button>
        </div>
      )}

      {outBlob && file && (
        <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-3 border-emerald-500/30 bg-emerald-500/[0.06]">
          <div className="text-xs space-y-1">
            <p className="font-semibold text-emerald-500">Conversion Complete ({formatBytes(outBlob.size)})</p>
            {summary && <p style={{ color: 'var(--text-muted)' }}>{summary}</p>}
          </div>
          <button onClick={() => triggerDownload(outBlob, replaceExtension(file.name, outExt))} className="btn-primary">
            <Download className="h-4 w-4" /> Download .{outExt.toUpperCase()}
          </button>
        </div>
      )}
    </div>
  );
}
