import type { Tariff } from '@/lib/types';

const todayISO = (): string => new Date().toISOString().slice(0, 10);

export const isDiscountActive = (tariff: Tariff): boolean => {
  if (tariff.discount_percent <= 0) return false;
  const today = todayISO();
  if (tariff.discount_from && today < tariff.discount_from) return false;
  if (tariff.discount_to && today > tariff.discount_to) return false;
  return true;
};

export const tariffMonths = (tariff: Tariff, requestedMonths: number): number =>
  tariff.yearly_prepay ? 12 : Math.max(1, Math.floor(requestedMonths) || 1);

export const tariffBaseTotal = (tariff: Tariff, requestedMonths: number): number =>
  tariff.price_per_month * tariffMonths(tariff, requestedMonths);

export const tariffDiscountPercent = (tariff: Tariff): number =>
  isDiscountActive(tariff) ? Math.min(100, tariff.discount_percent) : 0;

export const tariffDiscountAmount = (tariff: Tariff, requestedMonths: number): number =>
  Math.round(tariffBaseTotal(tariff, requestedMonths) * tariffDiscountPercent(tariff) / 100);

export const tariffTotal = (tariff: Tariff, requestedMonths: number): number =>
  tariffBaseTotal(tariff, requestedMonths) - tariffDiscountAmount(tariff, requestedMonths);
