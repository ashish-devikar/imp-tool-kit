import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  Info,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { minifyHtml } from '@/lib/docs/formatters';
import {
  beautifyHtml,
  tokenizeHtmlForHighlight,
  validateHtmlStructure,
  type HtmlHighlightToken,
  type IndentOption,
} from '@/lib/text/htmlTools';
import { copyToClipboard, downloadText, formatBytes, formatPercentSaved } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

const SAMPLE_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>ImpToolKit Demo</title></head><body><!-- Hero Banner --><section class="hero" style="padding:24px;font-family:sans-serif;background:#0f172a;color:#f8fafc;border-radius:12px;"><h1>Hello   ImpToolKit</h1><p>Format, minify, validate, and safely preview HTML right in your browser.</p><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='16'%3E%3C/svg%3E"><a href="#start" style="color:#818cf8;">Get started</a></section></body></html>`;

const TOKEN_CLASSES: Record<HtmlHighlightToken['type'], string> = {
  comment: 'text-slate-400 italic',
  doctype: 'text-fuchsia-400 font-semibold',
  tagBracket: 'text-slate-500 dark:text-slate-400',
  tagName: 'text-indigo-600 dark:text-indigo-400 font-semibold',
  attrName: 'text-cyan-700 dark:text-cyan-300',
  attrValue: 'text-emerald-700 dark:text-emerald-300',
  text: '',
};

export function HtmlFormatterWorkspace() {
  const { notify } = useToast();
  const [input, setInput] = useState(SAMPLE_HTML);
  const [output, setOutput] = useState(() => beautifyHtml(SAMPLE_HTML, '2'));
  const [indent, setIndent] = useState<IndentOption>('2');
  const [showPreview, setShowPreview] = useState(true);
  const [highlightMode, setHighlightMode] = useState(true);

  const issues = useMemo(() => validateHtmlStructure(input), [input]);
  const tokens = useMemo(() => (highlightMode ? tokenizeHtmlForHighlight(output) : []), [output, highlightMode]);

  const inBytes = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const outBytes = useMemo(() => new TextEncoder().encode(output).length, [output]);
  const savings = output ? formatPercentSaved(inBytes, outBytes) : null;

  function handleFormat(nextIndent: IndentOption = indent) {
    if (!input.trim()) {
      setOutput('');
      return;
    }
    const formatted = beautifyHtml(input, nextIndent);
    setOutput(formatted);
    notify('HTML formatted and beautified', 'success');
  }

  function handleMinify() {
    if (!input.trim()) {
      setOutput('');
      return;
    }
    const minified = minifyHtml(input);
    setOutput(minified);
    notify('HTML minified', 'success');
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setInput(text);
      setOutput(beautifyHtml(text, indent));
      notify(`Loaded and formatted ${file.name}`, 'success');
    } catch {
      notify('Could not read uploaded HTML file.', 'error');
    }
    e.target.value = '';
  }

  async function handleCopy() {
    if (!output) return;
    const ok = await copyToClipboard(output);
    notify(ok ? 'Formatted HTML copied' : 'Copy failed', ok ? 'success' : 'error');
  }

  function handleDownload() {
    if (!output) return;
    downloadText(output, 'formatted.html', 'text/html;charset=utf-8');
    notify('Downloaded formatted.html', 'success');
  }

  function handleReset() {
    setInput(SAMPLE_HTML);
    setOutput(beautifyHtml(SAMPLE_HTML, indent));
  }

  function handleClear() {
    setInput('');
    setOutput('');
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => handleFormat()} className="btn-primary !py-1.5 !px-3.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> Format / Beautify
          </button>
          <button onClick={handleMinify} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Minimize2 className="h-3.5 w-3.5" /> Minify
          </button>

          <select
            aria-label="Indentation style"
            value={indent}
            onChange={(e) => {
              const next = e.target.value as IndentOption;
              setIndent(next);
              if (input.trim()) setOutput(beautifyHtml(input, next));
            }}
            className="input-field !w-auto !py-1.5 text-xs"
          >
            <option value="2">2 Spaces</option>
            <option value="4">4 Spaces</option>
            <option value="tab">Tabs</option>
          </select>

          <label className="btn-secondary !py-1.5 !px-3 text-xs cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Upload .html
            <input type="file" accept=".html,.htm,text/html" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setHighlightMode((v) => !v)} className="btn-secondary !py-1.5 !px-2.5 text-xs">
            <Code2 className="h-3.5 w-3.5" /> {highlightMode ? 'Highlight: On' : 'Highlight: Off'}
          </button>
          <button onClick={() => setShowPreview((v) => !v)} className="btn-secondary !py-1.5 !px-2.5 text-xs">
            <Eye className="h-3.5 w-3.5" /> {showPreview ? 'Hide Preview' : 'Show Preview'}
          </button>
          <button onClick={handleCopy} disabled={!output} className="btn-secondary !py-1.5 !px-2.5 text-xs">
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
          <button onClick={handleDownload} disabled={!output} className="btn-primary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> Download .html
          </button>
          <button onClick={handleReset} className="btn-secondary !py-1.5 !px-2.5 text-xs" title="Reset sample">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button onClick={handleClear} className="btn-secondary !py-1.5 !px-2.5 text-xs !text-red-500" title="Clear editor">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Validation & Structural Warnings */}
      <div className="panel-card p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold flex items-center gap-1.5">
            {errorCount > 0 ? (
              <XCircle className="h-4 w-4 text-red-500" />
            ) : warningCount > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            )}
            HTML Structure Check
          </span>
          <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {errorCount} errors · {warningCount} warnings
          </span>
        </div>

        {issues.length === 0 ? (
          <p className="text-xs text-emerald-500">No syntax or structural warnings detected.</p>
        ) : (
          <ul className="space-y-1 text-xs max-h-32 overflow-y-auto">
            {issues.map((issue, idx) => (
              <li key={idx} className="flex items-start gap-2">
                {issue.severity === 'error' && <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0 mt-0.5" />}
                {issue.severity === 'warning' && <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />}
                {issue.severity === 'info' && <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />}
                <span style={{ color: 'var(--text-muted)' }}>{issue.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Separate Input & Output Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-soft)' }}>
            <span className="font-semibold uppercase tracking-wider">Input HTML</span>
            <span className="font-mono">{formatBytes(inBytes)}</span>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste raw HTML here or upload an .html file..."
            className="input-field font-mono text-xs h-80 resize-y"
            spellCheck={false}
          />
        </div>

        <div className="panel-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-soft)' }}>
            <span className="font-semibold uppercase tracking-wider">Output HTML</span>
            <span className="font-mono">
              {formatBytes(outBytes)}
              {savings && (
                <span className={`ml-2 ${savings.isSmaller ? 'text-emerald-500' : 'text-indigo-400'}`}>
                  ({savings.label})
                </span>
              )}
            </span>
          </div>
          {highlightMode ? (
            <pre
              className="rounded-xl border p-3 font-mono text-xs h-80 overflow-auto whitespace-pre"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              {output ? (
                tokens.map((tok, i) => (
                  <span key={i} className={TOKEN_CLASSES[tok.type]}>
                    {tok.value}
                  </span>
                ))
              ) : (
                <span style={{ color: 'var(--text-soft)' }}>Formatted HTML output appears here...</span>
              )}
            </pre>
          ) : (
            <textarea
              readOnly
              value={output}
              placeholder="Formatted HTML output appears here..."
              className="input-field font-mono text-xs h-80 resize-y"
              spellCheck={false}
            />
          )}
        </div>
      </div>

      {/* Sandboxed Live Preview */}
      {showPreview && (
        <div className="panel-card p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <Eye className="h-4 w-4 text-indigo-400" />
              Sandboxed Live Preview
            </span>
            <span className="rounded-full bg-emerald-500/10 text-emerald-500 px-2.5 py-0.5 text-[10px] font-bold uppercase">
              sandbox=&quot;&quot; · Scripts Blocked
            </span>
          </div>
          <div className="rounded-xl border overflow-hidden bg-white h-72" style={{ borderColor: 'var(--border)' }}>
            <iframe
              title="HTML Formatter Sandboxed Preview"
              sandbox=""
              srcDoc={output || input || '<p style="font-family:sans-serif;color:#64748b;padding:24px;">Preview renders safely here with scripts disabled.</p>'}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
