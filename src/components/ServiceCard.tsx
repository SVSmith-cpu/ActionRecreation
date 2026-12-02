import { Star } from 'lucide-react';
import type { Service } from '@/lib/types';
import { ratingValue } from '@/lib/types';
import { useLang } from '@/lib/langContext';
import { t } from '@/lib/i18n';
import { serviceImageUrl } from '@/lib/imageUrl';

interface ServiceCardProps {
  service: Service;
  distanceKm: number;
  onOpen: () => void;
}

function getImageSrc(service: Service): string | null {
  if (service.photos && service.photos.length > 0) {
    const p = service.photos[0];
    return serviceImageUrl(p);
  }
  if (service.image_url) return serviceImageUrl(service.image_url);
  return null;
}

export function ServiceCard({ service, distanceKm, onOpen }: ServiceCardProps) {
  const { lang } = useLang();
  const imgSrc = getImageSrc(service);

  return (
    <button
      onClick={onOpen}
      className="relative w-full rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow aspect-[2/1] bg-slate-200 group"
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={service.short_name}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-forest-200 to-forest-400" />
      )}

      {/* gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* distance badge top-right */}
      <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
        {distanceKm > 0 && (
          <span className="rounded-full bg-black/40 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {distanceKm} км
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          <Star size={11} className="fill-amber-300 text-amber-300" />
          {ratingValue(service).toFixed(1)}
        </span>
      </div>

      {/* service name top-left */}
      <span className="absolute top-2.5 left-2.5 right-14 text-sm font-bold text-white leading-tight line-clamp-2 drop-shadow">
        {service.short_name}
      </span>

      {/* price bottom-left */}
      {service.price > 0 && (
        <span className="absolute bottom-2.5 left-2.5 text-sm font-bold text-white drop-shadow">
          {service.price.toLocaleString(lang === 'en' ? 'en-US' : lang === 'zh' ? 'zh-CN' : 'ru-RU')} {t('unitRuble', lang, { unit: service.unit })}
        </span>
      )}

      {/* discount badge bottom-right */}
      {service.discount_percent > 0 && (
        <span className="absolute bottom-2.5 right-2.5 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
          −{service.discount_percent}%
        </span>
      )}
    </button>
  );
}
