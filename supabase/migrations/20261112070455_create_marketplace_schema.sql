/*
# Outdoor services marketplace schema

1. New Tables
- `app_settings` — singleton admin settings: list of search radius options (km) and default radius.
- `contractors` — company profile: name, legal address, service address, INN, phone, email, rating sum/count, subscription state.
- `tariffs` — plans: name, description, price per month, yearly prepay flag, unlimited flag, max services, valid from/to, status (active/upcoming/archived), discount percent and discount window (calendar-based).
- `contractor_tariffs` — purchased tariff per contractor: tariff ref, payment date, amount, paid until (derived period end).
- `services` — service card: contractor ref, category, short/full name, image URL, description, price, unit, time range, phone, discount percent + schedule, discount label, rating sum/count.
- `service_ratings` — one rating (1..5) per user per service (user_key placeholder identifies the device/user in prototype).
- `categories` — service categories with icon name.

2. Security
- RLS enabled on all tables.
- Prototype has no sign-in: all policies target `anon, authenticated` (intentionally shared demo data).
- Grants: SELECT on all tables; INSERT/UPDATE on ratings, contractor_tariffs, services; SELECT+UPDATE on app_settings; full CRUD on contractors.
- service_ratings has a unique constraint (service_id, user_key) to enforce "one rating per user per service".
*/

CREATE TABLE IF NOT EXISTS app_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  radius_options int[] NOT NULL DEFAULT '{5,10,15,25,50}',
  default_radius_km int NOT NULL DEFAULT 10,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  icon text NOT NULL DEFAULT 'MapPin',
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS contractors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  company_address text NOT NULL,
  service_address text NOT NULL,
  inn text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_per_month numeric(10,2) NOT NULL DEFAULT 0,
  yearly_prepay boolean NOT NULL DEFAULT false,
  unlimited boolean NOT NULL DEFAULT false,
  max_services int NOT NULL DEFAULT 1,
  valid_from date,
  valid_to date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','upcoming','archived')),
  discount_percent int NOT NULL DEFAULT 0,
  discount_from date,
  discount_to date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contractor_tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contractor_id uuid NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  tariff_id uuid NOT NULL REFERENCES tariffs(id),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  paid_amount numeric(10,2) NOT NULL DEFAULT 0,
  paid_until date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contractor_id uuid NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  category_id uuid REFERENCES categories(id),
  short_name text NOT NULL,
  full_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  price numeric(10,2) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'услуга',
  time_range text NOT NULL DEFAULT '09:00 - 18:00',
  contact_phone text NOT NULL DEFAULT '',
  discount_percent int NOT NULL DEFAULT 0,
  discount_days text[] NOT NULL DEFAULT '{}',
  discount_hours text NOT NULL DEFAULT '',
  discount_label text NOT NULL DEFAULT '',
  rating_sum int NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  user_key text NOT NULL,
  value int NOT NULL CHECK (value BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, user_key)
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE contractors ENABLE ROW LEVEL SECURITY;
ALTER TABLE tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE contractor_tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_ratings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON app_settings, categories, contractors, tariffs, contractor_tariffs, services, service_ratings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON contractors TO anon, authenticated;
GRANT INSERT, UPDATE ON services TO anon, authenticated;
GRANT SELECT, UPDATE ON app_settings TO anon, authenticated;
GRANT INSERT, SELECT ON contractor_tariffs TO anon, authenticated;
GRANT INSERT ON service_ratings TO anon, authenticated;

DROP POLICY IF EXISTS "public read app_settings" ON app_settings;
CREATE POLICY "public read app_settings" ON app_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public update app_settings" ON app_settings;
CREATE POLICY "public update app_settings" ON app_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public read categories" ON categories;
CREATE POLICY "public read categories" ON categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public read contractors" ON contractors;
CREATE POLICY "public read contractors" ON contractors FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public write contractors" ON contractors;
CREATE POLICY "public write contractors" ON contractors FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public update contractors" ON contractors;
CREATE POLICY "public update contractors" ON contractors FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public delete contractors" ON contractors;
CREATE POLICY "public delete contractors" ON contractors FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public read tariffs" ON tariffs;
CREATE POLICY "public read tariffs" ON tariffs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public write tariffs" ON tariffs;
CREATE POLICY "public write tariffs" ON tariffs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public update tariffs" ON tariffs;
CREATE POLICY "public update tariffs" ON tariffs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public read contractor_tariffs" ON contractor_tariffs;
CREATE POLICY "public read contractor_tariffs" ON contractor_tariffs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public write contractor_tariffs" ON contractor_tariffs;
CREATE POLICY "public write contractor_tariffs" ON contractor_tariffs FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public read services" ON services;
CREATE POLICY "public read services" ON services FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public write services" ON services;
CREATE POLICY "public write services" ON services FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public update services" ON services;
CREATE POLICY "public update services" ON services FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public read service_ratings" ON service_ratings;
CREATE POLICY "public read service_ratings" ON service_ratings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public rate service" ON service_ratings;
CREATE POLICY "public rate service" ON service_ratings FOR INSERT TO anon, authenticated WITH CHECK (true);
