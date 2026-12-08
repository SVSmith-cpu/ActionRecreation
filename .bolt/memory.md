# Project memory

## Product intent & audience

- Business app for discovering nearby outdoor services; three role-based interfaces: User, Контрагент (contractor/service provider), and Administrator.
- Core flows: контрагент cabinet, admin panel, QR-code scanning (rating), location-based search with radius, service management, tiered subscription plans, category statistics.
- Architecture: three apps — UserApp, ContractorApp, AdminApp (`src/apps/`) — dispatched by a root App (`src/App.tsx`).
- Supported UI languages: Russian (primary), English, Chinese (ZH).

## Brand personality & voice

- Default UI language is Russian; professional business register.
- Preferred legal/commercial term for external party is «Контрагент» (not «Подрядчик»).

## Visual design & UX direction

- **No role-selection screen (RolePicker removed as unused).** Root App is an invisible dispatcher: admin login → admin panel, contractor login → cabinet, everyone else (incl. logged-out) → User interface. Role determined automatically from auth state, never by manual choice.
- Language selector: compact header dropdown showing only current flag; flags for Russia, UK, China (no RU/EN/ZH codes).
- Cabinet navigation: sections switch only via side menu (hamburger); no horizontal tab rows in cabinets.
- Horizontal category ribbon: arrows auto-disable at scroll edges; drag-to-scroll on touch, swipe on mobile; drag does not select a category.
- QR scan modal: live camera preview with «Включить камеру» button, auto-recognition triggers validation, manual code entry kept as fallback. Camera requires HTTPS.
- Geolocation status shown in header; if permission denied, services shown without radius filter (avoid empty app).
- Expired-tariff state in cabinet: warning «Срок действия тарифа истёк» and blocked add-service action.
- Tariff editor: «Разрешённые категории» checkbox list (empty = all allowed); contractor service form shows only allowed categories.
- Admin «Категории Услуг» tab includes «Статистика выбора категорий»: per-category counts with percentages, bar visualization, sorted by popularity.
- Tariff purchase modal: yearly tariffs show «Итого за год» (monthly × 12) including in the «Приобрести» button; monthly tariffs get a month-count picker (default 1) with live-recalculated total in the button. Active discount renders struck-through original price, percent, and discounted total; payment modal (СБП) shows breakdown («цена × месяцев − скидка»), total, and payment phone.
- Admin tariff editor: «Скидка» section (percent + date window «с»/«по») plus a live calculation block (monthly with discount, yearly with/without discount, savings); warning shown if discount dates are not currently in effect.

## Decisions, constraints & rationale

- Terminology: «Контрагент» app-wide.
- RolePicker removed as unused; root App retained as role dispatcher based on auth state — explicitly documented in `docs/REBUILD_FROM_ZERO.md` to avoid the misleading phrase «с выбором роли».
- Side menu is sole cabinet navigation.
- QR scanning uses a real camera library; geo-radius uses real device coordinates; map picking wired to actual coordinates.
- Expired-tariff blocking enforced server-side via RLS (non-recursive SQL helper function avoids policy recursion). Expired contractor's services: users see only the single newest service (tie-break by id; demo data shares one timestamp).
- Tariffs↔categories binding via existing `tariff_categories` table; enforcement also server-side. Category click statistics in `category_clicks` table.
- Discount data: percent and date window stored on tariff; admin discount settings recalculate live; annual total = monthly × 12 for yearly tariffs; monthly tariffs priced per selected month count (default 1).
- Backend: Supabase (PostgreSQL, Auth, RLS, SQL functions, Storage, Edge Functions); arrays for photos/discount days.
- Deployment guidance: managed Supabase + static build (Nginx, HTTPS) simplest; self-hosted via Docker possible; MySQL rejected.
- Framework: Vite + React (JSX), Tailwind, Lucide icons, `@/` alias. Global constraints live in `.bolt/prompt`. Build and type-check must pass after changes.

## Open questions & assumptions

- Deployment decision pending (managed vs self-hosted Supabase).
- Full role/permission matrix not yet confirmed; admin panel scope beyond «Контрагенты» undecided.
- Whether terms like «Заказчик», «Услуга» need standardisation.
- Whether language preference persists across sessions.
- Native Android vs web-wrapped unclear (stack is Vite+React web).
- Contractor service list: filtering/sorting/pagination for many services undecided.
- Remaining features need external services: push notifications, Yandex auth, self-hosted image storage.
- Local camera/QR testing requires HTTPS; verify camera UX on real devices.