import { useEffect, useRef, useState } from 'react';
import { ScanLine, Keyboard, Camera, CameraOff } from 'lucide-react';
import jsQR from 'jsqr';
import { Modal } from '@/components/Modal';

interface QrScannerModalProps {
  open: boolean;
  onResult: (payload: string) => void;
  onClose: () => void;
}

export function QrScannerModal({ open, onResult, onClose }: QrScannerModalProps) {
  const [manual, setManual] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!open) {
      setManual('');
      setCameraError(null);
      stopCamera();
    }
  }, [open]);

  const stopCamera = () => {
    window.cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      scanFrames();
    } catch {
      setCameraError('Не удалось включить камеру. Разрешите доступ или введите код вручную.');
    }
  };

  const scanFrames = () => {
    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w && h) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const image = ctx.getImageData(0, 0, w, h);
            const code = jsQR(image.data, w, h, { inversionAttempts: 'dontInvert' });
            if (code?.data) {
              stopCamera();
              onResult(code.data);
              return;
            }
          }
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  return (
    <Modal open={open} onClose={() => { stopCamera(); onClose(); }}>
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ScanLine className="text-forest-600" size={20} />
          <h3 className="text-lg font-bold text-slate-900">Сканирование QR-кода</h3>
        </div>

        <div className="relative h-52 rounded-2xl bg-slate-900 overflow-hidden">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 w-full h-full object-cover ${cameraOn ? '' : 'hidden'}`}
          />
          {!cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/60">
              <CameraOff size={28} />
              <p className="text-xs px-6 text-center">
                {cameraError ?? 'Наведите камеру на QR-код контрагента'}
              </p>
            </div>
          )}
          {cameraOn && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="h-32 w-32 rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {!cameraOn ? (
          <button
            onClick={startCamera}
            className="w-full rounded-xl bg-forest-600 px-4 py-3 text-sm font-semibold text-white shadow hover:bg-forest-700 transition-colors inline-flex items-center justify-center gap-2"
          >
            <Camera size={16} /> Включить камеру
          </button>
        ) : (
          <button
            onClick={stopCamera}
            className="w-full rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
          >
            Остановить камеру
          </button>
        )}

        <div className="rounded-xl border border-slate-200 p-3 space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Keyboard size={13} />
            Или введите код вручную
          </p>
          <div className="flex gap-2">
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Например: outdoor:0000"
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100 transition"
            />
            <button
              onClick={() => manual.trim() && onResult(manual.trim())}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              Проверить
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
