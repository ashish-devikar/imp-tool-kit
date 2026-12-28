import { useMemo, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { htmlToMarkdown, markdownToHtml } from '@/lib/docs/converters';
import { copyToClipboard, downloadText } from '@/lib/format';

export function MdHtmlWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'md-to-html' | 'html-to-md') || 'md-to-html';
  const [input, setInput] = useState(
    mode === 'md-to-html'
      ? '# Hello ImpToolKit\n\nWrite **GFM Markdown** with:\n- Live preview\n- Sanitized HTML via DOMPurify\n\n```js\nconsole.log("100% local!");\n```'
      : '<h1>Hello World</h1><p>Convert <strong>HTML</strong> cleanly into <em>Markdown</em>.</p><ul><li>Fast</li><li>Private</li></ul>'
  );
  const [tab, setTab] = useState<'preview' | 'code'>(mode === 'md-to-html' ? 'preview' : 'code');
  const toast = useToast();

  const converted = useMemo(() => {
    try {
      return mode === 'md-to-html' ? markdownToHtml(input, false) : htmlToMarkdown(input);
    } catch {
      return '';
    }
  }, [input, mode]);

  return (
    <div className="space-y-4">
      <div className="panel-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-2">
          {mode === 'md-to-html' && (
            <>
              <button onClick={() => setTab('preview')} className={tab === 'preview' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Rendered Preview</button>
              <button onClick={() => setTab('code')} className={tab === 'code' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Raw HTML</button>
            </>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={async () => { if (await copyToClipboard(converted)) toast.success('Copied output.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button
            onClick={() =>
              mode === 'md-to-html'
                ? downloadText(markdownToHtml(input, true), 'document.html', 'text/html')
                : downloadText(converted, 'document.md', 'text/markdown')
            }
            className="btn-primary !py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> {mode === 'md-to-html' ? 'Save Full HTML' : 'Save .md'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
            {mode === 'md-to-html' ? 'Markdown Input' : 'HTML Input'}
          </p>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={14} className="input-field font-mono text-xs" spellCheck={false} />
        </div>
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
            {mode === 'md-to-html' ? (tab === 'preview' ? 'Live Preview' : 'Sanitized HTML') : 'Markdown Output'}
          </p>
          {mode === 'md-to-html' && tab === 'preview' ? (
            <div
              className="prose prose-sm dark:prose-invert max-w-none overflow-auto max-h-[340px] p-3 rounded-xl border leading-relaxed [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_code]:font-mono [&_code]:text-xs"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
              dangerouslySetInnerHTML={{ __html: converted }}
            />
          ) : (
            <textarea value={converted} readOnly rows={14} className="input-field font-mono text-xs" />
          )}
        </div>
      </div>
    </div>
  );
}
