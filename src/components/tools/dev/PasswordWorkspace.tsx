import { useState } from 'react';
import { RefreshCw, Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { generatePassword, type PasswordOptions } from '@/lib/dev/crypto';
import { copyToClipboard } from '@/lib/format';

export function PasswordWorkspace() {
  const [opts, setOpts] = useState<PasswordOptions>({
    length: 20,
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: false,
  });
  const [result, setResult] = useState(() => generatePassword({ length: 20, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false }));
  const toast = useToast();

  const update = (patch: Partial<PasswordOptions>) => {
    const next = { ...opts, ...patch };
    setOpts(next);
    setResult(generatePassword(next));
  };

  const strengthColor =
    result.entropyBits >= 96 ? 'bg-emerald-500' :
    result.entropyBits >= 64 ? 'bg-cyan-500' :
    result.entropyBits >= 44 ? 'bg-amber-500' : 'bg-red-500';

  return (
    <div className="panel-card p-6 max-w-2xl space-y-5">
      <div className="flex items-center gap-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
        <code className="flex-1 font-mono text-base sm:text-lg break-all select-all">{result.password}</code>
        <button onClick={async () => { if (await copyToClipboard(result.password)) toast.success('Copied password.'); }} className="btn-secondary !p-2.5" title="Copy"><Copy className="h-4 w-4" /></button>
        <button onClick={() => setResult(generatePassword(opts))} className="btn-primary !p-2.5" title="Regenerate"><RefreshCw className="h-4 w-4" /></button>
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="font-semibold">Strength: {result.strength}</span>
          <span className="font-mono" style={{ color: 'var(--text-muted)' }}>~{result.entropyBits} bits entropy</span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
          <div className={`h-full transition-all ${strengthColor}`} style={{ width: `${Math.min(100, (result.entropyBits / 128) * 100)}%` }} />
        </div>
      </div>

      <label className="block space-y-1.5 text-xs">
        <span>Password Length: <strong className="font-mono text-indigo-400">{opts.length}</strong></span>
        <input type="range" min={8} max={96} value={opts.length} onChange={(e) => update({ length: Number(e.target.value) })} className="w-full range-slider" />
      </label>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        {(
          [
            ['upper', 'Uppercase (A–Z)'],
            ['lower', 'Lowercase (a–z)'],
            ['digits', 'Numbers (0–9)'],
            ['symbols', 'Symbols (!@#$…)'],
            ['excludeAmbiguous', 'Exclude 0/O/1/l/I'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            <input type="checkbox" checked={opts[k]} onChange={(e) => update({ [k]: e.target.checked })} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
