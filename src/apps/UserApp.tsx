import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, Compass, Star } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AppSettings, AppText, Category, Contractor, Service } from '@/lib/types';
import { getUserKey } from '@/lib/types';
import { categoryIcon } from '@/components/categoryIcons';
import { ServiceCard } from '@/components/ServiceCard';
import { ServiceDetailModal } from '@/components/ServiceDetailModal';
import { Modal } from '@/components/Modal';
import { SideMenu, type MenuAction } from '@/components/SideMenu';
import { AuthModal } from '@/components/AuthModal';
import { AddServiceModal } from '@/components/AddServiceModal';
import { InstructionModal } from '@/components/InstructionModal';
import { LangSwitcher } from '@/components/LangSwitcher';
import { useLang } from '@/lib/langContext';
import { useSession } from '@/lib/session';
import { t } from '@/lib/i18n';

interface UserAppProps {
  onEnterAdmin: () => void;
  onEnterContractor: () => void;
}

export function UserApp({ onEnterAdmin, onEnterContractor }: UserAppProps) {
  const { lang } = useLang();
  const { profile, signOut } = useSession();

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [activeCat, setActiveCat] = useState<string>('all');
  const [radius, setRadius] = useState<number>(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [radiusOpen, setRadiusOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [selected, setSelected] = useState<Service | null>(null);
  const [categoryScrollState, setCategoryScrollState] = useState({ left: false, right: false });
  const categoryScrollerRef = useRef<HTMLDivElement>(null);
  const categoryDragRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyText, setPrivacyText] = useState<AppText | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'ok' | 'denied'>('idle');
  const [userPos, setUserPos] = useState<{ lat: number; lon: number } | null>(null);

  const locateUser = () => {
    if (!('geolocation' in navigator)) { setGeoStatus('denied'); return; }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setGeoStatus('ok');
      },
      () => setGeoStatus('denied'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    locateUser();
  }, []);
  const [profileOpen, setProfileOpen] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [passErr, setPassErr] = useState<string | null>(null);
  const { changePassword, deleteProfile } = useSession();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [s, cats, cons, svcs] = await Promise.all([
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('contractors').select('*'),
        supabase.from('services').select('*, contractors(*), categories(*)').eq('status', 'published').order('created_at'),
      ]);
      if (cancelled) return;
      if (s.error || cats.error || cons.error || svcs.error) {
        setError('Не удалось загрузить данные.');
        setLoading(false);
        return;
      }
      if (s.data) {
        const nextSettings = s.data as AppSettings;
        setSettings(nextSettings);
        setRadius(Math.max(...nextSettings.radius_options, nextSettings.default_radius_km));
      }
      setCategories(cats.data ?? []);
      setContractors(cons.data ?? []);
      setServices((svcs.data ?? []) as unknown as Service[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const distances = useMemo(() => {
    const map: Record<string, number> = {};
    if (userPos) {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      contractors.forEach((c) => {
        let min = Number.POSITIVE_INFINITY;
        services.forEach((s) => {
          if (s.contractor_id !== c.id || s.lat === null || s.lon === null) return;
          const dLat = toRad(s.lat - userPos.lat);
          const dLon = toRad(s.lon - userPos.lon);
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(userPos.lat)) * Math.cos(toRad(s.lat)) * Math.sin(dLon / 2) ** 2;
          min = Math.min(min, 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
        });
        map[c.id] = Number.isFinite(min) ? min : 999;
      });
    }
    return map;
  }, [contractors, services, userPos]);

  const visibleCategories = useMemo(() => {
    const serviceCategoryIds = new Set(
      services
        .filter((service) => {
          if (service.is_blocked || service.contractors?.is_blocked || !service.category_id) return false;
          const distance = distances[service.contractor_id ?? ''] ?? 99;
          return distance <= radius;
        })
        .map((service) => service.category_id as string)
    );
    return categories.filter((category) => serviceCategoryIds.has(category.id));
  }, [categories, services, distances, radius]);

  const updateCategoryScroll = () => {
    const element = categoryScrollerRef.current;
    if (!element) return;
    setCategoryScrollState({
      left: element.scrollLeft > 4,
      right: element.scrollLeft + element.clientWidth < element.scrollWidth - 4,
    });
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(updateCategoryScroll);
    return () => window.cancelAnimationFrame(frame);
  }, [visibleCategories.length]);

  const scrollCategories = (direction: number) => {
    categoryScrollerRef.current?.scrollBy({ left: direction * 220, behavior: 'smooth' });
  };

  const startCategoryDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = categoryScrollerRef.current;
    if (!element) return;
    categoryDragRef.current = { active: true, startX: event.clientX, startScroll: element.scrollLeft, moved: false };
  };

  const moveCategoryDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = categoryDragRef.current;
    const element = categoryScrollerRef.current;
    if (!drag.active || !element) return;
    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) > 4) drag.moved = true;
    element.scrollLeft = drag.startScroll - delta;
  };

  const endCategoryDrag = () => {
    categoryDragRef.current.active = false;
  };

  const selectCategory = (catId: string) => {
    if (categoryDragRef.current.moved) {
      categoryDragRef.current.moved = false;
      return;
    }
    void handleCategoryClick(catId);
  };

  const visible = useMemo(
    () =>
      services.filter((s) => {
        if (s.contractors?.is_blocked || s.is_blocked) return false;
        if (activeCat !== 'all' && s.category_id !== activeCat) return false;
        const d = distances[s.contractor_id ?? ''] ?? 99;
        return d <= radius;
      }),
    [services, activeCat, radius, distances]
  );

  const handleRated = async (serviceId: string, value: number) => {
    const key = getUserKey();
    setServices((list) =>
      list.map((s) =>
        s.id === serviceId ? { ...s, rating_sum: s.rating_sum + value, rating_count: s.rating_count + 1 } : s
      )
    );
    await supabase.from('service_ratings').insert({ service_id: serviceId, user_key: key, value });
  };

  const handleMenuAction = (action: MenuAction) => {
    if (action === 'home') {
      setActiveCat('all');
      setMenuOpen(false);
    } else if (action === 'radius') setRadiusOpen(true);
    else if (action === 'category') setCategoryMenuOpen(true);
    else if (action === 'auth') setAuthOpen(true);
    else if (action === 'addService') setAddServiceOpen(true);
    else if (action === 'profile') setProfileOpen(true);
    else if (action === 'logout') signOut();
    else if (action === 'main' || action === 'contractors' || action === 'review' || action === 'categories' || action === 'tariffs' || action === 'users' || action === 'services') onEnterAdmin();
    else if (action === 'tariff') onEnterContractor();
  };

  const handleCategoryClick = (catId: string) => {
    setActiveCat(catId);
    setCategoryMenuOpen(false);
    if (catId !== 'all') {
      void supabase.from('category_clicks').insert({ category_id: catId });
    }
  };

  const openPrivacy = async () => {
    if (!privacyText) {
      const { data } = await supabase.from('app_texts').select('*').eq('key', 'privacy').maybeSingle();
      if (data) setPrivacyText(data as AppText);
    }
    setPrivacyOpen(true);
  };

  return (
    <div className="min-h-screen bg-forest-50 pb-6">
      <header className="bg-forest-700 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMenuOpen(true)}
              className="rounded-xl bg-white/15 p-2 hover:bg-white/25 transition-colors"
              aria-label="Меню"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-lg font-bold leading-tight">{t('appTitle', lang)}</h1>
              <p className="text-[11px] text-forest-200">{t('appSubtitle', lang)}</p>
            </div>
          </div>
          <LangSwitcher />
        </div>

        <button
          onClick={() => setRadiusOpen(true)}
          className="mt-4 w-full flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2.5 hover:bg-white/15 transition-colors"
        >
          <span className="text-sm">
            {t('searchRadius', lang)}: <b>{radius} {t('searchRadiusKm', lang)}</b>
          </span>
          <span className="text-xs text-forest-200">
            {geoStatus === 'locating'
              ? 'Определяем локацию…'
              : geoStatus === 'denied'
                ? 'Локация недоступна'
                : '▲ Ваша локация учтена'}
            {' '}{t('menuSearchRadius', lang)} ▾
          </span>
        </button>
        {geoStatus === 'denied' && (
          <button
            onClick={locateUser}
            className="mt-2 w-full rounded-xl bg-amber-500/90 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-500 transition-colors"
          >
            Включить определение локации — без неё радиус не работает
          </button>
        )}
      </header>

      {/* Categories scroll row */}
      <div className="relative px-4 pt-4">
        <button
          onClick={() => scrollCategories(-1)}
          disabled={!categoryScrollState.left}
          className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white p-1.5 text-slate-600 shadow-md ring-1 ring-slate-200 transition-all hover:bg-forest-50 disabled:pointer-events-none disabled:opacity-0"
          aria-label="Прокрутить категории влево"
        >
          <ChevronLeft size={17} />
        </button>
        <div
          ref={categoryScrollerRef}
          onScroll={updateCategoryScroll}
          onPointerDown={startCategoryDrag}
          onPointerMove={moveCategoryDrag}
          onPointerUp={endCategoryDrag}
          onPointerCancel={endCategoryDrag}
          className="flex cursor-grab gap-2 overflow-x-auto px-7 pb-2 [scrollbar-width:none] active:cursor-grabbing select-none"
        >
          <button
            onClick={() => selectCategory('all')}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
              activeCat === 'all' ? 'bg-forest-700 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-forest-50'
            }`}
          >
            <Compass size={14} /> {t('allCategories', lang)}
          </button>
          {visibleCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCategory(c.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                activeCat === c.id ? 'bg-forest-700 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-forest-50'
              }`}
            >
              {categoryIcon(c.icon, 'h-3.5 w-3.5')}
              {c.name}
            </button>
          ))}
        </div>
        <button
          onClick={() => scrollCategories(1)}
          disabled={!categoryScrollState.right}
          className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white p-1.5 text-slate-600 shadow-md ring-1 ring-slate-200 transition-all hover:bg-forest-50 disabled:pointer-events-none disabled:opacity-0"
          aria-label="Прокрутить категории вправо"
        >
          <ChevronRight size={17} />
        </button>
      </div>

      <main className="px-4 pt-2">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => <div key={i} className="rounded-2xl bg-white animate-pulse aspect-[4/3]" />)}
          </div>
        ) : error ? (
          <p className="mt-8 text-center text-sm text-rose-600">{error}</p>
        ) : visible.length === 0 ? (
          <div className="mt-12 text-center space-y-2">
            <Star className="mx-auto text-forest-300" size={32} />
            <p className="text-sm text-slate-500">{t('noServices', lang, { r: radius })}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visible.map((s) => (
              <ServiceCard
                key={s.id}
                service={s}
                distanceKm={Math.round(distances[s.contractor_id ?? ''] ?? 0)}
                onOpen={() => setSelected(s)}
              />
            ))}
          </div>
        )}
      </main>

      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} onAction={handleMenuAction} />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onPrivacy={openPrivacy} />

      <AddServiceModal open={addServiceOpen} onClose={() => setAddServiceOpen(false)} />

      {/* Radius modal */}
      <Modal open={radiusOpen} onClose={() => setRadiusOpen(false)}>
        <div className="p-5 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">{t('searchRadius', lang)}</h3>
          <div className="grid grid-cols-3 gap-2">
            {(settings?.radius_options ?? [5, 10, 15]).map((r) => (
              <button
                key={r}
                onClick={() => { setRadius(r); setRadiusOpen(false); }}
                className={`rounded-xl py-3 text-sm font-semibold transition-all ${
                  radius === r ? 'bg-forest-700 text-white shadow' : 'bg-slate-50 text-slate-600 hover:bg-forest-50 ring-1 ring-slate-200'
                }`}
              >
                {t('upToKm', lang, { r })}
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Category sub-menu */}
      <Modal open={categoryMenuOpen} onClose={() => setCategoryMenuOpen(false)}>
        <div className="p-5 space-y-2">
          <h3 className="text-lg font-bold text-slate-900">{t('menuCategory', lang)}</h3>
          <button
            onClick={() => { handleCategoryClick('all'); setCategoryMenuOpen(false); }}
            className={`w-full text-left rounded-xl px-4 py-3 text-sm font-medium transition-colors ${activeCat === 'all' ? 'bg-forest-700 text-white' : 'hover:bg-forest-50 text-slate-700'}`}
          >
            {t('allCategories', lang)}
          </button>
          {visibleCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => { handleCategoryClick(c.id); setCategoryMenuOpen(false); }}
              className={`w-full text-left rounded-xl px-4 py-3 text-sm font-medium transition-colors flex items-center gap-2 ${
                activeCat === c.id ? 'bg-forest-700 text-white' : 'hover:bg-forest-50 text-slate-700'
              }`}
            >
              {categoryIcon(c.icon, 'h-4 w-4')} {c.name}
            </button>
          ))}
        </div>
      </Modal>

      {/* Profile modal */}
      <Modal open={profileOpen} onClose={() => setProfileOpen(false)}>
        <div className="p-5 space-y-3">
          <h3 className="text-lg font-bold text-slate-900">{t('profileTitle', lang)}</h3>
          {profile && (
            <dl className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm">
              {[['E-mail', profile.email], ['Телефон', profile.phone], ['Тип', profile.role], ['Отправлено услуг', profile.submissions_count]].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="text-slate-400 w-32 shrink-0">{k}:</dt>
                  <dd className="font-medium text-slate-700">{String(v)}</dd>
                </div>
              ))}
            </dl>
          )}
          <button
            onClick={() => setChangePassOpen(true)}
            className="w-full rounded-xl bg-slate-100 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors"
          >
            Сменить пароль
          </button>
          {changePassOpen && (
            <div className="space-y-2">
              <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Новый пароль" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-forest-500" />
              {passErr && <p className="text-xs text-rose-600">{passErr}</p>}
              <button onClick={async () => { const e = await changePassword(newPass); if (e) setPassErr(e); else { setChangePassOpen(false); setNewPass(''); } }} className="w-full rounded-xl bg-forest-700 py-2.5 text-sm font-bold text-white hover:bg-forest-800 transition-colors">
                Сохранить пароль
              </button>
            </div>
          )}
          <button
            onClick={async () => { if (confirm(t('profileDeleteConfirm', lang))) { await deleteProfile(); setProfileOpen(false); } }}
            className="w-full rounded-xl bg-rose-50 border border-rose-200 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-100 transition-colors"
          >
            {t('profileDelete', lang)}
          </button>
        </div>
      </Modal>

      <InstructionModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} title={privacyText?.title ?? 'Политика конфиденциальности'} content={privacyText?.content ?? ''} />

      <ServiceDetailModal
        service={selected}
        contractor={selected?.contractors ?? null}
        onClose={() => setSelected(null)}
        onRated={handleRated}
      />
    </div>
  );
}
