import { X } from 'lucide-react';

interface InstructionModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  content: string;
}

export function InstructionModal({ open, onClose, title, content }: InstructionModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl bg-white shadow-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-3 border-b border-slate-100 gap-3">
          <h2 className="text-base font-bold text-slate-900 leading-snug">{title}</h2>
          <button onClick={onClose} className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{content}</p>
        </div>
      </div>
    </div>
  );
}

export function InfoButton({ onPress }: { onPress: () => void }) {
  return (
    <button
      onClick={onPress}
      className="shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-forest-100 text-forest-700 text-xs font-bold hover:bg-forest-200 transition-colors"
      aria-label="Инструкция"
    >
      i
    </button>
  );
}
