# Feature audit

Status labels: **Implemented** means a frontend path is wired to an existing endpoint. **Partial** means the primary supported path exists but the API or a full workflow is missing. **Not available** means no reliable API/data contract was found.

| Feature | Existing backend status | Frontend status | Dependency / follow-up |
| --- | --- | --- | --- |
| Product/category browse | Public list/detail endpoints; role-resolved prices | Implemented | API and seeded catalogue must be running |
| Product detail / pack selection | Product includes variants and optional image URL | Implemented | Missing image uses CSS illustration |
| Login / consumer registration | JWT login, `/me`, consumer-only register | Implemented | Session token stored in tab session storage |
| Cart / checkout | Server-created orders with price snapshots and idempotency | Implemented | Address and delivery form not supported by API |
| Customer order history | Role-scoped list and detail | Implemented | Shipment tracking shows only recorded shipment events; no ETA is inferred |
| Partner ordering | Dealer/distributor roles and role-specific prices | Implemented | Role-scoped dashboard, quantity builder, repeat-order action, and invoice list are connected; checkout remains server-authoritative |
| Invoice list | Role-scoped invoice list | Implemented | Payment action remains simulated and is not exposed |
| Product trace lookup | Public trace allow-list and not-found path | Implemented | QR token must exist in backend |
| QR issue and print | Owner/factory one-time token endpoint | Implemented | Token is only held in page state for printing |
| Factory plans/batches/quality | Plans, batches, state-machine and quality APIs | Implemented | Business quality limits remain API-provided/placeholder |
| Warehouse expiry/low stock | Alert queries | Implemented | Warehouse filter uses current warehouse records; threshold/window are displayed from API response |
| Inventory balances and ledger | Role-checked inventory and stock-movement reads | Implemented | Paginated balances and append-only movements are read from the backend |
| Stock adjustment | Audited adjustment endpoint plus warehouse/batch selectors | Implemented | Quantity delta and reason are sent to the API; backend continues to enforce B1 for reserve/dispatch |
| Owner sales dashboard | Owner-only summary/CSV/slow movers | Implemented | Requires owner account and recorded orders |
| Forecast evaluation | Staff endpoint; synthetic fallback if none stored | Implemented | Synthetic-history caveat is visible |
| Reorder advice | Staff endpoint | Implemented | Backend uses planning proxy inputs; UI labels assumptions |
| AI knowledge chat | Cited RAG response | Implemented | Only approved backend knowledge should be presented |
| Agent query / draft approval | RBAC tools and explicit approval endpoint | Implemented | Draft is shown before an explicit approval action |
| Supplier/raw material admin | Supplier, material, receipt and lot APIs | Implemented | Owner/factory workspace keeps receipt quantities and costs as decimal strings; backend creates lots atomically |
| User/staff management | Owner-only auth endpoints | Not in UI | Add after role and sponsor review |
| Addresses, returns policy, legal pages | No verified frontend contract/content | Not available | Obtain approved content and API behavior |

No API routes, business limits, prices, product facts, or company claims are invented by the frontend.
