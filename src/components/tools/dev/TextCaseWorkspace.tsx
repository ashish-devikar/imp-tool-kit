import { useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { convertTextCase, type CaseMode } from '@/lib/docs/textUtils';
import { copyToClipboard, downloadText } from '@/lib/format';

const MODES: Array<{ id: CaseMode; label: string }> = [
  { id: 'upper', label: 'UPPERCASE' },
  { id: 'lower', label: 'lowercase' },
  { id: 'title', label: 'Title Case' },
  { id: 'sentence', label: 'Sentence case' },
  { id: 'camel', label: 'camelCase' },
  { id: 'pascal', label: 'PascalCase' },
  { id: 'snake', label: 'snake_case' },
  { id: 'kebab', label: 'kebab-case' },
  { id: 'constant', label: 'CONSTANT_CASE' },
  { id: 'dot', label: 'dot.case' },
  { id: 'alternating', label: 'aLtErNaTiNg' },
  { id: 'inverse', label: 'iNVERSE cASE' },
];

export function TextCaseWorkspace() {
  const [text, setText] = useState('ImpToolKit makes browser file processing fast and private.');
  const toast = useToast();

  return (
    <div className="space-y-4">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="input-field text-sm" placeholder="Type or paste text..." />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setText(convertTextCase(text, m.id))}
            className="btn-secondary text-xs font-mono"
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex justify-end gap-2">
        <button onClick={async () => { if (await copyToClipboard(text)) toast.success('Copied text.'); }} className="btn-secondary text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
        <button onClick={() => downloadText(text, 'converted-text.txt')} className="btn-primary text-xs"><Download className="h-3.5 w-3.5" /> Save .txt</button>
      </div>
    </div>
  );
}
