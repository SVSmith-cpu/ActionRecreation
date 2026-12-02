/*
# Step 2: app_texts, statistics, service columns, storage

1. New Tables
- app_texts: editable instruction sections + privacy policy
- category_clicks: category selection statistics (admin read only)
- tariff_categories: tariff ↔ category links

2. Modified Tables
- services: +status, +submitted_by, +address_text, +lat/lon, +photos, +call_count, +is_blocked; contractor_id nullable
- contractors: +qr_url, +user_id
- app_settings: +payment_phone (shown by SA only)

3. Storage buckets: category-icons, service-photos, qr-codes

4. Seed 15 categories
*/

-- ===== app_texts =====
CREATE TABLE IF NOT EXISTS public.app_texts (
  key text PRIMARY KEY,
  title text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.app_texts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.app_texts TO anon, authenticated;
GRANT UPDATE ON public.app_texts TO authenticated;

DROP POLICY IF EXISTS "app_texts read" ON public.app_texts;
CREATE POLICY "app_texts read" ON public.app_texts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "app_texts update sa" ON public.app_texts;
CREATE POLICY "app_texts update sa" ON public.app_texts FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

INSERT INTO public.app_texts (key, title, content) VALUES
  ('menu_user', 'Инструкция для меню Пользователя без авторизации:', 'Главная страница приложения — интерфейс Пользователя. Выберите радиус поиска и категорию, просматривайте карточки услуг. Для дополнительных возможностей авторизуйтесь через меню «Авторизация».'),
  ('add_service_user', 'Инструкция для добавления Услуги авторизированным Пользователем:', 'Заполните обязательные поля: наименование услуги, контактный телефон, адрес предоставления услуги. Нажмите «указать на карте» — откроется OpenStreetMap. Прикрепите до 3 фото. Нажмите «Отправить». По одному адресу — одна услуга.'),
  ('services_contractor', 'Инструкция для добавления Услуг Контрагентом:', 'Нажмите «Добавить услугу» и заполните карточку. Загрузите изображение (по ссылке из интернета или с диска: JPG, PNG, WebP, до 5 МБ, пропорции 4:3, например 1200×900 пикселей).'),
  ('profile_contractor', 'Инструкция для подменю Профиля Контрагента:', 'Отредактируйте данные предприятия. В строке «QR-код» нажмите «Загрузить QR-код» и загрузите изображение своего QR-кода — он используется для оценки услуг.'),
  ('tariff_contractor', 'Инструкция для выбора тарифа Контрагентом:', 'Выберите тариф, нажмите «Приобрести» или «Продлить». Оплата через СБП (Систему быстрых платежей) по номеру телефона из раздела «Основные».'),
  ('privacy', 'Политика конфиденциальности:', 'Мы обрабатываем персональные данные (e-mail, телефон) только для работы приложения. Данные не передаются третьим лицам. Вы можете удалить профиль в разделе «Профиль».')
ON CONFLICT (key) DO NOTHING;

-- ===== category_clicks =====
CREATE TABLE IF NOT EXISTS public.category_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  user_id uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.category_clicks ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.category_clicks TO anon, authenticated;
GRANT SELECT ON public.category_clicks TO authenticated;

DROP POLICY IF EXISTS "category_clicks insert" ON public.category_clicks;
CREATE POLICY "category_clicks insert" ON public.category_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "category_clicks admin read" ON public.category_clicks;
CREATE POLICY "category_clicks admin read" ON public.category_clicks FOR SELECT TO authenticated
  USING (public.is_admin());

-- ===== tariff_categories =====
CREATE TABLE IF NOT EXISTS public.tariff_categories (
  tariff_id uuid NOT NULL REFERENCES public.tariffs(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (tariff_id, category_id)
);
ALTER TABLE public.tariff_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.tariff_categories TO anon, authenticated;
GRANT INSERT, DELETE ON public.tariff_categories TO authenticated;

DROP POLICY IF EXISTS "tariff_categories read" ON public.tariff_categories;
CREATE POLICY "tariff_categories read" ON public.tariff_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "tariff_categories write" ON public.tariff_categories;
CREATE POLICY "tariff_categories write" ON public.tariff_categories FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "tariff_categories delete" ON public.tariff_categories;
CREATE POLICY "tariff_categories delete" ON public.tariff_categories FOR DELETE TO authenticated USING (public.is_admin());

-- ===== services: extend =====
DO $$ BEGIN
  ALTER TABLE public.services ALTER COLUMN contractor_id DROP NOT NULL;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published' CHECK (status IN ('pending','published','blocked'));
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS address_text text NOT NULL DEFAULT '';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS lon double precision;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS photos text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS call_count int NOT NULL DEFAULT 0;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false;

-- refresh service insert/update policies
DROP POLICY IF EXISTS "public write services" ON public.services;
DROP POLICY IF EXISTS "public update services" ON public.services;
DROP POLICY IF EXISTS "services insert" ON public.services;
DROP POLICY IF EXISTS "services update" ON public.services;
CREATE POLICY "services insert" ON public.services FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "services update" ON public.services FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- ===== contractors: extend =====
ALTER TABLE public.contractors ADD COLUMN IF NOT EXISTS qr_url text;
ALTER TABLE public.contractors ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- ===== app_settings: payment_phone =====
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS payment_phone text NOT NULL DEFAULT '';

-- ===== storage buckets =====
INSERT INTO storage.buckets (id, name, public) VALUES
  ('category-icons', 'category-icons', true),
  ('service-photos', 'service-photos', true),
  ('qr-codes', 'qr-codes', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "app buckets public read" ON storage.objects;
CREATE POLICY "app buckets public read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('category-icons','service-photos','qr-codes'));
DROP POLICY IF EXISTS "app buckets auth write" ON storage.objects;
CREATE POLICY "app buckets auth write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('category-icons','service-photos','qr-codes'));
DROP POLICY IF EXISTS "app buckets auth update" ON storage.objects;
CREATE POLICY "app buckets auth update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('category-icons','service-photos','qr-codes'))
  WITH CHECK (bucket_id IN ('category-icons','service-photos','qr-codes'));
DROP POLICY IF EXISTS "app buckets auth delete" ON storage.objects;
CREATE POLICY "app buckets auth delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('category-icons','service-photos','qr-codes'));

-- ===== seed 15 categories =====
INSERT INTO public.categories (name, icon, sort_order) VALUES
  ('Прокат инвентаря', 'Backpack', 1),
  ('Квадроциклы', 'Bike', 2),
  ('Гидроциклы', 'Waves', 3),
  ('Проживание', 'Home', 4),
  ('Парикмахерские', 'Scissors', 5),
  ('Еда', 'UtensilsCrossed', 6),
  ('Сухопутные маршруты', 'Route', 7),
  ('Туроператоры', 'Plane', 8),
  ('Экскурсии', 'Camera', 9),
  ('Такси, транспорт', 'Car', 10),
  ('Медицина', 'HeartPulse', 11),
  ('СПА', 'Sparkles', 12),
  ('Музеи, памятники', 'Landmark', 13),
  ('Событийный туризм', 'PartyPopper', 14),
  ('Сувениры, Магазины', 'ShoppingBag', 15)
ON CONFLICT (name) DO NOTHING;
