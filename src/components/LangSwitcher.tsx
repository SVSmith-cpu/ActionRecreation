import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLang } from '@/lib/langContext';
import { LANG_FLAGS, type Lang } from '@/lib/i18n';

const LANGS: Lang[] = ['ru', 'en', 'zh'];

export function LangSwitcher() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5 text-base leading-none shadow-sm transition-colors hover:bg-white/25"
        aria-label="Выбрать язык"
        aria-expanded={open}
      >
        <span>{LANG_FLAGS[lang]}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 flex gap-1 rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-black/10">
          {LANGS.map((item) => (
            <button
              key={item}
              onClick={() => { setLang(item); setOpen(false); }}
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg leading-none transition-colors ${
                lang === item ? 'bg-forest-100' : 'hover:bg-slate-100'
              }`}
              aria-label={item}
              title={item}
            >
              {LANG_FLAGS[item]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
