import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, Sparkles } from 'lucide-react';
import {
  checkGrammarAndSpelling,
  removeDuplicateLines,
  removeExtraSpaces,
  summarizeText,
} from '@/lib/text/languageTools';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

type TextProMode = 'summarize' | 'grammar' | 'format' | 'dedupe' | 'spaces';

export function TextProWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const { notify } = useToast();
  const mode = (preset?.mode as TextProMode) || 'summarize';
  const [input, setInput] = useState('');
  const [maxSentences, setMaxSentences] = useState(3);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [sortLines, setSortLines] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');

  const summary = useMemo(() => (mode === 'summarize' ? summarizeText(input, maxSentences) : null), [mode, input, maxSentences]);
  const issues = useMemo(() => (mode === 'grammar' ? checkGrammarAndSpelling(input) : []), [mode, input]);
  const dedupe = useMemo(() => (mode === 'dedupe' ? removeDuplicateLines(input, caseSensitive, true) : null), [mode, input, caseSensitive]);
  const cleanedSpaces = useMemo(() => (mode === 'spaces' ? removeExtraSpaces(input) : ''), [mode, input]);

  const formatted = useMemo(() => {
    if (mode !== 'format') return '';
    let lines = input.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    if (sortLines) lines = [...lines].sort((a, b) => a.localeCompare(b));
    return lines.map((l) => `${prefix}${l}${suffix}`).join('\n');
  }, [mode, input, sortLines, prefix, suffix]);

  const output =
    mode === 'summarize'
      ? summary?.summary ?? ''
      : mode === 'dedupe'
      ? dedupe?.output ?? ''
      : mode === 'spaces'
      ? cleanedSpaces
      : mode === 'format'
      ? formatted
      : '';

  return (
    <div className="space-y-4">
      <div className="panel-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">Input Text</span>
          {mode === 'summarize' && (
            <label className="flex items-center gap-2">
              Sentences: <strong className="font-mono">{maxSentences}</strong>
              <input type="range" min="1" max="8" value={maxSentences} onChange={(e) => setMaxSentences(Number(e.target.value))} className="range-slider" />
            </label>
          )}
          {mode === 'dedupe' && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
              Case-sensitive
            </label>
          )}
          {mode === 'format' && (
            <div className="flex flex-wrap gap-2 items-center">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={sortLines} onChange={(e) => setSortLines(e.target.checked)} /> Sort A→Z</label>
              <input placeholder="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} className="input-field !w-24 text-xs !py-1" />
              <input placeholder="Suffix" value={suffix} onChange={(e) => setSuffix(e.target.value)} className="input-field !w-24 text-xs !py-1" />
            </div>
          )}
        </div>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste or type your text here..."
          className="input-field h-44 resize-y"
        />
      </div>

      {mode === 'grammar' ? (
        <div className="panel-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Detected Issues ({issues.length})</h3>
            <span className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Local heuristic rules (not a cloud LLM)</span>
          </div>
          {!input.trim() ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Enter text to check for typos, repeated words, spacing, punctuation, and capitalization.</p>
          ) : issues.length === 0 ? (
            <p className="text-sm text-emerald-500 flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> No heuristic issues detected!</p>
          ) : (
            <div className="divide-y text-xs" style={{ borderColor: 'var(--border)' }}>
              {issues.map((issue, idx) => (
                <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-amber-500/15 text-amber-500 px-1.5 py-0.5 text-[10px] font-bold uppercase mr-2">{issue.type}</span>
                    <span>{issue.message}</span>
                  </div>
                  {issue.suggestion && <span className="font-mono text-emerald-500">→ {issue.suggestion}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="panel-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Output
              {mode === 'dedupe' && dedupe && (
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  ({dedupe.removedCount} removed · {dedupe.uniqueCount} kept)
                </span>
              )}
              {mode === 'summarize' && summary?.keyTerms.length ? (
                <span className="text-[11px] text-indigo-400">Key terms: {summary.keyTerms.join(', ')}</span>
              ) : null}
            </div>
            <div className="flex gap-1.5">
              <button onClick={async () => { await copyToClipboard(output); notify('Copied output', 'success'); }} disabled={!output} className="btn-secondary !py-1 !px-2.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
              <button onClick={() => downloadText(output, `imptoolkit-${mode}.txt`)} disabled={!output} className="btn-primary !py-1 !px-2.5 text-xs"><Download className="h-3.5 w-3.5" /> Download</button>
            </div>
          </div>
          <textarea readOnly value={output} className="input-field h-44 resize-y" placeholder="Processed output appears here..." />
        </div>
      )}
    </div>
  );
}
