export interface AppSettings {
  radius_options: number[];
  default_radius_km: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

export interface Contractor {
  id: string;
  company_name: string;
  company_address: string;
  service_address: string;
  inn: string;
  phone: string;
  email: string;
  is_blocked: boolean;
  created_at: string;
}

export interface Tariff {
  id: string;
  name: string;
  description: string;
  price_per_month: number;
  yearly_prepay: boolean;
  unlimited: boolean;
  max_services: number;
  valid_from: string | null;
  valid_to: string | null;
  status: 'active' | 'upcoming' | 'archived';
  discount_percent: number;
  discount_from: string | null;
  discount_to: string | null;
}

export interface ContractorTariff {
  id: string;
  contractor_id: string;
  tariff_id: string;
  payment_date: string;
  paid_amount: number;
  paid_until: string | null;
  tariffs?: Tariff;
}

export interface Service {
  id: string;
  contractor_id: string;
  category_id: string | null;
  short_name: string;
  full_name: string;
  description: string;
  image_url: string | null;
  price: number;
  unit: string;
  time_range: string;
  contact_phone: string;
  discount_percent: number;
  discount_days: string[];
  discount_hours: string;
  discount_label: string;
  rating_sum: number;
  rating_count: number;
  contractors?: Contractor;
  categories?: Category;
}

export interface ServiceRating {
  id: string;
  service_id: string;
  user_key: string;
  value: number;
}

export const getUserKey = (): string => {
  let key = localStorage.getItem('proto_user_key');
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem('proto_user_key', key);
  }
  return key;
};

export const ratingValue = (s: Service): number =>
  s.rating_count > 0 ? s.rating_sum / s.rating_count : 0;
