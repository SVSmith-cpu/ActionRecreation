import { BadgePercent, Clock, MapPin, Star } from 'lucide-react';
import type { Service } from '@/lib/types';
import { ratingValue } from '@/lib/types';
import { Stars } from '@/components/Stars';
import { serviceImageUrl } from '@/lib/imageUrl';

interface ServiceCardProps {
  service: Service;
  contractorName: string;
  distanceKm: number;
  onOpen: () => void;
}

export function ServiceCard({ service, contractorName, distanceKm, onOpen }: ServiceCardProps) {
  const rating = ratingValue(service);
  const finalPrice = service.price * (1 - service.discount_percent / 100);

  return (
    <button
      onClick={onOpen}
      className="group w-full text-left rounded-2xl overflow-hidden bg-white shadow-sm ring-1 ring-slate-900/5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
    >
      <div className="relative h-36 w-full overflow-hidden">
        {service.image_url ? (
          <img
            src={serviceImageUrl(service.image_url) ?? undefined}
            alt={service.short_name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="h-full w-full bg-forest-100 flex items-center justify-center">
            <span className="text-forest-600 text-sm">Без фото</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

        <div className="absolute bottom-2 left-3 right-3">
          <p className="text-white font-semibold text-[15px] leading-tight drop-shadow">
            {service.short_name}
          </p>
        </div>

        {service.discount_percent > 0 && (
          <span className="absolute top-20 left-3 inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white shadow">
            <BadgePercent size={12} />
            −{service.discount_percent}%
          </span>
        )}

        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow">
          <Star size={11} className="text-amber-400 fill-amber-400" />
          {rating.toFixed(1)}
        </span>
      </div>

      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold text-forest-700">
            {Math.round(finalPrice).toLocaleString('ru-RU')} ₽
          </span>
          {service.discount_percent > 0 && (
            <span className="text-sm text-slate-400 line-through">
              {service.price.toLocaleString('ru-RU')} ₽
            </span>
          )}
          <span className="text-xs text-slate-500">/ {service.unit}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin size={12} className="shrink-0" />
            {contractorName} · {distanceKm} км
          </span>
          <Stars value={rating} />
        </div>
      </div>
    </button>
  );
}
