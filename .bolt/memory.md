# Project memory

## Product intent & audience

- Russian-language business application with role-based access.
- At least two user roles: «Контрагент» (counterparty) and «Администратор» (admin).
- Core flows: role selection, counterparty cabinet, admin panel, QR-code scanning, and service evaluation/rating.

## Brand personality & voice

- UI copy is in Russian; professional business register.
- Preferred legal/commercial term for external party is «Контрагент» (not «Подрядчик»).

## Visual design & UX direction

- Screens identified: role selection, контрагент cabinet, admin panel, QR scan modal/view, service evaluation error messaging.
- Cabinet navigation: sections switch only via side menu (hamburger icon). Horizontal tab rows removed from both admin and контрагент cabinets.
- Build and type-check must pass after changes (verified via rebuild).

## Decisions, constraints & rationale

- Terminology standardised: «Подрядчик» → «Контрагент» across entire app. Rationale: aligns with broader legal/commercial framing preferred by product.
- Removed in-cabinet horizontal tab bars; side menu is the sole navigation method. Rationale: user requested single navigation path via menu only.
- Framework: Vite + React (JSX), Tailwind CSS, Lucide React icons, `@/` path alias to `src/`. Global design/tech constraints live in `.bolt/prompt`.

## Open questions & assumptions

- Full list of roles and their permissions not yet confirmed.
- Whether other terms (e.g. «Заказчик», «Услуга») also need standardisation.
- Exact scope of admin panel sections beyond «Контрагенты» unknown.