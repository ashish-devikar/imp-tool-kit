import type { BatchItem, BatchResult } from '@/types/tool';
import { downloadAsZip, formatPercentSaved } from './format';

export interface BatchStats {
  total: number;
  pending: number;
  processing: number;
  done: number;
  error: number;
  cancelled: number;
  originalBytes: number;
  processedBytes: number;
  savedBytes: number;
  savedLabel: string;
}

export function computeBatchStats(items: BatchItem[]): BatchStats {
  let pending = 0;
  let processing = 0;
  let done = 0;
  let error = 0;
  let cancelled = 0;
  let originalBytes = 0;
  let processedBytes = 0;

  for (const item of items) {
    if (item.status === 'pending') pending++;
    else if (item.status === 'processing') processing++;
    else if (item.status === 'done') {
      done++;
      originalBytes += item.originalSize;
      processedBytes += item.result?.blob.size ?? item.originalSize;
    } else if (item.status === 'error') error++;
    else if (item.status === 'cancelled') cancelled++;
  }

  const savedBytes = originalBytes - processedBytes;
  const { label } = formatPercentSaved(originalBytes, processedBytes);

  return {
    total: items.length,
    pending,
    processing,
    done,
    error,
    cancelled,
    originalBytes,
    processedBytes,
    savedBytes,
    savedLabel: originalBytes > 0 ? label : '0%',
  };
}

export interface RunBatchOptions {
  concurrency?: number;
  signal?: AbortSignal;
  onUpdate: (id: string, patch: Partial<BatchItem>) => void;
}

export async function runBatchQueue(
  items: BatchItem[],
  processor: (
    file: File,
    onProgress: (pct: number) => void,
    signal?: AbortSignal
  ) => Promise<BatchResult>,
  options: RunBatchOptions
): Promise<{ succeeded: number; failed: number; cancelled: number }> {
  const { concurrency = 2, signal, onUpdate } = options;
  const queue = items.filter((i) => i.status === 'pending' || i.status === 'error');
  let cursor = 0;
  let succeeded = 0;
  let failed = 0;
  let cancelled = 0;

  async function worker() {
    while (cursor < queue.length) {
      if (signal?.aborted) {
        break;
      }
      const idx = cursor++;
      const item = queue[idx];
      if (!item) break;

      onUpdate(item.id, { status: 'processing', progress: 5, error: undefined });
      try {
        const result = await processor(
          item.file,
          (pct) => {
            if (!signal?.aborted) {
              onUpdate(item.id, { progress: Math.min(99, Math.max(5, Math.round(pct))) });
            }
          },
          signal
        );
        if (signal?.aborted) {
          cancelled++;
          onUpdate(item.id, { status: 'cancelled', progress: 0 });
          break;
        }
        succeeded++;
        onUpdate(item.id, { status: 'done', progress: 100, result, error: undefined });
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          cancelled++;
          onUpdate(item.id, { status: 'cancelled', progress: 0 });
        } else {
          failed++;
          const msg = err instanceof Error ? err.message : String(err);
          onUpdate(item.id, { status: 'error', progress: 0, error: msg });
        }
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, queue.length)) }, () => worker());
  await Promise.all(workers);

  if (signal?.aborted) {
    for (let i = cursor; i < queue.length; i++) {
      cancelled++;
      onUpdate(queue[i].id, { status: 'cancelled', progress: 0 });
    }
  }

  return { succeeded, failed, cancelled };
}

export async function exportBatchZip(
  items: BatchItem[],
  zipName = 'imptoolkit-batch.zip',
  onProgress?: (pct: number) => void
): Promise<number> {
  const ready = items
    .filter((i): i is BatchItem & { result: BatchResult } => i.status === 'done' && Boolean(i.result))
    .map((i) => ({ blob: i.result.blob, filename: i.result.filename }));

  if (ready.length === 0) {
    throw new Error('No completed files available to export.');
  }
  await downloadAsZip(ready, zipName, onProgress);
  return ready.length;
}
