import { useState } from 'react';
import { Download, Copy, Eraser } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { readPdfMetadata, updatePdfMetadata, type PdfMetadataInfo } from '@/lib/pdf/mutate';
import { copyToClipboard, replaceExtension, triggerDownload } from '@/lib/format';

export function PdfMetadataWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'view' | 'edit') || 'view';
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<PdfMetadataInfo | null>(null);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const m = await readPdfMetadata(f);
      setMeta(m);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSave = async () => {
    if (!file || !meta) return;
    try {
      const blob = await updatePdfMetadata(file, {
        title: meta.title,
        author: meta.author,
        subject: meta.subject,
        keywords: meta.keywords,
        creator: meta.creator,
        producer: meta.producer,
      });
      triggerDownload(blob, replaceExtension(file.name, 'pdf', '-meta'));
      toast.success('Updated PDF metadata and saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const clearAll = () => {
    if (!meta) return;
    setMeta({ ...meta, title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
  };

  const editableFields: Array<[keyof PdfMetadataInfo, string]> = [
    ['title', 'Title'],
    ['author', 'Author'],
    ['subject', 'Subject'],
    ['keywords', 'Keywords (comma separated)'],
    ['creator', 'Creator Application'],
    ['producer', 'PDF Producer'],
  ];

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={handleFile} title={`Drop a PDF to ${mode === 'edit' ? 'edit' : 'inspect'} metadata`} compact={Boolean(file)} />
      {meta && file && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
              {file.name} · {meta.pageCount} page(s) · {meta.pageSize}
            </span>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (await copyToClipboard(JSON.stringify(meta, null, 2))) toast.success('Copied metadata JSON.');
                }}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy JSON
              </button>
              {mode === 'edit' && (
                <>
                  <button onClick={clearAll} className="btn-secondary !py-1.5 text-xs"><Eraser className="h-3.5 w-3.5" /> Clear Fields</button>
                  <button onClick={handleSave} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Save PDF</button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {editableFields.map(([k, label]) => (
              <label key={k} className="space-y-1">
                <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>{label}</span>
                <input
                  value={String(meta[k] ?? '')}
                  readOnly={mode === 'view'}
                  onChange={(e) => setMeta((prev) => (prev ? { ...prev, [k]: e.target.value } : prev))}
                  placeholder={mode === 'view' ? '(empty)' : `Enter ${label.toLowerCase()}...`}
                  className="input-field"
                />
              </label>
            ))}
            <div>
              <p className="font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Created Date</p>
              <p className="input-field font-mono opacity-80">{meta.creationDate || '(none)'}</p>
            </div>
            <div>
              <p className="font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Modified Date</p>
              <p className="input-field font-mono opacity-80">{meta.modificationDate || '(none)'}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
