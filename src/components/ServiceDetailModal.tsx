import { useState } from 'react';
import { QrCode } from 'lucide-react';
import type { Contractor, Service } from '@/lib/types';
import { ratingValue } from '@/lib/types';
import { Stars } from '@/components/Stars';
import { Modal } from '@/components/Modal';
import { QrScannerModal } from '@/components/QrScannerModal';
import { serviceImageUrl } from '@/lib/imageUrl';
import { useLang } from '@/lib/langContext';
import { t } from '@/lib/i18n';

interface ServiceDetailModalProps {
  service: Service | null;
  contractor: Contractor | null;
  onClose: () => void;
  onRated: (serviceId: string, value: number) => void;
}

export function ServiceDetailModal({ service, contractor, onClose, onRated }: ServiceDetailModalProps) {
  const [scanOpen, setScanOpen] = useState(false);
  const { lang } = useLang();
  const [scanError, setScanError] = useState<string | null>(null);
  const [rateOpen, setRateOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);

  if (!service) return null;
  const rating = ratingValue(service);
  const finalPrice = service.price * (1 - service.discount_percent / 100);
  const contractorId = contractor?.id ?? service.contractor_id ?? service.id;
  const serviceAddress = contractor?.service_address || service.address_text || '—';
  const companyName = contractor?.company_name || '—';
  const phone = service.contact_phone || contractor?.phone || '—';
  const email = contractor?.email || '—';

  const handleScan = (payload: string) => {
    setScanOpen(false);
    const expected = `outdoor:${contractorId}`;
    if (payload === expected) {
      setScanError(null);
      setRateOpen(true);
    } else {
      setScanError(t('qrMismatch', lang));
    }
  };

  const submitRating = async (value: number) => {
    onRated(service.id, value);
    setRateOpen(false);
    setChosen(null);
  };

  return (
    <>
      <Modal open={!!service} onClose={onClose}>
        <div className="relative h-52">
          {(service.photos?.[0] || service.image_url) && (
            <img src={serviceImageUrl(service.photos?.[0] || service.image_url) ?? undefined} alt={service.full_name} className="h-full w-full object-cover" loading="eager" decoding="async" referrerPolicy="no-referrer" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          {service.discount_percent > 0 && (
            <span className="absolute top-3 left-3 rounded-full bg-rose-500 px-2.5 py-1 text-xs font-bold text-white">
              −{service.discount_percent}% · {service.discount_label || t('cardDiscount', lang)}
            </span>
          )}
        </div>

        <div className="p-4 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 leading-snug">{service.full_name}</h2>
            <div className="mt-1.5 flex items-center gap-2 text-sm">
              <Stars value={rating} />
              <span className="font-semibold text-slate-800">{rating.toFixed(1)}</span>
              <span className="text-slate-400">({service.rating_count})</span>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{service.description}</p>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-forest-700">
              {Math.round(finalPrice).toLocaleString('ru-RU')} ₽
            </span>
            {service.discount_percent > 0 && (
              <span className="text-base text-slate-400 line-through">
                {service.price.toLocaleString('ru-RU')} ₽
              </span>
            )}
            <span className="text-sm text-slate-500">{t('unitRuble', lang, { unit: service.unit })}</span>
          </div>

          <dl className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-slate-400">{t('detailAddress', lang)}</dt>
              <dd className="text-slate-700">{serviceAddress}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-slate-400">{t('detailTime', lang)}</dt>
              <dd className="text-slate-700">{service.time_range}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-slate-400">{t('detailCompany', lang)}</dt>
              <dd className="text-slate-700">{companyName}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-slate-400">{t('detailPhone', lang)}</dt>
              <dd className="text-slate-700">{phone}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-slate-400">E-mail:</dt>
              <dd className="text-slate-700 break-all">{email}</dd>
            </div>
          </dl>

          <div className="flex gap-2">
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              onClick={async () => {
                await import('@/lib/supabase').then(({ supabase }) =>
                  supabase.from('services').update({ call_count: service.call_count + 1 }).eq('id', service.id)
                );
              }}
              className="flex-1 rounded-xl bg-forest-600 px-4 py-3 text-center text-sm font-semibold text-white shadow hover:bg-forest-700 transition-colors"
            >
              {t('callAndOrder', lang)}
            </a>
            <button
              onClick={() => {
                setScanError(null);
                setScanOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-forest-600 px-4 py-3 text-sm font-semibold text-forest-700 hover:bg-forest-50 transition-colors"
            >
              <QrCode size={16} />
              {t('rateButton', lang)}
            </button>
          </div>

          {scanError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 border border-rose-100">{scanError}</p>
          )}
        </div>
      </Modal>

      <QrScannerModal
        open={scanOpen}
        expectedCode={`outdoor:${contractorId}`}
        onResult={handleScan}
        onClose={() => setScanOpen(false)}
      />

      <Modal open={rateOpen} onClose={() => setRateOpen(false)}>
        <div className="p-5 text-center space-y-4">
          <h3 className="text-lg font-bold text-slate-900">{t('rateTitle', lang)}</h3>
          <p className="text-sm text-slate-500">{t('rateHint', lang)}</p>
          <div className="flex justify-center scale-150 my-4">
            <Stars value={chosen ?? 0} size={28} onChange={(v) => setChosen(v)} />
          </div>
          <button
            disabled={!chosen}
            onClick={() => chosen && submitRating(chosen)}
            className="w-full rounded-xl bg-forest-600 px-4 py-3 text-sm font-semibold text-white shadow hover:bg-forest-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {t('rateSubmit', lang)}
          </button>
        </div>
      </Modal>
    </>
  );
}
