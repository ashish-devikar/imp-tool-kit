import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { createTwoFilesPatch, diffChars, diffLines, diffWords } from 'diff';
import { downloadText } from '@/lib/format';

export function DiffWorkspace() {
  const [original, setOriginal] = useState('Line 1: ImpToolKit\nLine 2: Fast local tools\nLine 3: Zero uploads');
  const [modified, setModified] = useState('Line 1: ImpToolKit Pro\nLine 2: Fast local browser tools\nLine 3: Zero uploads\nLine 4: Offline PWA ready');
  const [mode, setMode] = useState<'lines' | 'words' | 'chars'>('lines');
  const [ignoreCase, setIgnoreCase] = useState(false);

  const parts = useMemo(() => {
    const a = ignoreCase ? original.toLowerCase() : original;
    const b = ignoreCase ? modified.toLowerCase() : modified;
    if (mode === 'words') return diffWords(a, b);
    if (mode === 'chars') return diffChars(a, b);
    return diffLines(a, b);
  }, [original, modified, mode, ignoreCase]);

  const stats = useMemo(() => {
    let added = 0, removed = 0;
    for (const p of parts) {
      const n = mode === 'lines' ? (p.count ?? 0) : p.value.length;
      if (p.added) added += n;
      else if (p.removed) removed += n;
    }
    return { added, removed };
  }, [parts, mode]);

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {(['lines', 'words', 'chars'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-lg px-3 py-1.5 capitalize border cursor-pointer ${mode === m ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={mode === m ? undefined : { borderColor: 'var(--border)' }}>{m}</button>
          ))}
          <label className="flex items-center gap-1.5 ml-2 cursor-pointer"><input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />Ignore case</label>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-emerald-500">+{stats.added}</span>
          <span className="font-mono text-red-500">-{stats.removed}</span>
          <button
            onClick={() => downloadText(createTwoFilesPatch('original.txt', 'modified.txt', original, modified), 'changes.patch', 'text/plain')}
            className="btn-primary !py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> .patch
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Original</p>
          <textarea value={original} onChange={(e) => setOriginal(e.target.value)} rows={8} className="input-field font-mono text-xs" spellCheck={false} />
        </div>
        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Modified</p>
          <textarea value={modified} onChange={(e) => setModified(e.target.value)} rows={8} className="input-field font-mono text-xs" spellCheck={false} />
        </div>
      </div>

      <div className="panel-card p-4 space-y-2 text-xs">
        <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Diff Output</p>
        <pre className="rounded-xl border p-3 font-mono text-xs whitespace-pre-wrap overflow-x-auto leading-relaxed" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
          {parts.map((p, i) => (
            <span
              key={i}
              className={
                p.added
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : p.removed
                  ? 'bg-red-500/20 text-red-400 line-through'
                  : ''
              }
            >
              {p.value}
            </span>
          ))}
        </pre>
      </div>
    </div>
  );
}
