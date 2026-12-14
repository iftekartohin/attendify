import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { useLanguage } from '../context/LanguageContext';

// Camera QR scanner. Camera access needs HTTPS in production (localhost also works).
export default function QrScanner({ onScan }) {
  const { t } = useLanguage();
  const scannerRef = useRef(null);
  const handledRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const stop = async () => {
    try { if (scannerRef.current?.isScanning) await scannerRef.current.stop(); } catch { /* already stopped */ }
    setRunning(false);
  };

  useEffect(() => () => { stop(); }, []);

  const start = async () => {
    setError(''); handledRef.current = false;
    try {
      if (!scannerRef.current) scannerRef.current = new Html5Qrcode('attendify-qr-reader');
      await scannerRef.current.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          if (handledRef.current) return;
          handledRef.current = true;
          await stop();
          onScan(decodedText.trim());
        },
        () => { /* ignore per-frame "no QR found" errors */ }
      );
      setRunning(true);
    } catch {
      setError(t('Camera could not be opened. Allow camera permission, use HTTPS (or localhost), or type the code manually below.'));
    }
  };

  return (
    <div>
      <div id="attendify-qr-reader" className="mx-auto w-full max-w-md overflow-hidden rounded-xl bg-slate-100" />
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-4 flex justify-center gap-3">
        {!running
          ? <button type="button" className="btn-primary" onClick={start}>{t('Open Camera & Scan')}</button>
          : <button type="button" className="btn-danger px-5 py-2.5" onClick={stop}>{t('Stop Camera')}</button>}
      </div>
    </div>
  );
}
