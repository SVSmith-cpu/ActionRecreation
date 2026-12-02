# Project memory

## Product intent & audience

- Multilingual business app for discovering nearby outdoor services; three role-based interfaces: User, Контрагент (contractor/service provider), and Administrator.
- Core flows: role selection, контрагент cabinet, admin panel, QR-code scanning, service evaluation/rating, location-based search, service management, tiered subscription plans.
- Supported UI languages: Russian (primary), English, Chinese (ZH).

## Brand personality & voice

- Default UI language is Russian; professional business register.
- Preferred legal/commercial term for external party is «Контрагент» (not «Подрядчик»).

## Visual design & UX direction

- Language selector: compact dropdown in header showing only the current flag; on click reveals flag options for Russia, UK, China. No letter codes (RU/EN/ZH removed).
- Cabinet navigation: sections switch only via side menu (hamburger). No horizontal tab rows in cabinets.
- Horizontal category ribbon: side arrows (left/right) that auto-disable at scroll edges; drag-to-scroll with finger hold on touch devices; swipe still works on mobile; desktop supports mouse scroll and arrow buttons. Touch movement is guarded so dragging does not accidentally select a category.
- Screens: role selection, контрагент cabinet, admin panel, QR scan modal, service evaluation with error messaging, category browse/listing, contractor detail card with services list, service detail card (image, description, price, contacts).
- Contractor card includes a «Услуги контрагента» section: each service shown as a row with name, category, and rating; clicking a row opens the existing service detail card.

## Decisions, constraints & rationale

- Language switcher redesigned as flag-only dropdown: user explicitly requested flags instead of letters and dropdown format. Three languages supported.
- Terminology: «Подрядчик» → «Контрагент» app-wide (legal/commercial framing).
- Side menu is sole cabinet navigation (no tab bars).
- Category scroll UX: user reported categories hidden off-screen with no way to scroll; implemented arrows + drag + swipe with edge-disable and click/drag discrimination to prevent accidental selection.
- Contractor card now lists the contractor's services; each service row opens the existing detailed service card rather than creating a new view. Reuses the service detail component already wired to rating, price, and contacts.
- Framework: Vite + React (JSX), Tailwind CSS, Lucide React icons, `@/` path alias to `src/`. Global design/tech constraints live in `.bolt/prompt`.
- Build and type-check must pass after changes.

## Open questions & assumptions

- Full role/permission matrix not yet confirmed.
- Whether other terms (e.g. «Заказчик», «Услуга») need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты» unknown.
- Whether language preference persists across sessions or is session-only.
- Whether app is native Android or web-wrapped (summary says Android; stack is Vite+React web).
- Whether contractor service list should support filtering/sorting or pagination for contractors with many services.