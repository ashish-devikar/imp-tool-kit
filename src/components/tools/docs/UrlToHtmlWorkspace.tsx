import { useState } from 'react';
import { Copy, Download, Eye, Globe, Loader2, Minimize2, Sparkles, AlertTriangle, Code2 } from 'lucide-react';
import { formatHtml, minifyHtml } from '@/lib/docs/formatters';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

export function UrlToHtmlWorkspace() {
  const { notify } = useToast();
  const [url, setUrl] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'code' | 'preview' | 'split'>('split');

  async function handleFetchUrl() {
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter a valid http:// or https:// webpage URL.');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Only HTTP/HTTPS URLs are supported.');
      }
    } catch {
      setError('Invalid URL format. Example: https://example.com');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(parsed.toString(), { method: 'GET', mode: 'cors' });
      if (!res.ok) {
        throw new Error(`Server responded with HTTP ${res.status} (${res.statusText || 'Error'}).`);
      }
      const text = await res.text();
      setHtml(text);
      notify(`Fetched ${text.length.toLocaleString()} characters from ${parsed.hostname}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        `Could not fetch "${parsed.toString()}" directly from the browser (${msg}). Most websites block cross-origin (CORS) requests or require authentication. Open the page, view source (Ctrl+U), copy the HTML, and paste it into the editor below.`
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFormat() {
    if (!html.trim()) return;
    try {
      setHtml(formatHtml(html));
      notify('HTML formatted', 'success');
    } catch {
      notify('Could not format HTML cleanly', 'error');
    }
  }

  function handleMinify() {
    if (!html.trim()) return;
    try {
      setHtml(minifyHtml(html));
      notify('HTML minified', 'success');
    } catch {
      notify('Could not minify HTML cleanly', 'error');
    }
  }

  async function handleCopy() {
    if (!html) return;
    const ok = await copyToClipboard(html);
    notify(ok ? 'HTML copied to clipboard' : 'Copy failed', ok ? 'success' : 'error');
  }

  function handleDownload() {
    if (!html) return;
    let host = 'webpage';
    try {
      if (url.trim()) host = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/[^a-z0-9.-]/gi, '_');
    } catch {
      // ignore
    }
    downloadText(html, `${host}.html`, 'text/html;charset=utf-8');
    notify('Downloaded HTML file', 'success');
  }

  return (
    <div className="space-y-4">
      {/* URL fetch bar */}
      <div className="panel-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-400" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleFetchUrl()}
              placeholder="https://example.com (CORS-enabled public pages)"
              className="input-field !pl-9"
            />
          </div>
          <button onClick={handleFetchUrl} disabled={loading} className="btn-primary shrink-0">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
            Fetch HTML
          </button>
        </div>

        <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
          Respects CORS and website access controls. Does not bypass logins, paywalls, or anti-bot restrictions. You can always paste raw HTML directly below to preview, beautify, minify, and export.
        </p>

        {error && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300 flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Actions toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(['split', 'code', 'preview'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setView(mode)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                view === mode ? 'bg-indigo-600 text-white' : 'btn-secondary !py-1.5 !px-3'
              }`}
            >
              {mode === 'code' && <Code2 className="h-3.5 w-3.5 inline mr-1" />}
              {mode === 'preview' && <Eye className="h-3.5 w-3.5 inline mr-1" />}
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleFormat} disabled={!html.trim()} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> Format
          </button>
          <button onClick={handleMinify} disabled={!html.trim()} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Minimize2 className="h-3.5 w-3.5" /> Minify
          </button>
          <button onClick={handleCopy} disabled={!html} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
          <button onClick={handleDownload} disabled={!html} className="btn-primary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> Download .html
          </button>
        </div>
      </div>

      {/* Editor & Sandboxed Preview */}
      <div className={`grid gap-4 ${view === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {view !== 'preview' && (
          <div className="panel-card p-4 space-y-2">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold">HTML Source Code</span>
              <span className="font-mono">{html.length.toLocaleString()} chars</span>
            </div>
            <textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              placeholder={'<!DOCTYPE html>\n<html>\n  <body>\n    <h1>Paste HTML here or fetch a CORS-enabled URL</h1>\n  </body>\n</html>'}
              className="input-field font-mono text-xs h-96 resize-y"
              spellCheck={false}
            />
          </div>
        )}

        {view !== 'code' && (
          <div className="panel-card p-4 space-y-2">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="font-semibold">Sandboxed Live Preview</span>
              <span className="text-[10px] rounded-full bg-emerald-500/10 text-emerald-500 px-2 py-0.5 font-semibold">
                Scripts Disabled
              </span>
            </div>
            <div className="rounded-xl border overflow-hidden bg-white h-96" style={{ borderColor: 'var(--border)' }}>
              <iframe
                title="HTML Live Preview"
                sandbox=""
                srcDoc={html || '<p style="font-family:sans-serif;color:#64748b;padding:24px;">Preview renders here safely with scripts disabled.</p>'}
                className="w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
