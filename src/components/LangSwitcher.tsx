import { useLang } from '@/lib/langContext';
import { LANG_FLAGS, LANG_LABELS, type Lang } from '@/lib/i18n';

const LANGS: Lang[] = ['ru', 'en', 'zh'];

export function LangSwitcher() {
  const { lang, setLang } = useLang();
  return (
    <div className="flex items-center gap-1">
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition-all ${
            lang === l
              ? 'bg-white text-forest-700 shadow'
              : 'text-white/70 hover:text-white hover:bg-white/15'
          }`}
          aria-label={l}
        >
          <span className="text-sm leading-none">{LANG_FLAGS[l]}</span>
          <span>{LANG_LABELS[l]}</span>
        </button>
      ))}
    </div>
  );
}
