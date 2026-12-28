import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { readBarcodeFromFile } from '@/lib/dev/codes';
import { copyToClipboard } from '@/lib/format';

export function BarcodeReadWorkspace() {
  const [results, setResults] = useState<Array<{ text: string; format: string }>>([]);
  const [checked, setChecked] = useState(false);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setChecked(false);
    const found = await readBarcodeFromFile(f);
    setResults(found);
    setChecked(true);
    if (found.length) toast.success(`Decoded ${found.length} barcode(s)!`);
    else toast.error('No barcode detected in image.');
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image containing a 1D or 2D barcode" />
      {checked && results.length === 0 && (
        <div className="panel-card p-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Could not detect a readable barcode. Try a sharper, higher-contrast image cropped closer to the bars.
        </div>
      )}
      {results.length > 0 && (
        <div className="panel-card p-5 space-y-3">
          {results.map((r, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              <div>
                <p className="text-[10px] font-semibold uppercase text-indigo-400">{r.format}</p>
                <p className="font-mono text-sm break-all">{r.text}</p>
              </div>
              <button onClick={async () => { if (await copyToClipboard(r.text)) toast.success('Copied value.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
