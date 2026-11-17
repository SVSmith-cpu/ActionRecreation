import { useEffect, useMemo, useState } from 'react';
import {
  Building2, Plus, Pencil, QrCode, BadgePercent, Wallet, LogOut, ChevronLeft, Check, Clock, Phone, Mail, MapPin,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Category, Contractor, ContractorTariff, Service, Tariff } from '@/lib/types';
import { ratingValue } from '@/lib/types';
import { Modal } from '@/components/Modal';
import { Stars } from '@/components/Stars';
import { categoryIcon } from '@/components/categoryIcons';
import { serviceImageUrl } from '@/lib/imageUrl';

interface ContractorAppProps {
  onOpenRole: () => void;
}

const UNITS = ['человек', 'час', 'день', 'ночь', 'услуга', 'прокат'];

const daysUntil = (date: string | null): number | null =>
  date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null;

function PseudoQr({ seed, size = 112 }: { seed: string; size?: number }) {
  const cells = 11;
  const grid = useMemo(() => {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return Array.from({ length: cells * cells }, (_, i) => {
      h = (h * 1103515245 + 12345) >>> 0;
      const corner =
        (i % cells < 3 && Math.floor(i / cells) < 3) ||
        (i % cells >= cells - 3 && Math.floor(i / cells) < 3) ||
        (i % cells < 3 && Math.floor(i / cells) >= cells - 3);
      if (corner) return (i % cells === 1 && Math.floor(i / cells) === 1) || false;
      return ((h >> 8) & 1) === 1;
    });
  }, [seed]);
  return (
    <div className="bg-white p-2 rounded-xl shadow ring-1 ring-slate-200" style={{ width: size + 16 }}>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${cells}, 1fr)` }}>
        {grid.map((on, i) => (
          <div key={i} className={`aspect-square ${on ? 'bg-slate-900' : 'bg-white'}`} />
        ))}
      </div>
    </div>
  );
}

const emptyService = {
  short_name: '',
  full_name: '',
  description: '',
  price: 0,
  unit: 'человек',
  time_range: '09:00 - 18:00',
  discount_percent: 0,
  discount_days: '',
  discount_hours: '',
  discount_label: '',
  category_id: '' as string,
  image_url: '',
};

export function ContractorApp({ onOpenRole }: ContractorAppProps) {
  const [tab, setTab] = useState<'profile' | 'services' | 'tariff'>('profile');
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [subs, setSubs] = useState<ContractorTariff[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<typeof emptyService & { id?: string }>(emptyService);
  const [qrOpen, setQrOpen] = useState(false);
  const [tariffDetail, setTariffDetail] = useState<Tariff | null>(null);
  const [profile, setProfile] = useState({ company_name: '', company_address: '', service_address: '', inn: '', phone: '', email: '' });
  const [savedFlash, setSavedFlash] = useState(false);
  const [loading, setLoading] = useState(true);

  const me = contractors.find((c) => c.id === meId) ?? null;
  const myServices = services.filter((s) => s.contractor_id === meId);
  const mySub = subs.filter((s) => s.contractor_id === meId).sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0] ?? null;
  const myTariff = mySub ? tariffs.find((t) => t.id === mySub.tariff_id) ?? null : null;
  const limitReached = myTariff ? myServices.length >= myTariff.max_services : myServices.length >= 1;

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [cons, cats, tfs] = await Promise.all([
        supabase.from('contractors').select('*').order('company_name'),
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('tariffs').select('*').order('price_per_month'),
      ]);
      setContractors(cons.data ?? []);
      setCategories(cats.data ?? []);
      setTariffs(tfs.data ?? []);
      const first = (cons.data ?? [])[0];
      if (first) {
        setMeId(first.id);
        setProfile({
          company_name: first.company_name,
          company_address: first.company_address,
          service_address: first.service_address,
          inn: first.inn,
          phone: first.phone,
          email: first.email,
        });
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!meId) return;
    (async () => {
      const [svcs, subs] = await Promise.all([
        supabase.from('services').select('*, categories(*)').order('created_at'),
        supabase.from('contractor_tariffs').select('*, tariffs(*)').order('payment_date'),
      ]);
      setServices((svcs.data ?? []) as unknown as Service[]);
      setSubs((subs.data ?? []) as unknown as ContractorTariff[]);
    })();
  }, [meId]);

  const switchMe = (id: string) => {
    setMeId(id);
    const c = contractors.find((x) => x.id === id);
    if (c)
      setProfile({
        company_name: c.company_name, company_address: c.company_address, service_address: c.service_address,
        inn: c.inn, phone: c.phone, email: c.email,
      });
  };

  const saveProfile = async () => {
    if (!me) return;
    await supabase.from('contractors').update(profile).eq('id', me.id);
    setContractors((list) => list.map((c) => (c.id === me.id ? { ...c, ...profile } : c)));
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  };

  const openNew = () => {
    setEditing({ ...emptyService, category_id: categories[0]?.id ?? '' });
    setEditOpen(true);
  };

  const openEdit = (s: Service) => {
    setEditing({
      id: s.id,
      short_name: s.short_name, full_name: s.full_name, description: s.description,
      price: s.price, unit: s.unit, time_range: s.time_range,
      discount_percent: s.discount_percent, discount_days: s.discount_days.join(', '),
      discount_hours: s.discount_hours, discount_label: s.discount_label,
      category_id: s.category_id ?? '', image_url: s.image_url ?? '',
    });
    setEditOpen(true);
  };

  const saveService = async () => {
    if (!me || !editing.short_name.trim()) return;
    const payload = {
      contractor_id: me.id,
      category_id: editing.category_id || null,
      short_name: editing.short_name,
      full_name: editing.full_name || editing.short_name,
      description: editing.description,
      price: Number(editing.price) || 0,
      unit: editing.unit,
      time_range: editing.time_range,
      contact_phone: profile.phone,
      discount_percent: Number(editing.discount_percent) || 0,
      discount_days: editing.discount_days ? editing.discount_days.split(',').map((d) => d.trim()).filter(Boolean) : [],
      discount_hours: editing.discount_hours,
      discount_label: editing.discount_label,
      image_url: editing.image_url || null,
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

  const buyTariff = async (t: Tariff) => {
    if (!me) return;
    const months = t.yearly_prepay ? 12 : 1;
    const paidUntil = new Date(Date.now() + months * 30 * 86400000).toISOString().slice(0, 10);
    const row = { contractor_id: me.id, tariff_id: t.id, payment_date: new Date().toISOString().slice(0, 10), paid_amount: t.price_per_month * months, paid_until: paidUntil };
    await supabase.from('contractor_tariffs').insert(row);
    setSubs((list) => [...list, { ...row, id: crypto.randomUUID(), tariffs: t } as unknown as ContractorTariff]);
    setTariffDetail(null);
    setTab('tariff');
  };

  if (loading)
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">Загрузка кабинета…</div>;

  return (
    <div className="min-h-screen bg-amber-50/50 pb-24">
      <header className="bg-amber-500 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 size={22} />
            <div>
              <h1 className="text-lg font-bold leading-tight">Кабинет контрагента</h1>
              <p className="text-[11px] text-amber-100">{me?.company_name}</p>
            </div>
          </div>
          <button onClick={onOpenRole} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25 transition-colors">
            <LogOut size={13} /> Роль
          </button>
        </div>
        <select
          value={meId ?? ''}
          onChange={(e) => switchMe(e.target.value)}
          className="mt-4 w-full rounded-xl bg-white/15 px-3 py-2.5 text-sm font-medium text-white outline-none [&>option]:text-slate-900"
        >
          {contractors.map((c) => (
            <option key={c.id} value={c.id}>{c.company_name}</option>
          ))}
        </select>
      </header>

      <nav className="sticky top-0 z-20 flex bg-white/95 backdrop-blur border-b border-slate-100">
        {([['profile', 'Профиль'], ['services', 'Услуги'], ['tariff', 'Тариф']] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 py-3 text-sm font-semibold transition-colors ${
              tab === id ? 'text-amber-600 border-b-2 border-amber-500' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="px-4 pt-4 space-y-3">
        {tab === 'profile' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
              <div className="flex items-center gap-3">
                <QrCode className="text-amber-500" size={24} />
                <div>
                  <p className="text-sm font-semibold text-slate-900">QR-код контрагента</p>
                  <p className="text-xs text-slate-400">Пользователи сканируют его, чтобы оценить услугу</p>
                </div>
              </div>
              <button onClick={() => setQrOpen(true)} className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition-colors">
                Показать
              </button>
            </div>

            {[
              ['company_name', 'Наименование предприятия'],
              ['company_address', 'Адрес предприятия'],
              ['service_address', 'Адрес оказания услуг'],
              ['inn', 'ИНН организации / ИП'],
              ['phone', 'Контактный телефон'],
              ['email', 'E-mail'],
            ].map(([field, label]) => (
              <label key={field} className="block rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-900/5">
                <span className="text-xs font-medium text-slate-400">{label}</span>
                <input
                  value={profile[field as keyof typeof profile]}
                  onChange={(e) => setProfile((p) => ({ ...p, [field]: e.target.value }))}
                  className="mt-1 w-full text-sm font-medium text-slate-900 outline-none bg-transparent"
                />
              </label>
            ))}

            <button onClick={saveProfile} className="w-full rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 transition-colors inline-flex items-center justify-center gap-2">
              {savedFlash ? <><Check size={16} /> Сохранено</> : 'Сохранить профиль'}
            </button>
          </div>
        )}

        {tab === 'services' && (
          <div className="space-y-3 animate-fade-in">
            <button
              onClick={openNew}
              disabled={limitReached}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Plus size={16} /> Добавить услугу
            </button>
            {limitReached && (
              <p className="rounded-xl bg-amber-100 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                Лимит тарифа «{myTariff?.name ?? 'Бессрочный'}»: {myTariff?.max_services ?? 1} услуг(и). Приобретите тариф выше, чтобы добавить ещё.
              </p>
            )}
            {myServices.map((s) => {
              const r = ratingValue(s);
              return (
                <div key={s.id} className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/5 overflow-hidden">
                  <div className="flex gap-3 p-3">
                    {s.image_url && <img src={serviceImageUrl(s.image_url) ?? undefined} alt="" className="h-16 w-16 rounded-xl object-cover" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{s.short_name}</p>
                      <p className="text-xs text-slate-400">{s.categories?.name}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Stars value={r} size={12} />
                        <span className="text-[11px] text-slate-500">{r.toFixed(1)} · {s.rating_count} оценок</span>
                      </div>
                    </div>
                    <button onClick={() => openEdit(s)} className="self-start rounded-lg p-2 text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors" aria-label="Редактировать">
                      <Pencil size={15} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50 text-xs">
                    <span className="font-semibold text-slate-700">{s.price.toLocaleString('ru-RU')} ₽ / {s.unit}</span>
                    {s.discount_percent > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-600">
                        <BadgePercent size={11} /> −{s.discount_percent}% {s.discount_days.length > 0 && `(${s.discount_days.join(', ')})`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'tariff' && (
          <div className="space-y-3 animate-fade-in">
            {mySub && myTariff && (
              <div className="rounded-2xl bg-amber-500 p-4 text-white shadow-lg">
                <p className="text-xs text-amber-100">Текущий тариф</p>
                <p className="text-xl font-bold">{myTariff.name}</p>
                <p className="mt-1 text-sm">{myTariff.price_per_month === 0 ? 'Бесплатно' : `${myTariff.price_per_month.toLocaleString('ru-RU')} ₽/мес`}</p>
                {mySub.paid_until && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs">
                    <Clock size={12} /> Оплачен до {new Date(mySub.paid_until).toLocaleDateString('ru-RU')} · осталось {daysUntil(mySub.paid_until)} дн.
                  </p>
                )}
                <p className="mt-2 text-[11px] text-amber-100">Оплата {new Date(mySub.payment_date).toLocaleDateString('ru-RU')} на сумму {mySub.paid_amount.toLocaleString('ru-RU')} ₽ · изменение условий доступно у администратора</p>
                <button onClick={() => buyTariff(myTariff)} className="mt-3 inline-flex items-center gap-1 rounded-xl bg-white text-amber-600 px-4 py-2 text-sm font-bold hover:bg-amber-50 transition-colors">
                  <Plus size={15} /> Продлить
                </button>
              </div>
            )}
            <p className="text-sm font-semibold text-slate-500 pt-1">Доступные тарифы</p>
            {tariffs.filter((t) => t.status === 'active' || t.status === 'upcoming').map((t) => (
              <button key={t.id} onClick={() => setTariffDetail(t)} className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-900/5 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">{t.name}</p>
                  <p className="text-sm font-bold text-amber-600">
                    {t.price_per_month === 0 ? '0 ₽' : `${t.price_per_month.toLocaleString('ru-RU')} ₽/мес${t.yearly_prepay ? ' (год)' : ''}`}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-400 line-clamp-2">{t.description}</p>
                <p className="mt-2 text-[11px] text-slate-500">Услуг: {t.max_services}{t.unlimited ? ' · бессрочный' : ''}</p>
              </button>
            ))}
          </div>
        )}
      </main>

      <Modal open={editOpen} onClose={() => setEditOpen(false)}>
        <div className="p-5 space-y-3">
          <h3 className="text-lg font-bold text-slate-900">{editing.id ? 'Редактировать услугу' : 'Новая услуга'}</h3>
          <input value={editing.short_name} onChange={(e) => setEditing((s) => ({ ...s, short_name: e.target.value }))} placeholder="Краткое название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100" />
          <input value={editing.full_name} onChange={(e) => setEditing((s) => ({ ...s, full_name: e.target.value }))} placeholder="Полное название" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100" />
          <textarea value={editing.description} onChange={(e) => setEditing((s) => ({ ...s, description: e.target.value }))} placeholder="Описание услуги" rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100" />
          <div className="flex gap-2">
            <input type="number" value={editing.price} onChange={(e) => setEditing((s) => ({ ...s, price: Number(e.target.value) }))} placeholder="Цена" className="w-28 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
            <select value={editing.unit} onChange={(e) => setEditing((s) => ({ ...s, unit: e.target.value }))} className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500">
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          <input value={editing.time_range} onChange={(e) => setEditing((s) => ({ ...s, time_range: e.target.value }))} placeholder="Время оказания: 09:00 - 18:00" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <select value={editing.category_id} onChange={(e) => setEditing((s) => ({ ...s, category_id: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input value={editing.image_url} onChange={(e) => setEditing((s) => ({ ...s, image_url: e.target.value }))} placeholder="Ссылка на изображение" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-amber-500" />
          <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600"><BadgePercent size={13} /> Скидка по расписанию</p>
            <div className="flex gap-2">
              <input type="number" value={editing.discount_percent} onChange={(e) => setEditing((s) => ({ ...s, discount_percent: Number(e.target.value) }))} placeholder="%" className="w-20 rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
              <input value={editing.discount_days} onChange={(e) => setEditing((s) => ({ ...s, discount_days: e.target.value }))} placeholder="Дни: СБ, ВС" className="flex-1 rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
            </div>
            <input value={editing.discount_hours} onChange={(e) => setEditing((s) => ({ ...s, discount_hours: e.target.value }))} placeholder="Часы: 10:00 - 16:00" className="w-full rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
            <input value={editing.discount_label} onChange={(e) => setEditing((s) => ({ ...s, discount_label: e.target.value }))} placeholder="Подпись: Скидка выходного дня" className="w-full rounded-lg border border-rose-200 px-3 py-2 text-sm outline-none" />
          </div>
          <button onClick={saveService} className="w-full rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white shadow hover:bg-amber-600 transition-colors">
            Сохранить услугу
          </button>
        </div>
      </Modal>

      <Modal open={qrOpen} onClose={() => setQrOpen(false)}>
        <div className="p-5 text-center space-y-3">
          <h3 className="text-lg font-bold text-slate-900">QR-код для оценки услуг</h3>
          <div className="flex justify-center"><PseudoQr seed={me?.id ?? 'x'} /></div>
          <p className="text-xs text-slate-400">Пользователь открывает услугу, нажимает «Оценить» и сканирует этот код у вас на месте оказания услуги.</p>
        </div>
      </Modal>

      <Modal open={!!tariffDetail} onClose={() => setTariffDetail(null)}>
        {tariffDetail && (
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Тариф «{tariffDetail.name}»</h3>
            <p className="text-sm text-slate-600">{tariffDetail.description}</p>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Цена</dt><dd className="font-bold text-slate-900">{tariffDetail.price_per_month === 0 ? '0 ₽' : `${tariffDetail.price_per_month.toLocaleString('ru-RU')} ₽/мес`}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Услуг</dt><dd className="font-bold text-slate-900">{tariffDetail.max_services}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Срок</dt><dd className="font-bold text-slate-900">{tariffDetail.unlimited ? 'бессрочный' : tariffDetail.yearly_prepay ? 'годовая оплата' : 'помесячно'}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Скидка</dt><dd className="font-bold text-slate-900">{tariffDetail.discount_percent > 0 ? `−${tariffDetail.discount_percent}%` : '—'}</dd></div>
            </dl>
            {tariffDetail.discount_percent > 0 && tariffDetail.discount_to && (
              <p className="rounded-xl bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-800">
                Скидка действует до {new Date(tariffDetail.discount_to).toLocaleDateString('ru-RU')}
              </p>
            )}
            <button onClick={() => buyTariff(tariffDetail)} className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-white shadow hover:bg-amber-600 transition-colors">
              Приобрести
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
