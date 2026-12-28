import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BatchItem, BatchResult } from '@/types/tool';
import { computeBatchStats, exportBatchZip, runBatchQueue } from '@/lib/batch';
import { makeId, triggerDownload } from '@/lib/format';

export function useBatchQueue(concurrency = 2) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const urlsRef = useRef<Set<string>>(new Set());

  const revokeItemUrls = useCallback((item: BatchItem) => {
    if (item.previewUrl && urlsRef.current.has(item.previewUrl)) {
      URL.revokeObjectURL(item.previewUrl);
      urlsRef.current.delete(item.previewUrl);
    }
    if (item.resultUrl && urlsRef.current.has(item.resultUrl)) {
      URL.revokeObjectURL(item.resultUrl);
      urlsRef.current.delete(item.resultUrl);
    }
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      abortRef.current?.abort();
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const addFiles = useCallback((files: File[], replace = false) => {
    const nextItems: BatchItem[] = files.map((file) => {
      let previewUrl: string | undefined;
      if (file.type.startsWith('image/') || file.type === 'image/svg+xml') {
        previewUrl = URL.createObjectURL(file);
        urlsRef.current.add(previewUrl);
      }
      return {
        id: makeId('item'),
        file,
        originalSize: file.size,
        status: 'pending',
        progress: 0,
        previewUrl,
      };
    });

    setItems((prev) => {
      if (replace) {
        prev.forEach(revokeItemUrls);
        return nextItems;
      }
      return [...prev, ...nextItems];
    });
  }, [revokeItemUrls]);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) revokeItemUrls(target);
      return prev.filter((i) => i.id !== id);
    });
  }, [revokeItemUrls]);

  const clearAll = useCallback(() => {
    abortRef.current?.abort();
    setItems((prev) => {
      prev.forEach(revokeItemUrls);
      return [];
    });
  }, [revokeItemUrls]);

  const updateItem = useCallback((id: string, patch: Partial<BatchItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        let resultUrl = item.resultUrl;
        if (patch.result && patch.result.blob.type.startsWith('image/')) {
          if (item.resultUrl) {
            URL.revokeObjectURL(item.resultUrl);
            urlsRef.current.delete(item.resultUrl);
          }
          resultUrl = URL.createObjectURL(patch.result.blob);
          urlsRef.current.add(resultUrl);
        }
        return { ...item, ...patch, resultUrl };
      })
    );
  }, []);

  const resetStatuses = useCallback(() => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.resultUrl) {
          URL.revokeObjectURL(item.resultUrl);
          urlsRef.current.delete(item.resultUrl);
        }
        return { ...item, status: 'pending', progress: 0, result: undefined, resultUrl: undefined, error: undefined };
      })
    );
  }, []);

  const processAll = useCallback(
    async (
      processor: (file: File, onProgress: (pct: number) => void, signal?: AbortSignal) => Promise<BatchResult>,
      snapshotItems?: BatchItem[]
    ) => {
      const source = snapshotItems ?? items;
      if (source.length === 0) return { succeeded: 0, failed: 0, cancelled: 0 };
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setIsRunning(true);
      try {
        return await runBatchQueue(source, processor, {
          concurrency,
          signal: ctrl.signal,
          onUpdate: updateItem,
        });
      } finally {
        setIsRunning(false);
        abortRef.current = null;
      }
    },
    [concurrency, items, updateItem]
  );

  const retryItem = useCallback(
    async (
      id: string,
      processor: (file: File, onProgress: (pct: number) => void, signal?: AbortSignal) => Promise<BatchResult>
    ) => {
      const target = items.find((i) => i.id === id);
      if (!target) return;
      updateItem(id, { status: 'processing', progress: 5, error: undefined });
      try {
        const result = await processor(target.file, (pct) => updateItem(id, { progress: pct }));
        updateItem(id, { status: 'done', progress: 100, result });
      } catch (err) {
        updateItem(id, {
          status: 'error',
          progress: 0,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [items, updateItem]
  );

  const cancelAll = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const downloadItem = useCallback((item: BatchItem) => {
    if (item.result) triggerDownload(item.result.blob, item.result.filename);
  }, []);

  const downloadZip = useCallback(
    async (zipName = 'imptoolkit-results.zip') => {
      setZipProgress(0);
      try {
        return await exportBatchZip(items, zipName, (pct) => setZipProgress(Math.round(pct)));
      } finally {
        setTimeout(() => setZipProgress(null), 500);
      }
    },
    [items]
  );

  const stats = useMemo(() => computeBatchStats(items), [items]);

  return {
    items,
    stats,
    isRunning,
    zipProgress,
    addFiles,
    removeItem,
    clearAll,
    resetStatuses,
    processAll,
    retryItem,
    cancelAll,
    downloadItem,
    downloadZip,
    updateItem,
  };
}
