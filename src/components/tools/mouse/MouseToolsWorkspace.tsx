import { useEffect, useRef, useState } from 'react';
import { Gauge, MousePointerClick, Move, RotateCcw, ScrollText } from 'lucide-react';

type MouseTab = 'clicks' | 'movement' | 'polling' | 'scroll';

export function MouseToolsWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const initialTab = (preset?.tab as MouseTab) || 'clicks';
  const [tab, setTab] = useState<MouseTab>(initialTab);

  // Click stats
  const [leftClicks, setLeftClicks] = useState(0);
  const [rightClicks, setRightClicks] = useState(0);
  const [middleClicks, setMiddleClicks] = useState(0);
  const [doubleClicks, setDoubleClicks] = useState(0);
  const [lastButton, setLastButton] = useState<string>('None');
  const [intervals, setIntervals] = useState<number[]>([]);
  const lastClickTime = useRef<number | null>(null);

  // Movement stats
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const [distancePx, setDistancePx] = useState(0);
  const [speedPxSec, setSpeedPxSec] = useState(0);
  const lastMove = useRef<{ x: number; y: number; t: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Polling rate stats
  const [pollingHz, setPollingHz] = useState(0);
  const [peakHz, setPeakHz] = useState(0);
  const moveTimes = useRef<number[]>([]);

  // Scroll stats
  const [scrollUp, setScrollUp] = useState(0);
  const [scrollDown, setScrollDown] = useState(0);
  const [lastDelta, setLastDelta] = useState({ dx: 0, dy: 0 });

  useEffect(() => {
    if (preset?.tab) setTab(preset.tab as MouseTab);
  }, [preset?.tab]);

  function resetAll() {
    setLeftClicks(0);
    setRightClicks(0);
    setMiddleClicks(0);
    setDoubleClicks(0);
    setLastButton('None');
    setIntervals([]);
    lastClickTime.current = null;
    setDistancePx(0);
    setSpeedPxSec(0);
    setPollingHz(0);
    setPeakHz(0);
    moveTimes.current = [];
    setScrollUp(0);
    setScrollDown(0);
    setLastDelta({ dx: 0, dy: 0 });
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  }

  function recordClick(e: React.MouseEvent) {
    e.preventDefault();
    const now = performance.now();
    if (lastClickTime.current !== null) {
      const dt = Math.round(now - lastClickTime.current);
      setIntervals((prev) => [dt, ...prev].slice(0, 12));
    }
    lastClickTime.current = now;

    if (e.button === 0) {
      setLeftClicks((v) => v + 1);
      setLastButton('Left');
    } else if (e.button === 1) {
      setMiddleClicks((v) => v + 1);
      setLastButton('Middle');
    } else if (e.button === 2) {
      setRightClicks((v) => v + 1);
      setLastButton('Right');
    }
  }

  function handleMovePad(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    setCoords({ x, y });

    const now = performance.now();
    if (lastMove.current) {
      const dx = x - lastMove.current.x;
      const dy = y - lastMove.current.y;
      const dist = Math.hypot(dx, dy);
      const dtSec = Math.max(0.001, (now - lastMove.current.t) / 1000);
      setDistancePx((d) => d + dist);
      setSpeedPxSec(Math.round(dist / dtSec));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lastMove.current.x, lastMove.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    lastMove.current = { x, y, t: now };
  }

  function handlePollingMove() {
    const now = performance.now();
    const arr = moveTimes.current;
    arr.push(now);
    while (arr.length > 0 && now - arr[0] > 1000) arr.shift();
    const hz = arr.length;
    setPollingHz(hz);
    setPeakHz((p) => (hz > p ? hz : p));
  }

  function handleWheelPad(e: React.WheelEvent) {
    e.preventDefault();
    setLastDelta({ dx: Math.round(e.deltaX), dy: Math.round(e.deltaY) });
    if (e.deltaY < 0) setScrollUp((v) => v + 1);
    if (e.deltaY > 0) setScrollDown((v) => v + 1);
  }

  const totalClicks = leftClicks + rightClicks + middleClicks;
  const avgInterval = intervals.length > 0 ? Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['clicks', 'Clicks & Buttons', <MousePointerClick key="c" className="h-3.5 w-3.5" />],
            ['movement', 'Movement & Speed', <Move key="m" className="h-3.5 w-3.5" />],
            ['polling', 'Polling Rate (Hz)', <Gauge key="p" className="h-3.5 w-3.5" />],
            ['scroll', 'Scroll & Wheel', <ScrollText key="s" className="h-3.5 w-3.5" />],
          ] as const).map(([id, label, icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === id ? 'bg-indigo-600 text-white' : 'btn-secondary !py-2 !px-3.5'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        <button onClick={resetAll} className="btn-secondary !py-1.5 !px-3 text-xs">
          <RotateCcw className="h-3.5 w-3.5" /> Reset Counters
        </button>
      </div>

      {tab === 'clicks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            onMouseDown={recordClick}
            onContextMenu={(e) => e.preventDefault()}
            onDoubleClick={() => setDoubleClicks((v) => v + 1)}
            className="lg:col-span-7 panel-card h-72 flex flex-col items-center justify-center select-none cursor-crosshair border-2 border-dashed hover:border-indigo-500/60 transition-colors"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <MousePointerClick className="h-10 w-10 text-indigo-400 mb-3" />
            <p className="font-bold text-base">Click Inside This Pad</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Test Left, Right, Middle, and Double clicks · Last: <strong>{lastButton}</strong>
            </p>
            <p className="font-mono text-4xl font-extrabold mt-4 text-indigo-400">{totalClicks}</p>
          </div>
          <div className="lg:col-span-5 panel-card p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center">
              {[
                ['Left Clicks', leftClicks],
                ['Right Clicks', rightClicks],
                ['Middle Clicks', middleClicks],
                ['Double Clicks', doubleClicks],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-xl p-3 border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>{label}</p>
                  <p className="font-mono text-2xl font-bold mt-0.5">{val}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t text-xs space-y-1.5" style={{ borderColor: 'var(--border)' }}>
              <p className="font-semibold">Click Interval Tester (avg: {avgInterval} ms)</p>
              <div className="flex flex-wrap gap-1.5">
                {intervals.length === 0 ? (
                  <span style={{ color: 'var(--text-soft)' }}>Click repeatedly to inspect intervals.</span>
                ) : (
                  intervals.map((ms, i) => (
                    <span key={i} className="rounded-md px-2 py-0.5 font-mono text-[11px]" style={{ backgroundColor: 'var(--surface-2)' }}>
                      {ms}ms
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'movement' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Cursor X', `${coords.x} px`],
              ['Cursor Y', `${coords.y} px`],
              ['Speed', `${speedPxSec} px/s`],
              ['Distance', `${Math.round(distancePx)} px`],
            ].map(([label, val]) => (
              <div key={label} className="panel-card p-3.5 text-center">
                <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>{label}</p>
                <p className="font-mono text-lg font-bold mt-0.5">{val}</p>
              </div>
            ))}
          </div>
          <div
            onPointerMove={handleMovePad}
            onPointerLeave={() => { lastMove.current = null; }}
            className="panel-card relative overflow-hidden h-72 cursor-crosshair select-none"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <canvas ref={canvasRef} width={960} height={288} className="w-full h-full pointer-events-none" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-xs px-3 py-1 rounded-full bg-black/40 text-white/80">
                Move cursor here to visualize path &amp; speed
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'polling' && (
        <div className="panel-card p-6 space-y-4">
          <div
            onPointerMove={handlePollingMove}
            className="rounded-2xl border-2 border-dashed h-56 flex flex-col items-center justify-center cursor-move select-none hover:border-indigo-500/60"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface-2)' }}
          >
            <Gauge className="h-9 w-9 text-cyan-400 mb-2" />
            <p className="font-bold">Move Your Mouse Rapidly in Circles Here</p>
            <p className="font-mono text-4xl font-extrabold text-cyan-400 mt-3">{pollingHz} Hz</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Peak observed: <strong className="font-mono">{peakHz} Hz</strong></p>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
            Browser limitation: Event frequency reported by browsers is capped by display refresh/coalescing (often 60–240 Hz) and OS scheduling, so it may read below a gaming mouse&apos;s true 1000 Hz USB hardware rate.
          </p>
        </div>
      )}

      {tab === 'scroll' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            onWheel={handleWheelPad}
            className="lg:col-span-7 panel-card h-64 flex flex-col items-center justify-center border-2 border-dashed select-none"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <ScrollText className="h-9 w-9 text-indigo-400 mb-2" />
            <p className="font-bold">Scroll Inside This Area</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Last delta: X={lastDelta.dx}, Y={lastDelta.dy}
            </p>
          </div>
          <div className="lg:col-span-5 panel-card p-5 grid grid-cols-2 gap-3 text-center content-center">
            <div className="rounded-xl p-4 border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}>
              <p className="text-xs" style={{ color: 'var(--text-soft)' }}>Scroll Up</p>
              <p className="font-mono text-3xl font-bold mt-1 text-emerald-500">{scrollUp}</p>
            </div>
            <div className="rounded-xl p-4 border" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}>
              <p className="text-xs" style={{ color: 'var(--text-soft)' }}>Scroll Down</p>
              <p className="font-mono text-3xl font-bold mt-1 text-indigo-400">{scrollDown}</p>
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
        Privacy note: Mouse events are measured only inside the interactive test pad above and are never recorded outside this tool or transmitted anywhere.
      </p>
    </div>
  );
}
