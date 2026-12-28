import { useState } from 'react';
import { Download, Stamp } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { addPdfWatermark, readPdfMetadata } from '@/lib/pdf/mutate';
import { parsePageRange, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfWatermarkWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(52);
  const [opacity, setOpacity] = useState(0.28);
  const [rotation, setRotation] = useState(45);
  const [color, setColor] = useState('#6366f1');
  const [pagesStr, setPagesStr] = useState('');
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const meta = await readPdfMetadata(f);
    setPageCount(meta.pageCount);
  };

  const handleApply = async () => {
    if (!file || !text.trim()) return;
    try {
      const target = pagesStr.trim() ? parsePageRange(pagesStr, pageCount) : undefined;
      const blob = await addPdfWatermark(file, { text, fontSize, opacity, rotation, color, pages1Based: target });
      triggerDownload(blob, replaceExtension(file.name, 'pdf', '-watermarked'));
      toast.success('Watermark added to PDF.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title="Drop a PDF to stamp a watermark" compact={Boolean(file)} />
      {file && (
        <div className="panel-card p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span>Watermark Text</span>
              <input value={text} onChange={(e) => setText(e.target.value)} className="input-field" />
            </label>
            <label className="space-y-1">
              <span>Pages (blank = all, e.g. 1-3)</span>
              <input value={pagesStr} onChange={(e) => setPagesStr(e.target.value)} placeholder={`All ${pageCount} pages`} className="input-field font-mono" />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
            <label className="space-y-1">Size: <strong>{fontSize}pt</strong><input type="range" min={14} max={120} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full range-slider" /></label>
            <label className="space-y-1">Opacity: <strong>{Math.round(opacity * 100)}%</strong><input type="range" min={5} max={100} value={Math.round(opacity * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} className="w-full range-slider" /></label>
            <label className="space-y-1">Rotation: <strong>{rotation}°</strong><input type="range" min={-90} max={90} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full range-slider" /></label>
            <label className="space-y-1">Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="block h-9 w-full rounded border cursor-pointer" /></label>
          </div>
          <button onClick={handleApply} className="btn-primary">
            <Stamp className="h-4 w-4" /> Apply Watermark &amp; Download <Download className="h-3.5 w-3.5 ml-1" />
          </button>
        </div>
      )}
    </div>
  );
}
