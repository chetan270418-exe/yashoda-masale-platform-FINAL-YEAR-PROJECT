# Page requirements and delivery status

| Route | Purpose / core UI | API dependency | Status |
| --- | --- | --- | --- |
| `/` | Cinematic hero, word-by-word headline, pinned six-chapter SpiceChain sequence, process rail, story, product preview, traceability CTA | Product list | Implemented |
| `/` (sequence) | Sticky six-chapter scroll sequence: lot, grind, check, release, pack, kitchen. Each chapter caption describes backend behaviour | None, the copy is static and verified against the backend | Implemented |
| `/` (gallery) | Sticky horizontal gallery: vertical scroll drives a rail of photographic cards, ending in a browse call to action | None | Implemented |
| `/` (process rail) | Four checkpoints between the lot and the kitchen, revealed on scroll | None | Implemented |
| `/shop` | Search, category filter, product cards, role-resolved price | Products/categories | Implemented |
| `/products/[id]` | Product detail and active variant selection | Product detail | Implemented |
| `/cart` | Quantity edits, current-price refresh and order placement | Products, auth, orders | Implemented |
| `/account/login` | Login, return-to-route support | Auth login / me | Implemented |
| `/account/register` | Consumer registration only | Auth register/login | Implemented |
| `/trace` | Enter QR link/token | None until submit | Implemented |
| `/trace/[token]` | Public product/batch record and event timeline; no-record state | Public trace API | Implemented |
| `/portal` | Role-specific dashboard shell | Auth and role-specific read API | Implemented |
| `/portal/orders` | Orders, repeat-order action and recorded shipment event timeline | Orders/shipments | Implemented |
| `/portal/invoices` | Invoice status | Invoices | Implemented |
| `/portal/analytics` | Owner sales totals, chart, slow movers, CSV | Owner analytics | Implemented |
| `/portal/materials` | Supplier/material registration, receipts and material lots | Procurement | Implemented; API enforces role permissions |
| `/portal/factory` | Plan/batch creation, quality checks and decisions | Production, products | Implemented |
| `/portal/warehouse` | Balances, append-only ledger, expiry/low-stock and audited adjustment | Inventory | Implemented in code; backend verification pending |
| `/portal/forecasts` | Evaluation cards, test period, metrics and notes | Forecast API | Implemented, includes synthetic fallback note |
| `/portal/reorder` | Transparent reorder inputs/estimate | Reorder API | Implemented, labels backend assumptions |
| `/portal/assistant` | Cited RAG answer, tool request, draft preview/approval | AI API | Implemented |
| `/portal/batch-qr` | Issue, display, copy and print batch QR | Traceability token API | Implemented |
| `/portal/scan-log` | Owner scan fingerprints | Traceability scan log | Implemented |

The project’s candidate pages for address management, contact, FAQ, privacy, terms, shipping and refund policy need approved company/legal information or missing API behavior. They are not populated with invented facts. The larger `ui-pages.md` list contains additional screens outside the milestone workflow subset implemented here.
