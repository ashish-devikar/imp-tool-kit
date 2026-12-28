import { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Combine, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { mergePdfs } from '@/lib/pdf/mutate';
import { formatBytes, triggerDownload } from '@/lib/format';

export function PdfMergeWorkspace() {
  const [files, setFiles] = useState<Array<{ id: string; file: File }>>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const toast = useToast();

  const move = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      toast.error('Please add at least 2 PDF files to merge.');
      return;
    }
    setBusy(true);
    setProgress(10);
    try {
      const blob = await mergePdfs(files.map((f) => f.file), setProgress);
      triggerDownload(blob, 'merged.pdf');
      toast.success(`Merged ${files.length} PDFs (${formatBytes(blob.size)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" multiple onFiles={(fs) => setFiles((prev) => [...prev, ...fs.map((file) => ({ id: `${Date.now()}_${Math.random()}`, file }))])} title="Drop 2 or more PDFs to merge" />

      {files.length > 0 && (
        <div className="panel-card overflow-hidden">
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {files.map((item, idx) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-6 w-6 rounded-full bg-indigo-500/15 text-indigo-400 text-xs font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                  <span className="truncate font-medium">{item.file.name}</span>
                  <span className="text-xs font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>{formatBytes(item.file.size)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => move(idx, -1)} className="btn-secondary !p-1.5" title="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(idx, 1)} className="btn-secondary !p-1.5" title="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button onClick={() => setFiles((prev) => prev.filter((f) => f.id !== item.id))} className="btn-secondary !p-1.5 text-red-500" title="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}>
            {busy && <ProgressBar value={progress} label="Merging PDFs…" />}
            <div className="flex justify-end gap-2">
              <button onClick={() => setFiles([])} className="btn-secondary text-xs">Clear</button>
              <button onClick={handleMerge} disabled={busy || files.length < 2} className="btn-primary text-xs">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />}
                Merge {files.length} PDFs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
