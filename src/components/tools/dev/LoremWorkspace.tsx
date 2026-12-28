import { useMemo, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { generateLoremIpsum } from '@/lib/docs/textUtils';
import { copyToClipboard, downloadText } from '@/lib/format';

export function LoremWorkspace() {
  const [unit, setUnit] = useState<'paragraphs' | 'sentences' | 'words'>('paragraphs');
  const [count, setCount] = useState(3);
  const [htmlWrap, setHtmlWrap] = useState(false);
  const toast = useToast();

  const output = useMemo(() => generateLoremIpsum(count, unit, htmlWrap), [count, unit, htmlWrap]);

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 flex flex-wrap items-end gap-4 text-xs">
        <label className="space-y-1">
          <span>Unit</span>
          <select value={unit} onChange={(e) => setUnit(e.target.value as 'paragraphs' | 'sentences' | 'words')} className="input-field !w-auto">
            <option value="paragraphs">Paragraphs</option>
            <option value="sentences">Sentences</option>
            <option value="words">Words</option>
          </select>
        </label>
        <label className="space-y-1">
          <span>Count (1–200)</span>
          <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value))} className="input-field !w-24 font-mono" />
        </label>
        <label className="flex items-center gap-2 pb-2 cursor-pointer">
          <input type="checkbox" checked={htmlWrap} onChange={(e) => setHtmlWrap(e.target.checked)} />
          Wrap in &lt;p&gt; tags
        </label>
        <div className="flex gap-2 ml-auto">
          <button onClick={async () => { if (await copyToClipboard(output)) toast.success('Copied placeholder text.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button onClick={() => downloadText(output, htmlWrap ? 'lorem.html' : 'lorem.txt')} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Save</button>
        </div>
      </div>
      <textarea value={output} readOnly rows={12} className="input-field text-sm leading-relaxed" />
    </div>
  );
}
