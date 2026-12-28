import React, { useMemo, useState } from 'react';

const CHEATSHEET = [
  ['\\d+', 'One or more digits'],
  ['\\w+', 'Word characters'],
  ['[a-z]+', 'Lowercase letters'],
  ['^...$', 'Start / End of line'],
  ['(foo|bar)', 'Capture group / OR'],
  ['\\b', 'Word boundary'],
];

export function RegexWorkspace() {
  const [pattern, setPattern] = useState('([\\w.+-]+)@([\\w-]+\\.[\\w.-]+)');
  const [flags, setFlags] = useState('gi');
  const [testText, setTestText] = useState('Reach us at hello@imptoolkit.app or support@example.org for help.');
  const [replacement, setReplacement] = useState('$1 [at] $2');

  const analysis = useMemo(() => {
    try {
      const safeFlags = flags.includes('g') ? flags : flags;
      const re = new RegExp(pattern, safeFlags);
      const matches: Array<{ match: string; index: number; groups: string[] }> = [];
      let m: RegExpExecArray | null;
      if (re.global) {
        let guard = 0;
        while ((m = re.exec(testText)) !== null && guard < 500) {
          matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
          if (m[0].length === 0) re.lastIndex++;
          guard++;
        }
      } else {
        m = re.exec(testText);
        if (m) matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
      }
      const replaced = testText.replace(new RegExp(pattern, safeFlags), replacement);
      return { matches, replaced, error: null as string | null };
    } catch (err) {
      return { matches: [], replaced: '', error: err instanceof Error ? err.message : String(err) };
    }
  }, [pattern, flags, testText, replacement]);

  const highlighted = useMemo(() => {
    if (analysis.error || !analysis.matches.length) return [testText];
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    analysis.matches.forEach((m, i) => {
      if (m.index > cursor) parts.push(testText.slice(cursor, m.index));
      parts.push(
        <mark key={i} className="rounded bg-indigo-500/30 text-inherit px-0.5 border border-indigo-400/50">
          {m.match || '∅'}
        </mark>
      );
      cursor = m.index + m.match.length;
    });
    if (cursor < testText.length) parts.push(testText.slice(cursor));
    return parts;
  }, [testText, analysis]);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
  };

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-3 flex items-center rounded-xl border px-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <span className="font-mono text-indigo-400 text-base">/</span>
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} className="flex-1 bg-transparent outline-none px-2 py-2 font-mono text-sm" placeholder="pattern" />
            <span className="font-mono text-indigo-400 text-base">/{flags}</span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {['g', 'i', 'm', 's', 'u'].map((f) => (
              <button
                key={f}
                onClick={() => toggleFlag(f)}
                className={`h-8 w-8 rounded-lg font-mono font-bold border cursor-pointer ${flags.includes(f) ? 'bg-indigo-600 text-white border-indigo-600' : ''}`}
                style={flags.includes(f) ? undefined : { borderColor: 'var(--border)' }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        {analysis.error && <p className="text-red-500 font-mono">{analysis.error}</p>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Test String</p>
          <textarea value={testText} onChange={(e) => setTestText(e.target.value)} rows={6} className="input-field font-mono text-xs" />
        </div>
        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
            Highlighted Matches ({analysis.matches.length})
          </p>
          <div className="rounded-xl border p-3 font-mono text-xs whitespace-pre-wrap min-h-[126px]" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            {highlighted}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="panel-card p-4 space-y-2">
          <label className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Replace Preview</label>
          <input value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder="Replacement ($1, $2...)" className="input-field font-mono" />
          <pre className="rounded-lg border p-2.5 font-mono whitespace-pre-wrap" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            {analysis.replaced}
          </pre>
        </div>

        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Quick Cheatsheet</p>
          <div className="grid grid-cols-2 gap-2">
            {CHEATSHEET.map(([sym, desc]) => (
              <div key={sym} className="flex items-center gap-2">
                <code className="rounded bg-indigo-500/15 text-indigo-400 px-1.5 py-0.5 font-mono">{sym}</code>
                <span style={{ color: 'var(--text-muted)' }}>{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
