import { useState } from 'react';
import { X, Mail, Phone, Lock, AlertCircle } from 'lucide-react';
import { useSession } from '@/lib/session';
import { useLang } from '@/lib/langContext';
import { t } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onPrivacy: () => void;
}

export function AuthModal({ open, onClose, onPrivacy }: AuthModalProps) {
  const { lang } = useLang();
  const { signIn, signUp } = useSession();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async () => {
    if (!email || !password) { setErr('Заполните e-mail и пароль'); return; }
    setBusy(true); setErr(null);
    let error: string | null;
    if (mode === 'in') {
      error = await signIn(email, password);
    } else {
      error = await signUp(email, password, phone);
    }
    setBusy(false);
    if (error) { setErr(error); return; }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">{t('authTitle', lang)}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
            {(['in', 'up'] as const).map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setErr(null); }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-all ${mode === m ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}
              >
                {m === 'in' ? t('authSignIn', lang) : t('authSignUp', lang)}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 focus-within:border-forest-500 focus-within:ring-2 focus-within:ring-forest-100 transition-all">
            <Mail size={16} className="text-slate-400 shrink-0" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('authEmail', lang)}
              className="flex-1 text-sm outline-none bg-transparent"
            />
          </label>

          {mode === 'up' && (
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 focus-within:border-forest-500 focus-within:ring-2 focus-within:ring-forest-100 transition-all">
              <Phone size={16} className="text-slate-400 shrink-0" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('authPhone', lang)}
                className="flex-1 text-sm outline-none bg-transparent"
              />
            </label>
          )}

          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 focus-within:border-forest-500 focus-within:ring-2 focus-within:ring-forest-100 transition-all">
            <Lock size={16} className="text-slate-400 shrink-0" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('authPassword', lang)}
              className="flex-1 text-sm outline-none bg-transparent"
            />
          </label>

          {err && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5">
              <AlertCircle size={15} className="text-rose-500 mt-0.5 shrink-0" />
              <p className="text-xs text-rose-700">{err}</p>
            </div>
          )}

          <button
            onClick={submit}
            disabled={busy}
            className="w-full rounded-xl bg-forest-700 py-3 text-sm font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50 transition-colors"
          >
            {busy ? t('loading', lang) : (mode === 'in' ? t('authSignIn', lang) : t('authSignUp', lang))}
          </button>

          <div className="relative flex items-center gap-3 text-xs text-slate-400 before:flex-1 before:h-px before:bg-slate-200 after:flex-1 after:h-px after:bg-slate-200">
            или
          </div>

          <div className="space-y-2">
            <button
              onClick={() => supabase.auth.signInWithOAuth({ provider: 'google' })}
              className="w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {t('authViaGoogle', lang)}
            </button>
            <button
              className="w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
              disabled
            >
              <span className="text-base">Я</span>
              {t('authViaYandex', lang)}
            </button>
            <p className="text-center text-[11px] text-slate-400">{t('authSocialNote', lang)}</p>
          </div>

          <button
            onClick={onPrivacy}
            className="w-full text-center text-xs text-forest-600 underline underline-offset-2 hover:text-forest-700 transition-colors"
          >
            {t('authPrivacy', lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
