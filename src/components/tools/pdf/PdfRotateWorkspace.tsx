import { useState } from 'react';
import { RotateCw, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { readPdfMetadata, rotatePdf } from '@/lib/pdf/mutate';
import { parsePageRange, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfRotateWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [angle, setAngle] = useState(90);
  const [pagesStr, setPagesStr] = useState('');
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const meta = await readPdfMetadata(f);
    setPageCount(meta.pageCount);
  };

  const handleRotate = async () => {
    if (!file) return;
    try {
      const target = pagesStr.trim() ? parsePageRange(pagesStr, pageCount) : undefined;
      const blob = await rotatePdf(file, angle, target);
      triggerDownload(blob, replaceExtension(file.name, 'pdf', '-rotated'));
      toast.success(`Rotated PDF by ${angle}°.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title="Drop a PDF to rotate pages" compact={Boolean(file)} />
      {file && (
        <div className="panel-card p-5 space-y-4 text-xs">
          <p className="font-mono" style={{ color: 'var(--text-muted)' }}>{file.name} · {pageCount} page(s)</p>
          <div className="flex flex-wrap gap-2">
            {[90, 180, 270].map((a) => (
              <button key={a} onClick={() => setAngle(a)} className={angle === a ? 'btn-primary !py-2 text-xs' : 'btn-secondary !py-2 text-xs'}>
                <RotateCw className="h-3.5 w-3.5" /> {a}° Clockwise
              </button>
            ))}
          </div>
          <label className="block max-w-sm space-y-1">
            <span>Pages to rotate (leave blank for ALL, e.g. <code>1, 3-5</code>)</span>
            <input value={pagesStr} onChange={(e) => setPagesStr(e.target.value)} placeholder="All pages" className="input-field font-mono" />
          </label>
          <button onClick={handleRotate} className="btn-primary">
            <Download className="h-4 w-4" /> Rotate &amp; Download PDF
          </button>
        </div>
      )}
    </div>
  );
}
