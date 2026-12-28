import { useState } from 'react';
import { Download, Loader2, Minimize2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { compressPdf } from '@/lib/pdf/mutate';
import { formatBytes, formatPercentSaved, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfCompressWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'structural' | 'balanced' | 'maximum'>('balanced');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; note: string } | null>(null);
  const toast = useToast();

  const handleCompress = async () => {
    if (!file) return;
    setBusy(true);
    setProgress(10);
    try {
      const res = await compressPdf(file, mode, setProgress);
      setResult(res);
      toast.success(`Compressed PDF (${formatBytes(res.blob.size)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={(fs) => { setFile(fs[0] ?? null); setResult(null); }} title="Drop a PDF to compress" compact={Boolean(file)} />

      {file && (
        <div className="panel-card p-4 space-y-4">
          <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            {file.name} · {formatBytes(file.size)}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {(
              [
                ['structural', 'Structural (Keep Text)', 'Re-packs object streams; preserves selectable text & vectors.'],
                ['balanced', 'Balanced (108 DPI)', 'Re-compresses pages as 72% JPEG (great for scanned PDFs).'],
                ['maximum', 'Maximum (83 DPI)', 'Smallest size via 50% JPEG page re-compression.'],
              ] as const
            ).map(([id, title, desc]) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  mode === id ? 'border-indigo-500 bg-indigo-500/10' : 'hover:border-indigo-500/40'
                }`}
                style={mode === id ? undefined : { borderColor: 'var(--border)' }}
              >
                <p className="font-semibold">{title}</p>
                <p className="mt-1 opacity-75">{desc}</p>
              </button>
            ))}
          </div>
          {busy && <ProgressBar value={progress} label="Compressing PDF…" />}
          <div className="flex justify-end">
            <button onClick={handleCompress} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}
              Compress PDF
            </button>
          </div>
        </div>
      )}

      {result && file && (
        <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-y-1">
            <p className="font-mono">
              {formatBytes(file.size)} → <strong>{formatBytes(result.blob.size)}</strong>{' '}
              <span className={formatPercentSaved(file.size, result.blob.size).isSmaller ? 'text-emerald-500 font-semibold' : 'text-amber-500'}>
                ({formatPercentSaved(file.size, result.blob.size).label})
              </span>
            </p>
            <p style={{ color: 'var(--text-muted)' }}>{result.note}</p>
          </div>
          <button onClick={() => triggerDownload(result.blob, replaceExtension(file.name, 'pdf', '-compressed'))} className="btn-primary text-xs">
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
      )}
    </div>
  );
}
