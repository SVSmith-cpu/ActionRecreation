import { useEffect, useMemo, useState } from 'react';
import { Compass, MapPin, ScanLine, SlidersHorizontal, Star } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AppSettings, Category, Contractor, Service } from '@/lib/types';
import { getUserKey, ratingValue } from '@/lib/types';
import { categoryIcon } from '@/components/categoryIcons';
import { ServiceCard } from '@/components/ServiceCard';
import { ServiceDetailModal } from '@/components/ServiceDetailModal';
import { Modal } from '@/components/Modal';

interface UserAppProps {
  onOpenRole: () => void;
}

export function UserApp({ onOpenRole }: UserAppProps) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [activeCat, setActiveCat] = useState<string>('all');
  const [radius, setRadius] = useState<number>(10);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selected, setSelected] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [myRatings, setMyRatings] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [s, cats, cons, svcs] = await Promise.all([
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('contractors').select('*'),
        supabase
          .from('services')
          .select('*, contractors!inner(*), categories(*)')
          .order('created_at', { ascending: true }),
      ]);
      if (cancelled) return;
      if (s.error || cats.error || cons.error || svcs.error) {
        setError('Не удалось загрузить данные. Попробуйте обновить страницу.');
        setLoading(false);
        return;
      }
      if (s.data) {
        setSettings(s.data);
        setRadius(s.data.default_radius_km);
      }
      setCategories(cats.data ?? []);
      setContractors(cons.data ?? []);
      setServices((svcs.data ?? []) as Service[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const distances = useMemo(() => {
    const map: Record<string, number> = {};
    contractors.forEach((c, i) => {
      map[c.id] = ((i * 7) % 19) + 1.4;
    });
    return map;
  }, [contractors]);

  const visible = useMemo(
    () =>
      services.filter((s) => {
        const blocked = s.contractors?.is_blocked;
        if (blocked) return false;
        if (activeCat !== 'all' && s.category_id !== activeCat) return false;
        const d = distances[s.contractor_id] ?? 99;
        return d <= radius;
      }),
    [services, activeCat, radius, distances]
  );

  const handleRated = async (serviceId: string, value: number) => {
    const key = getUserKey();
    setMyRatings((m) => ({ ...m, [serviceId]: value }));
    setServices((list) =>
      list.map((s) =>
        s.id === serviceId
          ? { ...s, rating_sum: s.rating_sum + value, rating_count: s.rating_count + 1 }
          : s
      )
    );
    await supabase.from('service_ratings').insert({ service_id: serviceId, user_key: key, value });
  };

  return (
    <div className="min-h-screen bg-forest-50 pb-6">
      <header className="bg-forest-700 text-white px-4 pt-5 pb-4 rounded-b-3xl shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass size={22} className="text-forest-200" />
            <div>
              <h1 className="text-lg font-bold leading-tight">Активный Отдых</h1>
              <p className="text-[11px] text-forest-200">услуги рядом с вами</p>
            </div>
          </div>
          <button
            onClick={onOpenRole}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
          >
            Сменить роль
          </button>
        </div>

        <button
          onClick={() => setSettingsOpen(true)}
          className="mt-4 w-full flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2.5 hover:bg-white/15 transition-colors"
        >
          <span className="inline-flex items-center gap-2 text-sm">
            <MapPin size={15} className="text-forest-200" />
            Радиус поиска: <b>{radius} км</b>
          </span>
          <SlidersHorizontal size={15} className="text-forest-200" />
        </button>
      </header>

      <div className="px-4 pt-4">
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none]">
          <button
            onClick={() => setActiveCat('all')}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
              activeCat === 'all'
                ? 'bg-forest-700 text-white shadow'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-forest-50'
            }`}
          >
            <Compass size={14} />
            Все
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                activeCat === c.id
                  ? 'bg-forest-700 text-white shadow'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-forest-50'
              }`}
            >
              {categoryIcon(c.icon, 'h-3.5 w-3.5')}
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <main className="px-4 pt-2">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-56 rounded-2xl bg-white animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <p className="mt-8 text-center text-sm text-rose-600">{error}</p>
        ) : visible.length === 0 ? (
          <div className="mt-12 text-center space-y-2">
            <Star className="mx-auto text-forest-300" size={32} />
            <p className="text-sm text-slate-500">
              В радиусе {radius} км пока нет услуг. Увеличьте радиус или выберите другую категорию.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visible.map((s) => (
              <ServiceCard
                key={s.id}
                service={s}
                contractorName={s.contractors?.company_name ?? ''}
                distanceKm={Math.round(distances[s.contractor_id] ?? 0)}
                onOpen={() => setSelected(s)}
              />
            ))}
          </div>
        )}
      </main>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)}>
        <div className="p-5 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">Радиус поиска</h3>
          <div className="grid grid-cols-3 gap-2">
            {(settings?.radius_options ?? [5, 10, 15]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRadius(r);
                  setSettingsOpen(false);
                }}
                className={`rounded-xl py-3 text-sm font-semibold transition-all ${
                  radius === r
                    ? 'bg-forest-700 text-white shadow'
                    : 'bg-slate-50 text-slate-600 hover:bg-forest-50 ring-1 ring-slate-200'
                }`}
              >
                до {r} км
              </button>
            ))}
          </div>
        </div>
      </Modal>

      <ServiceDetailModal
        service={selected}
        contractor={selected?.contractors ?? null}
        onClose={() => setSelected(null)}
        onRated={handleRated}
      />
    </div>
  );
}
