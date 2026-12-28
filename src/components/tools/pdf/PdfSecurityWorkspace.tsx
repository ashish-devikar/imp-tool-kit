import { useState } from 'react';
import { Lock, Unlock, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { protectPdfWithPassword, unlockPdfWithPassword } from '@/lib/pdf/mutate';
import { replaceExtension, triggerDownload } from '@/lib/format';

export function PdfSecurityWorkspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const mode = (preset?.mode as 'protect' | 'unlock') || 'protect';
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const toast = useToast();

  const handleRun = async () => {
    if (!file) return;
    if (!password) {
      toast.error('Please enter a password.');
      return;
    }
    if (mode === 'unlock' && !authorized) {
      toast.error('Please confirm you are authorized to unlock this PDF.');
      return;
    }
    setBusy(true);
    setProgress(15);
    try {
      if (mode === 'protect') {
        const blob = await protectPdfWithPassword(file, password, ownerPassword || undefined);
        triggerDownload(blob, replaceExtension(file.name, 'pdf', '-protected'));
        toast.success('PDF encrypted with password protection.');
      } else {
        const res = await unlockPdfWithPassword(file, password, setProgress);
        triggerDownload(res.blob, replaceExtension(file.name, 'pdf', '-unlocked'));
        toast.success(`Unlocked PDF via ${res.method} method.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="application/pdf,.pdf" onFiles={(fs) => setFile(fs[0] ?? null)} title={`Drop a PDF to ${mode === 'protect' ? 'encrypt with a password' : 'unlock'}`} compact={Boolean(file)} />
      {file && (
        <div className="panel-card p-5 space-y-4 text-xs">
          <p className="font-mono" style={{ color: 'var(--text-muted)' }}>{file.name}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span>{mode === 'protect' ? 'User Password (required to open)' : 'Current Password'}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" placeholder="Enter password..." />
            </label>
            {mode === 'protect' && (
              <label className="space-y-1">
                <span>Owner Password (optional, restricts edit/copy)</span>
                <input type="password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} className="input-field" placeholder="Defaults to user password" />
              </label>
            )}
          </div>
          {mode === 'unlock' && (
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} className="mt-0.5" />
              <span>I confirm that I own this PDF or have explicit authorization to remove its password protection.</span>
            </label>
          )}
          {busy && <ProgressBar value={progress} label={mode === 'protect' ? 'Encrypting PDF…' : 'Decrypting PDF…'} />}
          <button onClick={handleRun} disabled={busy || !password} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'protect' ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            {mode === 'protect' ? 'Encrypt & Download PDF' : 'Unlock & Download PDF'}
          </button>
        </div>
      )}
    </div>
  );
}
