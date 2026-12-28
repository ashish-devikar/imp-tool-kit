import { useEffect, useMemo, useState } from 'react';
import { Calculator, Calendar, HeartPulse, Sigma, Wallet } from 'lucide-react';
import {
  calcFractionOp,
  calcPercentage,
  calcProfitLoss,
  convertTemp,
  evaluateExpression,
  gcd,
  isPrime,
  lcm,
} from '@/lib/calculators/mathEngine';
import {
  addSubtractDays,
  calcTimeDuration,
  calculateAge,
  calculateDateDiff,
  countWorkingDays,
  isLeapYear,
} from '@/lib/calculators/dateEngine';
import {
  calcBmi,
  calcBmr,
  calcBodyFatNavy,
  calcCompoundInterest,
  calcEmi,
  calcGratuity,
  calcIndiaIncomeTax,
  calcPf,
  calcRd,
  calcSalaryBreakdown,
  calcSimpleInterest,
  calcSip,
} from '@/lib/calculators/financeHealth';
import { formatINR } from '@/lib/gst/gstMath';

type CalcCategory = 'basic' | 'date' | 'finance' | 'math' | 'health';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CalculatorHubWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const [cat, setCat] = useState<CalcCategory>((preset?.tab as CalcCategory) || 'basic');
  const [sub, setSub] = useState<string>((preset?.sub as string) || 'scientific');

  useEffect(() => {
    if (preset?.tab) setCat(preset.tab as CalcCategory);
    if (preset?.sub) setSub(preset.sub as string);
  }, [preset?.tab, preset?.sub]);

  // Scientific / Standard
  const [expr, setExpr] = useState('(125 + 75) * sqrt(16)');
  const exprResult = useMemo(() => {
    try {
      return { value: String(evaluateExpression(expr)), error: null };
    } catch (e) {
      return { value: null, error: e instanceof Error ? e.message : 'Invalid expression' };
    }
  }, [expr]);

  // Percentage / Discount / Profit
  const [pctA, setPctA] = useState('15');
  const [pctB, setPctB] = useState('2500');
  const [cp, setCp] = useState('800');
  const [sp, setSp] = useState('1000');

  // Fraction & Ratio & Average
  const [fN1, setFN1] = useState('1');
  const [fD1, setFD1] = useState('2');
  const [fN2, setFN2] = useState('1');
  const [fD2, setFD2] = useState('3');
  const [fOp, setFOp] = useState<'+' | '-' | '*' | '/'>('+');
  const [avgInput, setAvgInput] = useState('10, 20, 35, 45, 50');

  // Currency (manual rate)
  const [curAmount, setCurAmount] = useState('100');
  const [curRate, setCurRate] = useState('84.50');
  const [curFrom, setCurFrom] = useState('USD');
  const [curTo, setCurTo] = useState('INR');

  // Date & Age
  const [dob, setDob] = useState('1995-08-15');
  const [dStart, setDStart] = useState('2026-01-01');
  const [dEnd, setDEnd] = useState(todayIso());
  const [deltaDays, setDeltaDays] = useState('90');
  const [tStart, setTStart] = useState('09:30');
  const [tEnd, setTEnd] = useState('18:15');
  const [leapYr, setLeapYr] = useState('2024');

  // Finance
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('9.5');
  const [years, setYears] = useState('5');
  const [monthly, setMonthly] = useState('10000');
  const [ctc, setCtc] = useState('1200000');
  const [deductions, setDeductions] = useState('150000');

  // Math
  const [mathN1, setMathN1] = useState('24');
  const [mathN2, setMathN2] = useState('36');
  const [geomA, setGeomA] = useState('10');
  const [geomB, setGeomB] = useState('6');
  const [speedDist, setSpeedDist] = useState('120');
  const [speedTime, setSpeedTime] = useState('2.5');

  // Health
  const [weightKg, setWeightKg] = useState('70');
  const [heightCm, setHeightCm] = useState('175');
  const [ageNum, setAgeNum] = useState('28');
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [activity, setActivity] = useState('1.55');
  const [neckCm, setNeckCm] = useState('38');
  const [waistCm, setWaistCm] = useState('84');
  const [hipCm, setHipCm] = useState('96');
  const [tempVal, setTempVal] = useState('37');
  const [tempUnit, setTempUnit] = useState<'C' | 'F' | 'K'>('C');

  const tabs: Array<{ id: CalcCategory; label: string; icon: React.ReactNode; defaultSub: string }> = [
    { id: 'basic', label: 'Basic & Business', icon: <Calculator className="h-3.5 w-3.5" />, defaultSub: 'scientific' },
    { id: 'date', label: 'Date & Age', icon: <Calendar className="h-3.5 w-3.5" />, defaultSub: 'age' },
    { id: 'finance', label: 'Financial', icon: <Wallet className="h-3.5 w-3.5" />, defaultSub: 'emi' },
    { id: 'math', label: 'Math & Geometry', icon: <Sigma className="h-3.5 w-3.5" />, defaultSub: 'number' },
    { id: 'health', label: 'Health & Units', icon: <HeartPulse className="h-3.5 w-3.5" />, defaultSub: 'bmi' },
  ];

  const subOptions: Record<CalcCategory, Array<[string, string]>> = {
    basic: [
      ['scientific', 'Standard / Scientific'],
      ['percentage', 'Percentage & Discount'],
      ['profit', 'Profit, Loss & Margin'],
      ['fraction', 'Fraction, Ratio & Avg'],
      ['interest', 'Simple & Compound'],
      ['currency', 'Currency Converter'],
    ],
    date: [
      ['age', 'Age & Birthday'],
      ['diff', 'Date Diff & Working Days'],
      ['add', 'Add / Subtract Days'],
      ['time', 'Time Duration & Leap Year'],
    ],
    finance: [
      ['emi', 'Loan / Home / Car EMI'],
      ['sip', 'SIP, FD & RD'],
      ['tax', 'Income Tax (India)'],
      ['salary', 'Salary & Take-Home'],
      ['pf', 'PF & Gratuity'],
    ],
    math: [
      ['number', 'Sqrt, Cbrt, Power, Prime, LCM/HCF'],
      ['geometry', 'Area, Volume & Speed'],
    ],
    health: [
      ['bmi', 'BMI, BMR & Calories'],
      ['bodyfat', 'Body Fat (US Navy)'],
      ['convert', 'Height/Weight & Temp'],
    ],
  };

  const fracResult = useMemo(() => {
    try {
      return calcFractionOp(Number(fN1) || 0, Number(fD1) || 1, Number(fN2) || 0, Number(fD2) || 1, fOp);
    } catch {
      return null;
    }
  }, [fN1, fD1, fN2, fD2, fOp]);

  const avgStats = useMemo(() => {
    const nums = avgInput.split(/[,\s]+/).map(Number).filter((n) => Number.isFinite(n));
    if (nums.length === 0) return { count: 0, sum: 0, avg: 0, min: 0, max: 0 };
    const sum = nums.reduce((a, b) => a + b, 0);
    return { count: nums.length, sum, avg: sum / nums.length, min: Math.min(...nums), max: Math.max(...nums) };
  }, [avgInput]);

  return (
    <div className="space-y-5">
      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setCat(t.id);
              setSub(t.defaultSub);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              cat === t.id ? 'bg-indigo-600 text-white' : 'btn-secondary !py-2 !px-3.5'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Sub-calculator pills */}
      <div className="flex flex-wrap gap-1.5">
        {subOptions[cat].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSub(id)}
            className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer border transition-colors ${
              sub === id ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-400' : 'hover:border-indigo-500/30'
            }`}
            style={sub === id ? undefined : { borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* WORKSPACE BODY */}
      <div className="panel-card p-5 space-y-5">
        {/* SCIENTIFIC */}
        {cat === 'basic' && sub === 'scientific' && (
          <div className="space-y-4">
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="input-field font-mono text-lg !py-3"
              placeholder="e.g. sin(30) + 2^8 / 4"
            />
            <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              <p className="text-[11px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>Result</p>
              {exprResult.error ? (
                <p className="text-sm text-red-500 mt-1">{exprResult.error}</p>
              ) : (
                <p className="text-3xl font-extrabold font-mono text-indigo-400 mt-1">{exprResult.value}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['7', '8', '9', '+', '4', '5', '6', '-', '1', '2', '3', '*', '0', '.', '/', '^', '(', ')', 'sqrt(', 'sin(', 'cos(', 'log(', 'pi'].map((k) => (
                <button key={k} onClick={() => setExpr((e) => e + k)} className="btn-secondary !py-1.5 !px-3 font-mono text-xs">
                  {k}
                </button>
              ))}
              <button onClick={() => setExpr('')} className="btn-secondary !py-1.5 !px-3 text-xs !text-red-500">Clear</button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
              Safe expression parser (no eval). Supports sin/cos/tan (degrees), sqrt, cbrt, log, ln, exp, abs, pi, e.
            </p>
          </div>
        )}

        {/* PERCENTAGE */}
        {cat === 'basic' && sub === 'percentage' && (() => {
          const p = calcPercentage(Number(pctA) || 0, Number(pctB) || 0);
          const discounted = (Number(pctB) || 0) - p.percentOf;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs"><span>Value X (or Discount %)</span><input type="number" value={pctA} onChange={(e) => setPctA(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Value Y (or Price)</span><input type="number" value={pctB} onChange={(e) => setPctB(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  [`${pctA}% of ${pctB}`, p.percentOf.toFixed(2)],
                  [`After ${pctA}% Discount`, discounted.toFixed(2)],
                  [`${pctA} is what % of ${pctB}`, `${p.whatPercent.toFixed(2)}%`],
                  [`Change ${pctA} → ${pctB}`, `${p.percentChange.toFixed(2)}%`],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>{label}</p>
                    <p className="font-mono text-xl font-bold mt-1">{val}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* PROFIT / LOSS */}
        {cat === 'basic' && sub === 'profit' && (() => {
          const pl = calcProfitLoss(Number(cp) || 0, Number(sp) || 0);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs"><span>Cost Price (₹)</span><input type="number" value={cp} onChange={(e) => setCp(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Selling Price (₹)</span><input type="number" value={sp} onChange={(e) => setSp(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>{pl.isProfit ? 'Profit' : 'Loss'}</p>
                  <p className={`font-mono text-2xl font-bold mt-1 ${pl.isProfit ? 'text-emerald-500' : 'text-red-500'}`}>{formatINR(Math.abs(pl.diff))}</p>
                </div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Markup % (on Cost)</p>
                  <p className="font-mono text-2xl font-bold mt-1">{pl.markupPercent.toFixed(2)}%</p>
                </div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Margin % (on Selling)</p>
                  <p className="font-mono text-2xl font-bold mt-1">{pl.marginPercent.toFixed(2)}%</p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* FRACTION / RATIO / AVG */}
        {cat === 'basic' && sub === 'fraction' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" value={fN1} onChange={(e) => setFN1(e.target.value)} className="input-field !w-20 font-mono" />
              <span>/</span>
              <input type="number" value={fD1} onChange={(e) => setFD1(e.target.value)} className="input-field !w-20 font-mono" />
              <select value={fOp} onChange={(e) => setFOp(e.target.value as '+' | '-' | '*' | '/')} className="input-field !w-16 font-mono">
                <option value="+">+</option><option value="-">-</option><option value="*">×</option><option value="/">÷</option>
              </select>
              <input type="number" value={fN2} onChange={(e) => setFN2(e.target.value)} className="input-field !w-20 font-mono" />
              <span>/</span>
              <input type="number" value={fD2} onChange={(e) => setFD2(e.target.value)} className="input-field !w-20 font-mono" />
              <span className="font-mono font-bold text-indigo-400">
                = {fracResult ? `${fracResult.num}/${fracResult.den} (${fracResult.decimal.toFixed(4)})` : 'Error'}
              </span>
            </div>
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
              <label className="text-xs font-semibold">Average &amp; Ratio Dataset (comma/space separated)</label>
              <input value={avgInput} onChange={(e) => setAvgInput(e.target.value)} className="input-field font-mono" />
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                Count: {avgStats.count} · Sum: {avgStats.sum.toFixed(2)} · Average: <strong>{avgStats.avg.toFixed(2)}</strong> · Min: {avgStats.min} · Max: {avgStats.max} · Ratio (1st:2nd): {Number(fN1) / (gcd(Number(fN1), Number(fN2)) || 1)}:{Number(fN2) / (gcd(Number(fN1), Number(fN2)) || 1)}
              </p>
            </div>
          </div>
        )}

        {/* SIMPLE & COMPOUND INTEREST */}
        {cat === 'basic' && sub === 'interest' && (() => {
          const si = calcSimpleInterest(Number(principal) || 0, Number(rate) || 0, Number(years) || 0);
          const ci = calcCompoundInterest(Number(principal) || 0, Number(rate) || 0, Number(years) || 0, 4);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs"><span>Principal (₹)</span><input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Annual Rate (%)</span><input type="number" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Time (Years)</span><input type="number" step="0.5" value={years} onChange={(e) => setYears(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                  <p className="text-xs font-semibold">Simple Interest</p>
                  <p className="font-mono text-2xl font-bold mt-1">{formatINR(si.total)}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Interest: {formatINR(si.interest)}</p>
                </div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                  <p className="text-xs font-semibold">Compound Interest (Quarterly)</p>
                  <p className="font-mono text-2xl font-bold mt-1 text-emerald-500">{formatINR(ci.total)}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Interest: {formatINR(ci.interest)}</p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* CURRENCY (offline editable rate) */}
        {cat === 'basic' && sub === 'currency' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs"><span>Amount</span><input type="number" value={curAmount} onChange={(e) => setCurAmount(e.target.value)} className="input-field font-mono" /></label>
              <label className="space-y-1 text-xs"><span>From</span><input value={curFrom} onChange={(e) => setCurFrom(e.target.value.toUpperCase())} className="input-field font-mono" /></label>
              <label className="space-y-1 text-xs"><span>To</span><input value={curTo} onChange={(e) => setCurTo(e.target.value.toUpperCase())} className="input-field font-mono" /></label>
              <label className="space-y-1 text-xs"><span>Exchange Rate (1 {curFrom} = ? {curTo})</span><input type="number" step="0.01" value={curRate} onChange={(e) => setCurRate(e.target.value)} className="input-field font-mono" /></label>
            </div>
            <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
              <p className="font-mono text-2xl font-bold">
                {curAmount} {curFrom} = {((Number(curAmount) || 0) * (Number(curRate) || 0)).toFixed(2)} {curTo}
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-soft)' }}>
                Offline mode: uses your entered exchange rate (no live FX API called). Verify current bank/RBI spot rates before transactions.
              </p>
            </div>
          </div>
        )}

        {/* DATE & AGE */}
        {cat === 'date' && sub === 'age' && (() => {
          let age;
          try { age = calculateAge(dob); } catch { age = null; }
          return (
            <div className="space-y-4">
              <label className="block max-w-xs space-y-1 text-xs"><span>Date of Birth</span><input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="input-field" /></label>
              {age && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Exact Age</p>
                    <p className="font-mono text-xl font-bold mt-1">{age.years}y {age.months}m {age.days}d</p>
                  </div>
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Total Days Lived</p>
                    <p className="font-mono text-xl font-bold mt-1">{age.totalDays.toLocaleString()} days</p>
                  </div>
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Birthday Countdown</p>
                    <p className="font-mono text-xl font-bold mt-1 text-indigo-400">{age.daysToBirthday} days ({age.nextBirthdayIso})</p>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {cat === 'date' && sub === 'diff' && (() => {
          let diff, work;
          try { diff = calculateDateDiff(dStart, dEnd); work = countWorkingDays(dStart, dEnd); } catch { diff = null; work = null; }
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                <label className="space-y-1 text-xs"><span>Start Date</span><input type="date" value={dStart} onChange={(e) => setDStart(e.target.value)} className="input-field" /></label>
                <label className="space-y-1 text-xs"><span>End Date</span><input type="date" value={dEnd} onChange={(e) => setDEnd(e.target.value)} className="input-field" /></label>
              </div>
              {diff && work && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Duration</p><p className="font-mono font-bold mt-1">{diff.years}y {diff.months}m {diff.days}d</p></div>
                  <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Days Between</p><p className="font-mono font-bold mt-1">{diff.totalDays}</p></div>
                  <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Working Days</p><p className="font-mono font-bold mt-1 text-emerald-500">{work.workingDays}</p></div>
                  <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Weekend Days</p><p className="font-mono font-bold mt-1">{work.weekendDays}</p></div>
                </div>
              )}
            </div>
          );
        })()}

        {cat === 'date' && sub === 'add' && (() => {
          let res = '';
          try { res = addSubtractDays(dStart, Number(deltaDays) || 0); } catch { res = 'Invalid date'; }
          return (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                <label className="space-y-1 text-xs"><span>Base Date</span><input type="date" value={dStart} onChange={(e) => setDStart(e.target.value)} className="input-field" /></label>
                <label className="space-y-1 text-xs"><span>Days to Add (+ or -)</span><input type="number" value={deltaDays} onChange={(e) => setDeltaDays(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <p className="font-mono text-2xl font-bold text-indigo-400">Result Date: {res}</p>
            </div>
          );
        })()}

        {cat === 'date' && sub === 'time' && (() => {
          let td;
          try { td = calcTimeDuration(tStart, tEnd); } catch { td = null; }
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-lg">
                <label className="space-y-1 text-xs"><span>Start Time</span><input type="time" value={tStart} onChange={(e) => setTStart(e.target.value)} className="input-field" /></label>
                <label className="space-y-1 text-xs"><span>End Time</span><input type="time" value={tEnd} onChange={(e) => setTEnd(e.target.value)} className="input-field" /></label>
                <label className="space-y-1 text-xs"><span>Leap Year Check</span><input type="number" value={leapYr} onChange={(e) => setLeapYr(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <p className="font-mono text-sm">
                Duration: <strong>{td ? `${td.hours}h ${td.minutes}m (${td.totalMinutes} mins)` : '—'}</strong> · {leapYr}: <strong>{isLeapYear(Number(leapYr) || 0) ? 'Leap Year (366 days)' : 'Common Year (365 days)'}</strong>
              </p>
            </div>
          );
        })()}

        {/* FINANCE */}
        {cat === 'finance' && sub === 'emi' && (() => {
          const res = calcEmi(Number(principal) || 0, Number(rate) || 0, Math.round((Number(years) || 1) * 12));
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs"><span>Loan Amount (₹)</span><input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Interest Rate (% p.a.)</span><input type="number" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Tenure (Years)</span><input type="number" step="0.5" value={years} onChange={(e) => setYears(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">Monthly EMI</p><p className="font-mono text-2xl font-bold text-indigo-400 mt-1">{formatINR(res.emi)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">Total Interest</p><p className="font-mono text-xl font-bold mt-1">{formatINR(res.totalInterest)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">Total Payable</p><p className="font-mono text-xl font-bold mt-1">{formatINR(res.totalPayment)}</p></div>
              </div>
            </div>
          );
        })()}

        {cat === 'finance' && sub === 'sip' && (() => {
          const sip = calcSip(Number(monthly) || 0, Number(rate) || 0, Number(years) || 1);
          const fd = calcCompoundInterest(Number(principal) || 0, Number(rate) || 0, Number(years) || 1, 4);
          const rd = calcRd(Number(monthly) || 0, Number(rate) || 0, Math.round((Number(years) || 1) * 12));
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="space-y-1 text-xs"><span>Monthly SIP / RD (₹)</span><input type="number" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>FD Lump Sum (₹)</span><input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Expected Return (%)</span><input type="number" step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Years</span><input type="number" value={years} onChange={(e) => setYears(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs font-semibold">SIP Future Value</p><p className="font-mono text-xl font-bold text-emerald-500 mt-1">{formatINR(sip.futureValue)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Invested: {formatINR(sip.invested)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs font-semibold">FD Maturity (Quarterly)</p><p className="font-mono text-xl font-bold mt-1">{formatINR(fd.total)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Interest: {formatINR(fd.interest)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs font-semibold">RD Maturity</p><p className="font-mono text-xl font-bold mt-1">{formatINR(rd.maturity)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Interest: {formatINR(rd.interest)}</p></div>
              </div>
            </div>
          );
        })()}

        {cat === 'finance' && sub === 'tax' && (() => {
          const tax = calcIndiaIncomeTax(Number(ctc) || 0, Number(deductions) || 0);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                <label className="space-y-1 text-xs"><span>Annual Gross Income (₹)</span><input type="number" value={ctc} onChange={(e) => setCtc(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Old Regime Deductions 80C/80D/HRA (₹)</span><input type="number" value={deductions} onChange={(e) => setDeductions(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">New Regime Est. Tax (incl. 4% cess)</p><p className="font-mono text-2xl font-bold mt-1">{formatINR(tax.taxNew)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Taxable: {formatINR(tax.taxableNew)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">Old Regime Est. Tax (incl. 4% cess)</p><p className="font-mono text-2xl font-bold mt-1">{formatINR(tax.taxOld)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Taxable: {formatINR(tax.taxableOld)}</p></div>
              </div>
              <p className="text-xs font-semibold text-emerald-500">Lower estimate: {tax.recommended} (saves approx. {formatINR(tax.savings)})</p>
              <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Disclaimer: Illustrative Indian Income Tax estimate only (ignores surcharge/special capital gains). Consult a CA before filing.</p>
            </div>
          );
        })()}

        {cat === 'finance' && sub === 'salary' && (() => {
          const s = calcSalaryBreakdown(Number(ctc) || 0);
          return (
            <div className="space-y-4">
              <label className="block max-w-xs space-y-1 text-xs"><span>Annual CTC (₹)</span><input type="number" value={ctc} onChange={(e) => setCtc(e.target.value)} className="input-field font-mono" /></label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Est. Monthly Take-Home</p><p className="font-mono text-lg font-bold text-emerald-500 mt-1">{formatINR(s.takeHomeMonthly)}</p></div>
                <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Basic / mo (40%)</p><p className="font-mono font-bold mt-1">{formatINR(s.basicMonthly)}</p></div>
                <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Employee PF / mo</p><p className="font-mono font-bold mt-1">{formatINR(s.pfMonthly)}</p></div>
                <div className="rounded-xl p-3.5 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-[11px]">Est. TDS / mo</p><p className="font-mono font-bold mt-1">{formatINR(s.taxMonthly)}</p></div>
              </div>
            </div>
          );
        })()}

        {cat === 'finance' && sub === 'pf' && (() => {
          const pf = calcPf(Number(monthly) || 0, 12, 12, Number(years) || 10, 8.25);
          const grat = calcGratuity(Number(monthly) || 0, Number(years) || 5);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                <label className="space-y-1 text-xs"><span>Monthly Basic + DA (₹)</span><input type="number" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Years of Service</span><input type="number" value={years} onChange={(e) => setYears(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs font-semibold">EPF Est. Maturity (8.25%)</p><p className="font-mono text-2xl font-bold mt-1 text-indigo-400">{formatINR(pf.maturityBalance)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Monthly total: {formatINR(pf.monthlyContribution)}</p></div>
                <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs font-semibold">Gratuity Estimate</p><p className="font-mono text-2xl font-bold mt-1">{formatINR(grat.amount)}</p><p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{grat.eligible ? 'Eligible (5+ years)' : 'Typically requires 5+ years of service'}</p></div>
              </div>
            </div>
          );
        })()}

        {/* MATH */}
        {cat === 'math' && sub === 'number' && (() => {
          const a = Number(mathN1) || 0;
          const b = Number(mathN2) || 0;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                <label className="space-y-1 text-xs"><span>Number A</span><input type="number" value={mathN1} onChange={(e) => setMathN1(e.target.value)} className="input-field font-mono" /></label>
                <label className="space-y-1 text-xs"><span>Number B</span><input type="number" value={mathN2} onChange={(e) => setMathN2(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                {[
                  ['√A', a >= 0 ? Math.sqrt(a).toFixed(4) : 'NaN'],
                  ['∛A', Math.cbrt(a).toFixed(4)],
                  ['A^2', (a * a).toFixed(2)],
                  ['LCM(A,B)', String(lcm(a, b))],
                  ['HCF/GCD', String(gcd(a, b))],
                  ['A Prime?', isPrime(a) ? 'YES' : 'NO'],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
                    <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>{label}</p>
                    <p className="font-mono font-bold mt-1">{val}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {cat === 'math' && sub === 'geometry' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs"><span>Length / Radius (a)</span><input type="number" value={geomA} onChange={(e) => setGeomA(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Width / Height (b)</span><input type="number" value={geomB} onChange={(e) => setGeomB(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                Rect Area: {((Number(geomA) || 0) * (Number(geomB) || 0)).toFixed(2)} · Circle Area (r=a): {(Math.PI * (Number(geomA) || 0) ** 2).toFixed(2)} · Cylinder Vol: {(Math.PI * (Number(geomA) || 0) ** 2 * (Number(geomB) || 0)).toFixed(2)}
              </p>
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs"><span>Distance (km)</span><input type="number" value={speedDist} onChange={(e) => setSpeedDist(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Time (hours)</span><input type="number" step="0.1" value={speedTime} onChange={(e) => setSpeedTime(e.target.value)} className="input-field font-mono" /></label>
              </div>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                Speed: <strong>{Number(speedTime) > 0 ? ((Number(speedDist) || 0) / Number(speedTime)).toFixed(2) : 0} km/h</strong>
              </p>
            </div>
          </div>
        )}

        {/* HEALTH & UNITS */}
        {cat === 'health' && sub === 'bmi' && (() => {
          let bmiRes, bmrRes;
          try {
            bmiRes = calcBmi(Number(weightKg) || 0, Number(heightCm) || 0);
            bmrRes = calcBmr(Number(weightKg) || 0, Number(heightCm) || 0, Number(ageNum) || 25, sex, Number(activity) || 1.375);
          } catch {
            bmiRes = null;
            bmrRes = null;
          }
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <label className="text-xs"><span>Weight (kg)</span><input type="number" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Height (cm)</span><input type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Age</span><input type="number" value={ageNum} onChange={(e) => setAgeNum(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Sex</span><select value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female')} className="input-field"><option value="male">Male</option><option value="female">Female</option></select></label>
                <label className="text-xs"><span>Activity</span><select value={activity} onChange={(e) => setActivity(e.target.value)} className="input-field"><option value="1.2">Sedentary</option><option value="1.375">Light</option><option value="1.55">Moderate</option><option value="1.725">Active</option></select></label>
              </div>
              {bmiRes && bmrRes && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">BMI</p><p className="font-mono text-2xl font-bold mt-1">{bmiRes.bmi}</p><p className="text-xs text-indigo-400">{bmiRes.category}</p></div>
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">BMR (Resting)</p><p className="font-mono text-2xl font-bold mt-1">{bmrRes.bmr} kcal</p></div>
                  <div className="rounded-xl p-4 border" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}><p className="text-xs">Daily Calories (TDEE)</p><p className="font-mono text-2xl font-bold mt-1 text-emerald-500">{bmrRes.tdee} kcal</p></div>
                </div>
              )}
              <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>Health disclaimer: Informational estimates only — not medical advice.</p>
            </div>
          );
        })()}

        {cat === 'health' && sub === 'bodyfat' && (() => {
          let bf: number | null = null;
          try { bf = calcBodyFatNavy(sex, Number(heightCm) || 0, Number(neckCm) || 0, Number(waistCm) || 0, Number(hipCm) || 0); } catch { bf = null; }
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <label className="text-xs"><span>Sex</span><select value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female')} className="input-field"><option value="male">Male</option><option value="female">Female</option></select></label>
                <label className="text-xs"><span>Height (cm)</span><input type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Neck (cm)</span><input type="number" value={neckCm} onChange={(e) => setNeckCm(e.target.value)} className="input-field font-mono" /></label>
                <label className="text-xs"><span>Waist (cm)</span><input type="number" value={waistCm} onChange={(e) => setWaistCm(e.target.value)} className="input-field font-mono" /></label>
                {sex === 'female' && <label className="text-xs"><span>Hip (cm)</span><input type="number" value={hipCm} onChange={(e) => setHipCm(e.target.value)} className="input-field font-mono" /></label>}
              </div>
              <p className="font-mono text-2xl font-bold text-indigo-400">Est. Body Fat: {bf !== null ? `${bf}%` : 'Check measurements'}</p>
            </div>
          );
        })()}

        {cat === 'health' && sub === 'convert' && (() => {
          const t = convertTemp(Number(tempVal) || 0, tempUnit);
          const kg = Number(weightKg) || 0;
          const cm = Number(heightCm) || 0;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input type="number" value={tempVal} onChange={(e) => setTempVal(e.target.value)} className="input-field font-mono" />
                  <select value={tempUnit} onChange={(e) => setTempUnit(e.target.value as 'C' | 'F' | 'K')} className="input-field !w-24"><option value="C">°C</option><option value="F">°F</option><option value="K">K</option></select>
                </div>
                <p className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{t.C} °C = {t.F} °F = {t.K} K</p>
              </div>
              <div className="space-y-2 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                <p>Weight: {kg} kg = {(kg * 2.20462).toFixed(2)} lb</p>
                <p>Height: {cm} cm = {(cm / 2.54).toFixed(2)} in = {Math.floor(cm / 30.48)}&apos; {Math.round((cm % 30.48) / 2.54)}&quot;</p>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
