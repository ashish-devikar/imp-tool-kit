import { useState } from 'react';
import { Copy, Download, CheckCircle2, AlertCircle, Sparkles, Minimize2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import {
  formatCss,
  formatHtml,
  formatJson,
  formatJsSimple,
  formatXml,
  minifyCss,
  minifyHtml,
  minifyJavaScript,
  minifyJson,
  validateJson,
  validateXml,
  type ValidationResult,
} from '@/lib/docs/formatters';
import { copyToClipboard, downloadText, formatBytes, formatPercentSaved } from '@/lib/format';

type Lang = 'json' | 'xml' | 'html' | 'css' | 'js';

const SAMPLES: Record<Lang, string> = {
  json: '{"name":"ImpToolKit","local":true,"tools":128,"features":["image","video","pdf","dev"]}',
  xml: '<catalog><tool id="1"><name>Image Compressor</name><local>true</local></tool></catalog>',
  html: '<div class="card">  <!-- comment -->  <h1>Hello   World</h1>  <p>Welcome to ImpToolKit</p></div>',
  css: '.card { background: #11141c; padding: 16px 0px; margin: 0px; color: #f1f5f9; /* subtle */ }',
  js: 'function greetUser(name) { const message = "Hello, " + name; console.log(message); return message; }',
};

export function CodeToolWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const lang = (preset?.lang as Lang) || 'json';
  const defaultMode = (preset?.mode as 'format' | 'minify' | 'validate') || 'format';

  const [input, setInput] = useState(SAMPLES[lang]);
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState<number>(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [mangleJs, setMangleJs] = useState(true);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const runAction = async (action: 'format' | 'minify' | 'validate') => {
    setError(null);
    setValidation(null);
    try {
      if (action === 'validate') {
        const res = lang === 'json' ? validateJson(input) : validateXml(input);
        setValidation(res);
        return;
      }
      if (action === 'format') {
        const out =
          lang === 'json' ? formatJson(input, indent, sortKeys) :
          lang === 'xml' ? formatXml(input, indent) :
          lang === 'html' ? formatHtml(input, indent) :
          lang === 'css' ? formatCss(input, indent) :
          formatJsSimple(input, indent);
        setOutput(out);
        if (lang === 'json') setValidation(validateJson(out));
      } else {
        const out =
          lang === 'json' ? minifyJson(input) :
          lang === 'html' ? minifyHtml(input) :
          lang === 'css' ? minifyCss(input) :
          lang === 'js' ? await minifyJavaScript(input, mangleJs) :
          input.replace(/>\s+</g, '><').trim();
        setOutput(out);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const inBytes = new TextEncoder().encode(input).length;
  const outBytes = new TextEncoder().encode(output).length;
  const savings = output ? formatPercentSaved(inBytes, outBytes) : null;

  return (
    <div className="space-y-4">
      <Dropzone
        compact
        accept={`.${lang},text/*,application/json,application/xml`}
        onFiles={async (fs) => { if (fs[0]) setInput(await fs[0].text()); }}
        title={`Drop a .${lang.toUpperCase()} file or paste code below`}
      />

      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => runAction('format')} className={defaultMode === 'format' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>
            <Sparkles className="h-3.5 w-3.5" /> Format
          </button>
          {lang !== 'xml' && (
            <button onClick={() => runAction('minify')} className={defaultMode === 'minify' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>
              <Minimize2 className="h-3.5 w-3.5" /> Minify
            </button>
          )}
          {(lang === 'json' || lang === 'xml') && (
            <button onClick={() => runAction('validate')} className={defaultMode === 'validate' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Validate
            </button>
          )}
          <select value={indent} onChange={(e) => setIndent(Number(e.target.value))} className="input-field !w-auto">
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
          </select>
          {lang === 'json' && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
              Sort keys
            </label>
          )}
          {lang === 'js' && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={mangleJs} onChange={(e) => setMangleJs(e.target.checked)} />
              Mangle names
            </label>
          )}
        </div>

        <div className="flex gap-2">
          <button onClick={async () => { if (output && (await copyToClipboard(output))) toast.success('Copied output.'); }} disabled={!output} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button onClick={() => output && downloadText(output, `output.${lang}`)} disabled={!output} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Save .{lang}</button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="font-mono break-all">{error}</span>
        </div>
      )}

      {validation && (
        <div className={`rounded-xl border p-4 text-xs space-y-2 ${validation.valid ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-red-500/30 bg-red-500/10'}`}>
          <p className={`flex items-center gap-1.5 font-semibold ${validation.valid ? 'text-emerald-500' : 'text-red-500'}`}>
            {validation.valid ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {validation.message}
            {validation.line !== undefined && ` (Line ${validation.line}, Col ${validation.column})`}
          </p>
          {validation.stats && (
            <div className="flex flex-wrap gap-3 font-mono" style={{ color: 'var(--text-muted)' }}>
              {Object.entries(validation.stats).map(([k, v]) => (
                <span key={k}>{k}: <strong style={{ color: 'var(--text)' }}>{v}</strong></span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Input ({formatBytes(inBytes)})</p>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={12} className="input-field font-mono text-xs" spellCheck={false} />
        </div>
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
            Output {output && savings && <span className="ml-2 font-mono normal-case text-emerald-500">{formatBytes(outBytes)} ({savings.label})</span>}
          </p>
          <textarea value={output} readOnly placeholder="Result will appear here..." rows={12} className="input-field font-mono text-xs" spellCheck={false} />
        </div>
      </div>
    </div>
  );
}
