import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { generateQrPngDataUrl, generateQrSvg } from '@/lib/dev/codes';
import { dataURLToBlob, downloadText, triggerDownload } from '@/lib/format';

export function QrGenWorkspace() {
  const [kind, setKind] = useState<'text' | 'wifi' | 'email' | 'sms'>('text');
  const [text, setText] = useState('https://github.com/ashish-devikar/imp-tool-kit');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [emailTo, setEmailTo] = useState('');
  const [emailSub, setEmailSub] = useState('');
  const [smsNum, setSmsNum] = useState('');
  const [smsMsg, setSmsMsg] = useState('');
  const [size, setSize] = useState(320);
  const [margin, setMargin] = useState(2);
  const [darkColor, setDarkColor] = useState('#0f172a');
  const [lightColor, setLightColor] = useState('#ffffff');
  const [ec, setEc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [pngUrl, setPngUrl] = useState('');

  const payload =
    kind === 'wifi'
      ? `WIFI:T:${wifiEnc};S:${wifiSsid};P:${wifiPass};;`
      : kind === 'email'
      ? `mailto:${emailTo}?subject=${encodeURIComponent(emailSub)}`
      : kind === 'sms'
      ? `SMSTO:${smsNum}:${smsMsg}`
      : text;

  useEffect(() => {
    let active = true;
    generateQrPngDataUrl({ text: payload || ' ', size, margin, darkColor, lightColor, errorCorrectionLevel: ec })
      .then((u) => { if (active) setPngUrl(u); })
      .catch(() => {});
    return () => { active = false; };
  }, [payload, size, margin, darkColor, lightColor, ec]);

  const downloadSvg = async () => {
    const svg = await generateQrSvg({ text: payload || ' ', size, margin, darkColor, lightColor, errorCorrectionLevel: ec });
    downloadText(svg, 'qrcode.svg', 'image/svg+xml');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="panel-card p-5 lg:col-span-3 space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {([['text', 'URL / Text'], ['wifi', 'WiFi'], ['email', 'Email'], ['sms', 'SMS']] as const).map(([k, label]) => (
            <button key={k} onClick={() => setKind(k)} className={`rounded-lg px-3 py-1.5 font-medium border cursor-pointer ${kind === k ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={kind === k ? undefined : { borderColor: 'var(--border)' }}>
              {label}
            </button>
          ))}
        </div>

        {kind === 'text' && (
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="https://..." className="input-field font-mono" />
        )}
        {kind === 'wifi' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="Network SSID" className="input-field" />
            <input value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Password" className="input-field" />
            <select value={wifiEnc} onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')} className="input-field">
              <option value="WPA">WPA / WPA2</option>
              <option value="WEP">WEP</option>
              <option value="nopass">Open (No Pass)</option>
            </select>
          </div>
        )}
        {kind === 'email' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="recipient@example.com" className="input-field" />
            <input value={emailSub} onChange={(e) => setEmailSub(e.target.value)} placeholder="Subject" className="input-field" />
          </div>
        )}
        {kind === 'sms' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={smsNum} onChange={(e) => setSmsNum(e.target.value)} placeholder="+1234567890" className="input-field" />
            <input value={smsMsg} onChange={(e) => setSmsMsg(e.target.value)} placeholder="Message text" className="input-field" />
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <label className="space-y-1">Size: <strong>{size}px</strong><input type="range" min={128} max={1024} step={32} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full range-slider" /></label>
          <label className="space-y-1">Margin: <strong>{margin}</strong><input type="range" min={0} max={8} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="w-full range-slider" /></label>
          <label className="space-y-1">Foreground<input type="color" value={darkColor} onChange={(e) => setDarkColor(e.target.value)} className="block h-8 w-full rounded border cursor-pointer" /></label>
          <label className="space-y-1">Background<input type="color" value={lightColor} onChange={(e) => setLightColor(e.target.value)} className="block h-8 w-full rounded border cursor-pointer" /></label>
        </div>
        <label className="block max-w-xs space-y-1">
          <span>Error Correction</span>
          <select value={ec} onChange={(e) => setEc(e.target.value as 'L' | 'M' | 'Q' | 'H')} className="input-field">
            <option value="L">L — 7% recovery</option>
            <option value="M">M — 15% recovery</option>
            <option value="Q">Q — 25% recovery</option>
            <option value="H">H — 30% recovery</option>
          </select>
        </label>
      </div>

      <div className="panel-card p-5 lg:col-span-2 flex flex-col items-center justify-center gap-4">
        {pngUrl && (
          <img src={pngUrl} alt="QR Code" className="max-w-[260px] w-full rounded-xl border p-2 bg-white" style={{ borderColor: 'var(--border)' }} />
        )}
        <div className="flex gap-2 w-full justify-center">
          <button onClick={() => pngUrl && triggerDownload(dataURLToBlob(pngUrl), 'qrcode.png')} className="btn-primary text-xs">
            <Download className="h-3.5 w-3.5" /> PNG
          </button>
          <button onClick={downloadSvg} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" /> SVG
          </button>
        </div>
      </div>
    </div>
  );
}
