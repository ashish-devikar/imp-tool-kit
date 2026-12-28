import { useMemo, useState } from 'react';
import { analyzeText } from '@/lib/docs/textUtils';

const LIMITS = [
  { label: 'X / Twitter Post', max: 280 },
  { label: 'SEO Meta Title', max: 60 },
  { label: 'SEO Meta Description', max: 160 },
  { label: 'SMS Segment', max: 160 },
];

export function TextStatsWorkspace() {
  const [text, setText] = useState('ImpToolKit runs 128+ fast, free, privacy-first tools directly inside your browser. Zero uploads, zero API keys, and offline PWA support.');
  const stats = useMemo(() => analyzeText(text), [text]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          ['Words', stats.words],
          ['Characters', stats.characters],
          ['No Spaces', stats.charactersNoSpaces],
          ['Sentences', stats.sentences],
          ['Paragraphs', stats.paragraphs],
          ['UTF-8 Bytes', stats.bytesUtf8],
        ].map(([k, v]) => (
          <div key={String(k)} className="panel-card p-3.5 text-center">
            <p className="text-2xl font-bold font-mono text-indigo-400">{v}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{k}</p>
          </div>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder="Type or paste your text here..."
        className="input-field text-sm"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Detailed Breakdown</p>
          <div className="space-y-1.5 font-mono">
            <div className="flex justify-between"><span>Letters</span><span>{stats.letters}</span></div>
            <div className="flex justify-between"><span>Digits</span><span>{stats.digits}</span></div>
            <div className="flex justify-between"><span>Spaces</span><span>{stats.spaces}</span></div>
            <div className="flex justify-between"><span>Punctuation</span><span>{stats.punctuation}</span></div>
            <div className="flex justify-between"><span>Lines</span><span>{stats.lines}</span></div>
            <div className="flex justify-between"><span>Reading time</span><span>~{stats.readingTimeMin} min</span></div>
            <div className="flex justify-between"><span>Speaking time</span><span>~{stats.speakingTimeMin} min</span></div>
          </div>
        </div>

        <div className="panel-card p-4 space-y-2.5">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Platform Limits</p>
          {LIMITS.map((l) => {
            const pct = Math.min(100, (stats.characters / l.max) * 100);
            const over = stats.characters > l.max;
            return (
              <div key={l.label} className="space-y-1">
                <div className="flex justify-between">
                  <span>{l.label}</span>
                  <span className={`font-mono ${over ? 'text-red-500 font-semibold' : ''}`}>{stats.characters} / {l.max}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
                  <div className={`h-full ${over ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="panel-card p-4 space-y-2">
          <p className="font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Top Keywords</p>
          {stats.topKeywords.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>Type more words to analyze keyword density.</p>
          ) : (
            <div className="space-y-1.5">
              {stats.topKeywords.map((kw) => (
                <div key={kw.word} className="flex justify-between font-mono">
                  <span className="truncate">{kw.word}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{kw.count} ({kw.pct}%)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
