import {
  Download,
  Archive,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Ban,
} from 'lucide-react';
import type { BatchItem } from '@/types/tool';
import type { BatchStats } from '@/lib/batch';
import { formatBytes, formatPercentSaved } from '@/lib/format';
import { ProgressBar } from './ProgressBar';

interface BatchQueueProps {
  items: BatchItem[];
  stats: BatchStats;
  isRunning: boolean;
  zipProgress: number | null;
  onDownloadItem: (item: BatchItem) => void;
  onDownloadZip: () => void;
  onRetryItem?: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onCancel?: () => void;
  onPreviewItem?: (item: BatchItem) => void;
}

export function BatchQueue({
  items,
  stats,
  isRunning,
  zipProgress,
  onDownloadItem,
  onDownloadZip,
  onRetryItem,
  onRemoveItem,
  onClearAll,
  onCancel,
  onPreviewItem,
}: BatchQueueProps) {
  if (items.length === 0) return null;

  return (
    <div className="panel-card overflow-hidden">
      {/* Summary Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b"
        style={{ backgroundColor: 'var(--surface-2)' }}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
          <span className="font-semibold">{stats.total} file{stats.total === 1 ? '' : 's'}</span>
          {stats.done > 0 && (
            <>
              <span className="text-emerald-500 font-medium">{stats.done} done</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {formatBytes(stats.originalBytes)} → {formatBytes(stats.processedBytes)}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  stats.savedBytes >= 0
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {stats.savedLabel}
              </span>
            </>
          )}
          {stats.error > 0 && (
            <span className="text-red-500 font-medium">{stats.error} failed</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isRunning && onCancel && (
            <button onClick={onCancel} className="btn-secondary !py-1.5 !px-3 text-xs text-red-500">
              <Ban className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
          {stats.done > 0 && (
            <button
              onClick={onDownloadZip}
              disabled={zipProgress !== null}
              className="btn-primary !py-1.5 !px-3 text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              {zipProgress !== null ? `Zipping ${zipProgress}%` : `Download ZIP (${stats.done})`}
            </button>
          )}
          <button onClick={onClearAll} disabled={isRunning} className="btn-secondary !py-1.5 !px-2.5 text-xs">
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* Item List */}
      <div className="divide-y max-h-[420px] overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
        {items.map((item) => {
          const outSize = item.result?.blob.size;
          const savings = outSize !== undefined ? formatPercentSaved(item.originalSize, outSize) : null;
          return (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 hover:bg-indigo-500/[0.03] transition-colors"
            >
              {/* Thumbnail */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {item.resultUrl || item.previewUrl ? (
                  <button
                    onClick={() => onPreviewItem?.(item)}
                    className="h-11 w-11 rounded-lg overflow-hidden border shrink-0 checkerboard cursor-pointer"
                    title="Click to compare"
                  >
                    <img
                      src={item.resultUrl || item.previewUrl}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    className="h-11 w-11 rounded-lg border flex items-center justify-center shrink-0 text-[10px] font-mono uppercase"
                    style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }}
                  >
                    {item.file.name.split('.').pop()?.slice(0, 4) || 'FILE'}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{item.file.name}</p>
                    {item.status === 'done' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                    {item.status === 'error' && <AlertCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />}
                    {item.status === 'processing' && <Loader2 className="h-3.5 w-3.5 text-indigo-400 animate-spin shrink-0" />}
                    {item.status === 'pending' && <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    <span>{formatBytes(item.originalSize)}</span>
                    {outSize !== undefined && (
                      <>
                        <span>→</span>
                        <span className="font-medium" style={{ color: 'var(--text)' }}>
                          {formatBytes(outSize)}
                        </span>
                        {savings && (
                          <span className={savings.isSmaller ? 'text-emerald-500 font-semibold' : 'text-amber-500 font-semibold'}>
                            {savings.label}
                          </span>
                        )}
                      </>
                    )}
                    {item.result?.width && item.result?.height && (
                      <span>· {item.result.width}×{item.result.height}</span>
                    )}
                    {item.result?.note && (
                      <span className="text-amber-500">· {item.result.note}</span>
                    )}
                  </div>

                  {item.status === 'processing' && (
                    <div className="mt-1.5 max-w-xs">
                      <ProgressBar value={item.progress} />
                    </div>
                  )}

                  {item.status === 'error' && item.error && (
                    <p className="text-xs text-red-500 mt-1 break-words">{item.error}</p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                {item.status === 'error' && onRetryItem && (
                  <button
                    onClick={() => onRetryItem(item.id)}
                    className="btn-secondary !py-1.5 !px-2.5 text-xs"
                    title="Retry"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Retry
                  </button>
                )}
                {item.status === 'done' && (
                  <button
                    onClick={() => onDownloadItem(item)}
                    className="btn-primary !py-1.5 !px-2.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" /> Save
                  </button>
                )}
                <button
                  onClick={() => onRemoveItem(item.id)}
                  className="btn-secondary !p-1.5 text-xs hover:text-red-500"
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
