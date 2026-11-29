# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Administrators of a telecom sales network (Leading Point / SalesPoint enterprise suite). They manage commission engines, hierarchies, brands, territories, users and the mobile sales app used by the field.

For Announcement Management specifically:
- **Central HQ / communications admins** target the whole network (all OpCos, channels, regions).
- **Channel and regional managers** publish to their own authorized scope only (their channel, region, branch, partners and teams).

Recipients are mobile-app users across the sales network: field sales reps, channel members, sales partners, distributors and branch staff, on iOS and Android, across several app versions.

## Product Purpose

An enterprise back-office Portal for running a multi-brand telecom sales operation: commission planning and cycle runs, sales hierarchy (STC/territory/org), brand management, users, e-reload, orders, visit management, KPIs and reporting. Announcement Management adds the ability to compose, target, schedule, deliver and measure messages shown inside the mobile sales app.

Success means the right people see the right message at the right moment without disrupting their sales transactions, and admins can prove it was seen, acted on and acknowledged.

## Operating Context

- Admins work on desktop in a dense, table-heavy Portal with a left sidebar of modules and a top header (theme toggle, notifications, profile).
- Organizational structure is hierarchical: OpCo/Brand → Channel → Sub-channel → Hierarchy type → Region → Branch → Sales partner / Distributor → Channel members → individual users.
- Mobile users run the app during live sales work; interruptions during transactions are costly.

## Capabilities and Constraints

- Stack: React 18 + Vite 6 + Tailwind 4, exported from Figma Make. No backend is connected in this repo; features use a mock data layer with persisted local state, clearly labeled as simulated.
- Navigation is state-driven in `src/app/App.tsx` (no router). Sidebar items live in `src/app/components/sidebar.tsx`.
- Announcement content: **English is the primary language**; Arabic is optional and falls back to English when missing. RTL must be honored for Arabic.
- Approval workflow: **configurable toggle**, off by default; a super-admin can switch it on. When on, announcements go through review before publishing.
- Admins may only see and target users inside their authorized scope.
- The mobile app itself is out of scope; it is only simulated in Portal previews.

## Brand Commitments

- Product name in UI: "Leading Point", "Enterprise Suite". Existing primary blue `#0072CE`, navy text `#000b25`, light-blue table headers `#dbedf8`.

## Evidence on Hand

- No real announcement data, metrics or user lists exist. All sample data is mock and must be labeled as simulated; do not present invented numbers as real performance.

## Product Principles

1. Respect the field: never let an announcement block a sale unless it is genuinely critical.
2. Scope is safety: an admin can never reach users outside their authority, and the UI makes scope visible.
3. Show the impact before the click: recipients, priority and interruption level are visible before anything goes live.
4. Fast for veterans, guided for first-timers: templates and reuse for repeat work, progressive disclosure for depth.
5. Every high-impact action is reversible or confirmed, and always audited.

## Accessibility & Inclusion

Bilingual English/Arabic with correct RTL. Admin-chosen colors must meet readable contrast on mobile previews in light and dark modes.
