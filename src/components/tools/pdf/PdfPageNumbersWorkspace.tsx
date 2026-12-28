import { useState } from 'react';
import { Hash, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { addPdfPageNumbers, type PdfPageNumberOpts } from '@/lib/pdf/mutate';
import { replaceExtension, triggerDownload } from '@/lib/format';

export function PdfPageNumbersWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [position, setPosition] = useState<PdfPageNumberOpts['position']>('bottom-center');
  const [format, setFormat] = useState<PdfPageNumberOpts['format']>('page-x-of-y');
  const [startNumber, setStartNumber] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [margin, setMargin] = useState(28);
  const [skipFirst, setSkipFirst] = useState(false);
  const [color, setColor] = useState('#334155');
  const toast = useToast();

  const handleRun = async () => {
    if (!file) return;
    try {
      const blob = await addPdfPageNumbers(file, { position, format, startNumber, fontSize, margin, skipFirst, color });
      triggerDownload(blob, replaceExtension(file.name, 'pdf', '-numbered'));
      toast.success('Page numbers added.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={(fs) => setFile(fs[0] ?? null)} title="Drop a PDF to add page numbers" compact={Boolean(file)} />
      {file && (
        <div className="panel-card p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span>Position</span>
              <select value={position} onChange={(e) => setPosition(e.target.value as PdfPageNumberOpts['position'])} className="input-field">
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Number Format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as PdfPageNumberOpts['format'])} className="input-field">
                <option value="number">1, 2, 3...</option>
                <option value="x-of-y">1 / N</option>
                <option value="page-x-of-y">Page 1 of N</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Start Number</span>
              <input type="number" min={1} value={startNumber} onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value)))} className="input-field font-mono" />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <label className="space-y-1">Font Size: <strong>{fontSize}pt</strong><input type="range" min={8} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full range-slider" /></label>
            <label className="space-y-1">Margin: <strong>{margin}pt</strong><input type="range" min={10} max={72} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="w-full range-slider" /></label>
            <label className="space-y-1">Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="block h-9 w-full rounded border cursor-pointer" /></label>
            <label className="flex items-center gap-2 pb-2 cursor-pointer"><input type="checkbox" checked={skipFirst} onChange={(e) => setSkipFirst(e.target.checked)} />Skip first page</label>
          </div>
          <button onClick={handleRun} className="btn-primary">
            <Hash className="h-4 w-4" /> Add Page Numbers &amp; Save <Download className="h-3.5 w-3.5 ml-1" />
          </button>
        </div>
      )}
    </div>
  );
}
