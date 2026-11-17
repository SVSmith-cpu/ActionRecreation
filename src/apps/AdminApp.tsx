import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Plus, Trash2, LogOut, Wallet, ChevronRight, Clock, Users, Settings, Tags, Briefcase, Calendar, FolderTree, Pencil,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AppSettings, Category, Contractor, ContractorTariff, Service, Tariff } from '@/lib/types';
import { Modal } from '@/components/Modal';
import { categoryIcon, CATEGORY_ICONS } from '@/components/categoryIcons';

interface AdminAppProps {
  onOpenRole: () => void;
}

const daysUntil = (date: string | null): number | null =>
  date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null;

const emptyTariff = {
  name: '',
  description: '',
  price_per_month: 0,
  yearly_prepay: false,
  unlimited: false,
  max_services: 1,
  valid_from: '',
  valid_to: '',
  status: 'active' as Tariff['status'],
  discount_percent: 0,
  discount_from: '',
  discount_to: '',
};

export function AdminApp({ onOpenRole }: AdminAppProps) {
  const [tab, setTab] = useState<'main' | 'contractors' | 'tariffs' | 'categories' | 'commercial'>('main');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [newRadius, setNewRadius] = useState('');
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catEdit, setCatEdit] = useState<{ id?: string; name: string; icon: string; sort_order: number } | null>(null);
  const [subs, setSubs] = useState<ContractorTariff[]>([]);
  const [detail, setDetail] = useState<Contractor | null>(null);
  const [tariffEdit, setTariffEdit] = useState<typeof emptyTariff & { id?: string } | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ tariff_id: '', amount: 0, months: 1 });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [s, cons, svcs, tfs, subs, cats] = await Promise.all([
      supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('contractors').select('*').order('company_name'),
      supabase.from('services').select('*, contractors(*)'),
      supabase.from('tariffs').select('*').order('price_per_month'),
      supabase.from('contractor_tariffs').select('*, tariffs(*)').order('payment_date'),
      supabase.from('categories').select('*').order('sort_order'),
    ]);
    setCategories(cats.data ?? []);
    if (s.data) setSettings(s.data);
    setContractors(cons.data ?? []);
    setServices((svcs.data ?? []) as unknown as Service[]);
    setTariffs(tfs.data ?? []);
    setSubs((subs.data ?? []) as unknown as ContractorTariff[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const subFor = (cid: string): ContractorTariff | null =>
    subs.filter((s) => s.contractor_id === cid).sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0] ?? null;

  const debtFor = (cid: string): number => {
    const sub = subFor(cid);
    if (!sub?.paid_until) return 0;
    const days = daysUntil(sub.paid_until) ?? 0;
    if (days >= 0) return 0;
    const tariff = tariffs.find((t) => t.id === sub.tariff_id);
    const monthsOver = Math.min(Math.ceil(Math.abs(days) / 30), 3);
    return Math.round((tariff?.price_per_month ?? 0) * monthsOver);
  };

  const commercial = useMemo(
    () =>
      contractors
        .map((c) => ({ c, sub: subFor(c.id), tariff: tariffs.find((t) => t.id === subFor(c.id)?.tariff_id) }))
        .filter((x) => (x.tariff?.price_per_month ?? 0) > 0)
        .map((x) => ({ ...x, days: daysUntil(x.sub?.paid_until ?? null) })),
    [contractors, subs, tariffs]
  );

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
  };

  const saveTariff = async () => {
    if (!tariffEdit || !tariffEdit.name.trim()) return;
    const payload = {
      name: tariffEdit.name,
      description: tariffEdit.description,
      price_per_month: Number(tariffEdit.price_per_month) || 0,
      yearly_prepay: tariffEdit.yearly_prepay,
      unlimited: tariffEdit.unlimited,
      max_services: Number(tariffEdit.max_services) || 1,
      valid_from: tariffEdit.valid_from || null,
      valid_to: tariffEdit.valid_to || null,
      status: tariffEdit.status,
      discount_percent: Number(tariffEdit.discount_percent) || 0,
      discount_from: tariffEdit.discount_from || null,
      discount_to: tariffEdit.discount_to || null,
    };
    if (tariffEdit.id) {
      await supabase.from('tariffs').update(payload).eq('id', tariffEdit.id);
      setTariffs((l) => l.map((t) => (t.id === tariffEdit.id ? { ...t, ...payload } : t)));
    } else {
      const { data } = await supabase.from('tariffs').insert(payload).select().single();
      if (data) setTariffs((l) => [...l, data as Tariff]);
    }
    setTariffEdit(null);
  };

  const registerPayment = async () => {
    if (!detail || !payForm.tariff_id) return;
    const t = tariffs.find((x) => x.id === payForm.tariff_id);
    if (!t) return;
    const months = t.yearly_prepay ? 12 : payForm.months;
    const paidUntil = new Date(Date.now() + months * 30 * 86400000).toISOString().slice(0, 10);
    const row = {
      contractor_id: detail.id,
      tariff_id: t.id,
      payment_date: new Date().toISOString().slice(0, 10),
      paid_amount: payForm.amount || t.price_per_month * months,
      paid_until: paidUntil,
    };
    await supabase.from('contractor_tariffs').insert(row);
    setSubs((l) => [...l, { ...row, id: crypto.randomUUID(), tariffs: t } as unknown as ContractorTariff]);
    setPayOpen(false);
  };

  if (loading)
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">Загрузка панели…</div>;

  const tabs = [
    ['main', 'Основные', Settings],
    ['contractors', 'Контрагенты', Users],
    ['tariffs', 'Тарифы', Tags],
    ['categories', 'Категории услуг', FolderTree],
    ['commercial', 'Коммерческие', Briefcase],
  ] as const;

  return (
    <div className="min-h-screen bg-slate-100 pb-24">
      <header className="bg-slate-800 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={22} className="text-emerald-400" />
            <div>
              <h1 className="text-lg font-bold leading-tight">Администратор</h1>
              <p className="text-[11px] text-slate-300">панель управления приложением</p>
            </div>
          </div>
          <button onClick={onOpenRole} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/20 transition-colors">
            <LogOut size={13} /> Роль
          </button>
        </div>
      </header>

      <nav className="sticky top-0 z-20 flex bg-white/95 backdrop-blur border-b border-slate-100 overflow-x-auto">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 min-w-max inline-flex items-center justify-center gap-1.5 px-3 py-3 text-xs font-semibold transition-colors ${
              tab === id ? 'text-emerald-600 border-b-2 border-emerald-500' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </nav>

      <main className="px-4 pt-4 space-y-3">
        {tab === 'main' && settings && (
          <div className="animate-fade-in">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <p className="text-sm font-bold text-slate-900">Радиусы поиска, км</p>
              <p className="mt-0.5 text-xs text-slate-400">Доступные пользователю варианты удалённости услуг</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {settings.radius_options.map((r) => (
                  <span key={r} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
                    {r} км
                    <button onClick={() => removeRadius(r)} className="text-slate-400 hover:text-rose-500 transition-colors" aria-label={`Удалить ${r} км`}>
                      <Trash2 size={13} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  type="number"
                  value={newRadius}
                  onChange={(e) => setNewRadius(e.target.value)}
                  placeholder="Например: 30"
                  className="w-32 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <button onClick={addRadius} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                  <Plus size={15} /> Добавить
                </button>
              </div>
            </div>

            <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <p className="text-sm font-bold text-slate-900">Радиус по умолчанию</p>
              <div className="mt-2 flex gap-2">
                {settings.radius_options.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setSettings({ ...settings, default_radius_km: r });
                      supabase.from('app_settings').update({ default_radius_km: r }).eq('id', 1);
                    }}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                      settings.default_radius_km === r ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'contractors' && (
          <div className="space-y-3 animate-fade-in">
            {contractors.map((c) => {
              const sub = subFor(c.id);
              const tariff = tariffs.find((t) => t.id === sub?.tariff_id);
              const debt = debtFor(c.id);
              const days = daysUntil(sub?.paid_until ?? null);
              return (
                <button
                  key={c.id}
                  onClick={() => setDetail(c)}
                  className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{c.company_name}</p>
                    <ChevronRight size={16} className="text-slate-300" />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                      Тариф: {tariff?.name ?? 'нет'}
                    </span>
                    {sub?.paid_until && (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${days !== null && days < 0 ? 'bg-rose-100 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        <Clock size={10} />
                        {days !== null && days >= 0 ? `осталось ${days} дн.` : `просрочка ${Math.abs(days!)} дн.`}
                      </span>
                    )}
                    {debt > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-600">
                        <Wallet size={10} /> долг {debt.toLocaleString('ru-RU')} ₽
                      </span>
                    )}
                    {c.is_blocked && <span className="rounded-full bg-slate-800 px-2 py-0.5 font-semibold text-white">заблокирован</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'tariffs' && (
          <div className="space-y-3 animate-fade-in">
            <button
              onClick={() => setTariffEdit({ ...emptyTariff })}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-700 transition-colors"
            >
              <Plus size={16} /> Добавить тариф
            </button>
            {tariffs.map((t) => (
              <button
                key={t.id}
                onClick={() =>
                  setTariffEdit({
                    id: t.id, name: t.name, description: t.description, price_per_month: t.price_per_month,
                    yearly_prepay: t.yearly_prepay, unlimited: t.unlimited, max_services: t.max_services,
                    valid_from: t.valid_from ?? '', valid_to: t.valid_to ?? '', status: t.status,
                    discount_percent: t.discount_percent, discount_from: t.discount_from ?? '', discount_to: t.discount_to ?? '',
                  })
                }
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">{t.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    t.status === 'active' ? 'bg-emerald-50 text-emerald-600' : t.status === 'upcoming' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {t.status === 'active' ? 'действующий' : t.status === 'upcoming' ? 'будущий' : 'архив'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {t.price_per_month === 0 ? '0 ₽/мес' : `${t.price_per_month.toLocaleString('ru-RU')} ₽/мес`}
                  {t.unlimited && ' · бессрочный'} · услуг: {t.max_services}
                </p>
                {t.discount_percent > 0 && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-500">
                    скидка −{t.discount_percent}%
                  </p>
                )}
              </button>
            ))}
          </div>
        )}

        {tab === 'categories' && (
          <div className="space-y-3 animate-fade-in">
            <button
              onClick={() => setCatEdit({ name: '', icon: 'MapPin', sort_order: (categories[categories.length - 1]?.sort_order ?? 0) + 1 })}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow hover:bg-emerald-700 transition-colors"
            >
              <Plus size={16} /> Добавить категорию
            </button>
            {categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.icon];
              return (
                <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    {Icon ? <Icon size={18} /> : categoryIcon(c.icon, 'h-[18px] w-[18px]')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                    <p className="text-[11px] text-slate-400">порядок: {c.sort_order} · услуг: {services.filter((s) => s.category_id === c.id).length}</p>
                  </div>
                  <button
                    onClick={() => setCatEdit({ id: c.id, name: c.name, icon: c.icon, sort_order: c.sort_order })}
                    className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"
                    aria-label={`Редактировать ${c.name}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => deleteCategory(c)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    aria-label={`Удалить ${c.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
            {categories.length === 0 && <p className="text-sm text-slate-400">Категорий пока нет.</p>}
          </div>
        )}

        {tab === 'commercial' && (
          <div className="space-y-3 animate-fade-in">
            {commercial.length === 0 && <p className="text-sm text-slate-400">Нет контрагентов с платными тарифами.</p>}
            {commercial.map(({ c, tariff, days }) => (
              <button
                key={c.id}
                onClick={() => setDetail(c)}
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">{c.company_name}</p>
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{tariff?.name}</span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${days !== null && days < 7 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    <Calendar size={10} /> {days !== null && days >= 0 ? `${days} дн. использования` : 'истёк'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      <Modal open={!!detail} onClose={() => setDetail(null)}>
        {detail && (() => {
          const sub = subFor(detail.id);
          const tariff = tariffs.find((t) => t.id === sub?.tariff_id);
          const myServices = services.filter((s) => s.contractor_id === detail.id);
          return (
            <div className="p-5 space-y-3">
              <h3 className="text-lg font-bold text-slate-900">{detail.company_name}</h3>
              <dl className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                {[
                  ['Адрес предприятия', detail.company_address],
                  ['Адрес оказания услуг', detail.service_address],
                  ['ИНН', detail.inn],
                  ['Телефон', detail.phone],
                  ['E-mail', detail.email],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="w-40 shrink-0 text-slate-400">{k}:</dt>
                    <dd className="text-slate-700 break-all">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex gap-2">
                <div className="flex-1 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-400">Тариф</p>
                  <p className="text-sm font-bold text-slate-900">{tariff?.name ?? '—'}</p>
                </div>
                <div className="flex-1 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-400">Услуг</p>
                  <p className="text-sm font-bold text-slate-900">{myServices.length}</p>
                </div>
              </div>
              {sub && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p className="text-xs text-slate-400">Оплата</p>
                  <p className="font-semibold text-slate-700">
                    {new Date(sub.payment_date).toLocaleDateString('ru-RU')} · {sub.paid_amount.toLocaleString('ru-RU')} ₽
                    {sub.paid_until && ` · до ${new Date(sub.paid_until).toLocaleDateString('ru-RU')}`}
                  </p>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={() => { setPayForm({ tariff_id: tariff?.id ?? tariffs[0]?.id ?? '', amount: tariff?.price_per_month ?? 0, months: 1 }); setPayOpen(true); }} className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                  Внести оплату
                </button>
                <button onClick={() => toggleBlock(detail)} className={`rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${detail.is_blocked ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'}`}>
                  {detail.is_blocked ? 'Разблокировать' : 'Заблокировать'}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <Modal open={payOpen} onClose={() => setPayOpen(false)}>
        <div className="p-5 space-y-3">
          <h3 className="text-lg font-bold text-slate-900">Оплата тарифа</h3>
          <select value={payForm.tariff_id} onChange={(e) => setPayForm((p) => ({ ...p, tariff_id: e.target.value, amount: tariffs.find((t) => t.id === e.target.value)?.price_per_month ?? 0 }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500">
            {tariffs.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.price_per_month.toLocaleString('ru-RU')} ₽/мес</option>)}
          </select>
          <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
            <span className="text-xs text-slate-400">Месяцев</span>
            <input type="number" min={1} value={payForm.months} onChange={(e) => setPayForm((p) => ({ ...p, months: Math.max(1, Number(e.target.value)) }))} className="w-full text-sm font-medium outline-none" />
          </label>
          <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
            <span className="text-xs text-slate-400">Сумма, ₽</span>
            <input type="number" value={payForm.amount} onChange={(e) => setPayForm((p) => ({ ...p, amount: Number(e.target.value) }))} className="w-full text-sm font-medium outline-none" />
          </label>
          <button onClick={registerPayment} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
            Зарегистрировать оплату
          </button>
        </div>
      </Modal>

      <Modal open={!!catEdit} onClose={() => setCatEdit(null)}>
        {catEdit && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{catEdit.id ? 'Редактировать категорию' : 'Новая категория'}</h3>
            <input
              value={catEdit.name}
              onChange={(e) => setCatEdit((c) => c && { ...c, name: e.target.value })}
              placeholder="Название категории"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
            <label className="block rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-xs text-slate-400">Порядок сортировки</span>
              <input
                type="number"
                value={catEdit.sort_order}
                onChange={(e) => setCatEdit((c) => c && { ...c, sort_order: Number(e.target.value) })}
                className="w-full text-sm font-medium outline-none"
              />
            </label>
            <div>
              <p className="mb-2 text-xs text-slate-400">Иконка</p>
              <div className="flex flex-wrap gap-2">
                {Object.keys(CATEGORY_ICONS).map((icon) => {
                  const Icon = CATEGORY_ICONS[icon];
                  return (
                    <button
                      key={icon}
                      onClick={() => setCatEdit((c) => c && { ...c, icon })}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                        catEdit.icon === icon ? 'bg-emerald-600 text-white shadow' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                      aria-label={icon}
                    >
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
            <button onClick={saveCategory} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
              Сохранить категорию
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!tariffEdit} onClose={() => setTariffEdit(null)}>
        {tariffEdit && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">{tariffEdit.id ? 'Редактировать тариф' : 'Новый тариф'}</h3>
            <input value={tariffEdit.name} onChange={(e) => setTariffEdit((t) => t && { ...t, name: e.target.value })} placeholder="Название тарифа" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
            <textarea value={tariffEdit.description} onChange={(e) => setTariffEdit((t) => t && { ...t, description: e.target.value })} placeholder="Подробное описание" rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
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
                Бессрочный (без срока действия)
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={tariffEdit.yearly_prepay} onChange={(e) => setTariffEdit((t) => t && { ...t, yearly_prepay: e.target.checked })} className="h-4 w-4 accent-emerald-600" />
                Предоплата за год
              </label>
            </div>
            <div className="flex gap-2">
              <label className="flex-1 rounded-xl border border-slate-200 px-3 py-2">
                <span className="text-xs text-slate-400">Действует с</span>
                <input type="date" value={tariffEdit.valid_from} onChange={(e) => setTariffEdit((t) => t && { ...t, valid_from: e.target.value })} className="w-full text-sm outline-none" />
              </label>
              <label className="flex-1 rounded-xl border border-slate-200 px-3 py-2">
                <span className="text-xs text-slate-400">по</span>
                <input type="date" value={tariffEdit.valid_to} onChange={(e) => setTariffEdit((t) => t && { ...t, valid_to: e.target.value })} className="w-full text-sm outline-none" />
              </label>
            </div>
            <select value={tariffEdit.status} onChange={(e) => setTariffEdit((t) => t && { ...t, status: e.target.value as Tariff['status'] })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500">
              <option value="active">Действующий</option>
              <option value="upcoming">Будущий</option>
              <option value="archived">Архивный</option>
            </select>
            <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 space-y-2">
              <p className="text-xs font-semibold text-rose-600">Скидка по календарю</p>
              <div className="flex gap-2">
                <input type="number" value={tariffEdit.discount_percent} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_percent: Number(e.target.value) })} placeholder="%" className="w-20 rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
                <input type="date" value={tariffEdit.discount_from} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_from: e.target.value })} className="flex-1 rounded-lg border border-rose-200 px-2 py-2 text-xs outline-none" />
                <input type="date" value={tariffEdit.discount_to} onChange={(e) => setTariffEdit((t) => t && { ...t, discount_to: e.target.value })} className="flex-1 rounded-lg border border-rose-200 px-2 py-2 text-xs outline-none" />
              </div>
            </div>
            <button onClick={saveTariff} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
              Сохранить тариф
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
