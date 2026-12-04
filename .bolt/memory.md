# Project memory

## Product intent & audience

- Multilingual business app for discovering nearby outdoor services; three role-based interfaces: User, Контрагент (contractor/service provider), and Administrator.
- Core flows: role selection, контрагент cabinet, admin panel, QR-code scanning, service evaluation/rating, location-based search, service management, tiered subscription plans.
- Supported UI languages: Russian (primary), English, Chinese (ZH).

## Brand personality & voice

- Default UI language is Russian; professional business register.
- Preferred legal/commercial term for external party is «Контрагент» (not «Подрядчик»).

## Visual design & UX direction

- Language selector: compact dropdown in header showing only the current flag; on click reveals flag options for Russia, UK, China. No letter codes (RU/EN/ZH).
- Cabinet navigation: sections switch only via side menu (hamburger). No horizontal tab rows in cabinets.
- Horizontal category ribbon: side arrows auto-disable at scroll edges; drag-to-scroll on touch, swipe on mobile, mouse scroll + arrows on desktop; drag does not accidentally select a category.
- Screens: role selection, контрагент cabinet, admin panel, QR scan modal, service evaluation with error messaging, category browse/listing, contractor detail card with services list, service detail card (image, description, price, contacts).
- Contractor card includes «Услуги контрагента» section: each service as a row (name, category, rating) opening the existing service detail card.

## Decisions, constraints & rationale

- Terminology: «Подрядчик» → «Контрагент» app-wide (legal/commercial framing).
- Side menu is sole cabinet navigation (no tab bars).
- Category scroll UX: arrows + drag + swipe with edge-disable and click/drag discrimination.
- Contractor service rows reuse the existing service detail component (rating, price, contacts).
- Backend stack: Supabase (PostgreSQL, Supabase Auth, RLS, Edge Functions, SQL functions for roles/tariffs, Storage for images/QR codes). PostgreSQL-specific features in use: arrays (photos, discount days).
- Deployment discussion — options explained to user: (1) bare PostgreSQL on Linux is insufficient alone, since the app depends on Supabase services (Auth, REST API, RLS, Storage, Edge Functions, Realtime); (2) self-hosted Supabase via Docker on Linux preserves current architecture (client, schema, RLS, role functions) but requires self-administration (data migration, keys, HTTPS, mail, backups, updates, security); (3) managed Supabase + static build on Linux (Nginx, domain, HTTPS) is the simplest path. MySQL migration ruled out as harder and unnecessary since Supabase already runs on PostgreSQL. Official self-hosting guide shared (supabase.com/docs/guides/self-hosting/docker).
- Framework: Vite + React (JSX), Tailwind CSS, Lucide React icons, `@/` path alias to `src/`. Global design/tech constraints live in `.bolt/prompt`.
- Build and type-check must pass after changes.

## Open questions & assumptions

- Deployment decision pending: user weighing managed Supabase, self-hosted Supabase on Linux, or bare PostgreSQL; leaning toward keeping PostgreSQL-based stack (MySQL rejected).
- Full role/permission matrix not yet confirmed.
- Whether other terms (e.g. «Заказчик», «Услуга») need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты» unknown.
- Whether language preference persists across sessions or is session-only.
- Whether app is native Android or web-wrapped (summary says Android; stack is Vite+React web).
- Whether contractor service list should support filtering/sorting or pagination for many services.