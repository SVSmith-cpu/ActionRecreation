import { useEffect, useState } from 'react';
import { ScanLine, Keyboard } from 'lucide-react';
import { Modal } from '@/components/Modal';

interface QrScannerModalProps {
  open: boolean;
  expectedCode: string;
  onResult: (payload: string) => void;
  onClose: () => void;
}

export function QrScannerModal({ open, expectedCode, onResult, onClose }: QrScannerModalProps) {
  const [manual, setManual] = useState('');
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    if (!open) {
      setManual('');
      setSimulating(false);
    }
  }, [open]);

  const simulateScan = () => {
    setSimulating(true);
    setTimeout(() => {
      setSimulating(false);
      onResult(expectedCode);
    }, 900);
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ScanLine className="text-forest-600" size={20} />
          <h3 className="text-lg font-bold text-slate-900">Сканирование QR-кода</h3>
        </div>

        <div className="relative h-52 rounded-2xl bg-slate-900 overflow-hidden">
          <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_30%_30%,#3d7d60_0%,transparent_50%),radial-gradient(circle_at_70%_70%,#24503e_0%,transparent_50%)]" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative h-28 w-28">
              <div className={`absolute inset-0 rounded-xl border-2 border-white/80 ${simulating ? 'animate-pulse' : ''}`} />
              <div className={`absolute left-0 right-0 h-0.5 bg-forest-400 shadow-[0_0_12px_#5d9b7c] ${simulating ? 'animate-pulse' : 'animate-[slide-up_1.2s_ease-in-out_infinite_alternate]'}`} />
            </div>
          </div>
          <p className="absolute bottom-3 inset-x-0 text-center text-xs text-white/70">
            {simulating ? 'Распознаём код…' : 'Наведите камеру на QR-код контрагента'}
          </p>
        </div>

        <button
          onClick={simulateScan}
          disabled={simulating}
          className="w-full rounded-xl bg-forest-600 px-4 py-3 text-sm font-semibold text-white shadow hover:bg-forest-700 disabled:opacity-50 transition-colors"
        >
          {simulating ? 'Сканирование…' : 'Сканировать (демо)'}
        </button>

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
