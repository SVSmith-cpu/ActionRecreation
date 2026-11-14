import { Star } from 'lucide-react';

interface StarsProps {
  value: number;
  size?: number;
  onChange?: (v: number) => void;
}

export function Stars({ value, size = 14, onChange }: StarsProps) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.min(Math.max(value - (i - 1), 0), 1);
        const filled = fill >= 0.75;
        const half = !filled && fill >= 0.25;
        const star = (
          <span key={i} className="relative inline-flex" style={{ width: size, height: size }}>
            <Star size={size} className="text-amber-300 fill-transparent" strokeWidth={1.5} />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${(filled ? 1 : half ? 0.5 : 0) * 100}%` }}
            >
              <Star size={size} className="text-amber-400 fill-amber-400" strokeWidth={1.5} />
            </span>
          </span>
        );
        return onChange ? (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i)}
            className="transition-transform hover:scale-110 active:scale-95"
            aria-label={`Оценка ${i}`}
          >
            {star}
          </button>
        ) : (
          star
        );
      })}
    </div>
  );
}
