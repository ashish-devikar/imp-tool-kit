import { useState } from 'react';
import { Layers, Play } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { BatchQueue } from '@/components/ui/BatchQueue';
import { useBatchQueue } from '@/hooks/useBatchQueue';
import { useToast } from '@/components/ui/Toast';
import { useSeo } from '@/hooks/useSeo';
import { transformImage, type CompressionPreset, type ImageOutputFormat } from '@/lib/image/engine';
import { removeImageMetadata } from '@/lib/image/metadata';
import { compressPdf } from '@/lib/pdf/mutate';
import { replaceExtension } from '@/lib/format';

type BatchAction = 'img-compress' | 'img-webp' | 'img-jpg' | 'img-png' | 'img-strip-exif' | 'pdf-compress';

export function BatchStudioPage() {
  useSeo({
    title: 'Universal Batch Studio & ZIP Export | ImpToolKit',
    description: 'Process dozens of images or PDFs locally in one queue with per-file progress, retry controls, total savings stats, and one-click ZIP export.',
    canonicalPath: '/batch',
  });

  const [action, setAction] = useState<BatchAction>('img-compress');
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const batch = useBatchQueue(2);
  const toast = useToast();

  const handleRun = async () => {
    if (!batch.items.length) return;
    batch.resetStatuses();
    const snap = batch.items.map((i) => ({ ...i, status: 'pending' as const, progress: 0, result: undefined, error: undefined }));
    const res = await batch.processAll(async (file, onP) => {
      if (action === 'pdf-compress') {
        if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
          throw new Error('Not a PDF file.');
        }
        const out = await compressPdf(file, preset === 'original' ? 'structural' : preset, onP);
        return { blob: out.blob, filename: replaceExtension(file.name, 'pdf', '-compressed'), mimeType: 'application/pdf', note: out.note };
      }
      if (action === 'img-strip-exif') {
        onP(40);
        const out = await removeImageMetadata(file);
        onP(95);
        return { blob: out.blob, filename: replaceExtension(file.name, out.blob.type.split('/')[1] || 'jpg', '-clean'), mimeType: out.blob.type };
      }
      const targetFmt: ImageOutputFormat | 'auto' =
        action === 'img-webp' ? 'image/webp' :
        action === 'img-jpg' ? 'image/jpeg' :
        action === 'img-png' ? 'image/png' : 'auto';
      return transformImage(file, { outputFormat: targetFmt, preset }, onP);
    }, snap);
    if (res.succeeded) toast.success(`Finished ${res.succeeded} file(s).`);
    if (res.failed) toast.error(`${res.failed} file(s) failed — click Retry on failed items.`);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-bold tracking-tight">
          <Layers className="h-6 w-6 text-indigo-400" />
          Universal Batch Studio
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Drop multiple files, track individual progress &amp; failures, inspect total storage saved, and export everything as a ZIP archive — 100% locally.
        </p>
      </div>

      <Dropzone multiple onFiles={(fs) => batch.addFiles(fs)} title="Drop multiple images or PDFs into the batch queue" />

      <div className="panel-card p-4 flex flex-wrap items-end gap-4 text-xs">
        <label className="space-y-1 min-w-[220px]">
          <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Batch Operation</span>
          <select value={action} onChange={(e) => setAction(e.target.value as BatchAction)} className="input-field">
            <option value="img-compress">Compress Images (Keep Format)</option>
            <option value="img-webp">Convert Images → WebP</option>
            <option value="img-jpg">Convert Images → JPG</option>
            <option value="img-png">Convert Images → PNG</option>
            <option value="img-strip-exif">Strip Image EXIF / GPS Metadata</option>
            <option value="pdf-compress">Compress PDFs</option>
          </select>
        </label>

        {action !== 'img-strip-exif' && (
          <label className="space-y-1 min-w-[160px]">
            <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Preset</span>
            <select value={preset} onChange={(e) => setPreset(e.target.value as CompressionPreset)} className="input-field">
              <option value="original">Original (Highest Quality)</option>
              <option value="balanced">Balanced (Recommended)</option>
              <option value="maximum">Maximum (Smallest Size)</option>
            </select>
          </label>
        )}

        <button onClick={handleRun} disabled={!batch.items.length || batch.isRunning} className="btn-primary ml-auto h-[38px]">
          <Play className="h-4 w-4" />
          Process Batch ({batch.items.length})
        </button>
      </div>

      <BatchQueue
        items={batch.items}
        stats={batch.stats}
        isRunning={batch.isRunning}
        zipProgress={batch.zipProgress}
        onDownloadItem={batch.downloadItem}
        onDownloadZip={() => batch.downloadZip('imptoolkit-batch.zip')}
        onRemoveItem={batch.removeItem}
        onClearAll={batch.clearAll}
        onCancel={batch.cancelAll}
      />
    </div>
  );
}
