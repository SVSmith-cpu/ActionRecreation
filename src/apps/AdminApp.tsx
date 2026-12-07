import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Plus, Trash2, Wallet, ChevronRight, Clock,
  Pencil, FileText, Menu, XCircle, Phone,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AppSettings, AppText, Category, CategoryClickStat, Contractor, ContractorTariff, Profile, Service, Tariff, TariffCategory } from '@/lib/types';
import { getUserKey, ratingValue } from '@/lib/types';
import { Modal } from '@/components/Modal';
import { InstructionModal } from '@/components/InstructionModal';
import { LangSwitcher } from '@/components/LangSwitcher';
import { SideMenu, type MenuAction } from '@/components/SideMenu';
import { categoryIcon, CATEGORY_ICONS } from '@/components/categoryIcons';
import { useLang } from '@/lib/langContext';
import { useSession } from '@/lib/session';
import { t } from '@/lib/i18n';
import { tariffBaseTotal, tariffDiscountAmount, tariffDiscountPercent, tariffTotal } from '@/lib/tariff';
import { Stars } from '@/components/Stars';
import { ServiceDetailModal } from '@/components/ServiceDetailModal';

type TabId = 'main' | 'profile' | 'contractors' | 'tariffs' | 'categories' | 'review' | 'users' | 'allservices';

interface AdminAppProps {
  onBack: () => void;
}

const daysUntil = (date: string | null): number | null =>
  date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null;

const emptyTariff = {
  name: '', description: '', price_per_month: 0, yearly_prepay: false, unlimited: false,
  max_services: 1, valid_from: '', valid_to: '', status: 'active' as Tariff['status'],
  discount_percent: 0, discount_from: '', discount_to: '',
};

const TEXT_KEYS = [
  'menu_user', 'add_service_user', 'services_contractor',
  'profile_contractor', 'tariff_contractor', 'privacy',
];

export function AdminApp({ onBack }: AdminAppProps) {
  const { lang } = useLang();
  const { profile, signOut, manageAccount, refreshProfile } = useSession();
  const isSA = profile?.role === 'super_admin';

  const [tab, setTab] = useState<TabId>('main');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [paymentPhoneDraft, setPaymentPhoneDraft] = useState('');
  const [newRadius, setNewRadius] = useState('');
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catEdit, setCatEdit] = useState<{ id?: string; name: string; icon: string; sort_order: number } | null>(null);
  const [subs, setSubs] = useState<ContractorTariff[]>([]);
  const [tariffCats, setTariffCats] = useState<TariffCategory[]>([]);
  const [catClicks, setCatClicks] = useState<CategoryClickStat[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [appTexts, setAppTexts] = useState<AppText[]>([]);
  const [textEdit, setTextEdit] = useState<AppText | null>(null);
  const [detail, setDetail] = useState<Contractor | null>(null);
  const [serviceDetail, setServiceDetail] = useState<Service | null>(null);
  const [tariffEdit, setTariffEdit] = useState<typeof emptyTariff & { id?: string; category_ids?: string[] } | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ tariff_id: '', amount: 0, months: 1 });
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showCommercial, setShowCommercial] = useState(false);
  const [pendingDetail, setPendingDetail] = useState<Service | null>(null);
  const [instrOpen, setInstrOpen] = useState(false);
  const [instr, setInstr] = useState({ title: '', content: '' });
  const [sortServices, setSortServices] = useState<'category' | 'rating' | 'calls'>('category');
  const [changeRoleModal, setChangeRoleModal] = useState<Profile | null>(null);
  const [newRole, setNewRole] = useState<Profile['role']>('user');
  const [accountTarget, setAccountTarget] = useState<Profile | null>(null);
  const [accountForm, setAccountForm] = useState({ email: '', password: '' });
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const load = async () => {
    const [s, cons, svcs, tfs, subsR, cats, usrs, texts, tcats, clicks] = await Promise.all([
      supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('contractors').select('*').order('company_name'),
      supabase.from('services').select('*, contractors(*), categories(*)').order('created_at'),
      supabase.from('tariffs').select('*').order('price_per_month'),
      supabase.from('contractor_tariffs').select('*, tariffs(*)').order('payment_date'),
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('app_texts').select('*'),
      supabase.from('tariff_categories').select('*'),
      supabase.from('category_clicks').select('category_id'),
    ]);
    setCategories(cats.data ?? []);
    if (s.data) {
      setSettings(s.data as AppSettings);
      setPaymentPhoneDraft(s.data.payment_phone ?? '');
    }
    setContractors(cons.data ?? []);
    setServices((svcs.data ?? []) as unknown as Service[]);
    setTariffs(tfs.data ?? []);
    setSubs((subsR.data ?? []) as unknown as ContractorTariff[]);
    setUsers(usrs.data ?? []);
    setAppTexts(texts.data ?? []);
    setTariffCats((tcats.data ?? []) as unknown as TariffCategory[]);
    const clickRows = (clicks.data ?? []) as unknown as { category_id: string }[];
    const counts = new Map<string, number>();
    clickRows.forEach((row) => counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1));
    setCatClicks([...counts.entries()].map(([category_id, clicks]) => ({ category_id, clicks })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const subFor = (cid: string) =>
    subs.filter((s) => s.contractor_id === cid).sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0] ?? null;

  const debtFor = (cid: string) => {
    const sub = subFor(cid);
    if (!sub?.paid_until) return 0;
    const days = daysUntil(sub.paid_until) ?? 0;
    if (days >= 0) return 0;
    const tariff = tariffs.find((t) => t.id === sub.tariff_id);
    return Math.round((tariff?.price_per_month ?? 0) * Math.min(Math.ceil(Math.abs(days) / 30), 3));
  };

  const addRadius = () => {
    const v = Number(newRadius);
    if (!v || !settings || settings.radius_options.includes(v)) return;
    const next = [...settings.radius_options, v].sort((a, b) => a - b);
    setSettings({ ...settings, radius_options: next });
    supabase.from('app_settings').update({ radius_options: next }).eq('id', 1);
    setNewRadius('');
  };

  const removeRadius = (r: number) => {
    if (!settings) return;
    const next = settings.radius_options.filter((x) => x !== r);
    setSettings({ ...settings, radius_options: next });
    supabase.from('app_settings').update({ radius_options: next }).eq('id', 1);
  };

  const savePayPhone = async (v: string) => {
    if (!settings) return;
    const { error } = await supabase.from('app_settings').update({ payment_phone: v }).eq('id', 1);
    if (error) {
      setPaymentPhoneDraft(settings.payment_phone);
      return;
    }
    setSettings((current) => current ? { ...current, payment_phone: v } : current);
  };

  const saveCategory = async () => {
    if (!catEdit || !catEdit.name.trim()) return;
    const payload = { name: catEdit.name.trim(), icon: catEdit.icon, sort_order: Number(catEdit.sort_order) || 0 };
    if (catEdit.id) {
      await supabase.from('categories').update(payload).eq('id', catEdit.id);
      setCategories((l) => l.map((c) => (c.id === catEdit.id ? { ...c, ...payload } : c)).sort((a, b) => a.sort_order - b.sort_order));
    } else {
      const { data } = await supabase.from('categories').insert(payload).select().single();
      if (data) setCategories((l) => [...l, data as Category].sort((a, b) => a.sort_order - b.sort_order));
    }
    setCatEdit(null);
  };

  const deleteCategory = async (c: Category) => {
    await supabase.from('categories').delete().eq('id', c.id);
    setCategories((l) => l.filter((x) => x.id !== c.id));
  };

  const toggleBlock = async (c: Contractor) => {
    const next = !c.is_blocked;
    setContractors((l) => l.map((x) => (x.id === c.id ? { ...x, is_blocked: next } : x)));
    await supabase.from('contractors').update({ is_blocked: next }).eq('id', c.id);
    if (detail?.id === c.id) setDetail({ ...c, is_blocked: next });
  };

  const saveTariff = async () => {
    if (!tariffEdit || !tariffEdit.name.trim()) return;
    const payload = {
      name: tariffEdit.name, description: tariffEdit.description,
      price_per_month: Number(tariffEdit.price_per_month) || 0,
      yearly_prepay: tariffEdit.yearly_prepay, unlimited: tariffEdit.unlimited,
      max_services: Number(tariffEdit.max_services) || 1,
      valid_from: tariffEdit.valid_from || null, valid_to: tariffEdit.valid_to || null,
      status: tariffEdit.status, discount_percent: Number(tariffEdit.discount_percent) || 0,
      discount_from: tariffEdit.discount_from || null, discount_to: tariffEdit.discount_to || null,
    };
    let tariffId = tariffEdit.id;
    if (tariffId) {
      await supabase.from('tariffs').update(payload).eq('id', tariffId);
      setTariffs((l) => l.map((t) => (t.id === tariffId ? { ...t, ...payload } : t)));
    } else {
      const { data } = await supabase.from('tariffs').insert(payload).select().single();
      if (!data) return;
      tariffId = (data as Tariff).id;
      setTariffs((l) => [...l, data as Tariff]);
    }
    if (tariffId) {
      await supabase.from('tariff_categories').delete().eq('tariff_id', tariffId);
      const rows = (tariffEdit.category_ids ?? []).map((category_id) => ({ tariff_id: tariffId, category_id }));
      if (rows.length > 0) await supabase.from('tariff_categories').insert(rows);
      setTariffCats((l) => [...l.filter((tc) => tc.tariff_id !== tariffId), ...rows]);
    }
    setTariffEdit(null);
  };

  const registerPayment = async () => {
    if (!detail || !payForm.tariff_id) return;
    const tf = tariffs.find((x) => x.id === payForm.tariff_id);
    if (!tf) return;
    const months = tf.yearly_prepay ? 12 : payForm.months;
    const paidUntil = new Date(Date.now() + months * 30 * 86400000).toISOString().slice(0, 10);
    const row = { contractor_id: detail.id, tariff_id: tf.id, payment_date: new Date().toISOString().slice(0, 10), paid_amount: payForm.amount || tf.price_per_month * months, paid_until: paidUntil };
    await supabase.from('contractor_tariffs').insert(row);
    setSubs((l) => [...l, { ...row, id: crypto.randomUUID(), tariffs: tf } as unknown as ContractorTariff]);
    setPayOpen(false);
  };

  const approvePending = async (s: Service, contractorId: string) => {
    await supabase.from('services').update({ status: 'published', contractor_id: contractorId }).eq('id', s.id);
    setServices((l) => l.map((x) => (x.id === s.id ? { ...x, status: 'published', contractor_id: contractorId } : x)));
    setPendingDetail(null);
  };

  const rejectPending = async (s: Service) => {
    await supabase.from('services').update({ status: 'blocked' }).eq('id', s.id);
    setServices((l) => l.map((x) => (x.id === s.id ? { ...x, status: 'blocked' } : x)));
    setPendingDetail(null);
  };

  const saveText = async () => {
    if (!textEdit) return;
    await supabase.from('app_texts').update({ title: textEdit.title, content: textEdit.content, updated_at: new Date().toISOString() }).eq('key', textEdit.key);
    setAppTexts((l) => l.map((x) => (x.key === textEdit.key ? { ...x, ...textEdit } : x)));
    setTextEdit(null);
  };

  const handleServiceRated = async (serviceId: string, value: number) => {
    const userKey = getUserKey();
    setServices((list) => list.map((service) => service.id === serviceId
      ? { ...service, rating_sum: service.rating_sum + value, rating_count: service.rating_count + 1 }
      : service));
    await supabase.from('service_ratings').insert({ service_id: serviceId, user_key: userKey, value });
  };

  const canManageAccount = (target: Profile): boolean => {
    if (!profile) return false;
    return target.id === profile.id
      || profile.role === 'super_admin'
      || (profile.role === 'admin' && target.role === 'contractor');
  };

  const openAccountEditor = (target: Profile) => {
    setAccountTarget(target);
    setAccountForm({ email: target.email, password: '' });
    setAccountError(null);
  };

  const saveAccountChanges = async () => {
    if (!accountTarget) return;
    const email = accountForm.email.trim().toLowerCase();
    const passwordLocked = accountTarget.role === 'super_admin' && accountTarget.id !== profile?.id;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAccountError('Введите корректный e-mail.');
      return;
    }
    if (accountForm.password && accountForm.password.length < 8) {
      setAccountError('Новый пароль должен содержать не менее 8 символов.');
      return;
    }
    if (passwordLocked && accountForm.password) {
      setAccountError('Пароль другого суперадминистратора может менять только он сам.');
      return;
    }

    setAccountBusy(true);
    setAccountError(null);
    const error = await manageAccount(accountTarget.id, {
      email,
      ...(accountForm.password && !passwordLocked ? { password: accountForm.password } : {}),
    });
    setAccountBusy(false);
    if (error) {
      setAccountError(error);
      return;
    }

    setUsers((list) => list.map((user) => user.id === accountTarget.id ? { ...user, email } : user));
    if (accountTarget.id === profile?.id) await refreshProfile();
    setAccountTarget(null);
  };

  const handleMenuAction = (action: MenuAction) => {
    if (action === 'home') onBack();
    else if (action === 'logout') signOut();
    else if (action === 'profile') setTab('profile');
    else if (['main', 'contractors', 'review', 'categories', 'tariffs', 'users', 'services'].includes(action)) {
      const map: Record<string, TabId> = { main: 'main', contractors: 'contractors', review: 'review', categories: 'categories', tariffs: 'tariffs', users: 'users', services: 'allservices' };
      setTab(map[action] ?? 'main');
    }
  };

  const displayedContractors = useMemo(() => {
    if (!showCommercial) return contractors;
    return contractors.filter((c) => {
      const sub = subFor(c.id);
      const tariff = tariffs.find((t) => t.id === sub?.tariff_id);
      return (tariff?.price_per_month ?? 0) > 0 && !(tariff?.unlimited ?? false);
    });
  }, [contractors, subs, tariffs, showCommercial]);

  const sortedAllServices = useMemo(() => {
    const pub = services.filter((s) => s.status === 'published' && s.contractor_id);
    if (sortServices === 'rating') return [...pub].sort((a, b) => ratingValue(b) - ratingValue(a));
    if (sortServices === 'calls') return [...pub].sort((a, b) => (b.call_count ?? 0) - (a.call_count ?? 0));
    return [...pub].sort((a, b) => (a.categories?.name ?? '').localeCompare(b.categories?.name ?? ''));
  }, [services, sortServices]);

  const pendingServices = useMemo(() => services.filter((s) => s.status === 'pending').sort((a, b) => b.created_at.localeCompare(a.created_at)), [services]);

  if (loading)
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">{t('loading', lang)}</div>;

  const textLabel: Record<string, string> = {
    menu_user: 'Инструкция: меню без авторизации',
    add_service_user: 'Инструкция: добавление услуги пользователем',
    services_contractor: 'Инструкция: добавление услуг контрагентом',
    profile_contractor: 'Инструкция: профиль контрагента',
    tariff_contractor: 'Инструкция: выбор тарифа',
    privacy: 'Политика конфиденциальности',
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-24">
      <header className="bg-slate-800 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => setMenuOpen(true)} className="rounded-xl bg-white/15 p-2 hover:bg-white/25 transition-colors">
              <Menu size={20} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-400" />
                <h1 className="text-lg font-bold">{isSA ? t('superAdminTitle', lang) : t('adminTitle', lang)}</h1>
              </div>
              <p className="text-[11px] text-slate-300">{profile?.email}</p>
            </div>
          </div>
          <LangSwitcher />
        </div>
      </header>

      <main className="px-4 pt-4 space-y-3">

        {/* ===== PROFILE ===== */}
        {tab === 'profile' && profile && (
          <div className="space-y-3 animate-fade-in">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck size={22} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Профиль администратора</p>
                  <p className="text-xs text-slate-400">Данные текущей учётной записи</p>
                </div>
              </div>
              <dl className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 text-slate-400">E-mail</dt>
                  <dd className="break-all font-medium text-slate-900">{profile.email}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 text-slate-400">Телефон</dt>
                  <dd className="font-medium text-slate-900">{profile.phone || 'Не указан'}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 text-slate-400">Тип учётной записи</dt>
                  <dd className="font-medium text-slate-900">{isSA ? 'Суперадминистратор' : 'Администратор'}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 text-slate-400">Регистрация</dt>
                  <dd className="font-medium text-slate-900">{new Date(profile.created_at).toLocaleDateString('ru-RU')}</dd>
                </div>
              </dl>
              <button onClick={() => openAccountEditor(profile)} className="mt-3 w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                Изменить e-mail и пароль
              </button>
            </div>
          </div>
        )}

        {/* ===== MAIN ===== */}
        {tab === 'main' && settings && (
          <div className="animate-fade-in space-y-3">
            {/* Radius */}
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <p className="text-sm font-bold text-slate-900">Радиусы поиска, км</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {settings.radius_options.map((r) => (
                  <span key={r} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
                    {r} км
                    {isSA && <button onClick={() => removeRadius(r)} className="text-slate-400 hover:text-rose-500 transition-colors"><Trash2 size={13} /></button>}
                  </span>
                ))}
              </div>
              {isSA && (
                <div className="mt-3 flex gap-2">
                  <input type="number" value={newRadius} onChange={(e) => setNewRadius(e.target.value)} placeholder="Например: 30"
                    className="w-32 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
                  <button onClick={addRadius} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                    <Plus size={15} /> Добавить
                  </button>
                </div>
              )}
            </div>

            {/* Payment phone (SA only) */}
            {isSA && (
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
                <p className="text-sm font-bold text-slate-900">{t('payPhone', lang)}</p>
                <p className="text-xs text-slate-400 mt-0.5">Отображается контрагентам при выборе тарифа</p>
                <label className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 focus-within:border-emerald-500">
                  <Phone size={15} className="text-slate-400" />
                  <input
                    value={paymentPhoneDraft}
                    onChange={(e) => setPaymentPhoneDraft(e.target.value)}
                    onBlur={() => { void savePayPhone(paymentPhoneDraft); }}
                    placeholder="+7 999 123-45-67"
                    className="flex-1 text-sm outline-none bg-transparent"
                  />
                </label>
              </div>
            )}

            {/* Text sections */}
            {TEXT_KEYS.map((key) => {
              const item = appTexts.find((x) => x.key === key);
              if (!item) return null;
              return (
                <div key={key} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900">{textLabel[key] ?? key}</p>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{item.content}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => { setInstr({ title: item.title, content: item.content }); setInstrOpen(true); }}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"><FileText size={15} /></button>
                      {isSA && (
                        <button onClick={() => setTextEdit({ ...item })}
                          className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"><Pencil size={15} /></button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ===== CONTRACTORS ===== */}
        {tab === 'contractors' && (
          <div className="space-y-3 animate-fade-in">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 font-medium">
              <input type="checkbox" checked={showCommercial} onChange={(e) => setShowCommercial(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
              {t('commercialCheck', lang)}
            </label>
            {displayedContractors.map((c) => {
              const sub = subFor(c.id);
              const tariff = tariffs.find((tf) => tf.id === sub?.tariff_id);
              const debt = debtFor(c.id);
              const days = daysUntil(sub?.paid_until ?? null);
              return (
                <button key={c.id} onClick={() => setDetail(c)}
                  className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{c.company_name}</p>
                    <ChevronRight size={16} className="text-slate-300" />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">Тариф: {tariff?.name ?? 'нет'}</span>
                    {sub?.paid_until && (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${days !== null && days < 0 ? 'bg-rose-100 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        <Clock size={10} /> {days !== null && days >= 0 ? t('tariffDaysLeft', lang, { n: days }) : t('tariffExpired', lang)}
                      </span>
                    )}
                    {debt > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-600"><Wallet size={10} /> долг {debt.toLocaleString('ru-RU')} ₽</span>}
                    {c.is_blocked && <span className="rounded-full bg-slate-800 px-2 py-0.5 font-semibold text-white">{t('blocked', lang)}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ===== TARIFFS ===== */}
        {tab === 'tariffs' && (
          <div className="space-y-3 animate-fade-in">
            {isSA && (
              <button onClick={() => setTariffEdit({ ...emptyTariff, category_ids: [] })}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-700 transition-colors">
                <Plus size={16} /> Добавить тариф
              </button>
            )}
            {tariffs.map((tf) => (
              <button key={tf.id} onClick={() => isSA && setTariffEdit({ id: tf.id, name: tf.name, description: tf.description, price_per_month: tf.price_per_month, yearly_prepay: tf.yearly_prepay, unlimited: tf.unlimited, max_services: tf.max_services, valid_from: tf.valid_from ?? '', valid_to: tf.valid_to ?? '', status: tf.status, discount_percent: tf.discount_percent, discount_from: tf.discount_from ?? '', discount_to: tf.discount_to ?? '', category_ids: tariffCats.filter((tc) => tc.tariff_id === tf.id).map((tc) => tc.category_id) })}
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">{tf.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tf.status === 'active' ? 'bg-emerald-50 text-emerald-600' : tf.status === 'upcoming' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'}`}>
                    {tf.status === 'active' ? 'действующий' : tf.status === 'upcoming' ? 'будущий' : 'архив'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{tf.price_per_month === 0 ? '0 ₽/мес' : `${tf.price_per_month.toLocaleString('ru-RU')} ₽/мес`}{tf.unlimited ? ' · бессрочный' : ''} · услуг: {tf.max_services}{(() => {
                  const cats = tariffCats.filter((tc) => tc.tariff_id === tf.id);
                  if (cats.length === 0) return '';
                  const names = cats.map((tc) => categories.find((c) => c.id === tc.category_id)?.name).filter(Boolean).join(', ');
                  return ` · Категории: ${names}`;
                })()}</p>
              </button>
            ))}
          </div>
        )}

        {/* ===== CATEGORIES ===== */}
        {tab === 'categories' && (
          <div className="space-y-3 animate-fade-in">
            {isSA && (
              <button onClick={() => setCatEdit({ name: '', icon: 'MapPin', sort_order: (categories[categories.length - 1]?.sort_order ?? 0) + 1 })}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-700 transition-colors">
                <Plus size={16} /> Добавить категорию
              </button>
            )}
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <p className="text-sm font-bold text-slate-900">Статистика выбора категорий</p>
              <p className="mt-0.5 text-xs text-slate-400">Сколько раз пользователи открывали каждую категорию</p>
              <div className="mt-3 space-y-2">
                {(() => {
                  const total = catClicks.reduce((sum, c) => sum + c.clicks, 0);
                  const ranked = categories
                    .map((c) => ({ ...c, clicks: catClicks.find((s) => s.category_id === c.id)?.clicks ?? 0 }))
                    .sort((a, b) => b.clicks - a.clicks);
                  if (total === 0) {
                    return <p className="text-xs text-slate-400">Пока нет данных — статистика появится после первых переходов в категории.</p>;
                  }
                  return ranked.map((c) => (
                    <div key={c.id} className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                        {categoryIcon(c.icon, 'h-3.5 w-3.5')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium text-slate-700">{c.name}</p>
                          <span className="shrink-0 text-[11px] font-semibold text-slate-500">{c.clicks} ({total > 0 ? Math.round((c.clicks / total) * 100) : 0}%)</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${total > 0 ? (c.clicks / total) * 100 : 0}%` }} />
                        </div>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
            {categories.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  {categoryIcon(c.icon, 'h-[18px] w-[18px]')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="text-[11px] text-slate-400">порядок: {c.sort_order} · услуг: {services.filter((s) => s.category_id === c.id).length}</p>
                </div>
                {isSA && (
                  <>
                    <button onClick={() => setCatEdit({ id: c.id, name: c.name, icon: c.icon, sort_order: c.sort_order })} className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"><Pencil size={15} /></button>
                    <button onClick={() => deleteCategory(c)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"><Trash2 size={15} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ===== REVIEW (PENDING) ===== */}
        {tab === 'review' && (
          <div className="space-y-3 animate-fade-in">
            {pendingServices.length === 0 && <p className="text-sm text-slate-400">Нет услуг на рассмотрении.</p>}
            {pendingServices.map((s) => (
              <button key={s.id} onClick={() => setPendingDetail(s)}
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-amber-200 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{s.short_name}</p>
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
                <p className="mt-1 text-xs text-slate-500">{s.contact_phone} · {s.address_text}</p>
                <p className="mt-1 text-[11px] text-slate-400">{new Date(s.created_at).toLocaleDateString('ru-RU')}</p>
              </button>
            ))}
          </div>
        )}

        {/* ===== USERS ===== */}
        {tab === 'users' && (
          <div className="space-y-3 animate-fade-in">
            {users.map((u) => {
              const matchContractor = contractors.find((c) => c.phone === u.phone || c.email === u.email);
              return (
                <div key={u.id} className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${matchContractor ? 'ring-amber-400 bg-amber-50/50' : 'ring-slate-900/5'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{u.email}</p>
                    <span className="text-[11px] rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{u.role}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{u.phone} · {t('submissionsCount', lang)}: {u.submissions_count}</p>
                  {matchContractor && (
                    <button onClick={() => setDetail(matchContractor)} className="mt-2 text-xs font-semibold text-amber-700 hover:underline">
                      → Контрагент: {matchContractor.company_name}
                    </button>
                  )}
                  {canManageAccount(u) && (
                    <button onClick={() => openAccountEditor(u)} className="mt-2 text-xs font-semibold text-emerald-600 hover:underline block">
                      Изменить e-mail и пароль
                    </button>
                  )}
                  {isSA && (
                    <button onClick={() => { setChangeRoleModal(u); setNewRole(u.role); }}
                      className="mt-2 text-xs font-semibold text-emerald-600 hover:underline block">
                      Изменить тип учётной записи
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ===== ALL SERVICES ===== */}
        {tab === 'allservices' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex gap-2">
              {(['category', 'rating', 'calls'] as const).map((s) => (
                <button key={s} onClick={() => setSortServices(s)}
                  className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-all ${sortServices === s ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
                  {s === 'category' ? t('sortByCategory', lang) : s === 'rating' ? t('sortByRating', lang) : t('sortByCalls', lang)}
                </button>
              ))}
            </div>
            {sortedAllServices.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setServiceDetail(s)}
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{s.short_name}</p>
                    <p className="text-xs text-slate-400">{s.categories?.name} · {s.contractors?.company_name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1 justify-end">
                      <Stars value={ratingValue(s)} size={11} />
                      <span className="text-[11px] text-slate-500">{ratingValue(s).toFixed(1)}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{t('callsCount', lang)}: {s.call_count}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onAction={handleMenuAction} />

      {/* Contractor detail */}
      <Modal open={!!detail} onClose={() => setDetail(null)}>
        {detail && (() => {
          const sub = subFor(detail.id);
          const tariff = tariffs.find((tf) => tf.id === sub?.tariff_id);
          const myServices = services.filter((s) => s.contractor_id === detail.id);
          return (
            <div className="p-5 space-y-3">
              <h3 className="text-lg font-bold text-slate-900">{detail.company_name}</h3>
              <dl className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                {[['Адрес предприятия', detail.company_address], ['Адрес услуг', detail.service_address], ['ИНН', detail.inn], ['Телефон', detail.phone], ['E-mail', detail.email]].map(([k, v]) => (
                  <div key={k} className="flex gap-2"><dt className="w-36 shrink-0 text-slate-400">{k}:</dt><dd className="text-slate-700 break-all">{v}</dd></div>
                ))}
              </dl>
              <div className="flex gap-2">
                <div className="flex-1 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-400">Тариф</p><p className="text-sm font-bold text-slate-900">{tariff?.name ?? '—'}</p></div>
                <div className="flex-1 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-400">Услуг</p><p className="text-sm font-bold text-slate-900">{myServices.length}</p></div>
              </div>
              {sub && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p className="text-xs text-slate-400">Оплата</p>
                  <p className="font-semibold text-slate-700">{new Date(sub.payment_date).toLocaleDateString('ru-RU')} · {sub.paid_amount.toLocaleString('ru-RU')} ₽{sub.paid_until ? ` · до ${new Date(sub.paid_until).toLocaleDateString('ru-RU')}` : ''}</p>
                </div>
              )}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">Услуги контрагента</p>
                {myServices.length > 0 ? myServices.map((service) => (
                  <button key={service.id} onClick={() => setServiceDetail(service)} className="flex w-full items-center gap-3 rounded-xl bg-slate-50 p-3 text-left hover:bg-emerald-50 transition-colors">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{service.short_name}</span>
                      <span className="mt-0.5 block text-xs text-slate-400">{service.categories?.name ?? 'Без категории'} · {ratingValue(service).toFixed(1)}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </button>
                )) : (
                  <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-400">Услуги не зарегистрированы</p>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setPayForm({ tariff_id: tariff?.id ?? tariffs[0]?.id ?? '', amount: tariff?.price_per_month ?? 0, months: 1 }); setPayOpen(true); }}
                  className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                  Внести оплату
                </button>
                <button onClick={() => toggleBlock(detail)}
                  className={`rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${detail.is_blocked ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'}`}>
                  {detail.is_blocked ? t('unblock', lang) : t('block', lang)}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <ServiceDetailModal
        service={serviceDetail}
        contractor={serviceDetail?.contractors ?? contractors.find((contractor) => contractor.id === serviceDetail?.contractor_id) ?? null}
        onClose={() => setServiceDetail(null)}
        onRated={handleServiceRated}
      />

      {/* Pay modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)}>
        <div className="p-5 space-y-3">
          <h3 className="text-lg font-bold text-slate-900">Оплата тарифа</h3>
          <select value={payForm.tariff_id} onChange={(e) => setPayForm((p) => ({ ...p, tariff_id: e.target.value, amount: tariffs.find((tf) => tf.id === e.target.value)?.price_per_month ?? 0 }))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500">
            {tariffs.map((tf) => <option key={tf.id} value={tf.id}>{tf.name} — {tf.price_per_month.toLocaleString('ru-RU')} ₽/мес</option>)}
          </select>
          <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
            <span className="text-xs text-slate-400">Месяцев</span>
            <input type="number" min={1} value={payForm.months} onChange={(e) => setPayForm((p) => ({ ...p, months: Math.max(1, Number(e.target.value)) }))} className="w-full text-sm font-medium outline-none" />
          </label>
          <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
            <span className="text-xs text-slate-400">Сумма, ₽</span>
            <input type="number" value={payForm.amount} onChange={(e) => setPayForm((p) => ({ ...p, amount: Number(e.target.value) }))} className="w-full text-sm font-medium outline-none" />
          </label>
          <button onClick={registerPayment} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">Зарегистрировать оплату</button>
        </div>
      </Modal>

      {/* Category edit modal */}
      <Modal open={!!catEdit} onClose={() => setCatEdit(null)}>
        {catEdit && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{catEdit.id ? 'Редактировать категорию' : 'Новая категория'}</h3>
            <input value={catEdit.name} onChange={(e) => setCatEdit((c) => c && { ...c, name: e.target.value })} placeholder="Название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-xs text-slate-400">Порядок</span>
              <input type="number" value={catEdit.sort_order} onChange={(e) => setCatEdit((c) => c && { ...c, sort_order: Number(e.target.value) })} className="w-full text-sm font-medium outline-none" />
            </label>
            <div>
              <p className="mb-2 text-xs text-slate-400">Иконка</p>
              <div className="flex flex-wrap gap-2">
                {Object.keys(CATEGORY_ICONS).map((icon) => {
                  const Icon = CATEGORY_ICONS[icon];
                  return (
                    <button key={icon} onClick={() => setCatEdit((c) => c && { ...c, icon })}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all ${catEdit.icon === icon ? 'bg-emerald-600 text-white shadow' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
            <button onClick={saveCategory} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">Сохранить</button>
          </div>
        )}
      </Modal>

      {/* Tariff edit modal */}
      <Modal open={!!tariffEdit} onClose={() => setTariffEdit(null)}>
        {tariffEdit && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{tariffEdit.id ? 'Редактировать тариф' : 'Новый тариф'}</h3>
            <input value={tariffEdit.name} onChange={(e) => setTariffEdit((t) => t && { ...t, name: e.target.value })} placeholder="Название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <textarea value={tariffEdit.description} onChange={(e) => setTariffEdit((t) => t && { ...t, description: e.target.value })} placeholder="Описание" rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <div className="flex gap-2">
              <label className="flex-1 rounded-xl border border-slate-200 px-3 py-2">
                <span className="text-xs text-slate-400">Цена, ₽/мес</span>
                <input type="number" value={tariffEdit.price_per_month} onChange={(e) => setTariffEdit((t) => t && { ...t, price_per_month: Number(e.target.value) })} className="w-full text-sm font-medium outline-none" />
              </label>
              <label className="flex-1 rounded-xl border border-slate-200 px-3 py-2">
                <span className="text-xs text-slate-400">Услуг</span>
                <input type="number" min={1} value={tariffEdit.max_services} onChange={(e) => setTariffEdit((t) => t && { ...t, max_services: Number(e.target.value) })} className="w-full text-sm font-medium outline-none" />
              </label>
            </div>
            <div className="flex gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={tariffEdit.unlimited} onChange={(e) => setTariffEdit((t) => t && { ...t, unlimited: e.target.checked })} className="h-4 w-4 accent-emerald-600" />
                Бессрочный
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={tariffEdit.yearly_prepay} onChange={(e) => setTariffEdit((t) => t && { ...t, yearly_prepay: e.target.checked })} className="h-4 w-4 accent-emerald-600" />
                Оплата за год
              </label>
            </div>
            <select value={tariffEdit.status} onChange={(e) => setTariffEdit((t) => t && { ...t, status: e.target.value as Tariff['status'] })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500">
              <option value="active">Действующий</option>
              <option value="upcoming">Будущий</option>
              <option value="archived">Архивный</option>
            </select>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-xs font-semibold text-slate-500">Разрешённые категории услуг</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Если ничего не выбрано — разрешены все категории</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {categories.map((c) => {
                  const checked = tariffEdit.category_ids?.includes(c.id) ?? false;
                  return (
                    <label key={c.id} className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setTariffEdit((t) => t && {
                          ...t,
                          category_ids: e.target.checked
                            ? [...(t.category_ids ?? []), c.id]
                            : (t.category_ids ?? []).filter((id) => id !== c.id),
                        })}
                        className="h-3.5 w-3.5 accent-emerald-600"
                      />
                      {c.name}
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 space-y-2">
              <p className="text-xs font-semibold text-rose-600">Скидка</p>
              <label className="block rounded-xl bg-white px-3 py-2 border border-rose-100">
                <span className="text-xs text-slate-400">Размер, %</span>
                <input type="number" min={0} max={100} value={tariffEdit.discount_percent} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} className="w-full text-sm font-medium outline-none" />
              </label>
              <div className="flex gap-2">
                <label className="flex-1 rounded-xl bg-white px-3 py-2 border border-rose-100">
                  <span className="text-xs text-slate-400">Действует с</span>
                  <input type="date" value={tariffEdit.discount_from} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_from: e.target.value })} className="w-full text-sm font-medium outline-none" />
                </label>
                <label className="flex-1 rounded-xl bg-white px-3 py-2 border border-rose-100">
                  <span className="text-xs text-slate-400">по</span>
                  <input type="date" value={tariffEdit.discount_to} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_to: e.target.value })} className="w-full text-sm font-medium outline-none" />
                </label>
              </div>
              {(() => {
                const preview: Tariff = {
                  id: tariffEdit.id ?? '', name: tariffEdit.name, description: tariffEdit.description,
                  price_per_month: Number(tariffEdit.price_per_month) || 0,
                  yearly_prepay: tariffEdit.yearly_prepay, unlimited: tariffEdit.unlimited,
                  max_services: Number(tariffEdit.max_services) || 1,
                  valid_from: tariffEdit.valid_from || null, valid_to: tariffEdit.valid_to || null,
                  status: tariffEdit.status,
                  discount_percent: Number(tariffEdit.discount_percent) || 0,
                  discount_from: tariffEdit.discount_from || null, discount_to: tariffEdit.discount_to || null,
                };
                const disc = tariffDiscountPercent(preview);
                const perMonth = tariffTotal(preview, 1);
                return (
                  <div className="rounded-xl bg-white border border-rose-100 p-3 space-y-1.5 text-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Расчёт на лету</p>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Месяц</span>
                      <span className="font-bold text-slate-900">{perMonth.toLocaleString('ru-RU')} ₽{disc > 0 ? ` (−${disc}%)` : ''}</span>
                    </div>
                    {tariffEdit.yearly_prepay ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Год без скидки</span>
                          <span className="font-medium text-slate-600 line-through">{tariffBaseTotal(preview, 12).toLocaleString('ru-RU')} ₽</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Год со скидкой</span>
                          <span className="font-bold text-emerald-600">{tariffTotal(preview, 12).toLocaleString('ru-RU')} ₽</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Выгода</span>
                          <span className="font-medium text-rose-600">−{tariffDiscountAmount(preview, 12).toLocaleString('ru-RU')} ₽</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Год (12 мес.)</span>
                        <span className="font-bold text-slate-900">{tariffTotal(preview, 12).toLocaleString('ru-RU')} ₽</span>
                      </div>
                    )}
                    {disc === 0 && tariffEdit.discount_percent > 0 && (
                      <p className="text-[11px] text-amber-700">Скидка {tariffEdit.discount_percent}% сейчас не действует — вне указанного окна дат.</p>
                    )}
                    {disc === 0 && tariffEdit.discount_percent === 0 && (
                      <p className="text-[11px] text-slate-400">Скидка не задана — используется базовая цена.</p>
                    )}
                  </div>
                );
              })()}
            </div>
            <button onClick={saveTariff} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">Сохранить тариф</button>
          </div>
        )}
      </Modal>

      {/* Pending service detail */}
      <Modal open={!!pendingDetail} onClose={() => setPendingDetail(null)}>
        {pendingDetail && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{pendingDetail.short_name}</h3>
            <dl className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm">
              {[['Телефон', pendingDetail.contact_phone], ['Адрес', pendingDetail.address_text], ['Дата', new Date(pendingDetail.created_at).toLocaleDateString('ru-RU')]].map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="w-20 shrink-0 text-slate-400">{k}:</dt><dd className="text-slate-700">{v}</dd></div>
              ))}
            </dl>
            {pendingDetail.photos.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {pendingDetail.photos.map((p, i) => <img key={i} src={p.startsWith('http') ? p : supabase.storage.from('service-photos').getPublicUrl(p).data.publicUrl} className="h-20 w-20 rounded-xl object-cover" alt="" />)}
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Привязать к контрагенту:</p>
              <select className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                onChange={(e) => { if (e.target.value) approvePending(pendingDetail, e.target.value); }}>
                <option value="">— выберите контрагента —</option>
                {contractors.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
              </select>
            </div>
            <button onClick={() => rejectPending(pendingDetail)} className="w-full rounded-xl bg-rose-50 border border-rose-200 py-3 text-sm font-semibold text-rose-600 hover:bg-rose-100 transition-colors inline-flex items-center justify-center gap-2">
              <XCircle size={16} /> Отклонить
            </button>
          </div>
        )}
      </Modal>

      {/* Text edit modal */}
      <Modal open={!!textEdit} onClose={() => setTextEdit(null)}>
        {textEdit && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{textLabel[textEdit.key] ?? textEdit.key}</h3>
            <input value={textEdit.title} onChange={(e) => setTextEdit((x) => x && { ...x, title: e.target.value })} placeholder="Заголовок" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <textarea value={textEdit.content} onChange={(e) => setTextEdit((x) => x && { ...x, content: e.target.value })} rows={8} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <button onClick={saveText} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">Сохранить</button>
          </div>
        )}
      </Modal>

      {/* Account details modal */}
      <Modal open={!!accountTarget} onClose={() => { if (!accountBusy) setAccountTarget(null); }}>
        {accountTarget && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Данные учётной записи</h3>
            <p className="text-xs text-slate-500">{accountTarget.email}</p>
            <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-xs text-slate-400">E-mail</span>
              <input type="email" value={accountForm.email} onChange={(e) => setAccountForm((form) => ({ ...form, email: e.target.value }))}
                className="mt-1 w-full text-sm font-medium text-slate-900 outline-none" />
            </label>
            <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-xs text-slate-400">Новый пароль</span>
              <input type="password" value={accountForm.password} disabled={accountTarget.role === 'super_admin' && accountTarget.id !== profile?.id}
                onChange={(e) => setAccountForm((form) => ({ ...form, password: e.target.value }))}
                placeholder={accountTarget.role === 'super_admin' && accountTarget.id !== profile?.id ? 'Меняется только владельцем' : 'Не менее 8 символов'}
                className="mt-1 w-full text-sm font-medium text-slate-900 outline-none disabled:cursor-not-allowed disabled:text-slate-400" />
            </label>
            {accountTarget.role === 'super_admin' && accountTarget.id !== profile?.id && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Пароль другого суперадминистратора может менять только он сам.</p>
            )}
            {accountError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{accountError}</p>}
            <button onClick={saveAccountChanges} disabled={accountBusy}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors">
              {accountBusy ? 'Сохранение…' : 'Сохранить изменения'}
            </button>
          </div>
        )}
      </Modal>

      {/* Change role modal */}
      <Modal open={!!changeRoleModal} onClose={() => setChangeRoleModal(null)}>
        {changeRoleModal && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Изменить тип: {changeRoleModal.email}</h3>
            <select value={newRole} onChange={(e) => setNewRole(e.target.value as Profile['role'])} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500">
              <option value="user">{t('roleUser', lang)}</option>
              <option value="contractor">{t('roleContractor', lang)}</option>
              <option value="admin">{t('roleAdmin', lang)}</option>
              <option value="super_admin">{t('roleSuperAdmin', lang)}</option>
            </select>
            <button onClick={async () => {
              await supabase.rpc('set_user_role', { target: changeRoleModal.id, new_role: newRole });
              setUsers((l) => l.map((u) => u.id === changeRoleModal.id ? { ...u, role: newRole } : u));
              setChangeRoleModal(null);
            }} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
              Применить
            </button>
          </div>
        )}
      </Modal>

      <InstructionModal open={instrOpen} onClose={() => setInstrOpen(false)} title={instr.title} content={instr.content} />
    </div>
  );
}
