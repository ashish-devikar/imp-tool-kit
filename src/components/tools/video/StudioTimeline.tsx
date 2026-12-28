import { Film, Type, Music, Sparkles, Scissors, Plus, ZoomIn, ZoomOut, Trash2 } from 'lucide-react';
import { computeStudioTimeline, type StudioProject } from '@/lib/video/studioTypes';
import { formatDuration } from '@/lib/format';

export type SelectionTarget =
  | { type: 'media'; id: string }
  | { type: 'text'; id: string }
  | { type: 'overlay'; id: string }
  | { type: 'audio'; id: string }
  | { type: 'global' };

interface StudioTimelineProps {
  project: StudioProject;
  playTime: number;
  zoomPxPerSec: number;
  selection: SelectionTarget;
  onSeek: (t: number) => void;
  onSelect: (sel: SelectionTarget) => void;
  onZoomChange: (z: number) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onAddText: () => void;
}

export function StudioTimeline({
  project,
  playTime,
  zoomPxPerSec,
  selection,
  onSeek,
  onSelect,
  onZoomChange,
  onSplitAtPlayhead,
  onDeleteSelected,
  onAddText,
}: StudioTimelineProps) {
  const tl = computeStudioTimeline(project.mediaClips);
  const totalSec = Math.max(8, tl.totalDurationSec + 1);
  const trackWidth = Math.max(640, Math.round(totalSec * zoomPxPerSec));

  const primaryBeats = project.audioTracks.find((a) => a.beatTimes.length > 0)?.beatTimes ?? [];

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = Math.max(0, Math.min(tl.totalDurationSec, x / zoomPxPerSec));
    onSeek(t);
  };

  return (
    <div className="panel-card overflow-hidden">
      {/* Timeline Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b text-xs"
        style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold uppercase tracking-wider mr-1 text-[10px]" style={{ color: 'var(--text-soft)' }}>
            Timeline
          </span>
          <button onClick={onSplitAtPlayhead} disabled={!project.mediaClips.length} className="btn-secondary !py-1 !px-2 text-[11px]" title="Split clip at playhead">
            <Scissors className="h-3 w-3" /> Split
          </button>
          <button onClick={onAddText} className="btn-secondary !py-1 !px-2 text-[11px]">
            <Plus className="h-3 w-3" /> Text
          </button>
          {selection.type !== 'global' && (
            <button onClick={onDeleteSelected} className="btn-secondary !py-1 !px-2 text-[11px] text-red-400">
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {formatDuration(playTime)} / {formatDuration(tl.totalDurationSec)}
          </span>
          <button onClick={() => onZoomChange(Math.max(24, zoomPxPerSec - 16))} className="btn-secondary !p-1" title="Zoom out">
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => onZoomChange(Math.min(180, zoomPxPerSec + 16))} className="btn-secondary !p-1" title="Zoom in">
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Multi-Track Canvas */}
      <div className="flex overflow-x-auto">
        {/* Track Labels */}
        <div className="w-24 sm:w-28 shrink-0 border-r text-[10px] font-semibold uppercase select-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-soft)' }}>
          <div className="h-7 border-b px-2 flex items-center" style={{ borderColor: 'var(--border)' }}>Ruler</div>
          <div className="h-12 border-b px-2 flex items-center gap-1.5" style={{ borderColor: 'var(--border)' }}><Film className="h-3 w-3 text-indigo-400" /> Media</div>
          <div className="h-9 border-b px-2 flex items-center gap-1.5" style={{ borderColor: 'var(--border)' }}><Type className="h-3 w-3 text-amber-400" /> Titles</div>
          <div className="h-9 border-b px-2 flex items-center gap-1.5" style={{ borderColor: 'var(--border)' }}><Sparkles className="h-3 w-3 text-cyan-400" /> Overlays</div>
          <div className="h-12 px-2 flex items-center gap-1.5"><Music className="h-3 w-3 text-emerald-400" /> Audio</div>
        </div>

        {/* Track Lanes */}
        <div className="relative flex-1 min-w-0" style={{ width: `${trackWidth}px` }}>
          {/* Time Ruler + Beat Markers */}
          <div
            onClick={handleRulerClick}
            className="relative h-7 border-b cursor-pointer select-none"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            {Array.from({ length: Math.ceil(totalSec) + 1 }, (_, s) => (
              <div
                key={s}
                className="absolute top-0 bottom-0 border-l pl-1 pt-0.5 text-[9px] font-mono"
                style={{ left: `${s * zoomPxPerSec}px`, borderColor: 'var(--border-strong)', color: 'var(--text-soft)' }}
              >
                {s}s
              </div>
            ))}
            {primaryBeats.map((bt, idx) => (
              bt <= totalSec && (
                <div
                  key={idx}
                  title={`Beat at ${bt.toFixed(2)}s`}
                  className="absolute bottom-0 w-1 h-2 bg-pink-500 rounded-t"
                  style={{ left: `${bt * zoomPxPerSec}px` }}
                />
              )
            ))}
          </div>

          {/* Media Track */}
          <div className="relative h-12 border-b p-1" style={{ borderColor: 'var(--border)' }}>
            {tl.items.map((it) => {
              const isSel = selection.type === 'media' && selection.id === it.clip.id;
              return (
                <button
                  key={it.clip.id}
                  onClick={() => onSelect({ type: 'media', id: it.clip.id })}
                  className={`absolute top-1 bottom-1 rounded-lg border overflow-hidden flex items-center gap-1.5 px-2 text-left text-[10px] font-medium cursor-pointer transition-all ${
                    isSel ? 'ring-2 ring-indigo-500 border-indigo-400 z-10' : 'border-indigo-500/40'
                  }`}
                  style={{
                    left: `${it.startSec * zoomPxPerSec}px`,
                    width: `${Math.max(36, it.clip.durationSec * zoomPxPerSec)}px`,
                    background: it.clip.kind === 'video' ? 'rgba(249,115,22,0.22)' : 'rgba(99,102,241,0.22)',
                  }}
                >
                  {it.clip.kind === 'image' && it.clip.objectUrl && (
                    <img src={it.clip.objectUrl} alt="" className="h-7 w-7 rounded object-cover shrink-0" />
                  )}
                  <span className="truncate flex-1">{it.clip.name}</span>
                  <span className="font-mono opacity-75 shrink-0">{it.clip.durationSec.toFixed(1)}s</span>
                </button>
              );
            })}
            {!tl.items.length && (
              <span className="text-[11px] pl-2 leading-10" style={{ color: 'var(--text-soft)' }}>
                Upload photos or videos to populate timeline
              </span>
            )}
          </div>

          {/* Text / Title Track */}
          <div className="relative h-9 border-b p-1" style={{ borderColor: 'var(--border)' }}>
            {project.textClips.map((tc) => {
              const isSel = selection.type === 'text' && selection.id === tc.id;
              return (
                <button
                  key={tc.id}
                  onClick={() => onSelect({ type: 'text', id: tc.id })}
                  className={`absolute top-1 bottom-1 rounded-md border px-2 text-[10px] font-medium truncate cursor-pointer ${
                    isSel ? 'ring-2 ring-amber-400 border-amber-400 z-10' : 'border-amber-500/40'
                  }`}
                  style={{
                    left: `${tc.startSec * zoomPxPerSec}px`,
                    width: `${Math.max(40, (tc.endSec - tc.startSec) * zoomPxPerSec)}px`,
                    backgroundColor: 'rgba(245,158,11,0.22)',
                  }}
                >
                  {tc.text || 'Untitled'}
                </button>
              );
            })}
          </div>

          {/* Overlays / Stickers / PiP Track */}
          <div className="relative h-9 border-b p-1" style={{ borderColor: 'var(--border)' }}>
            {project.overlayClips.map((ov) => {
              const isSel = selection.type === 'overlay' && selection.id === ov.id;
              return (
                <button
                  key={ov.id}
                  onClick={() => onSelect({ type: 'overlay', id: ov.id })}
                  className={`absolute top-1 bottom-1 rounded-md border px-2 text-[10px] font-medium truncate cursor-pointer ${
                    isSel ? 'ring-2 ring-cyan-400 border-cyan-400 z-10' : 'border-cyan-500/40'
                  }`}
                  style={{
                    left: `${ov.startSec * zoomPxPerSec}px`,
                    width: `${Math.max(40, (ov.endSec - ov.startSec) * zoomPxPerSec)}px`,
                    backgroundColor: 'rgba(6,182,212,0.22)',
                  }}
                >
                  {ov.kind === 'sticker' ? `${ov.content} ` : ''}{ov.name}
                </button>
              );
            })}
          </div>

          {/* Audio Track */}
          <div className="relative h-12 p-1">
            {project.audioTracks.map((au, idx) => {
              const isSel = selection.type === 'audio' && selection.id === au.id;
              const widthPx = Math.max(48, Math.min(totalSec, au.durationSec) * zoomPxPerSec);
              return (
                <button
                  key={au.id}
                  onClick={() => onSelect({ type: 'audio', id: au.id })}
                  className={`absolute rounded-md border overflow-hidden px-2 flex items-center text-[10px] font-medium cursor-pointer ${
                    isSel ? 'ring-2 ring-emerald-400 border-emerald-400 z-10' : 'border-emerald-500/40'
                  } ${au.muted ? 'opacity-45' : ''}`}
                  style={{
                    top: `${4 + (idx % 2) * 20}px`,
                    height: project.audioTracks.length > 1 ? '18px' : '38px',
                    left: `${au.startSec * zoomPxPerSec}px`,
                    width: `${widthPx}px`,
                    backgroundColor: 'rgba(16,185,129,0.2)',
                  }}
                >
                  {/* Visual Waveform Bars */}
                  <div className="absolute inset-0 flex items-center gap-[2px] px-1 opacity-45 pointer-events-none">
                    {au.waveform.slice(0, 64).map((w, i) => (
                      <div key={i} className="flex-1 bg-emerald-400 rounded-full" style={{ height: `${Math.max(12, Math.round(w * 90))}%` }} />
                    ))}
                  </div>
                  <span className="relative z-10 truncate drop-shadow">{au.name}{au.bpm ? ` · ${au.bpm} BPM` : ''}</span>
                </button>
              );
            })}
          </div>

          {/* Playhead vertical cursor */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-rose-500 z-20"
            style={{ left: `${playTime * zoomPxPerSec}px` }}
          >
            <div className="w-2.5 h-2.5 -ml-1 rounded-full bg-rose-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
