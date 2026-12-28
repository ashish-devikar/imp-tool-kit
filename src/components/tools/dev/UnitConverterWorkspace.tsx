import { useState } from 'react';
import { ArrowLeftRight, Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { convertUnit, UNIT_CATEGORIES, type UnitCategory } from '@/lib/dev/units';
import { copyToClipboard } from '@/lib/format';

export function UnitConverterWorkspace() {
  const [cat, setCat] = useState<UnitCategory>('length');
  const [value, setValue] = useState('1');
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('ft');
  const toast = useToast();

  const handleCat = (next: UnitCategory) => {
    setCat(next);
    const units = UNIT_CATEGORIES[next].units;
    setFrom(units[0].id);
    setTo(units[1]?.id || units[0].id);
  };

  const num = Number(value);
  const result = convertUnit(cat, num, from, to);
  const formatted = Number.isFinite(result) ? Number(result.toPrecision(10)).toString() : '—';
  const units = UNIT_CATEGORIES[cat].units;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((k) => (
          <button
            key={k}
            onClick={() => handleCat(k)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium border cursor-pointer ${cat === k ? 'bg-indigo-600 text-white border-indigo-600' : ''}`}
            style={cat === k ? undefined : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {UNIT_CATEGORIES[k].label}
          </button>
        ))}
      </div>

      <div className="panel-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
          <div className="space-y-2">
            <select value={from} onChange={(e) => setFrom(e.target.value)} className="input-field">
              {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
            <input type="number" value={value} onChange={(e) => setValue(e.target.value)} className="input-field font-mono text-lg" />
          </div>

          <button onClick={() => { setFrom(to); setTo(from); }} className="btn-secondary h-[42px]" title="Swap units">
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div className="space-y-2">
            <select value={to} onChange={(e) => setTo(e.target.value)} className="input-field">
              {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
            <div className="flex gap-2">
              <input value={formatted} readOnly className="input-field font-mono text-lg text-indigo-400 font-semibold" />
              <button onClick={async () => { if (await copyToClipboard(formatted)) toast.success('Copied result.'); }} className="btn-secondary"><Copy className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
