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
- Deployment discussion: user asked about moving to a dedicated Linux server with MySQL. Recommendation given: (1) simplest path — static build on Linux (Nginx, domain, HTTPS) keeping Supabase backend; (2) full MySQL migration requires replacing schema, Auth (own auth), RLS (server-side checks), Edge Functions (Node.js/PHP API), Storage (local/MinIO/S3), and rewriting PG arrays as JSON or separate tables; user password hashes cannot be migrated directly — password reset likely needed. Recommended phased order: host site first, then build MySQL API, migrate data, rewrite auth/permissions, test, switch.
- Framework: Vite + React (JSX), Tailwind CSS, Lucide React icons, `@/` path alias to `src/`. Global design/tech constraints live in `.bolt/prompt`.
- Build and type-check must pass after changes.

## Open questions & assumptions

- Deployment decision pending: user has not yet chosen between «Linux + Supabase» and full «Linux + MySQL» migration.
- Full role/permission matrix not yet confirmed.
- Whether other terms (e.g. «Заказчик», «Услуга») need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты» unknown.
- Whether language preference persists across sessions or is session-only.
- Whether app is native Android or web-wrapped (summary says Android; stack is Vite+React web).
- Whether contractor service list should support filtering/sorting or pagination for many services.