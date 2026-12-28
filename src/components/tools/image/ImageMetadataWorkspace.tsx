import { useState } from 'react';
import { Download, ShieldOff, Copy, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { readImageMetadata, removeImageMetadata, type ImageMetadataReport } from '@/lib/image/metadata';
import { copyToClipboard, downloadText, formatBytes, replaceExtension, triggerDownload } from '@/lib/format';
import { BatchQueue } from '@/components/ui/BatchQueue';
import { useBatchQueue } from '@/hooks/useBatchQueue';

export function ImageMetadataWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'view' | 'remove') || 'view';
  const [report, setReport] = useState<ImageMetadataReport | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const batch = useBatchQueue(3);
  const toast = useToast();

  const handleView = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const data = await readImageMetadata(f);
    setReport(data);
  };

  const handleStripBatch = async () => {
    if (!batch.items.length) return;
    batch.resetStatuses();
    const snap = batch.items.map((i) => ({ ...i, status: 'pending' as const, progress: 0, result: undefined, error: undefined }));
    const res = await batch.processAll(async (f, onP) => {
      onP(40);
      const out = await removeImageMetadata(f);
      onP(95);
      return {
        blob: out.blob,
        filename: replaceExtension(f.name, out.blob.type.split('/')[1] || 'jpg', '-clean'),
        mimeType: out.blob.type,
        note: out.method === 'lossless-jpeg' ? `Lossless JPEG strip (-${formatBytes(out.removedBytes)})` : 'Re-encoded cleanly (no EXIF)',
      };
    }, snap);
    if (res.succeeded) toast.success(`Stripped metadata from ${res.succeeded} image(s).`);
  };

  if (mode === 'remove') {
    return (
      <div className="space-y-5">
        <Dropzone accept="image/jpeg,image/png,image/webp" multiple onFiles={(fs) => batch.addFiles(fs)} title="Drop photos to strip EXIF, GPS, XMP & comments" />
        <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            JPEGs are stripped <strong>losslessly</strong> (pixels untouched). PNG/WebP re-encode cleanly without metadata chunks.
          </p>
          <button onClick={handleStripBatch} disabled={!batch.items.length || batch.isRunning} className="btn-primary">
            <ShieldOff className="h-4 w-4" /> Strip Metadata ({batch.items.length})
          </button>
        </div>
        <BatchQueue
          items={batch.items}
          stats={batch.stats}
          isRunning={batch.isRunning}
          zipProgress={batch.zipProgress}
          onDownloadItem={batch.downloadItem}
          onDownloadZip={() => batch.downloadZip('imptoolkit-clean-images.zip')}
          onRemoveItem={batch.removeItem}
          onClearAll={batch.clearAll}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleView} title="Drop an image to inspect EXIF & GPS metadata" compact={Boolean(report)} />
      {report && file && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">{file.name}</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {report.width ? `${report.width}×${report.height}px · ` : ''}{formatBytes(report.fileSize)} · {report.mimeType}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {report.hasGps ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 text-red-500 px-3 py-1 text-xs font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" /> GPS Data Found
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-500 px-3 py-1 text-xs font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" /> No GPS Tags
                </span>
              )}
              <button
                onClick={async () => {
                  const json = JSON.stringify(report, null, 2);
                  if (await copyToClipboard(json)) toast.success('Copied metadata JSON.');
                }}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy JSON
              </button>
              <button
                onClick={() => downloadText(JSON.stringify(report, null, 2), `${file.name}-metadata.json`, 'application/json')}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Save JSON
              </button>
              <button
                onClick={async () => {
                  const res = await removeImageMetadata(file);
                  triggerDownload(res.blob, replaceExtension(file.name, res.blob.type.split('/')[1] || 'jpg', '-clean'));
                  toast.success(`Saved clean copy (${res.method}).`);
                }}
                className="btn-primary !py-1.5 text-xs"
              >
                <ShieldOff className="h-3.5 w-3.5" /> Download Clean Copy
              </button>
            </div>
          </div>

          {report.entries.length === 0 ? (
            <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
              No embedded EXIF, IPTC, XMP, or GPS metadata tags were found in this image.
            </p>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-xs">
                <thead className="sticky top-0" style={{ backgroundColor: 'var(--surface-2)' }}>
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Group</th>
                    <th className="text-left px-3 py-2 font-semibold">Tag</th>
                    <th className="text-left px-3 py-2 font-semibold">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {report.entries.map((e, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-mono text-indigo-400 whitespace-nowrap">{e.group}</td>
                      <td className="px-3 py-2 font-medium whitespace-nowrap">{e.key}</td>
                      <td className="px-3 py-2 font-mono break-all" style={{ color: 'var(--text-muted)' }}>{e.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
