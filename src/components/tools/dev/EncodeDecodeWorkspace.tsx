import { useMemo, useState } from 'react';
import { Copy, ArrowLeftRight } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { decodeBase64Utf8, decodeHtmlEntities, encodeBase64Utf8, encodeHtmlEntities } from '@/lib/docs/textUtils';
import { copyToClipboard } from '@/lib/format';

export function EncodeDecodeWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'url' | 'base64' | 'html') || 'base64';
  const [direction, setDirection] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState(
    mode === 'url' ? 'https://example.com/search?q=hello world&lang=en' :
    mode === 'html' ? '<div class="msg">Hello & "Welcome"</div>' :
    'Hello ImpToolKit 🚀'
  );
  const [urlSafe, setUrlSafe] = useState(false);
  const [encodeFullUri, setEncodeFullUri] = useState(false);
  const [numericAll, setNumericAll] = useState(false);
  const toast = useToast();

  const { output, error } = useMemo(() => {
    try {
      if (mode === 'url') {
        return {
          output: direction === 'encode'
            ? encodeFullUri ? encodeURI(input) : encodeURIComponent(input)
            : decodeURIComponent(input),
          error: null,
        };
      }
      if (mode === 'base64') {
        return {
          output: direction === 'encode'
            ? encodeBase64Utf8(input, urlSafe)
            : decodeBase64Utf8(input),
          error: null,
        };
      }
      return {
        output: direction === 'encode'
          ? encodeHtmlEntities(input, numericAll)
          : decodeHtmlEntities(input),
        error: null,
      };
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : String(err) };
    }
  }, [mode, direction, input, urlSafe, encodeFullUri, numericAll]);

  const queryParams = useMemo(() => {
    if (mode !== 'url') return [];
    try {
      const u = new URL(input);
      return Array.from(u.searchParams.entries());
    } catch {
      return [];
    }
  }, [mode, input]);

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={() => setDirection('encode')} className={direction === 'encode' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Encode</button>
          <button onClick={() => setDirection('decode')} className={direction === 'decode' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Decode</button>
          <button
            onClick={() => {
              if (!error && output) {
                setInput(output);
                setDirection((d) => (d === 'encode' ? 'decode' : 'encode'));
              }
            }}
            className="btn-secondary !py-1.5 text-xs"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Swap
          </button>
        </div>

        <div className="flex items-center gap-3">
          {mode === 'base64' && direction === 'encode' && (
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />URL-safe (- / _)</label>
          )}
          {mode === 'url' && direction === 'encode' && (
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={encodeFullUri} onChange={(e) => setEncodeFullUri(e.target.checked)} />Full URI mode</label>
          )}
          {mode === 'html' && direction === 'encode' && (
            <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={numericAll} onChange={(e) => setNumericAll(e.target.checked)} />Numeric non-ASCII</label>
          )}
          <button onClick={async () => { if (output && (await copyToClipboard(output))) toast.success('Copied output.'); }} disabled={!output} className="btn-primary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
        </div>
      </div>

      {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Input</p>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={8} className="input-field font-mono text-xs" />
        </div>
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Output</p>
          <textarea value={output} readOnly rows={8} className="input-field font-mono text-xs break-all" />
        </div>
      </div>

      {queryParams.length > 0 && (
        <div className="panel-card p-4 space-y-2 text-xs">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Parsed Query Parameters</p>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {queryParams.map(([k, v], i) => (
              <div key={i} className="py-1.5 flex gap-4 font-mono">
                <span className="text-indigo-400 font-semibold min-w-[100px]">{k}</span>
                <span className="break-all">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
