import { useState } from 'react';
import { Wrench, Download, Loader2, CheckCircle2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { repairPdfBestEffort } from '@/lib/pdf/mutate';
import { formatBytes, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfRepairWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; report: string; recoveredPages: number } | null>(null);
  const toast = useToast();

  const handleRepair = async () => {
    if (!file) return;
    setBusy(true);
    setProgress(15);
    setResult(null);
    try {
      const res = await repairPdfBestEffort(file, setProgress);
      setResult(res);
      toast.success(`Recovered ${res.recoveredPages} page(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={(fs) => { setFile(fs[0] ?? null); setResult(null); }} title="Drop a damaged PDF for best-effort recovery" compact={Boolean(file)} />
      {file && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{file.name} · {formatBytes(file.size)}</span>
            <button onClick={handleRepair} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
              Attempt Recovery
            </button>
          </div>
          {busy && <ProgressBar value={progress} label="Analyzing & rebuilding PDF…" />}
        </div>
      )}
      {result && file && (
        <div className="panel-card p-5 border-emerald-500/30 bg-emerald-500/[0.06] flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs space-y-1 max-w-xl">
            <p className="flex items-center gap-1.5 font-semibold text-emerald-500"><CheckCircle2 className="h-4 w-4" /> Recovery Report</p>
            <p style={{ color: 'var(--text-muted)' }}>{result.report}</p>
          </div>
          <button onClick={() => triggerDownload(result.blob, replaceExtension(file.name, 'pdf', '-repaired'))} className="btn-primary">
            <Download className="h-4 w-4" /> Download Repaired PDF
          </button>
        </div>
      )}
    </div>
  );
}
