import { RotateCw, FlipHorizontal, FlipVertical, Sparkles, Volume2, VolumeX, ArrowLeft, ArrowRight } from 'lucide-react';
import type {
  AudioTrack,
  MediaClip,
  OverlayClip,
  StudioMotion,
  StudioProject,
  StudioTransition,
  TextAnimation,
  TextClip,
} from '@/lib/video/studioTypes';
import type { SelectionTarget } from './StudioTimeline';

interface StudioInspectorProps {
  project: StudioProject;
  selection: SelectionTarget;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onUpdateMedia: (id: string, patch: Partial<MediaClip>) => void;
  onMoveMedia: (id: string, dir: -1 | 1) => void;
  onUpdateText: (id: string, patch: Partial<TextClip>) => void;
  onUpdateOverlay: (id: string, patch: Partial<OverlayClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<AudioTrack>) => void;
  onSyncClipsToBeats: (audioId: string) => void;
}

export function StudioInspector({
  project,
  selection,
  onUpdateProject,
  onUpdateMedia,
  onMoveMedia,
  onUpdateText,
  onUpdateOverlay,
  onUpdateAudio,
  onSyncClipsToBeats,
}: StudioInspectorProps) {
  if (selection.type === 'media') {
    const clip = project.mediaClips.find((c) => c.id === selection.id);
    if (!clip) return null;
    const g = clip.colorGrade;
    return (
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold truncate">{clip.name}</p>
          <div className="flex gap-1 shrink-0">
            <button onClick={() => onMoveMedia(clip.id, -1)} className="btn-secondary !p-1" title="Move earlier"><ArrowLeft className="h-3.5 w-3.5" /></button>
            <button onClick={() => onMoveMedia(clip.id, 1)} className="btn-secondary !p-1" title="Move later"><ArrowRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span>Duration ({clip.durationSec.toFixed(1)}s)</span>
            <input type="range" min={0.8} max={clip.kind === 'video' ? Math.max(2, clip.sourceDurationSec) : 12} step={0.1} value={clip.durationSec} onChange={(e) => onUpdateMedia(clip.id, { durationSec: Number(e.target.value) })} className="w-full range-slider" />
          </label>
          <label className="space-y-1">
            <span>Speed ({clip.speed}×)</span>
            <input type="range" min={0.25} max={4} step={0.25} value={clip.speed} onChange={(e) => onUpdateMedia(clip.id, { speed: Number(e.target.value) })} className="w-full range-slider" />
          </label>
        </div>

        {clip.kind === 'video' && (
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span>Trim Start ({clip.trimStartSec.toFixed(1)}s)</span>
              <input type="range" min={0} max={Math.max(0, clip.sourceDurationSec - 0.5)} step={0.1} value={clip.trimStartSec} onChange={(e) => onUpdateMedia(clip.id, { trimStartSec: Number(e.target.value) })} className="w-full range-slider" />
            </label>
            <label className="space-y-1">
              <span>Clip Audio ({Math.round(clip.volume * 100)}%)</span>
              <div className="flex items-center gap-1.5">
                <button onClick={() => onUpdateMedia(clip.id, { muted: !clip.muted })} className="btn-secondary !p-1">
                  {clip.muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <input type="range" min={0} max={100} value={Math.round(clip.volume * 100)} onChange={(e) => onUpdateMedia(clip.id, { volume: Number(e.target.value) / 100 })} className="flex-1 range-slider" />
              </div>
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <label className="space-y-1">
            <span>Transition In</span>
            <select value={clip.transitionIn} onChange={(e) => onUpdateMedia(clip.id, { transitionIn: e.target.value as StudioTransition })} className="input-field !py-1.5">
              <option value="none">Cut (None)</option>
              <option value="crossfade">Crossfade</option>
              <option value="zoom-in">Zoom In Punch</option>
              <option value="zoom-out">Zoom Out</option>
              <option value="slide-left">Slide Left</option>
              <option value="slide-right">Slide Right</option>
              <option value="slide-up">Slide Up</option>
              <option value="wipe">Wipe Reveal</option>
              <option value="flash">Flash Cut</option>
              <option value="fade-black">Fade Black</option>
              <option value="blur-dissolve">Blur Dissolve</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Camera Motion</span>
            <select value={clip.motion} onChange={(e) => onUpdateMedia(clip.id, { motion: e.target.value as StudioMotion })} className="input-field !py-1.5">
              <option value="parallax-3d">3D Parallax Drift</option>
              <option value="ken-burns-mix">Ken Burns Mix</option>
              <option value="zoom-in">Zoom In</option>
              <option value="zoom-out">Zoom Out</option>
              <option value="pan-left">Pan Left</option>
              <option value="pan-right">Pan Right</option>
              <option value="static">Static</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => onUpdateMedia(clip.id, { rotation: (clip.rotation + 90) % 360 })} className="btn-secondary !py-1 !px-2 text-[11px]"><RotateCw className="h-3 w-3" /> {clip.rotation}°</button>
          <button onClick={() => onUpdateMedia(clip.id, { flipH: !clip.flipH })} className={`btn-secondary !py-1 !px-2 text-[11px] ${clip.flipH ? '!border-indigo-500 text-indigo-400' : ''}`}><FlipHorizontal className="h-3 w-3" /> Flip H</button>
          <button onClick={() => onUpdateMedia(clip.id, { flipV: !clip.flipV })} className={`btn-secondary !py-1 !px-2 text-[11px] ${clip.flipV ? '!border-indigo-500 text-indigo-400' : ''}`}><FlipVertical className="h-3 w-3" /> Flip V</button>
          <select value={clip.fitMode} onChange={(e) => onUpdateMedia(clip.id, { fitMode: e.target.value as MediaClip['fitMode'] })} className="input-field !w-auto !py-1 text-[11px]">
            <option value="blur-fit">Blur Fill</option>
            <option value="cover">Cover Crop</option>
            <option value="contain">Fit Contain</option>
          </select>
        </div>

        <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <p className="font-semibold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-soft)' }}>Clip Color Grade &amp; FX</p>
          <div className="grid grid-cols-2 gap-2">
            <label>Bright {g.brightness.toFixed(2)}<input type="range" min={0.5} max={1.5} step={0.02} value={g.brightness} onChange={(e) => onUpdateMedia(clip.id, { colorGrade: { ...g, brightness: Number(e.target.value) } })} className="w-full range-slider" /></label>
            <label>Contrast {g.contrast.toFixed(2)}<input type="range" min={0.5} max={1.8} step={0.02} value={g.contrast} onChange={(e) => onUpdateMedia(clip.id, { colorGrade: { ...g, contrast: Number(e.target.value) } })} className="w-full range-slider" /></label>
            <label>Sat {g.saturation.toFixed(2)}<input type="range" min={0} max={2} step={0.02} value={g.saturation} onChange={(e) => onUpdateMedia(clip.id, { colorGrade: { ...g, saturation: Number(e.target.value) } })} className="w-full range-slider" /></label>
            <label>Blur {g.blur.toFixed(1)}px<input type="range" min={0} max={10} step={0.5} value={g.blur} onChange={(e) => onUpdateMedia(clip.id, { colorGrade: { ...g, blur: Number(e.target.value) } })} className="w-full range-slider" /></label>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <label className="flex items-center gap-2 cursor-pointer font-medium">
            <input type="checkbox" checked={Boolean(clip.chromaKeyEnabled)} onChange={(e) => onUpdateMedia(clip.id, { chromaKeyEnabled: e.target.checked, chromaKeyColor: clip.chromaKeyColor || '#00ff00', chromaBgColor: clip.chromaBgColor || '#1e1b4b', chromaKeyTolerance: clip.chromaKeyTolerance ?? 52 })} />
            <span>Green-Screen / Chroma Background Replace</span>
          </label>
          {clip.chromaKeyEnabled && (
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">Key Color<input type="color" value={clip.chromaKeyColor || '#00ff00'} onChange={(e) => onUpdateMedia(clip.id, { chromaKeyColor: e.target.value })} className="block h-7 w-full rounded border cursor-pointer" /></label>
              <label className="space-y-1">New BG<input type="color" value={clip.chromaBgColor || '#1e1b4b'} onChange={(e) => onUpdateMedia(clip.id, { chromaBgColor: e.target.value })} className="block h-7 w-full rounded border cursor-pointer" /></label>
              <label className="col-span-2">Tolerance {clip.chromaKeyTolerance ?? 52}<input type="range" min={15} max={120} value={clip.chromaKeyTolerance ?? 52} onChange={(e) => onUpdateMedia(clip.id, { chromaKeyTolerance: Number(e.target.value) })} className="w-full range-slider" /></label>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (selection.type === 'text') {
    const tc = project.textClips.find((t) => t.id === selection.id);
    if (!tc) return null;
    return (
      <div className="space-y-3 text-xs">
        <p className="font-bold">Edit Text / Title</p>
        <input value={tc.text} onChange={(e) => onUpdateText(tc.id, { text: e.target.value })} placeholder="Main headline..." className="input-field" />
        <input value={tc.subtext || ''} onChange={(e) => onUpdateText(tc.id, { subtext: e.target.value })} placeholder="Subtitle (optional)" className="input-field" />
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">Start (s)<input type="number" min={0} step={0.1} value={tc.startSec} onChange={(e) => onUpdateText(tc.id, { startSec: Math.max(0, Number(e.target.value)) })} className="input-field font-mono !py-1" /></label>
          <label className="space-y-1">End (s)<input type="number" min={0.2} step={0.1} value={tc.endSec} onChange={(e) => onUpdateText(tc.id, { endSec: Math.max(tc.startSec + 0.3, Number(e.target.value)) })} className="input-field font-mono !py-1" /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span>Animation</span>
            <select value={tc.animation} onChange={(e) => onUpdateText(tc.id, { animation: e.target.value as TextAnimation })} className="input-field !py-1">
              <option value="fade">Fade</option>
              <option value="slide-up">Slide Up</option>
              <option value="zoom-in">Zoom In</option>
              <option value="pop">Bounce Pop</option>
              <option value="typewriter">Typewriter</option>
              <option value="glow">Neon Glow</option>
              <option value="none">None</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Font</span>
            <select value={tc.fontFamily} onChange={(e) => onUpdateText(tc.id, { fontFamily: e.target.value })} className="input-field !py-1">
              <option value="Inter, system-ui, sans-serif">Modern Sans</option>
              <option value="Georgia, serif">Cinema Serif</option>
              <option value='"JetBrains Mono", monospace'>Tech Mono</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label>Size {tc.fontSize}<input type="range" min={24} max={140} value={tc.fontSize} onChange={(e) => onUpdateText(tc.id, { fontSize: Number(e.target.value) })} className="w-full range-slider" /></label>
          <label>Y Pos {Math.round(tc.y * 100)}%<input type="range" min={10} max={90} value={Math.round(tc.y * 100)} onChange={(e) => onUpdateText(tc.id, { y: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
          <label>Text Color<input type="color" value={tc.color} onChange={(e) => onUpdateText(tc.id, { color: e.target.value })} className="block h-7 w-full rounded border cursor-pointer" /></label>
          <label>Accent<input type="color" value={tc.accentColor} onChange={(e) => onUpdateText(tc.id, { accentColor: e.target.value })} className="block h-7 w-full rounded border cursor-pointer" /></label>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={tc.uppercase} onChange={(e) => onUpdateText(tc.id, { uppercase: e.target.checked })} />Uppercase</label>
          <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={tc.bgColor !== 'transparent'} onChange={(e) => onUpdateText(tc.id, { bgColor: e.target.checked ? 'rgba(0,0,0,0.55)' : 'transparent' })} />Backdrop Pill</label>
        </div>
      </div>
    );
  }

  if (selection.type === 'overlay') {
    const ov = project.overlayClips.find((o) => o.id === selection.id);
    if (!ov) return null;
    return (
      <div className="space-y-3 text-xs">
        <p className="font-bold">Edit Overlay ({ov.kind})</p>
        {(ov.kind === 'sticker' || (ov.kind === 'watermark' && !ov.file)) && (
          <input value={ov.content} onChange={(e) => onUpdateOverlay(ov.id, { content: e.target.value })} className="input-field" />
        )}
        <div className="grid grid-cols-2 gap-2">
          <label>X {Math.round(ov.x * 100)}%<input type="range" min={5} max={95} value={Math.round(ov.x * 100)} onChange={(e) => onUpdateOverlay(ov.id, { x: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
          <label>Y {Math.round(ov.y * 100)}%<input type="range" min={5} max={95} value={Math.round(ov.y * 100)} onChange={(e) => onUpdateOverlay(ov.id, { y: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
          <label>Scale {Math.round(ov.scale * 100)}%<input type="range" min={5} max={60} value={Math.round(ov.scale * 100)} onChange={(e) => onUpdateOverlay(ov.id, { scale: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
          <label>Opacity {Math.round(ov.opacity * 100)}%<input type="range" min={10} max={100} value={Math.round(ov.opacity * 100)} onChange={(e) => onUpdateOverlay(ov.id, { opacity: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label>Start (s)<input type="number" min={0} step={0.1} value={ov.startSec} onChange={(e) => onUpdateOverlay(ov.id, { startSec: Math.max(0, Number(e.target.value)) })} className="input-field font-mono !py-1" /></label>
          <label>End (s)<input type="number" min={0.2} step={0.1} value={ov.endSec} onChange={(e) => onUpdateOverlay(ov.id, { endSec: Math.max(ov.startSec + 0.3, Number(e.target.value)) })} className="input-field font-mono !py-1" /></label>
        </div>
      </div>
    );
  }

  if (selection.type === 'audio') {
    const au = project.audioTracks.find((a) => a.id === selection.id);
    if (!au) return null;
    return (
      <div className="space-y-3 text-xs">
        <p className="font-bold truncate">{au.name}</p>
        {au.bpm && (
          <div className="flex items-center justify-between rounded-lg border p-2.5" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <span className="font-mono text-pink-400 font-semibold">~{au.bpm} BPM · {au.beatTimes.length} beats</span>
            <button onClick={() => onSyncClipsToBeats(au.id)} className="btn-primary !py-1 !px-2 text-[11px]">
              <Sparkles className="h-3 w-3" /> Beat Sync Cuts
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label>Volume {Math.round(au.volume * 100)}%<input type="range" min={0} max={100} value={Math.round(au.volume * 100)} onChange={(e) => onUpdateAudio(au.id, { volume: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
          <label>Trim Start ({au.trimStartSec.toFixed(1)}s)<input type="range" min={0} max={Math.max(0, au.sourceDurationSec - 1)} step={0.5} value={au.trimStartSec} onChange={(e) => onUpdateAudio(au.id, { trimStartSec: Number(e.target.value) })} className="w-full range-slider" /></label>
          <label>Fade In ({au.fadeInSec.toFixed(1)}s)<input type="range" min={0} max={5} step={0.2} value={au.fadeInSec} onChange={(e) => onUpdateAudio(au.id, { fadeInSec: Number(e.target.value) })} className="w-full range-slider" /></label>
          <label>Fade Out ({au.fadeOutSec.toFixed(1)}s)<input type="range" min={0} max={5} step={0.2} value={au.fadeOutSec} onChange={(e) => onUpdateAudio(au.id, { fadeOutSec: Number(e.target.value) })} className="w-full range-slider" /></label>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={au.muted} onChange={(e) => onUpdateAudio(au.id, { muted: e.target.checked })} />
          <span>Mute this audio track</span>
        </label>
      </div>
    );
  }

  // Global Cinematic Style / Color Grade Inspector
  const g = project.globalGrade;
  return (
    <div className="space-y-3 text-xs">
      <p className="font-bold">Global Cinematic Style &amp; Grade</p>
      <div className="grid grid-cols-2 gap-2">
        <label>Brightness {g.brightness.toFixed(2)}<input type="range" min={0.6} max={1.4} step={0.02} value={g.brightness} onChange={(e) => onUpdateProject({ globalGrade: { ...g, brightness: Number(e.target.value) } })} className="w-full range-slider" /></label>
        <label>Contrast {g.contrast.toFixed(2)}<input type="range" min={0.6} max={1.6} step={0.02} value={g.contrast} onChange={(e) => onUpdateProject({ globalGrade: { ...g, contrast: Number(e.target.value) } })} className="w-full range-slider" /></label>
        <label>Saturation {g.saturation.toFixed(2)}<input type="range" min={0} max={1.8} step={0.02} value={g.saturation} onChange={(e) => onUpdateProject({ globalGrade: { ...g, saturation: Number(e.target.value) } })} className="w-full range-slider" /></label>
        <label>Warmth {g.temperature}<input type="range" min={-35} max={35} value={g.temperature} onChange={(e) => onUpdateProject({ globalGrade: { ...g, temperature: Number(e.target.value) } })} className="w-full range-slider" /></label>
        <label>Vignette {Math.round(g.vignette * 100)}%<input type="range" min={0} max={90} value={Math.round(g.vignette * 100)} onChange={(e) => onUpdateProject({ globalGrade: { ...g, vignette: Number(e.target.value) / 100 } })} className="w-full range-slider" /></label>
        <label>Film Grain {Math.round(g.grain * 100)}%<input type="range" min={0} max={50} value={Math.round(g.grain * 100)} onChange={(e) => onUpdateProject({ globalGrade: { ...g, grain: Number(e.target.value) / 100 } })} className="w-full range-slider" /></label>
      </div>
      <label className="space-y-1 block">
        <span>Particles Overlay</span>
        <select value={project.particles} onChange={(e) => onUpdateProject({ particles: e.target.value as StudioProject['particles'] })} className="input-field !py-1.5">
          <option value="none">None</option>
          <option value="bokeh">Golden Bokeh</option>
          <option value="dust">Cinema Dust</option>
          <option value="neon">Neon Sparks</option>
          <option value="sparkle">White Sparkle</option>
          <option value="confetti">Festive Confetti</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.letterbox} onChange={(e) => onUpdateProject({ letterbox: e.target.checked })} />Letterbox</label>
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.lightLeak} onChange={(e) => onUpdateProject({ lightLeak: e.target.checked })} />Light Leak</label>
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.beatSyncEnabled} onChange={(e) => onUpdateProject({ beatSyncEnabled: e.target.checked })} />Beat Pulse</label>
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={project.motionBlurLook} onChange={(e) => onUpdateProject({ motionBlurLook: e.target.checked })} />Motion Blur</label>
      </div>
    </div>
  );
}
