import { useState } from 'react';
import { RefreshCw, Copy, Download } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { generateUuidV4, generateUuidV7 } from '@/lib/dev/crypto';
import { copyToClipboard, downloadText } from '@/lib/format';

export function UuidWorkspace() {
  const [version, setVersion] = useState<'v4' | 'v7' | 'nil'>('v4');
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [list, setList] = useState<string[]>(() => Array.from({ length: 5 }, () => generateUuidV4()));
  const toast = useToast();

  const regenerate = (v = version, c = count, u = uppercase, h = hyphens) => {
    const n = Math.min(1000, Math.max(1, c));
    const arr = Array.from({ length: n }, () => {
      let id = v === 'v7' ? generateUuidV7() : v === 'nil' ? '00000000-0000-0000-0000-000000000000' : generateUuidV4();
      if (!h) id = id.replace(/-/g, '');
      return u ? id.toUpperCase() : id;
    });
    setList(arr);
  };

  const text = list.join('\n');

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 flex flex-wrap items-end gap-4 text-xs">
        <label className="space-y-1">
          <span>Version</span>
          <select value={version} onChange={(e) => { const v = e.target.value as 'v4' | 'v7' | 'nil'; setVersion(v); regenerate(v); }} className="input-field !w-auto">
            <option value="v4">UUID v4 (Random)</option>
            <option value="v7">UUID v7 (Time-ordered)</option>
            <option value="nil">NIL UUID</option>
          </select>
        </label>
        <label className="space-y-1">
          <span>Quantity (1–1000)</span>
          <input type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Number(e.target.value))} className="input-field !w-24 font-mono" />
        </label>
        <label className="flex items-center gap-1.5 pb-2 cursor-pointer"><input type="checkbox" checked={uppercase} onChange={(e) => { setUppercase(e.target.checked); regenerate(version, count, e.target.checked, hyphens); }} />Uppercase</label>
        <label className="flex items-center gap-1.5 pb-2 cursor-pointer"><input type="checkbox" checked={hyphens} onChange={(e) => { setHyphens(e.target.checked); regenerate(version, count, uppercase, e.target.checked); }} />Hyphens</label>
        <button onClick={() => regenerate()} className="btn-primary ml-auto"><RefreshCw className="h-4 w-4" /> Generate</button>
      </div>

      <div className="panel-card p-4 space-y-3">
        <div className="flex justify-end gap-2">
          <button onClick={async () => { if (await copyToClipboard(text)) toast.success(`Copied ${list.length} UUID(s).`); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy All</button>
          <button onClick={() => downloadText(text, 'uuids.txt')} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Save .txt</button>
        </div>
        <textarea value={text} readOnly rows={Math.min(16, Math.max(4, list.length))} className="input-field font-mono text-xs" />
      </div>
    </div>
  );
}
