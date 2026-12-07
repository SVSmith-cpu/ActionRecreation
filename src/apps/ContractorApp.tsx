import { useEffect, useState, useRef } from 'react';
import {
  Plus, Pencil, QrCode, BadgePercent,
  Check, Clock, Phone, Info, Upload, Menu,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AppSettings, AppText, Category, Contractor, ContractorTariff, Service, Tariff, TariffCategory } from '@/lib/types';
import { ratingValue } from '@/lib/types';
import { Modal } from '@/components/Modal';
import { Stars } from '@/components/Stars';
import { InstructionModal } from '@/components/InstructionModal';
import { LangSwitcher } from '@/components/LangSwitcher';
import { SideMenu, type MenuAction } from '@/components/SideMenu';
import { useLang } from '@/lib/langContext';
import { useSession } from '@/lib/session';
import { t } from '@/lib/i18n';
import { tariffBaseTotal, tariffDiscountPercent, tariffMonths, tariffTotal } from '@/lib/tariff';

interface ContractorAppProps {
  onEnterAdmin: () => void;
  onBack: () => void;
}

const UNITS = ['человек', 'час', 'день', 'ночь', 'услуга', 'прокат'];

const daysUntil = (date: string | null): number | null =>
  date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null;

const emptyService = {
  short_name: '', full_name: '', description: '', price: 0, unit: 'человек',
  time_range: '09:00 - 18:00', discount_percent: 0, discount_days: '',
  discount_hours: '', discount_label: '', category_id: '' as string, image_url: '',
};

export function ContractorApp({ onEnterAdmin, onBack }: ContractorAppProps) {
  const { lang } = useLang();
  const { profile, signOut } = useSession();
  const [tab, setTab] = useState<'profile' | 'services' | 'tariff'>('profile');
  const [me, setMe] = useState<Contractor | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [subs, setSubs] = useState<ContractorTariff[]>([]);
  const [tariffCats, setTariffCats] = useState<TariffCategory[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<typeof emptyService & { id?: string }>(emptyService);
  const [imageMode, setImageMode] = useState<'url' | 'file'>('url');
  const [tariffDetail, setTariffDetail] = useState<Tariff | null>(null);
  const [sbpOpen, setSbpOpen] = useState<Tariff | null>(null);
  const [buyMonths, setBuyMonths] = useState(1);
  const [profile2, setProfile2] = useState({ company_name: '', company_address: '', service_address: '', inn: '', phone: '', email: '' });
  const [savedFlash, setSavedFlash] = useState(false);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [instr, setInstr] = useState({ title: '', content: '' });
  const [instrOpen, setInstrOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const qrRef = useRef<HTMLInputElement>(null);

  const myServices = services.filter((s) => s.contractor_id === me?.id);
  const mySub = subs.filter((s) => s.contractor_id === me?.id).sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0] ?? null;
  const myTariff = mySub ? tariffs.find((t) => t.id === mySub.tariff_id) ?? null : null;
  const myTariffExpired = mySub?.paid_until ? daysUntil(mySub.paid_until) !== null && daysUntil(mySub.paid_until)! <= 0 : false;
  const myTariffCats = myTariff ? tariffCats.filter((tc) => tc.tariff_id === myTariff.id).map((tc) => tc.category_id) : [];
  const myAllowedCats = myTariffCats.length === 0 ? categories.map((c) => c.id) : myTariffCats;
  const limitReached = myTariffExpired
    ? true
    : myTariff ? myServices.length >= myTariff.max_services : myServices.length >= 1;

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [contractor, cats, tfs, subs, svcs, s, tcats] = await Promise.all([
        profile?.id
          ? supabase.from('contractors').select('*').eq('user_id', profile.id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('tariffs').select('*').order('price_per_month'),
        supabase.from('contractor_tariffs').select('*, tariffs(*)').order('payment_date'),
        supabase.from('services').select('*, categories(*)').order('created_at'),
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('tariff_categories').select('*'),
      ]);
      const c = contractor.data as Contractor | null;
      setMe(c);
      if (c) setProfile2({ company_name: c.company_name, company_address: c.company_address, service_address: c.service_address, inn: c.inn, phone: c.phone, email: c.email });
      setCategories(cats.data ?? []);
      setTariffs(tfs.data ?? []);
      setSubs((subs.data ?? []) as unknown as ContractorTariff[]);
      setTariffCats((tcats.data ?? []) as unknown as TariffCategory[]);
      setServices((svcs.data ?? []) as unknown as Service[]);
      if (s.data) setSettings(s.data as AppSettings);
      setLoading(false);
    })();
  }, [profile?.id]);

  const loadInstr = async (key: string) => {
    const { data } = await supabase.from('app_texts').select('title,content').eq('key', key).maybeSingle();
    if (data) setInstr({ title: (data as AppText).title, content: (data as AppText).content });
    setInstrOpen(true);
  };

  const saveProfile = async () => {
    if (!me) return;
    await supabase.from('contractors').update(profile2).eq('id', me.id);
    setMe((c) => c && { ...c, ...profile2 });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  };

  const uploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!me || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    const path = `qr_${me.id}.${file.name.split('.').pop()}`;
    await supabase.storage.from('qr-codes').upload(path, file, { upsert: true });
    const { data } = supabase.storage.from('qr-codes').getPublicUrl(path);
    await supabase.from('contractors').update({ qr_url: data.publicUrl }).eq('id', me.id);
    setMe((c) => c && { ...c, qr_url: data.publicUrl });
  };

  const openNew = () => {
    setEditing({ ...emptyService, category_id: categories[0]?.id ?? '' });
    setImageMode('url');
    setEditOpen(true);
  };

  const openEdit = (s: Service) => {
    setEditing({
      id: s.id, short_name: s.short_name, full_name: s.full_name, description: s.description,
      price: s.price, unit: s.unit, time_range: s.time_range,
      discount_percent: s.discount_percent, discount_days: s.discount_days.join(', '),
      discount_hours: s.discount_hours, discount_label: s.discount_label,
      category_id: s.category_id ?? '', image_url: s.image_url ?? '',
    });
    setImageMode('url');
    setEditOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    const file = e.target.files[0];
    const path = `services/${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from('service-photos').upload(path, file, { upsert: true });
    if (!error) {
      const { data } = supabase.storage.from('service-photos').getPublicUrl(path);
      setEditing((s) => ({ ...s, image_url: data.publicUrl }));
    }
  };

  const saveService = async () => {
    if (!me || !editing.short_name.trim()) return;
    const payload = {
      contractor_id: me.id, category_id: editing.category_id || null,
      short_name: editing.short_name, full_name: editing.full_name || editing.short_name,
      description: editing.description, price: Number(editing.price) || 0, unit: editing.unit,
      time_range: editing.time_range, contact_phone: profile2.phone,
      discount_percent: Number(editing.discount_percent) || 0,
      discount_days: editing.discount_days ? editing.discount_days.split(',').map((d) => d.trim()).filter(Boolean) : [],
      discount_hours: editing.discount_hours, discount_label: editing.discount_label,
      image_url: editing.image_url || null, status: 'published' as Service['status'],
    };
    if (editing.id) {
      await supabase.from('services').update(payload).eq('id', editing.id);
      setServices((list) => list.map((s) => (s.id === editing.id ? { ...s, ...payload } : s)));
    } else {
      const { data } = await supabase.from('services').insert(payload).select('*, categories(*)').single();
      if (data) setServices((list) => [...list, data as unknown as Service]);
    }
    setEditOpen(false);
  };

  const handleMenuAction = (action: MenuAction) => {
    if (action === 'home') onBack();
    else if (action === 'logout') signOut();
    else if (action === 'main' || action === 'contractors' || action === 'review' || action === 'categories' || action === 'tariffs' || action === 'users') onEnterAdmin();
    else if (action === 'profile') setTab('profile');
    else if (action === 'services') setTab('services');
    else if (action === 'tariff') setTab('tariff');
  };

  if (loading)
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">{t('loading', lang)}</div>;

  return (
    <div className="min-h-screen bg-amber-50/50 pb-24">
      <header className="bg-amber-500 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => setMenuOpen(true)} className="rounded-xl bg-white/15 p-2 hover:bg-white/25 transition-colors">
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-lg font-bold leading-tight">{t('contractorTitle', lang)}</h1>
              <p className="text-[11px] text-amber-100">{me?.company_name ?? profile?.email}</p>
            </div>
          </div>
          <LangSwitcher />
        </div>
      </header>

      <main className="px-4 pt-4 space-y-3">
        {/* ===== PROFILE ===== */}
        {tab === 'profile' && (
          <div className="space-y-3 animate-fade-in">
            {/* Current tariff card */}
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              {myTariff ? (() => {
                const daysLeft = mySub?.paid_until ? daysUntil(mySub.paid_until) : null;
                const expired = daysLeft !== null && daysLeft <= 0;
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-400">Действующий тариф</p>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        expired ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {expired ? t('tariffExpired', lang) : 'Активен'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="text-lg font-bold text-slate-900">{myTariff.name}</p>
                      <p className="text-sm font-bold text-amber-600">
                        {myTariff.price_per_month === 0 ? 'Бесплатно' : `${myTariff.price_per_month.toLocaleString('ru-RU')} ₽/мес`}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-amber-50 p-2.5">
                        <p className="text-[11px] text-slate-400">Срок действия</p>
                        <p className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                          <Clock size={13} className="text-amber-600" />
                          {mySub?.paid_until
                            ? (expired
                              ? t('tariffExpired', lang)
                              : t('tariffDaysLeft', lang, { n: daysLeft ?? 0 }))
                            : 'Бессрочно'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-2.5">
                        <p className="text-[11px] text-slate-400">Услуги</p>
                        <p className="text-sm font-bold text-slate-900">
                          {myServices.length} из {myTariff.unlimited ? '∞' : myTariff.max_services}
                        </p>
                      </div>
                    </div>
                    {limitReached && (
                      <p className="mt-2 rounded-xl bg-amber-100 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                        {myTariffExpired
                          ? 'Срок действия тарифа истёк: доступна только одна услуга. Продлите тариф во вкладке «Тариф».'
                          : 'Достигнут лимит услуг тарифа. Приобретите тариф выше во вкладке «Тариф».'}
                      </p>
                    )}
                  </>
                );
              })() : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Тариф не подключён</p>
                    <p className="text-xs text-slate-400">Подключите тариф, чтобы публиковать услуги</p>
                  </div>
                  <button onClick={() => setTab('tariff')} className="shrink-0 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition-colors">
                    Выбрать тариф
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <div className="flex items-center gap-3">
                <QrCode className="text-amber-500" size={24} />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{t('qrCode', lang)}</p>
                  <p className="text-xs text-slate-400">Пользователи сканируют для оценки услуги</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {me?.qr_url && <img src={me.qr_url} className="h-12 w-12 rounded-lg object-cover" alt="QR" />}
                <button onClick={() => qrRef.current?.click()} className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition-colors">
                  {t('uploadQr', lang)}
                </button>
                <input ref={qrRef} type="file" accept="image/*" className="hidden" onChange={uploadQr} />
              </div>
            </div>

            {([
              ['company_name', 'Наименование предприятия'],
              ['company_address', 'Адрес предприятия'],
              ['service_address', 'Адрес оказания услуг'],
              ['inn', 'ИНН организации / ИП'],
              ['phone', 'Контактный телефон'],
              ['email', 'E-mail'],
            ] as const).map(([field, label]) => (
              <label key={field} className="block rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-900/5">
                <span className="text-xs font-medium text-slate-400">{label}</span>
                <input value={profile2[field]} onChange={(e) => setProfile2((p) => ({ ...p, [field]: e.target.value }))}
                  className="mt-1 w-full text-sm font-medium text-slate-900 outline-none bg-transparent" />
              </label>
            ))}

            <div className="flex gap-2">
              <button onClick={saveProfile} className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 transition-colors inline-flex items-center justify-center gap-2">
                {savedFlash ? <><Check size={16} /> {t('saved', lang)}</> : t('saveProfile', lang)}
              </button>
              <button onClick={() => loadInstr('profile_contractor')} className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100 text-amber-700 font-bold hover:bg-amber-200 transition-colors self-center">
                <Info size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ===== SERVICES ===== */}
        {tab === 'services' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center gap-2">
              <button onClick={openNew} disabled={limitReached}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 disabled:opacity-40 transition-colors">
                <Plus size={16} /> Добавить услугу
              </button>
              <button onClick={() => loadInstr('services_contractor')} className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100 text-amber-700 font-bold hover:bg-amber-200 transition-colors">
                <Info size={16} />
              </button>
            </div>
            {limitReached && (
              <p className="rounded-xl bg-amber-100 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                {myTariffExpired
                  ? 'Срок действия тарифа истёк: добавление услуг недоступно. Продлите тариф.'
                  : `Лимит тарифа «${myTariff?.name ?? 'Бессрочный'}»: ${myTariff?.max_services ?? 1} услуг(и). Приобретите тариф выше.`}
              </p>
            )}
            {myServices.map((s) => {
              const r = ratingValue(s);
              return (
                <div
                  key={s.id}
                  onClick={() => openEdit(s)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openEdit(s); }}
                  className="cursor-pointer rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/5 overflow-hidden transition-shadow hover:shadow-md"
                >
                  <div className="flex gap-3 p-3">
                    {s.image_url && <img src={s.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{s.short_name}</p>
                      <p className="text-xs text-slate-400">{s.categories?.name}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Stars value={r} size={12} />
                        <span className="text-[11px] text-slate-500">{r.toFixed(1)} · {s.rating_count} оц.</span>
                      </div>
                    </div>
                    <button onClick={(event) => { event.stopPropagation(); openEdit(s); }} className="self-start rounded-lg p-2 text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors">
                      <Pencil size={15} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 text-xs">
                    <span className="font-semibold text-slate-700">{s.price.toLocaleString('ru-RU')} ₽ / {s.unit}</span>
                    {s.discount_percent > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-600">
                        <BadgePercent size={11} /> −{s.discount_percent}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ===== TARIFF ===== */}
        {tab === 'tariff' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex justify-end">
              <button onClick={() => loadInstr('tariff_contractor')} className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100 text-amber-700 font-bold hover:bg-amber-200 transition-colors">
                <Info size={16} />
              </button>
            </div>
            {mySub && myTariff && (
              <div className="rounded-2xl bg-amber-500 p-4 text-white shadow-lg">
                <p className="text-xs text-amber-100">Текущий тариф</p>
                <p className="text-xl font-bold">{myTariff.name}</p>
                <p className="mt-1 text-sm">{myTariff.price_per_month === 0 ? 'Бесплатно' : `${myTariff.price_per_month.toLocaleString('ru-RU')} ₽/мес`}</p>
                {mySub.paid_until && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs">
                    <Clock size={12} /> {t('tariffDaysLeft', lang, { n: daysUntil(mySub.paid_until) ?? 0 })}
                  </p>
                )}
                <button onClick={() => setSbpOpen(myTariff)} className="mt-3 inline-flex items-center gap-1 rounded-xl bg-white text-amber-600 px-4 py-2 text-sm font-bold hover:bg-amber-50 transition-colors">
                  <Plus size={15} /> {t('extend', lang)}
                </button>
              </div>
            )}
            <p className="text-sm font-semibold text-slate-500 pt-1">Доступные тарифы</p>
            {tariffs.filter((t) => t.status === 'active' || t.status === 'upcoming').map((tf) => (
              <button key={tf.id} onClick={() => setTariffDetail(tf)} className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">{tf.name}</p>
                  <p className="text-sm font-bold text-amber-600">{tf.price_per_month === 0 ? '0 ₽' : `${tf.price_per_month.toLocaleString('ru-RU')} ₽/мес`}</p>
                </div>
                <p className="mt-1 text-xs text-slate-400 line-clamp-2">{tf.description}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Услуг: {tf.max_services}{tf.unlimited ? ' · бессрочный' : ''}
                  {(() => {
                    const cats = tariffCats.filter((tc) => tc.tariff_id === tf.id);
                    if (cats.length === 0) return '';
                    const names = cats.map((tc) => categories.find((c) => c.id === tc.category_id)?.name).filter(Boolean).join(', ');
                    return ` · Категории: ${names}`;
                  })()}
                </p>
              </button>
            ))}
          </div>
        )}
      </main>

      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onAction={handleMenuAction} />

      {/* Service edit modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)}>
        <div className="p-5 space-y-3">
          <h3 className="text-lg font-bold text-slate-900">{editing.id ? 'Редактировать услугу' : 'Новая услуга'}</h3>
          <input value={editing.short_name} onChange={(e) => setEditing((s) => ({ ...s, short_name: e.target.value }))} placeholder="Краткое название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <input value={editing.full_name} onChange={(e) => setEditing((s) => ({ ...s, full_name: e.target.value }))} placeholder="Полное название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <textarea value={editing.description} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} placeholder="Описание" rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <div className="flex gap-2">
            <input type="number" value={editing.price} onChange={(e) => setEditing((s) => ({ ...s, price: Number(e.target.value) }))} placeholder="Цена" className="w-28 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
            <select value={editing.unit} onChange={(e) => setEditing((s) => ({ ...s, unit: e.target.value }))} className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500">
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          <input value={editing.time_range} onChange={(e) => setEditing((s) => ({ ...s, time_range: e.target.value }))} placeholder="Время: 09:00 - 18:00" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <select value={editing.category_id} onChange={(e) => setEditing((s) => ({ ...s, category_id: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500">
            {categories.filter((c) => myAllowedCats.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {myTariffCats.length > 0 && (
            <p className="text-[11px] text-slate-400">Ваш тариф разрешает только выбранные администратором категории.</p>
          )}

          {/* Image upload */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="text-xs text-slate-400 font-medium">Изображение услуги</p>
            <p className="text-[11px] text-slate-400">{t('imageRequirements', lang)}</p>
            <div className="flex gap-2">
              <button onClick={() => setImageMode('url')} className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${imageMode === 'url' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{t('uploadFromLink', lang)}</button>
              <button onClick={() => setImageMode('file')} className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${imageMode === 'file' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{t('uploadFromDisk', lang)}</button>
            </div>
            {imageMode === 'url'
              ? <input value={editing.image_url} onChange={(e) => setEditing((s) => ({ ...s, image_url: e.target.value }))} placeholder="https://..." className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-500" />
              : <div className="flex items-center gap-2">
                  <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-200 transition-colors">
                    <Upload size={13} /> Выбрать файл (.jpg .png .webp)
                  </button>
                  {editing.image_url && <img src={editing.image_url} className="h-10 w-10 rounded-lg object-cover" alt="" />}
                  <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={handleImageFile} />
                </div>
            }
          </div>

          <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600"><BadgePercent size={13} /> Скидка</p>
            <div className="flex gap-2">
              <input type="number" value={editing.discount_percent} onChange={(e) => setEditing((s) => ({ ...s, discount_percent: Number(e.target.value) }))} placeholder="%" className="w-20 rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
              <input value={editing.discount_days} onChange={(e) => setEditing((s) => ({ ...s, discount_days: e.target.value }))} placeholder="Дни: СБ, ВС" className="flex-1 rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
            </div>
            <input value={editing.discount_hours} onChange={(e) => setEditing((s) => ({ ...s, discount_hours: e.target.value }))} placeholder="Часы: 10:00 - 16:00" className="w-full rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
            <input value={editing.discount_label} onChange={(e) => setEditing((s) => ({ ...s, discount_label: e.target.value }))} placeholder="Подпись: Скидка выходного дня" className="w-full rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
          </div>
          <button onClick={saveService} className="w-full rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 transition-colors">Сохранить услугу</button>
        </div>
      </Modal>

      {/* Tariff detail */}
      <Modal open={!!tariffDetail} onClose={() => setTariffDetail(null)}>
        {tariffDetail && (() => {
          const tf = tariffDetail;
          const months = tariffMonths(tf, buyMonths);
          const disc = tariffDiscountPercent(tf);
          const total = tariffTotal(tf, buyMonths);
          const period = tf.yearly_prepay ? 'год' : `${months} мес.`;
          return (
            <div className="p-5 space-y-3">
              <h3 className="text-lg font-bold text-slate-900">Тариф «{tf.name}»</h3>
              <p className="text-sm text-slate-600">{tf.description}</p>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {[['Цена', tf.price_per_month === 0 ? '0 ₽' : `${tf.price_per_month.toLocaleString('ru-RU')} ₽/мес`], ['Услуг', tf.max_services], ['Срок', tf.unlimited ? 'бессрочный' : tf.yearly_prepay ? 'год' : 'помесячно'], ['Скидка', disc > 0 ? `−${disc}%` : '—']].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">{k}</dt><dd className="font-bold text-slate-900">{String(v)}</dd></div>
                ))}
              </dl>
              {!tf.unlimited && tf.price_per_month > 0 && (
                <>
                  {tf.yearly_prepay ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                      <p className="text-xs text-slate-500">Итого за год</p>
                      <p className="text-xl font-bold text-slate-900">
                        {total.toLocaleString('ru-RU')} ₽
                        {disc > 0 && <span className="ml-2 text-sm font-semibold text-rose-600">−{disc}%</span>}
                      </p>
                      {disc > 0 && <p className="text-[11px] text-slate-400 line-through">{tariffBaseTotal(tf, months).toLocaleString('ru-RU')} ₽</p>}
                    </div>
                  ) : (
                    <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
                      <span className="text-xs text-slate-400">Месяцев к оплате</span>
                      <input type="number" min={1} value={buyMonths} onChange={(e) => setBuyMonths(Math.max(1, Number(e.target.value) || 1))} className="w-full text-sm font-medium outline-none" />
                    </label>
                  )}
                  <div className="rounded-xl bg-slate-50 p-3 flex items-center justify-between text-sm">
                    <span className="text-slate-500">К оплате ({period})</span>
                    <span className="font-bold text-slate-900">{total.toLocaleString('ru-RU')} ₽</span>
                  </div>
                </>
              )}
              <button
                onClick={() => { setBuyMonths(1); setSbpOpen(tf); setTariffDetail(null); }}
                className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-white shadow hover:bg-amber-600 transition-colors"
              >
                {t('purchase', lang)}{tf.price_per_month > 0 && !tf.unlimited ? ` · ${total.toLocaleString('ru-RU')} ₽` : ''}
              </button>
            </div>
          );
        })()}
      </Modal>

      {/* SBP payment modal */}
      <Modal open={!!sbpOpen} onClose={() => setSbpOpen(null)}>
        {sbpOpen && (() => {
          const tf = sbpOpen;
          const months = tariffMonths(tf, buyMonths);
          const total = tariffTotal(tf, buyMonths);
          const disc = tariffDiscountPercent(tf);
          return (
            <div className="p-5 space-y-3">
              <h3 className="text-lg font-bold text-slate-900">{tf.price_per_month === 0 ? 'Бесплатный тариф' : `Оплата: ${tf.name}`}</h3>
              {tf.price_per_month > 0 ? (
              <>
                {!tf.yearly_prepay && (
                  <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
                    <span className="text-xs text-slate-400">Месяцев к оплате</span>
                    <input type="number" min={1} value={buyMonths} onChange={(e) => setBuyMonths(Math.max(1, Number(e.target.value) || 1))} className="w-full text-sm font-medium outline-none" />
                  </label>
                )}
                {disc > 0 && (
                  <p className="rounded-xl bg-rose-50 border border-rose-100 px-3 py-2 text-xs font-semibold text-rose-600">
                    Скидка −{disc}% учтена в сумме
                  </p>
                )}
                <div className="rounded-xl bg-slate-50 p-3 flex items-center justify-between text-sm">
                  <span className="text-slate-500">{tf.yearly_prepay ? 'Итого за год' : `Итого за ${months} мес.`}</span>
                  <span className="text-lg font-bold text-slate-900">{total.toLocaleString('ru-RU')} ₽</span>
                </div>
                <p className="text-sm text-slate-600">{t('sbpNote', lang)}</p>
                {settings?.payment_phone && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-2">
                    <Phone size={18} className="text-amber-600 shrink-0" />
                    <span className="text-lg font-bold text-amber-700">{settings.payment_phone}</span>
                  </div>
                )}
                <p className="text-xs text-slate-400">Сумма: <b>{total.toLocaleString('ru-RU')} ₽</b> ({tf.price_per_month.toLocaleString('ru-RU')} ₽/мес × {months}{disc > 0 ? ` − скидка ${disc}%` : ''}). После оплаты обратитесь к администратору для активации тарифа.</p>
              </>
              ) : (
                <p className="text-sm text-slate-600">Бесплатный тариф активируется автоматически.</p>
              )}
            </div>
          );
        })()}
      </Modal>

      <InstructionModal open={instrOpen} onClose={() => setInstrOpen(false)} title={instr.title} content={instr.content} />
    </div>
  );
}
