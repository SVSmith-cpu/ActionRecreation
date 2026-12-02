import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLang } from '@/lib/langContext';
import { type Lang } from '@/lib/i18n';

const LANGS: Lang[] = ['ru', 'en', 'zh'];

interface FlagIconProps {
  lang: Lang;
}

function FlagIcon({ lang }: FlagIconProps) {
  if (lang === 'ru') {
    return (
      <svg viewBox="0 0 24 16" className="h-4 w-6 overflow-hidden rounded-[3px] shadow-sm" aria-hidden="true">
        <rect width="24" height="16" fill="#fff" />
        <rect y="5.33" width="24" height="5.34" fill="#2563eb" />
        <rect y="10.66" width="24" height="5.34" fill="#ef4444" />
      </svg>
    );
  }

  if (lang === 'en') {
    return (
      <svg viewBox="0 0 24 16" className="h-4 w-6 overflow-hidden rounded-[3px] shadow-sm" aria-hidden="true">
        <rect width="24" height="16" fill="#1e3a8a" />
        <path d="M0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="3.2" />
        <path d="M0 0 24 16M24 0 0 16" stroke="#dc2626" strokeWidth="1.2" />
        <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="5" />
        <path d="M12 0v16M0 8h24" stroke="#dc2626" strokeWidth="2.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 16" className="h-4 w-6 overflow-hidden rounded-[3px] shadow-sm" aria-hidden="true">
      <rect width="24" height="16" fill="#dc2626" />
      <path d="M4.2 1.4 4.65 2.7 6 2.72 4.92 3.52 5.33 4.82 4.2 4.05 3.07 4.82 3.48 3.52 2.4 2.72 3.75 2.7Z" fill="#facc15" />
    </svg>
  );
}

export function LangSwitcher() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5 leading-none shadow-sm transition-colors hover:bg-white/25"
        aria-label="Выбрать язык"
        aria-expanded={open}
      >
        <FlagIcon lang={lang} />
        <ChevronDown size={13} className={`text-white transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 flex gap-1 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-black/10">
          {LANGS.map((item) => (
            <button
              key={item}
              onClick={() => { setLang(item); setOpen(false); }}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                lang === item ? 'bg-forest-100' : 'hover:bg-slate-100'
              }`}
              aria-label={item}
              title={item}
            >
              <FlagIcon lang={item} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
