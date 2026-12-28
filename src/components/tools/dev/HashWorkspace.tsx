import { useEffect, useState } from 'react';
import { Copy, CheckCircle2, AlertCircle } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { hashBufferAll } from '@/lib/dev/crypto';
import { copyToClipboard, formatBytes } from '@/lib/format';

export function HashWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const defaultTab = preset?.mode === 'file' ? 'file' : 'text';
  const [tab, setTab] = useState<'text' | 'file'>(defaultTab);
  const [text, setText] = useState('Hello ImpToolKit');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [expected, setExpected] = useState('');
  const toast = useToast();

  useEffect(() => {
    if (tab !== 'text') return;
    let active = true;
    const buf = new TextEncoder().encode(text).buffer as ArrayBuffer;
    hashBufferAll(buf).then((res) => { if (active) setHashes(res); });
    return () => { active = false; };
  }, [text, tab]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFileName(f.name);
    setFileSize(f.size);
    const res = await hashBufferAll(await f.arrayBuffer());
    setHashes(res);
    toast.success(`Computed checksums for ${f.name}.`);
  };

  const cleanExpected = expected.trim().toLowerCase();
  const matchedAlgo = cleanExpected
    ? Object.entries(hashes).find(([, v]) => v.toLowerCase() === cleanExpected)?.[0]
    : undefined;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('text')} className={tab === 'text' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Text Input</button>
        <button onClick={() => setTab('file')} className={tab === 'file' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>File Checksum</button>
      </div>

      {tab === 'text' ? (
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Type text to hash..." className="input-field font-mono text-xs" />
      ) : (
        <Dropzone onFiles={handleFile} title={fileName ? `${fileName} (${formatBytes(fileSize)})` : 'Drop any file to compute MD5 & SHA checksums'} compact />
      )}

      <div className="panel-card p-4 space-y-2.5">
        {Object.entries(hashes).map(([algo, value]) => (
          <div key={algo} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase text-indigo-400">{algo}</span>
              <button onClick={async () => { if (await copyToClipboard(value)) toast.success(`Copied ${algo.toUpperCase()}.`); }} className="hover:text-indigo-400 flex items-center gap-1 cursor-pointer">
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <code className="block rounded-lg border px-3 py-2 font-mono text-[11px] break-all" style={{ backgroundColor: 'var(--surface-2)', borderColor: matchedAlgo === algo ? '#10b981' : 'var(--border)' }}>
              {value}
            </code>
          </div>
        ))}
      </div>

      <div className="panel-card p-4 space-y-2 text-xs">
        <label className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Verify Expected Checksum (Optional)</label>
        <input value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste known MD5 / SHA-1 / SHA-256 / SHA-512 hex digest..." className="input-field font-mono" />
        {cleanExpected && matchedAlgo && (
          <p className="flex items-center gap-1.5 text-emerald-500 font-semibold"><CheckCircle2 className="h-4 w-4" /> Match confirmed ({matchedAlgo.toUpperCase()})!</p>
        )}
        {cleanExpected && !matchedAlgo && Object.keys(hashes).length > 0 && (
          <p className="flex items-center gap-1.5 text-red-500 font-semibold"><AlertCircle className="h-4 w-4" /> No digest matches the entered checksum.</p>
        )}
      </div>
    </div>
  );
}
