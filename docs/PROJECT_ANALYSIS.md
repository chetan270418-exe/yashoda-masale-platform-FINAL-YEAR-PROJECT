# Project analysis

## Overview

Yashoda SpiceChain is a final year group project for spice catalogue, ordering, procurement, production, quality records, inventory controls, traceability, analytics and AI support. This frontend change adds a consumer storefront and a role-aware workspace on top of the existing API. Backend source and database migrations were left untouched.

## Existing stack and architecture

- **Frontend:** The repository had an empty `frontend/` placeholder. Root project docs specify Next.js, React and TypeScript; the new app uses the App Router.
- **Backend:** Python 3.11, FastAPI, SQLAlchemy and Pydantic in a modular monolith. PostgreSQL is the target database; tests also use SQLite.
- **Database:** Alembic migrations cover auth and audit, catalogue/prices, FEFO inventory, AI records and order/invoice/shipping records. The database is the source of truth.
- **Runtime:** `docker-compose.yml` starts PostgreSQL and the FastAPI API. The frontend is run separately on port 3000.
- **Authentication:** `/api/v1/auth/login` returns a bearer token, `/auth/me` returns the current profile, and public registration always creates a consumer. Backend role checks remain authoritative.

## Backend modules and key API groups

| Module | API group | Purpose |
| --- | --- | --- |
| Catalogue | `/api/v1/categories`, `/products` | Public categories/products, role-resolved variant prices |
| Auth | `/api/v1/auth/*` | Consumer registration, login, profile; owner-managed staff accounts |
| Orders | `/api/v1/orders/*` | Role-scoped orders, state transitions, invoices and shipments |
| Procurement | `/api/v1/procurement/*` | Suppliers, raw materials, receipts and lots |
| Production | `/api/v1/production/*` | Plans, batches, lifecycle, quality checks and decisions |
| Inventory | `/api/v1/inventory/*` | Expiry/low-stock alerts and audited adjustments |
| Traceability | `/api/v1/traceability/*` | Public batch allow-list, staff token/event operations and owner scan log |
| Analytics | `/api/v1/analytics/*` | Owner sales summary, CSV and slow movers |
| AI | `/api/v1/ai/*` | Cited knowledge answers, permission-aware tools, draft approval and forecast/reorder outputs |

## Frontend routes created

`/`, `/shop`, `/products/[id]`, `/cart`, `/account/login`, `/account/register`, `/trace`, `/trace/[token]`, `/portal` and `/portal/{analytics,factory,warehouse,forecasts,reorder,orders,invoices,assistant,batch-qr,scan-log}`.

The portal is a single role-filtered shell. Staff data requests carry the current bearer token and are still checked by the API.

## Existing project features preserved

The frontend consumes the current catalogue, auth, ordering, invoicing, shipment, production, quality, inventory alert/adjustment, public traceability, analytics and AI contracts. Product and order values are never seeded in UI code. Unknown public QR tokens show a no-record state. Public trace data only renders the fields in the backend response model.

## Gaps and known limitations

- No inventory balance/list, stock-movement ledger, warehouse list, batch ID lookup, address book, saved payment method, reviews, discount, or wishlist endpoint is exposed to this frontend.
- Legal copy and contact details are not supplied by the API or verified project materials, so no policy pages or company contact facts are invented.
- The current backend payment record endpoint is explicitly simulated. The UI displays invoice status but does not imply live payment processing.
- The AI forecasting API may generate synthetic history when it has no saved evaluation. The frontend labels the caveat; recommendation inputs are identified as backend planning assumptions.
- Product images are optional API fields. When none exist, the UI uses a local, CSS-drawn pack illustration rather than fabricated product photography.
- Figma or UX Pilot design access was not available in the session. Local Stitch screenshots and HTML exports were inspected and used as visual references.

## Recommended next improvements

1. Add an inventory read/ledger endpoint with batch and warehouse IDs so staff can locate records before adjustments.
2. Add shipment tracking payloads to the order history response or supply a batch shipment lookup route for customer tracking.
3. Confirm approved company history, product imagery, contact information and legal policy text with the project owner.
4. Add automated API contract tests for frontend payloads and an accessibility/browser pass against a running API with labelled fixtures.
