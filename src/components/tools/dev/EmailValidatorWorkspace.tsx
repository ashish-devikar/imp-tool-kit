import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  MailCheck,
  Trash2,
  Upload,
  XCircle,
  CopyCheck,
} from 'lucide-react';
import {
  formatEmailResultsCsv,
  validateBulkEmails,
  type EmailStatus,
} from '@/lib/text/emailValidator';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

const SAMPLE_EMAILS = [
  'alice@example.com',
  'bob.smith@company.org',
  'ALICE@example.com',
  'missing-at-symbol.com',
  'bad..dots@example.com',
  'charlie@domain',
  'dev+tag@sub.domain.co.in',
  'trailing.dot.@example.com',
  '',
  'two@@example.com',
].join('\n');

export function EmailValidatorWorkspace() {
  const { notify } = useToast();
  const [input, setInput] = useState(SAMPLE_EMAILS);
  const [filter, setFilter] = useState<'all' | EmailStatus>('all');

  const summary = useMemo(() => validateBulkEmails(input), [input]);

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return summary.entries;
    return summary.entries.filter((e) => e.status === filter);
  }, [summary.entries, filter]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setInput(text);
      notify(`Loaded ${file.name}`, 'success');
    } catch {
      notify('Could not read uploaded file.', 'error');
    }
    e.target.value = '';
  }

  async function handleCopyValid() {
    if (summary.validEmails.length === 0) {
      notify('No valid emails to copy.', 'info');
      return;
    }
    const ok = await copyToClipboard(summary.validEmails.join('\n'));
    notify(
      ok ? `Copied ${summary.validEmails.length} valid email(s)` : 'Copy failed',
      ok ? 'success' : 'error'
    );
  }

  function handleDownloadCsv() {
    if (filteredEntries.length === 0) return;
    const csv = formatEmailResultsCsv(filteredEntries);
    downloadText(csv, `email-validation-${filter}.csv`, 'text/csv;charset=utf-8');
    notify(`Downloaded ${filteredEntries.length} row(s) as CSV`, 'success');
  }

  function handleDownloadTxt() {
    if (summary.validEmails.length === 0) {
      notify('No valid emails available to download.', 'info');
      return;
    }
    downloadText(summary.validEmails.join('\n'), 'valid-emails.txt', 'text/plain;charset=utf-8');
    notify(`Downloaded ${summary.validEmails.length} valid email(s) as TXT`, 'success');
  }

  function handleClear() {
    setInput('');
    setFilter('all');
  }

  return (
    <div className="space-y-5">
      {/* Honest Format vs Deliverability Notice */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-300 flex gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Syntax &amp; Format Validation Only:</strong> Checks run 100% locally in your browser without sending your email lists to any external server. Format validation cannot confirm whether a domain accepts mail (MX records) or whether a specific mailbox actually exists.
        </span>
      </div>

      {/* Input Panel */}
      <div className="panel-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <MailCheck className="h-4 w-4 text-indigo-400" />
            Single or Bulk Email Input
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-secondary !py-1.5 !px-3 text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Upload TXT/CSV
              <input type="file" accept=".txt,.csv,text/plain,text/csv" onChange={handleFileUpload} className="hidden" />
            </label>
            <button onClick={() => setInput(SAMPLE_EMAILS)} className="btn-secondary !py-1.5 !px-3 text-xs">
              Load Sample
            </button>
            <button onClick={handleClear} disabled={!input} className="btn-secondary !py-1.5 !px-3 text-xs !text-red-500">
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste one or many email addresses separated by new lines, commas, or semicolons..."
          className="input-field font-mono text-xs h-44 resize-y"
          spellCheck={false}
        />
        <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
          Separators supported: new lines, commas (<code>,</code>), and semicolons (<code>;</code>). Duplicate detection is case-insensitive.
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Checked', value: summary.totalEntries, color: 'text-indigo-400' },
          { label: 'Valid Format', value: summary.validCount, color: 'text-emerald-500' },
          { label: 'Invalid Format', value: summary.invalidCount, color: 'text-red-500' },
          { label: 'Duplicates', value: summary.duplicateCount, color: 'text-amber-500' },
          { label: 'Empty Entries', value: summary.emptyCount, color: 'text-slate-400' },
        ].map((card) => (
          <div key={card.label} className="panel-card p-3.5 text-center">
            <p className="text-[11px] font-medium" style={{ color: 'var(--text-soft)' }}>{card.label}</p>
            <p className={`font-mono text-2xl font-extrabold mt-0.5 ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filter & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs mr-1" style={{ color: 'var(--text-muted)' }}>
            <Filter className="h-3.5 w-3.5" /> Filter:
          </span>
          {([
            ['all', `All (${summary.totalEntries})`],
            ['valid', `Valid (${summary.validCount})`],
            ['invalid', `Invalid (${summary.invalidCount})`],
            ['duplicate', `Duplicates (${summary.duplicateCount})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer border transition-colors ${
                filter === key ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:border-indigo-500/40'
              }`}
              style={filter === key ? undefined : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleCopyValid} disabled={summary.validCount === 0} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Copy className="h-3.5 w-3.5" /> Copy Valid ({summary.validCount})
          </button>
          <button onClick={handleDownloadTxt} disabled={summary.validCount === 0} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> Valid .txt
          </button>
          <button onClick={handleDownloadCsv} disabled={filteredEntries.length === 0} className="btn-primary !py-1.5 !px-3 text-xs">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export .csv
          </button>
        </div>
      </div>

      {/* Results Table */}
      <div className="panel-card overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {summary.totalEntries === 0
              ? 'Paste one or more email addresses above to validate their format.'
              : `No entries match the "${filter}" filter.`}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0" style={{ backgroundColor: 'var(--surface-2)' }}>
                <tr className="border-b text-left" style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
                  <th className="py-2.5 px-4">#</th>
                  <th className="py-2.5 px-4">Email Address</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {filteredEntries.map((entry, idx) => (
                  <tr key={`${entry.index}-${idx}`} className="hover:bg-indigo-500/[0.04]">
                    <td className="py-2.5 px-4 font-mono" style={{ color: 'var(--text-soft)' }}>{entry.index}</td>
                    <td className="py-2.5 px-4 font-mono font-medium break-all">{entry.raw}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {entry.status === 'valid' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-500 px-2.5 py-0.5 text-[11px] font-bold">
                          <CheckCircle2 className="h-3 w-3" /> Valid
                        </span>
                      )}
                      {entry.status === 'invalid' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 text-red-500 px-2.5 py-0.5 text-[11px] font-bold">
                          <XCircle className="h-3 w-3" /> Invalid
                        </span>
                      )}
                      {entry.status === 'duplicate' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-500 px-2.5 py-0.5 text-[11px] font-bold">
                          <CopyCheck className="h-3 w-3" /> Duplicate
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4" style={{ color: 'var(--text-muted)' }}>{entry.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
