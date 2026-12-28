import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, Copy, Download, Languages, Loader2, Upload, AlertTriangle } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/lib/i18n/translations';
import { OFFLINE_PHRASEBOOK } from '@/lib/text/languageTools';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

export function TranslatorWorkspace() {
  const { notify } = useToast();
  const [sourceLang, setSourceLang] = useState<LanguageCode>('en');
  const [targetLang, setTargetLang] = useState<LanguageCode>('hi');
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [endpoint, setEndpoint] = useState('/api/translate');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ from: string; to: string; src: string; out: string }>>([]);

  const wordCount = useMemo(() => (sourceText.trim() ? sourceText.trim().split(/\s+/).length : 0), [sourceText]);

  function swapLanguages() {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setSourceText(translatedText);
    setTranslatedText(sourceText);
  }

  async function handleTranslate() {
    const clean = sourceText.trim();
    if (!clean) return;
    setError(null);
    setLoading(true);

    // Check exact offline phrasebook match first (honest verified phrases)
    const exactPhrase = OFFLINE_PHRASEBOOK.find(
      (p) => p.translations[sourceLang].toLowerCase() === clean.toLowerCase()
    );
    if (exactPhrase) {
      const out = exactPhrase.translations[targetLang];
      setTranslatedText(out);
      setHistory((h) => [{ from: sourceLang, to: targetLang, src: clean, out }, ...h].slice(0, 10));
      setLoading(false);
      notify('Matched verified offline phrasebook entry', 'success');
      return;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, source: sourceLang, target: targetLang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Translation endpoint returned HTTP ${res.status}`);
      }
      if (!data.translatedText) {
        throw new Error('Endpoint did not return translatedText.');
      }
      setTranslatedText(data.translatedText);
      setHistory((h) => [{ from: sourceLang, to: targetLang, src: clean, out: data.translatedText }, ...h].slice(0, 10));
      notify('Translated via configured endpoint', 'success');
    } catch (err) {
      setError(
        `No full-text translation provider is currently configured (${err instanceof Error ? err.message : String(err)}). ImpToolKit never fakes machine translations. Use the verified Offline Phrasebook below, or configure an optional /api/translate endpoint (e.g. LibreTranslate or authorized provider).`
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setSourceText(text.slice(0, 20000));
      notify(`Loaded ${file.name}`, 'success');
    } catch {
      notify('Could not read file text', 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-300 flex gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Honest Translation Architecture:</strong> Full-sentence neural translation requires an internet connection and an optional translation server endpoint (configured below). Offline, you can instantly translate verified entries from our 18-language Common Phrasebook.
        </span>
      </div>

      {/* Controls */}
      <div className="panel-card p-4 flex flex-wrap items-center gap-3">
        <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value as LanguageCode)} className="input-field !w-44 text-xs">
          {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>)}
        </select>
        <button onClick={swapLanguages} className="btn-secondary !p-2" title="Swap languages">
          <ArrowLeftRight className="h-4 w-4" />
        </button>
        <select value={targetLang} onChange={(e) => setTargetLang(e.target.value as LanguageCode)} className="input-field !w-44 text-xs">
          {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>)}
        </select>

        <div className="flex-1 min-w-[180px]">
          <input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className="input-field font-mono text-xs" placeholder="/api/translate" />
        </div>

        <label className="btn-secondary text-xs cursor-pointer">
          <Upload className="h-3.5 w-3.5" /> Load .txt/.md
          <input type="file" accept=".txt,.md,.csv" onChange={handleFileUpload} className="hidden" />
        </label>

        <button onClick={handleTranslate} disabled={loading || !sourceText.trim()} className="btn-primary text-xs">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Languages className="h-3.5 w-3.5" />}
          Translate
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="font-semibold">Original Text</span>
            <span className="font-mono">{wordCount} words · {sourceText.length} chars</span>
          </div>
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Type text or click any offline phrase below..."
            className="input-field h-48 resize-y"
          />
          <button onClick={() => { setSourceText(''); setTranslatedText(''); }} className="btn-secondary !py-1 !px-2.5 text-xs">Clear</button>
        </div>

        <div className="panel-card p-4 space-y-2">
          <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="font-semibold">Translated Output</span>
            <div className="flex gap-1.5">
              <button
                onClick={async () => {
                  const ok = await copyToClipboard(translatedText);
                  notify(ok ? 'Copied translation' : 'Nothing to copy', ok ? 'success' : 'error');
                }}
                disabled={!translatedText}
                className="btn-secondary !py-1 !px-2 text-[11px]"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
              <button
                onClick={() => downloadText(translatedText, `translation-${targetLang}.txt`)}
                disabled={!translatedText}
                className="btn-secondary !py-1 !px-2 text-[11px]"
              >
                <Download className="h-3 w-3" /> Save
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={translatedText}
            placeholder="Translation output appears here..."
            className="input-field h-48 resize-y"
          />
        </div>
      </div>

      {/* Verified Offline Phrasebook */}
      <div className="panel-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm">
          <BookOpen className="h-4 w-4 text-emerald-500" />
          Verified 18-Language Offline Phrasebook (Instant Local Lookup)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {OFFLINE_PHRASEBOOK.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setSourceText(p.translations[sourceLang]);
                setTranslatedText(p.translations[targetLang]);
              }}
              className="rounded-xl border p-3 text-left text-xs hover:border-indigo-500/40 cursor-pointer transition-colors"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <p className="font-semibold">{p.translations[sourceLang]}</p>
              <p className="mt-1 text-indigo-400">{p.translations[targetLang]}</p>
            </button>
          ))}
        </div>
      </div>

      {history.length > 0 && (
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Recent History</p>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--border)' }}>
            {history.map((h, i) => (
              <div key={i} className="py-2 flex flex-wrap gap-2 justify-between">
                <span><strong>{h.from.toUpperCase()}→{h.to.toUpperCase()}:</strong> {h.src}</span>
                <span className="text-indigo-400">{h.out}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
