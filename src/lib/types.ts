export interface AppSettings {
  radius_options: number[];
  default_radius_km: number;
  payment_phone: string;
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
  qr_url: string | null;
  user_id: string | null;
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

export interface TariffCategory {
  tariff_id: string;
  category_id: string;
}

export interface CategoryClickStat {
  category_id: string;
  clicks: number;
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
  contractor_id: string | null;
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
  status: 'pending' | 'published' | 'blocked';
  submitted_by: string | null;
  address_text: string;
  lat: number | null;
  lon: number | null;
  photos: string[];
  call_count: number;
  is_blocked: boolean;
  created_at: string;
  contractors?: Contractor;
  categories?: Category;
}

export interface ServiceRating {
  id: string;
  service_id: string;
  user_key: string;
  value: number;
}

export interface Profile {
  id: string;
  email: string;
  phone: string;
  role: 'user' | 'contractor' | 'admin' | 'super_admin';
  submissions_count: number;
  created_at: string;
}

export interface AppText {
  key: string;
  title: string;
  content: string;
  updated_at: string;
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
