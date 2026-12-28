import React, { useRef, useState } from 'react';
import { Upload, ShieldCheck } from 'lucide-react';

interface DropzoneProps {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  disabled?: boolean;
  maxSizeMB?: number;
}

export function Dropzone({
  accept,
  multiple = false,
  onFiles,
  title = 'Drop your file here or click to browse',
  subtitle = 'Processed 100% locally in your browser — zero uploads',
  compact = false,
  disabled = false,
  maxSizeMB = 500,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleList = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError(null);
    const maxBytes = maxSizeMB * 1024 * 1024;
    const arr = Array.from(list);
    const valid: File[] = [];
    for (const f of arr) {
      if (f.size > maxBytes) {
        setError(`"${f.name}" exceeds the ${maxSizeMB} MB safety limit for browser memory.`);
        continue;
      }
      valid.push(f);
    }
    if (valid.length > 0) {
      onFiles(multiple ? valid : [valid[0]]);
    }
  };

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleList(e.dataTransfer.files);
        }}
        className={`relative group rounded-2xl border-2 border-dashed transition-all text-center cursor-pointer select-none ${
          compact ? 'px-5 py-6' : 'px-6 py-12'
        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
        style={{
          borderColor: dragging ? '#6366f1' : 'var(--border-strong)',
          backgroundColor: dragging ? 'var(--accent-soft)' : 'var(--surface-2)',
        }}
      >
        {/* Corner brackets reminiscent of a pro studio frame */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-2 border-l-2 border-indigo-500/50 rounded-tl-sm" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-2 border-r-2 border-indigo-500/50 rounded-tr-sm" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-2 border-l-2 border-indigo-500/50 rounded-bl-sm" />
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-2 border-r-2 border-indigo-500/50 rounded-br-sm" />

        <div className="flex flex-col items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-sm sm:text-base" style={{ color: 'var(--text)' }}>
              {title}
            </p>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium bg-emerald-500/10 text-emerald-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            Private client-side processing · {multiple ? 'Multiple files supported' : 'Single file'}
          </span>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleList(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      {error && (
        <p className="mt-2 text-xs text-red-500 font-medium">{error}</p>
      )}
    </div>
  );
}
