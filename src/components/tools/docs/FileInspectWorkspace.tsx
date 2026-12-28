import { useState } from 'react';
import { CheckCircle2, AlertTriangle, Copy, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { inspectFile } from '@/lib/fileInspect';
import { hashBufferAll } from '@/lib/dev/crypto';
import { copyToClipboard, downloadText, formatBytes } from '@/lib/format';

export function FileInspectWorkspace() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof inspectFile>> | null>(null);
  const [sha256, setSha256] = useState<string>('');
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const res = await inspectFile(f);
    setReport(res);
    setSha256('');
    if (f.size < 100 * 1024 * 1024) {
      const hashes = await hashBufferAll(await f.arrayBuffer());
      setSha256(hashes.sha256);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone onFiles={handleFile} title="Drop ANY file to inspect magic bytes, extension & MIME type" compact={Boolean(report)} />

      {report && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-base break-all">{report.filename}</h3>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {formatBytes(report.size)} · Modified {new Date(report.lastModified).toLocaleString()}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => { if (await copyToClipboard(JSON.stringify({ ...report, sha256 }, null, 2))) toast.success('Copied report JSON.'); }}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy JSON
              </button>
              <button
                onClick={() => downloadText(JSON.stringify({ ...report, sha256 }, null, 2), `${report.filename}.inspect.json`, 'application/json')}
                className="btn-primary !py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Save JSON
              </button>
            </div>
          </div>

          {/* Extension verification banner */}
          {report.extensionMatches === true && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-500">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Extension <strong>.{report.extension}</strong> matches actual binary signature ({report.detected.label}).
            </div>
          )}
          {report.extensionMatches === false && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-500">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Mismatch detected! File claims <strong>.{report.extension}</strong>, but magic bytes indicate <strong>{report.detected.label}</strong> ({report.detected.mime}).
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              ['Claimed Extension', report.extension],
              ['Detected Format', report.detected.label],
              ['Signature MIME', report.detected.mime],
              ['Browser MIME', report.browserMime],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border p-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>{k}</p>
                <p className="font-mono font-medium mt-1 break-all">{v}</p>
              </div>
            ))}
          </div>

          {sha256 && (
            <div className="text-xs space-y-1">
              <p className="font-semibold" style={{ color: 'var(--text-soft)' }}>SHA-256 Digest</p>
              <code className="block rounded-lg border px-3 py-2 font-mono text-[11px] break-all" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>{sha256}</code>
            </div>
          )}

          <div className="text-xs space-y-1">
            <p className="font-semibold" style={{ color: 'var(--text-soft)' }}>Hex Header Dump (first 128 bytes)</p>
            <pre className="rounded-xl border p-3 font-mono text-[11px] overflow-x-auto leading-relaxed" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              {report.hexPreview}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
