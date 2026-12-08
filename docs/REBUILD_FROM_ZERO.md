# «Активный Отдых» — скрипт создания приложения с нуля

Подробная инструкция по восстановлению проекта в точности в текущем виде:
маркетплейс уличных услуг с ролями **Пользователь / Контрагент / Администратор**,
бэкендом на Supabase (PostgreSQL + Auth + RLS + Storage + Edge Functions),
фронтендом на Vite + React 18 + TypeScript (strict) + Tailwind CSS + Lucide.

Документ состоит из двух частей:
- Часть I — порядок действий (что и в каком порядке делать).
- Часть II — детальное содержание каждого шага (структура, код, данные, проверки).

---

## Часть I. Порядок действий

| Шаг | Что делаем | Инструмент |
|-----|-----------|------------|
| 1 | Создать проект Vite + React + TS, поставить зависимости, настроить Tailwind и алиас `@/` | терминал |
| 2 | Создать схему БД: 4 миграции (ядро, расширение, профили/хелперы, видимость услуг) | `mcp__supabase__apply_migration` |
| 3 | Наполнить базу демо-данными (тарифы, контрагенты, услуги, настройки, тексты) | `execute_sql` |
| 4 | Написать библиотечный слой: типы, Supabase-клиент, i18n, сессия, язык, расчёт тарифов | файлы `src/lib/` |
| 5 | Написать общие компоненты (модалка, звёзды, меню, переключатель языка, инструкции, карточки услуг, QR-сканер) | файлы `src/components/` |
| 6 | Написать три приложения: UserApp, ContractorApp, AdminApp + корневой App-диспетчер (без экрана выбора роли; роль определяется автоматически по входу в систему) | файлы `src/apps/`, `src/App.tsx` |
| 7 | Развернуть Edge Functions: управление учётными записями и генерация изображений услуг | `deploy_edge_functions` |
| 8 | Прогнать проверки `npm run lint && npm run typecheck && npm run build` | терминал |

Ключевые решения, без которых восстановление «не соберётся»:
- **Терминология**: внешняя сторона везде называется «Контрагент».
- **Навигация кабинета**: только боковое меню (гамбургер), без горизонтальных вкладок.
- **Интерфейсы**: русский язык основной; переключатель RU / EN / ZH — флаги без кодов.
- **Аутентификация**: Supabase email/password, подтверждение e-mail выключено;
  роли (`user`, `contractor`, `admin`, `super_admin`) хранятся в таблице `profiles`.
- **Серверная блокировка**: истечение тарифа и привязка тариф→категории проверяются
  в RLS-политике через SECURITY DEFINER-функции (иначе — бесконечная рекурсия политики).

---

## Часть II. Детальные шаги

### Шаг 1. Каркас проекта

```bash
npm create vite@latest active-rest -- --template react-ts
cd active-rest
npm install
npm install @supabase-js@2 jsqr lucide-react
# точные версии текущего проекта:
#   @supabase/supabase-js ^2.57.4, jsqr ^1.4.0, lucide-react ^0.446.0,
#   react ^18.3.1, react-dom ^18.3.1, vite ^7.3.7, typescript ^5.5.3,
#   tailwindcss ^3.4.1
npm install -D tailwindcss@3.4.1 postcss autoprefixer
npx tailwindcss init -p
```

`tailwind.config.js` — сканировать `./index.html` и `./src/**/*.{ts,tsx}`.

`vite.config.ts` — алиас и переменные окружения:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
```

`.env` (значения даёт окружение Bolt, вручную не настраиваются):
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`.

Скрипты `package.json`:

```json
{
  "build": "vite build",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit -p tsconfig.app.json"
}
```

Структура исходников, которая получится в итоге:

```
src/
  apps/          UserApp.tsx  ContractorApp.tsx  AdminApp.tsx
  components/    Modal, Stars, SideMenu, LangSwitcher, InstructionModal,
                 ServiceCard, ServiceDetailModal, AddServiceModal, AuthModal,
                 QrScannerModal, ConnectionError, categoryIcons
  lib/           supabase.ts, types.ts, i18n.ts, langContext.tsx, session.tsx,
                 imageUrl.ts, tariff.ts
  App.tsx  main.tsx  index.css  vite-env.d.ts
supabase/
  migrations/    *.sql (миграции из шага 2)
  functions/     manage-user-account/, service-image/
  config.toml
```

---

### Шаг 2. Схема базы данных

Все миграции применяются **только** через `mcp__supabase__apply_migration`
(файлы в `supabase/migrations/` — копия того, что применено; сами по себе они
ничего не выполняют). Каждый файл начинается с markdown-комментария-описания.
Миграции идут строго в следующем порядке.

#### 2.1. Миграция «ядро маркетплейса»
`20261112070455_create_marketplace_schema.sql`

Таблицы:
- `app_settings` — singleton (`id int PRIMARY KEY DEFAULT 1 CHECK (id = 1)`):
  `radius_options int[] DEFAULT '{5,10,15,25,50}'`, `default_radius_km int DEFAULT 10`.
- `categories` — `name text UNIQUE`, `icon text` (имя иконки Lucide), `sort_order int`.
- `contractors` — `company_name, company_address, service_address, inn, phone, email,
  is_blocked boolean DEFAULT false`.
- `tariffs` — `price_per_month numeric(10,2)`, `yearly_prepay bool`, `unlimited bool`,
  `max_services int DEFAULT 1`, `valid_from/valid_to date`,
  `status text CHECK (status IN ('active','upcoming','archived'))`,
  `discount_percent int DEFAULT 0`, `discount_from/discount_to date` (окно действия скидки).
- `contractor_tariffs` — подписка: `contractor_id → contractors (CASCADE)`,
  `tariff_id → tariffs`, `payment_date date`, `paid_amount numeric(10,2)`, `paid_until date`.
- `services` — карточка услуги: `contractor_id → contractors (CASCADE)`,
  `category_id → categories`, `short_name, full_name, description, image_url`,
  `price numeric(10,2)`, `unit text DEFAULT 'услуга'`, `time_range`, `contact_phone`,
  скидка услуги: `discount_percent int`, `discount_days text[]`, `discount_hours`,
  `discount_label`, рейтинг: `rating_sum int`, `rating_count int`.
- `service_ratings` — `service_id → services (CASCADE)`, `user_key text`,
  `value int CHECK (value BETWEEN 1 AND 5)`, `UNIQUE (service_id, user_key)`
  (одна оценка на пользователя на услугу; `user_key` — UUID из localStorage устройства).

RLS включается на всех таблицах. Прототип — общий демо-доступ: политики
`FOR SELECT/INSERT/UPDATE/DELETE TO anon, authenticated` с предикатами `USING (true)`
(осознанно публичные данные; отдельные политики — отдельные `CREATE POLICY`,
не `FOR ALL`). Grants: SELECT всем таблицам; INSERT/UPDATE services;
INSERT/SELECT contractor_tariffs; INSERT service_ratings; CRUD contractors;
SELECT+UPDATE app_settings.

#### 2.2. Миграция «управление категориями»
`20261114024911_allow_admin_manage_categories.sql.sql`

Добавляет INSERT/UPDATE/DELETE grants и политики на `categories`
(схема не меняется) — чтобы админ-панель могла создавать, переименовывать,
сортировать и удалять категории.

#### 2.3. Миграция «профили и хелперы»
`20261202121140_profiles_and_helpers.sql`

- Таблица `profiles`: `id uuid PRIMARY KEY REFERENCES auth.users (CASCADE)`,
  `email/phone text`, `role text CHECK IN ('user','contractor','admin','super_admin')
  DEFAULT 'user'`, `submissions_count int DEFAULT 0`.
  RLS включён; grants SELECT/INSERT/UPDATE — только `authenticated`.
- Политики профилей: чтение своей строки **или** админом
  (`USING (auth.uid() = id OR public.is_admin())`), вставка/обновление только своей.
- SECURITY DEFINER-хелперы (все с `SET search_path = public`):
  - `current_role_of()`, `is_super_admin()`, `is_admin()` — чтение своей роли
    от имени владельца функции (иначе политика не сможет читать profiles).
  - `set_user_role(target uuid, new_role text)` — менять роль может только
    суперадмин; `REVOKE ... FROM PUBLIC, anon`, `GRANT ... TO authenticated`.

#### 2.4. Миграция «расширение: тексты, статистика, услуги, хранилище»
`20261202121221_texts_stats_service_ext.sql`

- `app_texts` (`key text PRIMARY KEY`, `title`, `content`, `updated_at`):
  инструкции и политика конфиденциальности; UPDATE — только `is_super_admin()`.
  Сид шести текстов: `menu_user`, `add_service_user`, `services_contractor`,
  `profile_contractor`, `tariff_contractor`, `privacy`.
- `category_clicks` (`category_id → categories CASCADE`, `user_id DEFAULT auth.uid()`):
  статистика выбора категорий. INSERT — всем; SELECT — только `is_admin()`.
- `tariff_categories` (PK `(tariff_id, category_id)`, оба FK с CASCADE):
  привязка «тариф → разрешённые категории». SELECT — всем;
  INSERT/DELETE — только `is_admin()`.
- Расширение `services`: `contractor_id` становится nullable (услуга может
  быть предложена без контрагента), добавляются `status text CHECK IN
  ('pending','published','blocked') DEFAULT 'published'`, `submitted_by → profiles`,
  `address_text`, `lat/lon double precision`, `photos text[]`, `call_count int`,
  `is_blocked boolean`.
- Расширение `contractors`: `qr_url text`, `user_id → profiles`.
- Расширение `app_settings`: `payment_phone text` (телефон для оплат через СБП).
- Storage: три публичных бакета `category-icons`, `service-photos`, `qr-codes`
  с политиками чтения для всех и записи/изменения/удаления для authenticated.
- Сид 15 категорий (иконки Lucide): Прокат инвентаря/Backpack, Квадроциклы/Bike,
  Гидроциклы/Waves, Проживание/Home, Парикмахерские/Scissors, Еда/UtensilsCrossed,
  Сухопутные маршруты/Route, Туроператоры/Plane, Экскурсии/Camera,
  Такси, транспорт/Car, Медицина/HeartPulse, СПА/Sparkles,
  Музеи, памятники/Landmark, Событийный туризм/PartyPopper, Сувениры, Магазины/ShoppingBag.

#### 2.5. Миграция «дефолтный тариф при назначении контрагентом»
`20261202140726_default_tariff_on_contractor_role.sql`

Переписывает `set_user_role`: при смене роли на `contractor` функция
1) создаёт строку в `contractors`, связанную по `user_id` (поля предприятия
пустые, e-mail из профиля), если её ещё нет;
2) оформляет бесплатный тариф «Бессрочный» (`contractor_tariffs` с
`paid_amount = 0`, `paid_until = NULL`) — только если у контрагента вообще
нет истории подписок. Права не меняются: только суперадмин.

#### 2.6. Миграция «восстановление связей контрагентов»
`20261202140943_backfill_contractor_accounts.sql`

Однократный `DO $$ ... $$`-блок: каждому профилю с ролью `contractor`
без привязки подбирает существующего контрагента по совпадению e-mail
или создаёт нового, и добавляет дефолтный бесплатный тариф при отсутствии
истории. Идемпотентно, ничего не удаляет.

#### 2.7. Миграции «серверная блокировка при истечении тарифа»
`20261207113438_block_services_on_tariff_expiry.sql.sql` →
`20261207113504_fix_services_read_policy_no_recursion.sql.sql` →
`20261207113829_first_service_deterministic_tiebreak.sql.sql`

Финальное состояние (важен именно итог третьей миграции):

Правило видимости услуги для обычных пользователей (политика
`services public read` = `USING (svc_visible_public(id))`):
- услуга не заблокирована лично (`is_blocked = false`) и `status = 'published'`;
- контрагент не заблокирован;
- **истечение тарифа**: у контрагента последняя строка `contractor_tariffs`
  (по `payment_date DESC`) имеет `paid_until` в прошлом → для пользователей
  остаётся видимой **только одна**, самая новая опубликованная услуга контрагента;
- **привязка тариф→категории**: если к текущему тарифу контрагента есть строки
  в `tariff_categories`, услуга видна только в разрешённых категориях;
  пустой список = разрешены все.

SECURITY DEFINER-функции (все с `SET search_path = public`; EXECUTE выдан
`anon, authenticated`, у `PUBLIC` отозван):
- `contractor_expired(uuid)` — истекла ли последняя подписка;
- `contractor_latest_tariff(uuid)` — тариф последней подписки;
- `tariff_has_categories(uuid)` / `tariff_allows_category(uuid, uuid)`;
- `svc_is_newest_published(uuid, uuid)` — детерминированный тай-брейк:
  «новейшая» услуга определяется парой `ORDER BY created_at DESC, id DESC LIMIT 1`
  (демо-услуги имеют одинаковый `created_at`, сравнение пары строк не работает
  в подзапросе — используются два скалярных подзапроса);
- `svc_visible_public(uuid)` — собирает все проверки вместе; читает `services`
  от имени владельца функции, что устраняет «infinite recursion detected in
  policy for relation services» (политика не может обращаться к собственной таблице).

Проверка политик — через транзакцию: `begin; set local role anon; SELECT ...; rollback;`.
Анонимный доступ подтверждается только запросом с anon-ключом: `execute_sql`
работает от привилегированной роли и RLS не проверяет.

---

### Шаг 3. Демо-данные

Через `execute_sql` (данные не в миграциях):

1. `app_settings`: строка `id = 1`, `radius_options = '{5,10,15,25,50}'`,
   `default_radius_km = 10`, `payment_phone` — телефон для оплат СБП.
2. Тарифы (ориентир, 9 шт.):
   - «Бесплатный» — 0 ₽/мес, 1 услуга;
   - «Бессрочный» — 0 ₽/мес, `unlimited = true` (дефолтный тариф контрагента);
   - «Старт» — 500 ₽/мес, 3 услуги;
   - «Стандарт» — 1500 ₽/мес, 10 услуг, годовой (`yearly_prepay = true`);
   - «Премиум» — 3000 ₽/мес, 30 услуг, годовой, со скидкой
     (`discount_percent = 15`, окно дат `discount_from/discount_to`);
   - ещё несколько месячных/годовых для витрины; `status = 'active'`.
3. Контрагенты: например «Горы и Тропы», «АкваМарин», «Дикий Лагерь»
   (`contractor_tariffs` с разными `paid_until` — в т.ч. далёким 2027 годом
   и близким, чтобы видеть поведение при истечении).
4. Услуги по категориям с заполненными полями (координаты вокруг одного
   города, чтобы радиусный поиск работал; часть услуг со скидками).
5. Пара записей в `category_clicks` для статистики.

Демо-услуги можно вставлять с одним `created_at` — тай-брейк из шага 2.7
уже делает поведение детерминированным.

---

### Шаг 4. Библиотечный слой `src/lib/`

**`supabase.ts`** — singleton-клиент `createClient(env-URL, env-ANON_KEY)`.
URL/ключ берутся только из переменных окружения, ключ сервиса — никогда в браузер.

**`types.ts`** — интерфейсы, зеркалящие схему: `AppSettings`, `Category`,
`Contractor`, `Tariff` (включая `discount_percent/discount_from/discount_to`),
`TariffCategory`, `CategoryClickStat`, `ContractorTariff` (с `tariffs?: Tariff`),
`Service` (с `contractors?`, `categories?`), `ServiceRating`, `Profile`, `AppText`.
Плюс утилиты: `getUserKey()` — постоянный UUID устройства в `localStorage`
(идентификатор анонимного оценщика), `ratingValue(s)` — средний рейтинг.

**`session.tsx`** — контекст сессии: `profile`, `signOut`, `manageAccount`
(смена e-mail/пароля через Edge Function, см. шаг 7), `refreshProfile`.
Профиль подгружается из `profiles` по `auth.uid()`;
`onAuthStateChange` обёрнут в `(async () => { ... })()` (иначе дедлок).

**`langContext.tsx`** — контекст языка: `lang: 'ru' | 'en' | 'zh'`.

**`i18n.ts`** — словарь на три языка + функция `t(key, lang, params?)`.
Никаких «мёртвых» ключей: каждый ключ сверен с реальными вызовами `t(...)`
(при чистке словаря один раз был удалён используемый `contractorTitle` —
вернули; сверяйте каждый ключ с вызовами).

**`imageUrl.ts`** — нормализация картинок: полный URL отдаётся как есть,
относительный путь превращается в публичный URL Storage-бакета
`service-photos`.

**`tariff.ts`** — единый калькулятор стоимости тарифа (используется
и кабинетом контрагента, и админкой):

```ts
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
```

Логика: годовой тариф всегда оплачивается сразу за 12 месяцев; месячный —
за выбранное число месяцев (минимум 1, по умолчанию 1). Скидка применяется
только если текущая дата попадает в окно `discount_from`–`discount_to`
(одна из границ может быть открытой).

---

### Шаг 5. Общие компоненты `src/components/`

- **`Modal`** — универсальное модальное окно (overlay, закрытие по клику вне/крестику).
- **`Stars`** — звёзды рейтинга по среднему значению.
- **`SideMenu`** — боковое меню-гамбургер; **единственный** способ переключать
  разделы кабинетов. Пункты: главная, профиль, услуги, тариф, разделы админки
  (контрагенты, тарифы, категории, проверка услуг, пользователи), авторизация,
  смена языка, выход. Возвращает действие `MenuAction`.
- **`LangSwitcher`** — компактный выпадающий список в шапке: виден только
  текущий флаг (🇷🇺 / 🇬🇧 / 🇨🇳), без текстовых кодов RU/EN/ZH.
- **`InstructionModal`** — показ инструкций из `app_texts` по ключу
  (кнопка с иконкой `Info` в каждом разделе).
- **`ServiceCard`** — карточка услуги в каталоге: изображение, название,
  категория, рейтинг, цена, значок скидки.
- **`ServiceDetailModal`** — детали услуги: фото-галерея, адрес с картой-ссылкой
  (OpenStreetMap), телефон, расписание, скидка, рейтинг со звёздами (одна оценка
  на устройство через `getUserKey()`), кнопка «Позвонить» (увеличивает `call_count`).
- **`AddServiceModal`** — подача услуги пользователем: обязательные поля
  (название, телефон, адрес), «указать на карте» (выбор координат на карте),
  до 3 фото, статус `pending` — модерация админом.
- **`AuthModal`** — вход/регистрация email+password.
- **`QrScannerModal`** — настоящий сканер QR: `getUserMedia({ video: { facingMode:
  'environment' } })`, покадровое распознавание `jsqr` через canvas +
  `requestAnimationFrame`, оверлей-рамка, оверлей ошибки камеры (камера — только
  HTTPS), ручной ввод кода как запасной вариант. Пропсы: `{ open, onResult, onClose }`.
- **`ConnectionError`** — экран «нет связи с базой».
- **`categoryIcons.tsx`** — карта `имя → Lucide-иконка` для категорий.

---

### Шаг 6. Три приложения

**`src/App.tsx`** — корневой компонент-диспетчер. Экрана выбора роли НЕТ
(отдельный RolePicker удалён как неиспользуемый): активный интерфейс
определяется автоматически по роли вошедшего пользователя — администратор
попадает в админ-панель, контрагент в свой кабинет, все остальные
(включая неавторизованных) — в интерфейс Пользователя.

**`UserApp`** (пользователь без авторизации):
- горизонтальная лента категорий: стрелки автоматически отключаются на краях
  прокрутки, drag-to-scroll на десктопе и свайп на мобильном; перетаскивание
  не выбирает категорию; клик по категории пишет запись в `category_clicks`;
- выбор радиуса поиска (из `app_settings.radius_options`);
- геолокация: статусы в шапке — «Ваша локация учтена» / «Определяем локацию…» /
  «Локация недоступна»; при отказе в доступе показывается кнопка
  «Включить определение локации — без неё радиус не работает», а услуги
  отображаются **без** радиусного фильтра (приложение не выглядит пустым);
  расчёт расстояния — формула Haversine (R = 6371 км) по координатам услуги
  (`lat`/`lon`), минимум по услугам контрагента;
- карточки услуг → `ServiceDetailModal`; QR-кнопка → `QrScannerModal`
  (найденный код ведёт на услугу и открывает оценку).

**`ContractorApp`** (кабинет контрагента; навигация — только SideMenu):
- вкладка «Профиль»: карточка действующего тарифа (название, цена, срок
  действия «осталось N дней» или «истёк», лимит услуг), загрузка своего QR-кода
  (Storage-бакет `qr-codes`), реквизиты предприятия;
- вкладка «Услуги»: список своих услуг, добавление/редактирование в модалке
  (название, описание, цена + единица, расписание, категория — отфильтрованная
  по разрешённым категориям тарифа, изображение по ссылке или с диска, скидка);
  при истёкшем тарифе кнопка добавления заблокирована и видны предупреждения
  «Срок действия тарифа истёк…» (серверная блокировка из шага 2.7 оставит
  пользователям только одну самую новую услугу);
- вкладка «Тариф»: текущий тариф + список доступных; клик открывает модалку
  тарифа:
  - описание, «Цена/Услуг/Срок/Скидка»;
  - **годовой тариф**: блок «Итого за год» = `price_per_month × 12` минус
    действующая скидка (зачёркнутая цена и процент при наличии);
  - **месячный тариф**: поле «Месяцев к оплате» (по умолчанию 1) и строка
    «К оплате (N мес.)» с живым пересчётом;
  - кнопка **«Приобрести · {итог} ₽»** — итоговая сумма видна прямо в кнопке;
- оплата через СБП: отдельная модалка с телефоном из `app_settings.payment_phone`,
  разбивкой «цена × месяцев − скидка», итогом и напоминанием обратиться
  к администратору для активации.

**`AdminApp`** (админ-панель; навигация — только SideMenu):
- «Основные»: радиусы поиска (добавление/удаление), телефон для оплат СБП
  (только суперадмин), инструкции и политика конфиденциальности (редактирование
  — суперадмин);
- «Контрагенты»: список, блокировка/разблокировка, регистрация оплат тарифов
  (модалка: тариф, число месяцев — для годового всегда 12, сумма);
- «Тарифы»: список тарифов с их категориями; модалка тарифа:
  - название, описание, цена ₽/мес, лимит услуг, галочки «Бессрочный»
    и «Оплата за год», статус (действующий/будущий/архивный);
  - чекбоксы «Разрешённые категории услуг» (пусто = все);
  - раздел **«Скидка»**: процент и окно действия («с»/«по», тип date);
  - блок **«Расчёт на лету»**: обновляется при любом изменении цены/процента/
    галочки «Оплата за год» — месяц с учётом скидки, год без скидки,
    год со скидкой, выгода; предупреждение, если окно дат скидки сейчас
    не действует. Сохранение тарифа также перезаписывает `tariff_categories`
    (delete + re-insert);
- «Категории»: CRUD категорий с выбором иконки + «Статистика выбора категорий»
  (счётчики и проценты по `category_clicks`, полоски, сортировка по популярности);
- «Проверка услуг»: услуги со статусом `pending` — привязать к контрагенту
  (`published`) или отклонить (`blocked`);
- «Все услуги»: общий список с сортировкой по категории/рейтингу/числу звонков;
- «Пользователи»: роли меняются только суперадмином (`set_user_role`),
  редактирование e-mail/пароля — через Edge Function `manage-user-account`;
  при назначении контрагентом автоматически создаётся кабинет и подключается
  бесплатный тариф «Бессрочный» (см. миграцию 2.5).

Общий принцип сохранения данных: draft-состояние в локальном стейте,
запись в Supabase по кнопке, ошибки не показываются пользователю «как есть» —
только нейтральные сообщения.

---

### Шаг 7. Edge Functions

Размещение: `supabase/functions/<slug>/index.ts`; таблица `[functions.<slug>]`
в `supabase/config.toml` (`verify_jwt = true` для обеих). Развертывание —
только через `mcp__supabase__deploy_edge_functions`. CORS-заголовки —
на каждом ответе, включая ошибки и preflight.

**`manage-user-account`** — смена e-mail/пароля от имени админов:
проверяет роль вызывающего по `profiles` (service_role доступ), затем
`auth.admin.updateUserById`. Ключ сервиса читается из env функции,
не попадает в браузер.

**`service-image`** — генерация изображения услуги по текстовому описанию
(внешний API изображений; ключ API — в секретах функции). Публично не
вызывается без авторизации.

---

### Шаг 8. Проверки и публикация

```bash
npm run lint        # 0 ошибок (3 известных warning'а не блокируют:
                    #   subFor в useMemo, react-refresh × 2)
npm run typecheck   # tsc --noEmit, strict
npm run build       # сборка Vite; предупреждение «chunk > 500 kB»
                    # (jsqr + supabase-js) — не ошибка
```

Функциональные проверки (руками в предпросмотре):
- покупка годового тарифа: итог за год в блоке и в кнопке «Приобрести»;
- покупка месячного: изменение числа месяцев пересчитывает итог;
- админка: изменение цены/скидки мгновенно меняет блок «Расчёт на лету»;
- скидка вне окна дат — предупреждение и нулевая скидка в расчётах;
- истечение тарифа: у контрагента блокируется добавление услуг, у пользователей
  остаётся одна самая новая услуга;
- категории тарифа: в форме услуги видны только разрешённые категории;
- QR-сканер и гео-радиус проверять на устройстве по HTTPS.

Публикация изменений — **Publish → Update** в интерфейсе Bolt
(после каждой партии правок).

---

## Приложения

### A. Полный список таблиц

`app_settings`, `categories`, `contractors`, `tariffs`, `contractor_tariffs`,
`services`, `service_ratings`, `profiles`, `app_texts`, `category_clicks`,
`tariff_categories` + бакеты `category-icons`, `service-photos`, `qr-codes`.

### B. Известные нефункциональные предупреждения (не блокируют)

- `react-hooks/exhaustive-deps` на `subFor` в `AdminApp` (useMemo);
- `react-refresh/only-export-components` в `langContext.tsx` и `session.tsx`;
- Vite: chunk больше 500 kB после добавления jsqr.

### C. Отложенные функции (требуют внешних сервисов)

Push-уведомления, вход через Яндекс, хранение изображений на своём сервере,
автоматический перевод контента.
