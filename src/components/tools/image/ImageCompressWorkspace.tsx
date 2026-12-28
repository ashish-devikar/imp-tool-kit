import { useEffect, useState } from 'react';
import { Play, AlertTriangle, Sparkles } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { BatchQueue } from '@/components/ui/BatchQueue';
import { CompareSlider } from '@/components/ui/CompareSlider';
import { useBatchQueue } from '@/hooks/useBatchQueue';
import { useToast } from '@/components/ui/Toast';
import {
  checkAvifEncodeSupport,
  transformImage,
  type CompressionPreset,
  type ImageOutputFormat,
} from '@/lib/image/engine';
import type { BatchItem } from '@/types/tool';
import { formatBytes, formatPercentSaved } from '@/lib/format';

export function ImageCompressWorkspace({ preset: toolPreset }: { preset?: Record<string, string | number | boolean> }) {
  const defaultFmt = (toolPreset?.outputFormat as ImageOutputFormat | 'auto') || 'auto';
  const lockFormat = Boolean(toolPreset?.lockFormat);
  const [format, setFormat] = useState<ImageOutputFormat | 'auto'>(defaultFmt);
  const [mode, setMode] = useState<CompressionPreset>('balanced');
  const [useCustomQuality, setUseCustomQuality] = useState(false);
  const [quality, setQuality] = useState(80);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [avifOk, setAvifOk] = useState<boolean | null>(null);
  const [previewItem, setPreviewItem] = useState<BatchItem | null>(null);
  const batch = useBatchQueue(2);
  const toast = useToast();

  useEffect(() => {
    setFormat(defaultFmt);
  }, [defaultFmt]);

  useEffect(() => {
    if (format === 'image/avif') {
      checkAvifEncodeSupport().then(setAvifOk);
    }
  }, [format]);

  const handleProcess = async () => {
    if (batch.items.length === 0) return;
    batch.resetStatuses();
    // Run against current items snapshot (reset to pending)
    const snapshot = batch.items.map((i) => ({ ...i, status: 'pending' as const, progress: 0, result: undefined, error: undefined }));
    const res = await batch.processAll(
      async (file, onProgress) => {
        const out = await transformImage(
          file,
          {
            outputFormat: format,
            preset: mode,
            quality: useCustomQuality ? quality / 100 : undefined,
            backgroundColor: format === 'image/jpeg' || format === 'image/bmp' ? bgColor : undefined,
          },
          onProgress
        );
        return out;
      },
      snapshot
    );
    if (res.succeeded > 0) toast.success(`Processed ${res.succeeded} image${res.succeeded === 1 ? '' : 's'} locally.`);
    if (res.failed > 0) toast.error(`${res.failed} file(s) failed.`);
  };

  // Auto-pick first completed item for visual before/after slider
  const activePreview =
    (previewItem && batch.items.find((i) => i.id === previewItem.id)) ||
    batch.items.find((i) => i.status === 'done' && i.previewUrl && i.resultUrl);

  return (
    <div className="space-y-5">
      {format === 'image/avif' && avifOk === false && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            This browser does not expose native Canvas AVIF encoding. Files will honestly fall back to WebP so you still get next-gen compression.
          </span>
        </div>
      )}

      <Dropzone
        accept="image/*"
        multiple
        onFiles={(files) => {
          batch.addFiles(files);
          toast.info(`Added ${files.length} image${files.length === 1 ? '' : 's'} to queue.`);
        }}
        title="Drop images to compress or convert"
        subtitle="Supports JPG, PNG, WebP, AVIF, BMP, SVG, and static GIF"
      />

      {/* Controls */}
      <div className="panel-card p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Compression Mode */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
              Compression Mode
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['original', 'balanced', 'maximum'] as CompressionPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setMode(p);
                    setUseCustomQuality(false);
                    setQuality(p === 'original' ? 95 : p === 'balanced' ? 80 : 55);
                  }}
                  className={`rounded-lg px-2 py-2 text-xs font-medium capitalize border transition-colors cursor-pointer ${
                    !useCustomQuality && mode === p
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'hover:border-indigo-500/40'
                  }`}
                  style={!useCustomQuality && mode === p ? undefined : { backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Quality */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
                Quality ({quality}%)
              </label>
              <label className="text-[11px] flex items-center gap-1 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  checked={useCustomQuality}
                  onChange={(e) => setUseCustomQuality(e.target.checked)}
                />
                Custom
              </label>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => {
                setQuality(Number(e.target.value));
                setUseCustomQuality(true);
              }}
              className="w-full range-slider"
            />
          </div>

          {/* Output Format */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
              Output Format
            </label>
            <select
              value={format}
              disabled={lockFormat}
              onChange={(e) => setFormat(e.target.value as ImageOutputFormat | 'auto')}
              className="input-field"
            >
              <option value="auto">Keep Original Format</option>
              <option value="image/jpeg">JPG (image/jpeg)</option>
              <option value="image/png">PNG (Transparency + Quantized)</option>
              <option value="image/webp">WebP (Next-Gen + Alpha)</option>
              <option value="image/avif">AVIF (Next-Gen + Fallback)</option>
              <option value="image/bmp">BMP (Uncompressed)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3 text-xs">
            {(format === 'image/jpeg' || format === 'image/bmp') && (
              <label className="flex items-center gap-2">
                <span style={{ color: 'var(--text-muted)' }}>Transparency Fill:</span>
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-7 w-9 rounded cursor-pointer border" />
              </label>
            )}
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              PNG uses UPNG.js color quantization for genuine size reduction.
            </span>
          </div>

          <button
            onClick={handleProcess}
            disabled={batch.items.length === 0 || batch.isRunning}
            className="btn-primary"
          >
            <Play className="h-4 w-4" />
            {batch.isRunning ? 'Processing…' : `Process ${batch.items.length || ''} Image${batch.items.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>

      {/* Batch Queue */}
      <BatchQueue
        items={batch.items}
        stats={batch.stats}
        isRunning={batch.isRunning}
        zipProgress={batch.zipProgress}
        onDownloadItem={batch.downloadItem}
        onDownloadZip={() => batch.downloadZip('imptoolkit-images.zip').catch((e) => toast.error(String(e)))}
        onRetryItem={(id) =>
          batch.retryItem(id, (f, p) =>
            transformImage(f, { outputFormat: format, preset: mode, quality: useCustomQuality ? quality / 100 : undefined }, p)
          )
        }
        onRemoveItem={batch.removeItem}
        onClearAll={batch.clearAll}
        onCancel={batch.cancelAll}
        onPreviewItem={(item) => setPreviewItem(item)}
      />

      {/* Before / After Slider */}
      {activePreview && activePreview.previewUrl && activePreview.resultUrl && activePreview.result && (
        <div className="panel-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-semibold">Before / After Comparison — {activePreview.file.name}</p>
            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {formatBytes(activePreview.originalSize)} → {formatBytes(activePreview.result.blob.size)} (
              {formatPercentSaved(activePreview.originalSize, activePreview.result.blob.size).label})
            </span>
          </div>
          <CompareSlider
            beforeUrl={activePreview.previewUrl}
            afterUrl={activePreview.resultUrl}
            beforeLabel={`Original (${formatBytes(activePreview.originalSize)})`}
            afterLabel={`Processed (${formatBytes(activePreview.result.blob.size)})`}
          />
        </div>
      )}
    </div>
  );
}
