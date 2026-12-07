# Project memory

## Product intent & audience

- Business app for discovering nearby outdoor services; three role-based interfaces: User, Контрагент (contractor/service provider), and Administrator.
- Core flows: role selection, контрагент cabinet, admin panel, QR-code scanning (rating), location-based search with radius, service management, tiered subscription plans, category statistics.
- Supported UI languages: Russian (primary), English, Chinese (ZH).

## Brand personality & voice

- Default UI language is Russian; professional business register.
- Preferred legal/commercial term for external party is «Контрагент» (not «Подрядчик»).

## Visual design & UX direction

- Language selector: compact header dropdown showing only current flag; flags for Russia, UK, China (no RU/EN/ZH codes).
- Cabinet navigation: sections switch only via side menu (hamburger); no horizontal tab rows in cabinets.
- Horizontal category ribbon: arrows auto-disable at scroll edges; drag-to-scroll on touch, swipe on mobile; drag does not select a category.
- QR scan modal: live camera preview with «Включить камеру» button, auto-recognition triggers validation, manual code entry kept as fallback. Camera requires HTTPS.
- Geolocation status shown in header («Ваша локация учтена», «Определяем локацию…», denied warning with re-request button). If permission denied, services shown without radius filter (avoid empty app).
- Expired-tariff state in cabinet: warning «Срок действия тарифа истёк» and blocked add-service action.
- Tariff editor: «Разрешённые категории» checkbox list (empty = all allowed); contractor service form shows only allowed categories; allowed list visible in contractor's tariff card.
- Admin «Категории Услуг» tab includes «Статистика выбора категорий»: per-category open counts with percentages, bar visualization, sorted by popularity.
- Screens: role selection, контрагент cabinet, admin panel, QR scan modal, service evaluation with error messaging, category browse/listing, contractor detail card with services list, service detail card.

## Decisions, constraints & rationale

- Terminology: «Контрагент» app-wide.
- Side menu is sole cabinet navigation.
- QR scanning uses a real camera library (installed via package).
- Geo-radius uses real device coordinates; per-service distance computed from coordinates; map «указать на карте» picking is wired to actual coordinates.
- Expired-tariff blocking is enforced server-side via RLS policy (not bypassable by direct DB queries); expired contractor's services: users see only the single newest service (deterministic tie-break by id when timestamps equal). Demo data caveat: all demo services share one timestamp — sorting must handle ties.
- RLS policy lesson: overly complex policies cause recursion issues — moved "expired contractors" calculation into a separate non-recursive SQL helper function.
- Tariffs↔categories binding: `tariff_categories` table already existed in DB with correct rights — no migration needed. Enforcement also server-side (users don't see services in non-tariff categories).
- Category click statistics stored in `category_clicks` table.
- Backend: Supabase (PostgreSQL, Auth, RLS, SQL functions, Storage, Edge Functions). Arrays used for photos/discount days.
- Deployment guidance given: managed Supabase + static build (Nginx, HTTPS) is simplest; self-hosted Supabase via Docker possible but self-administered; bare PostgreSQL insufficient; MySQL rejected (Supabase runs on PostgreSQL).
- Framework: Vite + React (JSX), Tailwind, Lucide icons, `@/` alias. Global constraints live in `.bolt/prompt`.
- Build and type-check must pass after changes.

## Open questions & assumptions

- Deployment decision pending (managed vs self-hosted Supabase vs bare PostgreSQL).
- Full role/permission matrix not yet confirmed.
- Whether terms like «Заказчик», «Услуга» need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты».
- Whether language preference persists across sessions.
- Whether app is native Android or web-wrapped (summary says Android; stack is Vite+React web).
- Contractor service list: filtering/sorting/pagination for many services undecided.
- Remaining unimplemented features require external services: push notifications, Yandex auth, self-hosted image storage.
- Local camera/QR testing requires HTTPS; verify camera UX on real devices.