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
- Screens: role selection, контрагент cabinet, admin panel, QR scan modal, service evaluation with error messaging.

## Decisions, constraints & rationale

- Language switcher redesigned as flag-only dropdown: user explicitly requested flags instead of letters and dropdown format. Three languages supported.
- Terminology: «Подрядчик» → «Контрагент» app-wide (legal/commercial framing).
- Side menu is sole cabinet navigation (no tab bars).
- Framework: Vite + React (JSX), Tailwind CSS, Lucide React icons, `@/` path alias to `src/`. Global design/tech constraints live in `.bolt/prompt`.
- Build and type-check must pass after changes.

## Open questions & assumptions

- Full role/permission matrix not yet confirmed.
- Whether other terms (e.g. «Заказчик», «Услуга») need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты» unknown.
- Whether language preference persists across sessions or is session-only.
- Whether app is native Android or web-wrapped (summary says Android; stack is Vite+React web).