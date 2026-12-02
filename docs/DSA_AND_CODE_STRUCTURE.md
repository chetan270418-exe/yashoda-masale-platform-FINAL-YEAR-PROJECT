# Frontend code structure and data structures

## Modules

- `app/` declares route segments and metadata; the optional `/portal` catch-all hosts role-specific views.
- `components/` contains shared storefront, auth, product, cart, trace and operations UI.
- `components/portal/panels.tsx` contains the API-bound portal panels; shared table, KPI, status and request-state components keep response states consistent.
- `lib/api.ts` owns URL construction, bearer headers, response errors, type-safe API helpers and currency/date formatting.
- `lib/types.ts` contains the response fields used by the UI. Types do not replace runtime API validation or backend authorization.

## Data structures used

| Structure | Use | Expected cost |
| --- | --- | --- |
| Arrays | API result lists, cart lines, product variants, timeline events | Filtering/map/reduce are O(n) over the returned records |
| `Map<string, Variant>` | Cart resolves each variant ID to current product/price details | O(n) build once per catalogue refresh; expected O(1) lookup per cart line |
| Role-to-navigation arrays | Small fixed route map for each of six canonical roles | O(r) link render, where `r` is the number of nav items |
| React state | Current session, cart, filters, form states and single active batch/draft | Updates only the affected component tree |

The current API responses are bounded in UI requests (`limit=50` for orders/invoices; scan log is limited to 50). If lists grow beyond this, add server pagination before introducing client-side virtualization. No custom tree, queue or graph was added where a plain API array or map is sufficient.

## State and access

The bearer token is tab-scoped in `sessionStorage`; the shopping bag stores variant IDs and integer quantities in `localStorage`, then refreshes variant details and prices from the API. Protected pages check `/auth/me` for a usable session and route the user to sign-in when absent. Role menus are presentation only; every protected operation still depends on backend RBAC.
