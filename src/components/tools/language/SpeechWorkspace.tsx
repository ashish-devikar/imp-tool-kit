import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Mic, MicOff, Square, Volume2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/lib/i18n/translations';
import { copyToClipboard, downloadText } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';

export function SpeechWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const { notify } = useToast();
  const mode = (preset?.mode as 'tts' | 'stt') || 'tts';

  // TTS state
  const [text, setText] = useState('Welcome to ImpToolKit. All core tools run locally inside your browser.');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [speaking, setSpeaking] = useState(false);

  // STT state
  const [sttLang, setSttLang] = useState<LanguageCode>('en');
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const recRef = useRef<{ stop: () => void } | null>(null);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    if (!ttsSupported) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !voiceName) setVoiceName(list[0].name);
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [ttsSupported, voiceName]);

  function handleSpeak() {
    if (!ttsSupported || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const chosen = voices.find((v) => v.name === voiceName);
    if (chosen) utter.voice = chosen;
    utter.rate = rate;
    utter.pitch = pitch;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  }

  function handleStopSpeak() {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function toggleListen() {
    if (!sttSupported) {
      notify('Speech Recognition is not supported in this browser (try Chrome or Edge).', 'error');
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    const meta = SUPPORTED_LANGUAGES.find((l) => l.code === sttLang);
    rec.lang = meta?.bcp47 ?? 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let out = '';
      for (let i = 0; i < e.results.length; i++) {
        out += e.results[i][0].transcript + ' ';
      }
      setTranscript(out.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      notify('Microphone access denied or speech recognition error.', 'error');
    };
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  if (mode === 'stt') {
    return (
      <div className="panel-card p-5 space-y-4">
        {!sttSupported && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
            Your current browser does not expose the Web Speech Recognition API. Try Google Chrome or Microsoft Edge for voice dictation.
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <select value={sttLang} onChange={(e) => setSttLang(e.target.value as LanguageCode)} className="input-field !w-48 text-xs">
            {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.bcp47})</option>)}
          </select>
          <button onClick={toggleListen} className={listening ? 'btn-secondary !text-red-500' : 'btn-primary'}>
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {listening ? 'Stop Listening' : 'Start Dictation'}
          </button>
          <button onClick={async () => { await copyToClipboard(transcript); notify('Copied transcript', 'success'); }} disabled={!transcript} className="btn-secondary text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button onClick={() => downloadText(transcript, 'transcript.txt')} disabled={!transcript} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5" /> Download</button>
        </div>
        <textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder="Spoken transcript appears here..." className="input-field h-56 resize-y" />
      </div>
    );
  }

  return (
    <div className="panel-card p-5 space-y-4">
      {!ttsSupported && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
          Speech Synthesis API is unavailable in this browser.
        </div>
      )}
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter text to read aloud..." className="input-field h-44 resize-y" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="space-y-1 text-xs">
          <span>Browser Voice</span>
          <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)} className="input-field text-xs">
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span>Speed ({rate.toFixed(1)}x)</span>
          <input type="range" min="0.5" max="2" step="0.1" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="range-slider w-full" />
        </label>
        <label className="space-y-1 text-xs">
          <span>Pitch ({pitch.toFixed(1)})</span>
          <input type="range" min="0.5" max="2" step="0.1" value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="range-slider w-full" />
        </label>
      </div>
      <div className="flex gap-2">
        <button onClick={handleSpeak} disabled={!ttsSupported || !text.trim()} className="btn-primary">
          <Volume2 className="h-4 w-4" /> {speaking ? 'Restart Speech' : 'Speak Text'}
        </button>
        <button onClick={handleStopSpeak} disabled={!speaking} className="btn-secondary">
          <Square className="h-4 w-4" /> Stop
        </button>
      </div>
      <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
        Uses your device&apos;s native browser Speech Synthesis voices (zero external APIs). Available voices vary by OS.
      </p>
    </div>
  );
}
