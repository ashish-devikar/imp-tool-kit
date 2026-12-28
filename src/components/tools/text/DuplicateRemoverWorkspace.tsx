import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  ListFilter,
  Mail,
  Table2,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  runDuplicateRemover,
  type DuplicateMode,
} from '@/lib/text/duplicateRemover';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

const SAMPLES: Record<DuplicateMode, string> = {
  lines: 'Apple\nBanana\napple\n  Cherry  \n\nBanana\nDate\nCherry',
  words: 'fast local browser tools make fast privacy tools truly local and simple',
  emails: 'alice@example.com, bob@company.org\nALICE@example.com\nteam@imptoolkit.dev; bob@company.org',
  urls: 'https://example.com/docs/\nhttps://example.com/pricing\nhttps://example.com/docs\nHTTPS://EXAMPLE.COM/pricing\nhttps://imptoolkit.dev',
  csv: 'Name,Email,City\nAlice,alice@example.com,Pune\nBob,bob@example.com,Mumbai\nalice,alice@example.com,pune\nCharlie,charlie@example.com,Delhi',
};

const MODES: Array<{ id: DuplicateMode; label: string; icon: React.ReactNode }> = [
  { id: 'lines', label: 'Line Remover', icon: <ListFilter className="h-3.5 w-3.5" /> },
  { id: 'words', label: 'Word Remover', icon: <Type className="h-3.5 w-3.5" /> },
  { id: 'emails', label: 'Email Remover', icon: <Mail className="h-3.5 w-3.5" /> },
  { id: 'urls', label: 'URL Remover', icon: <Globe className="h-3.5 w-3.5" /> },
  { id: 'csv', label: 'CSV Row Remover', icon: <Table2 className="h-3.5 w-3.5" /> },
];

export function DuplicateRemoverWorkspace() {
  const { notify } = useToast();
  const [mode, setMode] = useState<DuplicateMode>('lines');
  const [input, setInput] = useState(SAMPLES.lines);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [ignoreEdgeSpaces, setIgnoreEdgeSpaces] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(true);
  const [trimExtraSpaces, setTrimExtraSpaces] = useState(false);
  const [preserveCsvHeader, setPreserveCsvHeader] = useState(true);

  const result = useMemo(
    () =>
      runDuplicateRemover(input, mode, {
        caseSensitive,
        ignoreEdgeSpaces,
        removeEmpty,
        trimExtraSpaces,
        preserveCsvHeader,
      }),
    [input, mode, caseSensitive, ignoreEdgeSpaces, removeEmpty, trimExtraSpaces, preserveCsvHeader]
  );

  function switchMode(next: DuplicateMode) {
    setMode(next);
    setInput(SAMPLES[next]);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setInput(text);
      if (file.name.toLowerCase().endsWith('.csv')) {
        setMode('csv');
      }
      notify(`Loaded ${file.name}`, 'success');
    } catch {
      notify('Could not read uploaded file.', 'error');
    }
    e.target.value = '';
  }

  async function handleCopy() {
    if (!result.output) return;
    const ok = await copyToClipboard(result.output);
    notify(ok ? 'Copied unique entries' : 'Copy failed', ok ? 'success' : 'error');
  }

  function handleDownload(ext: 'txt' | 'csv') {
    if (!result.output) return;
    const mime = ext === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
    const content =
      ext === 'csv' && mode !== 'csv'
        ? 'Entry\n' +
          result.output
            .split(/\r?\n/)
            .map((l) => `"${l.replace(/"/g, '""')}"`)
            .join('\n')
        : result.output;
    downloadText(content, `unique-${mode}.${ext}`, mime);
    notify(`Downloaded unique-${mode}.${ext}`, 'success');
  }

  return (
    <div className="space-y-4">
      {/* Mode selector tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => switchMode(m.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              mode === m.id ? 'bg-indigo-600 text-white shadow-sm' : 'btn-secondary !py-2 !px-3.5'
            }`}
          >
            {m.icon}
            {m.label}
          </button>
        ))}
      </div>

      {/* Options */}
      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
            Case-sensitive
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={ignoreEdgeSpaces} onChange={(e) => setIgnoreEdgeSpaces(e.target.checked)} />
            Ignore leading/trailing spaces
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={removeEmpty} onChange={(e) => setRemoveEmpty(e.target.checked)} />
            Remove empty lines
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={trimExtraSpaces} onChange={(e) => setTrimExtraSpaces(e.target.checked)} />
            Trim extra spaces
          </label>
          {mode === 'csv' && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={preserveCsvHeader} onChange={(e) => setPreserveCsvHeader(e.target.checked)} />
              Preserve CSV header row
            </label>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="btn-secondary !py-1.5 !px-3 text-xs cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Upload TXT/CSV
            <input type="file" accept=".txt,.csv,text/plain,text/csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <button onClick={() => setInput('')} disabled={!input} className="btn-secondary !py-1.5 !px-2.5 text-xs !text-red-500">
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-3">
        <div className="panel-card p-3.5 text-center">
          <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Total Entries</p>
          <p className="font-mono text-2xl font-extrabold mt-0.5">{result.totalCount}</p>
        </div>
        <div className="panel-card p-3.5 text-center">
          <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Unique Kept</p>
          <p className="font-mono text-2xl font-extrabold mt-0.5 text-emerald-500">{result.uniqueCount}</p>
        </div>
        <div className="panel-card p-3.5 text-center">
          <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Duplicates Removed</p>
          <p className="font-mono text-2xl font-extrabold mt-0.5 text-amber-500">{result.removedCount}</p>
        </div>
      </div>

      {/* Input / Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-soft)' }}>
            <span className="font-semibold uppercase tracking-wider">Input Data</span>
            <button onClick={() => setInput(SAMPLES[mode])} className="text-indigo-400 hover:underline cursor-pointer">
              Load Sample
            </button>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Paste ${mode} here or upload a TXT/CSV file...`}
            className="input-field font-mono text-xs h-72 resize-y"
            spellCheck={false}
          />
        </div>

        <div className="panel-card p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
              Cleaned Output (Order Preserved)
            </span>
            <div className="flex gap-1.5">
              <button onClick={handleCopy} disabled={!result.output} className="btn-secondary !py-1 !px-2.5 text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <button onClick={() => handleDownload('txt')} disabled={!result.output} className="btn-secondary !py-1 !px-2.5 text-xs">
                <Download className="h-3.5 w-3.5" /> .txt
              </button>
              <button onClick={() => handleDownload('csv')} disabled={!result.output} className="btn-primary !py-1 !px-2.5 text-xs">
                <FileSpreadsheet className="h-3.5 w-3.5" /> .csv
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={result.output}
            placeholder="Unique cleaned entries appear here..."
            className="input-field font-mono text-xs h-72 resize-y"
            spellCheck={false}
          />
        </div>
      </div>

      {/* Removed Duplicates Preview */}
      {result.removedItems.length > 0 && (
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
            Removed Duplicates ({result.removedItems.length})
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
            {result.removedItems.slice(0, 50).map((item, idx) => (
              <span
                key={idx}
                className="rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-300 px-2 py-0.5 font-mono text-[11px] break-all"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
