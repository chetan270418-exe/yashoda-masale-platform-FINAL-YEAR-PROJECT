# User Stories, Acceptance Criteria & Project Backlog Board — Yashoda SpiceChain AI

**Document ID:** `YSC-USB-1.0`  
**Task:** `T-004` (M0 — Requirements)  
**Scope:** Canonical 6 Roles (`consumer`, `dealer`, `distributor`, `warehouse`, `factory`, `owner`) + Public/Anonymous  
**References:** [`spec-pack/prd.md`](../../spec-pack/prd.md), [`docs/requirements/SRS.md`](./SRS.md), [`spec-pack/task.md`](../../spec-pack/task.md), [`spec-pack/rules.md`](../../spec-pack/rules.md)

---

## Part A: Role-Based User Stories & Acceptance Criteria

### 1. Public / Anonymous Visitor
- **US-PUB-01 — Browse Public Catalogue at MRP**  
  *As an* unauthenticated visitor, *I want* to browse active spice products, categories, pack sizes, and retail MRP prices *so that* I can evaluate products before signing up.  
  **Acceptance Criteria:**
  - **Given** an unauthenticated request to `GET /api/v1/products` or `/shop`, **When** products and variants are active, **Then** the API returns only active items with `MRP` pricing (`FR-CAT-03`, `B9`) and never exposes `DEALER` or `DISTRIBUTOR` tiers.
- **US-PUB-02 — Consumer Self-Registration**  
  *As a* new retail shopper, *I want* to register an account with email, password, and full name *so that* I can place orders and track deliveries.  
  **Acceptance Criteria:**
  - **Given** a valid payload sent to `POST /api/v1/auth/register` (even if an extra role field is attempted), **When** registration succeeds, **Then** the user is created strictly with the `consumer` role (`B10`, `FR-AUTH-04`).
- **US-PUB-03 — Public QR Batch Traceability Lookup**  
  *As a* person holding a spice pack, *I want* to scan or enter a batch QR token *so that* I can view recorded production and quality milestones without logging in.  
  **Acceptance Criteria:**
  - **Given** a valid `public_token` at `GET /api/v1/traceability/{public_token}`, **When** the request completes within rate limits (`30` req/`60` s), **Then** the response includes only allow-listed fields (`product_name`, `variant_sku`, `pack_size_g`, `batch_code`, `manufactured_at`, `expiry_date`, `status`, `events`) and excludes suppliers, raw costs, and customer data (`B11`).
  - **Given** an invalid or rotated token, **When** looked up, **Then** the system returns HTTP `404` (`"No record found."`), logs a `not_found` hashed scan in `verification_scans`, and never displays `"Verified"` (`B11`).

---

### 2. Consumer (`consumer`)
- **US-CON-01 — Cart, Idempotent Checkout & Price Snapshot**  
  *As a* consumer, *I want* to place an order from my cart safely even if I double-click checkout *so that* I am charged the retail price once without duplicate orders.  
  **Acceptance Criteria:**
  - **Given** an authenticated `consumer` sending `POST /api/v1/orders` with `Idempotency-Key`, **When** the same payload is retried with the same key, **Then** the existing order is returned without creating a duplicate (`FR-ORD-01`).
  - **Given** an order line created at `MRP`, **When** the `MRP` price list changes later, **Then** `order_items.unit_price_snapshot` on the existing order remains unchanged (`B8`).
- **US-CON-02 — Order, Invoice & Shipment Tracking**  
  *As a* consumer, *I want* to view only my own orders, simulated invoice status, and recorded shipment events *so that* I can follow delivery progress privately.  
  **Acceptance Criteria:**
  - **Given** an authenticated `consumer`, **When** querying `GET /api/v1/orders` or `GET /api/v1/orders/{id}`, **Then** only orders belonging to that `customer_id` are visible, and accessing another customer's order returns HTTP `403` (`FR-ORD-02`).
- **US-CON-03 — Grounded Product & Recipe Q&A**  
  *As a* consumer, *I want* to ask questions about spice storage and usage in the AI chat *so that* I receive cited answers grounded in approved guides.  
  **Acceptance Criteria:**
  - **Given** an authenticated question to `POST /api/v1/ai/chat`, **When** matching approved markdown knowledge chunks exist, **Then** the answer cites verified source filenames; **When** no approved source covers the topic (or prompt injection is attempted), **Then** the system returns `"I don't have approved information on that."` (`FR-AI-03`).

---

### 3. Dealer (`dealer`)
- **US-DLR-01 — Dealer-Tier Catalogue & Bulk Ordering**  
  *As an* authorized retail dealer, *I want* to browse products at `DEALER` tier prices and place bulk or repeat orders *so that* I receive my wholesale margin without seeing distributor rates.  
  **Acceptance Criteria:**
  - **Given** an authenticated `dealer`, **When** calling `GET /api/v1/products` or `POST /api/v1/orders`, **Then** prices resolve strictly to `DEALER` (`B9`, `B8`) and `DISTRIBUTOR` prices are never exposed.
- **US-DLR-02 — AI Reorder Draft Assistant (`"Reorder my usual"`)**  
  *As a* dealer, *I want* to ask the AI agent to prepare a reorder draft based on my past orders and current stock *so that* I can review, edit quantities, and decide whether to submit.  
  **Acceptance Criteria:**
  - **Given** a `dealer` invoking `POST /api/v1/ai/agent/query` (`"reorder my usual"`), **When** `get_dealer_history` and `create_order_draft` execute, **Then** only the dealer's own order history is read, the output is saved strictly as an `OrderDraft` in `draft` status, and every tool call is logged to `ai_tool_runs` (`FR-AI-04`, `FR-AI-05`).
- **US-DLR-03 — Human Review, Edit, Reject & Explicit Approval of Drafts**  
  *As a* dealer, *I want* to inspect, modify quantities, reject, or explicitly approve an AI-generated order draft *so that* no order is placed automatically without my confirmation.  
  **Acceptance Criteria:**
  - **Given** a `draft` owned by the dealer, **When** calling `PATCH /api/v1/ai/drafts/{id}`, **Then** line quantities stay within `<= 10000` and `unit_price`/`available_stock` refresh from the server.
  - **Given** explicit `POST /api/v1/ai/drafts/{id}/approve`, **When** items are valid and variants active, **Then** an order is created in `pending` status and FEFO reservation runs atomically, reporting `reservation_status` (`D-026`).
- **US-DLR-04 — Simulated Invoice Payment View & Recording**  
  *As a* dealer, *I want* to view my invoices and record simulated payments *so that* I can track outstanding balances in the prototype.  
  **Acceptance Criteria:**
  - **Given** a dispatched order with an unpaid invoice, **When** `POST /api/v1/orders/invoices/{id}/pay` is called for an authorized method (`simulated_upi`, `simulated_netbanking`, `simulated_cash`), **Then** payment status updates to `paid` with zero card numbers stored (`D-009`).

---

### 4. Distributor (`distributor`)
- **US-DST-01 — Distributor-Tier Bulk Pricing & Orders**  
  *As a* regional distributor, *I want* to access `DISTRIBUTOR` tier pricing and build multi-SKU bulk orders *so that* I can replenish large regional volumes at my contracted tier.  
  **Acceptance Criteria:**
  - **Given** an authenticated `distributor`, **When** viewing `/products` or creating orders, **Then** `price_list_code` resolves to `DISTRIBUTOR` (`B9`, `B8`), and access to `owner`/`warehouse`/`factory` endpoints is rejected with `403`.
- **US-DST-02 — Distributor Order History, Invoices & AI Drafts**  
  *As a* distributor, *I want* to inspect my past orders, shipment milestones, and AI reorder drafts *so that* I can manage regional restocking safely.  
  **Acceptance Criteria:**
  - **Given** a `distributor`, **When** querying `GET /api/v1/orders`, `/orders/invoices/all`, or `/ai/drafts`, **Then** only records owned by that distributor are returned.

---

### 5. Factory Manager (`factory`)
- **US-FAC-01 — Suppliers, Raw Materials & Goods Receipts**  
  *As a* factory manager, *I want* to register suppliers, raw materials, and multi-line material receipts *so that* every incoming spice lot is recorded with cost and expiry dates.  
  **Acceptance Criteria:**
  - **Given** a `factory` user submitting `POST /api/v1/procurement/receipts`, **When** all supplier and raw material IDs are active and quantities/costs are valid `Decimal` strings (`quantity > 0`, `unit_cost >= 0`), **Then** `material_receipts`, `material_receipt_lines`, and `material_lots` are committed in a single transaction (`FR-PRD-01`, `B12`).
- **US-FAC-02 — Production Plans, Batches & Stage Progression**  
  *As a* factory manager, *I want* to create production plans and batches that progress through defined stages (`draft -> in_production -> quality_pending`) *so that* batch yields and timelines are traceable.  
  **Acceptance Criteria:**
  - **Given** a valid `ProductionPlan`, **When** `POST /api/v1/production/batches` runs, **Then** a batch is created in `draft` with 6 ordered `production_stages`, and illegal state jumps (e.g., `draft -> released`) are rejected with `400 ILLEGAL_STATE_TRANSITION` / `USE_QUALITY_DECISION` (`FR-PRD-05`).
- **US-FAC-03 — Placeholder-Safe Quality Checks & Release Gate**  
  *As a* factory manager, *I want* to record measured quality checks and submit a release, hold, or reject decision *so that* only quality-cleared batches become sellable stock.  
  **Acceptance Criteria:**
  - **Given** a `QualityParameter` with `is_placeholder = true` and `min_value = max_value = NULL`, **When** a `QualityCheck` is recorded, **Then** `passed` is saved as `NULL` (never invented as `true`) (`D-032`).
  - **Given** a batch in `draft`, `in_production`, `quality_pending`, `on_hold`, or `rejected`, **When** attempting to reserve or sell it, **Then** no sellable stock exists and reservation fails (`B1`, `B2`). Only after `quality_decisions` (`released`) and batch release does `receive_stock` credit `inventory_balances` and `stock_movements` (`B5`).
- **US-FAC-04 — QR Trace Token Issuance & Event Logging**  
  *As a* factory manager, *I want* to issue or rotate a batch's public QR token and append safe event descriptions *so that* consumers can inspect recorded production milestones.  
  **Acceptance Criteria:**
  - **Given** an authenticated `factory` or `owner` user calling `POST /api/v1/traceability/batches/{id}/token`, **When** issued, **Then** a cryptographically random `public_token` is saved, a `qr_issued` `BatchEvent` is created, and the raw token is omitted from `audit_logs`.

---

### 6. Warehouse Manager (`warehouse`)
- **US-WHM-01 — Batch Balances, Ledger & Expiry/Low-Stock Alerts**  
  *As a* warehouse manager, *I want* to view active warehouses, per-batch balances (`on_hand`, `reserved`, `available`), the append-only `stock_movements` ledger, and expiry/low-stock alerts *so that* I can prevent wastage and stockouts.  
  **Acceptance Criteria:**
  - **Given** a `warehouse` user querying `/api/v1/inventory`, `/movements`, `/alerts/expiry`, or `/alerts/low-stock`, **Then** only `released`, non-expired batches in active warehouses count toward sellable stock alerts (`B2`, `FR-INV-05`).
- **US-WHM-02 — Audited Manual Stock Adjustments**  
  *As a* warehouse manager, *I want* to record positive or negative stock adjustments with a mandatory reason category *so that* spoilage or physical recount variances are auditable.  
  **Acceptance Criteria:**
  - **Given** an adjustment request that would reduce `on_hand` below `reserved` or `0`, **When** submitted to `POST /api/v1/inventory/adjustments`, **Then** the request is rejected (`B4`); **When** valid, a `stock_movements` row (`adjustment_in`/`adjustment_out`) and `AuditLog` entry are created atomically (`B5`, `FR-INV-06`).
- **US-WHM-03 — Transactional FEFO Reserve, Pack, Dispatch & Shipment Tracking**  
  *As a* warehouse manager, *I want* to reserve orders using FEFO, pack them, dispatch them, and record shipment tracking events *so that* earliest-expiring eligible stock ships first without overselling.  
  **Acceptance Criteria:**
  - **Given** two released batches expiring on `T+15d` and `T+90d`, **When** `POST /api/v1/orders/{id}/reserve` runs, **Then** the `T+15d` batch is allocated first (`B3`), while expired or `on_hold` batches are skipped (`B2`).
  - **Given** two concurrent reserve requests competing for the last available unit, **When** executed against PostgreSQL (`FOR UPDATE`), **Then** exactly one succeeds and the second fails cleanly with insufficient stock (`B4`).
  - **Given** `POST /api/v1/orders/{id}/dispatch`, **Then** active reservations become `consumed`, `on_hand` & `reserved` decrement, `dispatch` ledger rows are written, and an `Invoice` + `Shipment` are generated (`FR-ORD-04`).
- **US-WHM-04 — Single-Release Cancellation & Return Quarantine Inspection**  
  *As a* warehouse manager, *I want* cancelled orders to release stock once and returned orders to stay quarantined until inspected *so that* damaged goods never re-enter sellable stock automatically.  
  **Acceptance Criteria:**
  - **Given** a `reserved` order cancelled twice, **When** `POST /api/v1/orders/{id}/cancel` runs, **Then** active reservations release exactly once on the first call and the second call is rejected (`B6`).
  - **Given** a `delivered` order marked `returned` (`POST /orders/{id}/return`), **When** `POST /orders/{id}/return-decision` executes, **Then** `quarantine` and `scrap` leave `on_hand` unchanged, and `restock` increments stock only if the batch is `released`, unexpired, and in an active warehouse (`B7`).

---

### 7. Owner / Admin (`owner`)
- **US-OWN-01 — Staff User Provisioning & Access Governance**  
  *As the* business owner, *I want* to create staff/dealer/distributor accounts and update user active status or roles *so that* employees and partners get least-privilege access.  
  **Acceptance Criteria:**
  - **Given** an authenticated `owner` calling `POST /api/v1/auth/staff` or `PATCH /api/v1/auth/users/{id}`, **When** valid, **Then** changes are written to `audit_logs`; **When** a non-owner attempts these routes, **Then** HTTP `403` is returned (`FR-AUTH-04`).
- **US-OWN-02 — Catalogue & Multi-Tier Price Management**  
  *As the* business owner, *I want* to manage products, pack variants, images, and `MRP` / `DEALER` / `DISTRIBUTOR` price lists with change history *so that* pricing stays controlled and auditable.  
  **Acceptance Criteria:**
  - **Given** `PUT /api/v1/products/variants/{id}/prices/{list}`, **When** updated by `owner`, **Then** a new timestamped `price_list_items` entry is inserted, an `AuditLog` record is saved, and prior order snapshots remain untouched (`B8`, `FR-CAT-02`).
- **US-OWN-03 — Sales Analytics, CSV Export & Audit Logs**  
  *As the* business owner, *I want* revenue summaries, synchronized CSV downloads, slow-mover reports, QR scan logs, and system audit logs *so that* I have full commercial and compliance visibility.  
  **Acceptance Criteria:**
  - **Given** `owner` calls `GET /api/v1/analytics/sales-summary` and `/sales-summary.csv`, **Then** both return identical totals from one service query; **When** a `dealer`, `warehouse`, or `factory` user calls `/analytics/*`, `/audit-logs`, or `/traceability/scans`, **Then** HTTP `403` is returned.
- **US-OWN-04 — Demand Forecast Evaluation, Reorder Advice & AI Tool Audit**  
  *As the* business owner, *I want* to inspect chronological forecast evaluations (baseline vs candidate MAE/RMSE/MAPE/MASE), transparent reorder/expiry recommendations, and `ai_tool_runs` *so that* AI decisions remain accountable and honest.  
  **Acceptance Criteria:**
  - **Given** `GET /api/v1/ai/forecasts` and `/recommendations/reorder`, **Then** metrics compare models against `seasonal_naive` (`MASE`), surface `is_synthetic` caveats, and display inputs alongside recommendations (`FR-AI-01`, `FR-AI-02`).

---

## Part B: Project Backlog Board (`spec-pack/task.md` Synchronized)

Board columns follow [`spec-pack/team-playbook.md`](../../spec-pack/team-playbook.md) §1 (`Backlog / Blocked`, `In Progress`, `In Review`, `Done`). Labels: `backend`, `frontend`, `ai`, `design`, `docs`, `qa`, `blocked`.

### Backlog / Blocked (External Sponsor or Media Credit Dependencies)
| Task ID | Milestone | Owner | Title | Labels | Blocker / Dependency |
|---|---|---|---|---|---|
| `T-001` | M0 | All | Sponsor meeting, real product/price/quality-limit specs, sponsor letter | `docs`, `blocked` | Blocked on real sponsor documentation & quality limits (`D-008`, `D-032`) |
| `T-010` | M1 | M1 | Figma tokens, components & interactive prototype flows from `ui-pages.md` | `design`, `blocked` | Scroll storyboards drafted (`memory.md` 2026-11-27) + Stitch exports added (`44a4256`); full Figma prototype remains pending external Figma artifact completion |
| `T-123` | M12 | M1 | AI photographic scroll-sequence frames and H3 brand film | `design`, `ai`, `blocked` | Blocked on paid image/video generation credits (`HTTP 402` logged in `FRAMES_AND_VIDEO_PROMPTS.md`) |
| `T-124` | M12 | M1 | Authentic Yashoda packshot and logo replacing concept packaging | `design`, `blocked` | Blocked on sponsor physical packshot (logo installed in `T-125`; packshot pending) |

### In Progress / In Review
| Task ID | Milestone | Owner | Title | Labels | Status |
|---|---|---|---|---|---|
| *(None)* | — | — | All unblocked M0–M12 milestone tasks are complete | — | Always-on weekly rituals remain recurring (`task.md`) |

### Done (`[x]` Verified in Repository)
| Milestone | Task IDs | Summary | Labels |
|---|---|---|---|
| **M0 — Requirements** | `T-002`, `T-003`, `T-004` | PRD & IEEE SRS (`docs/requirements/`), synthetic data assumptions (`docs/synthetic-data/`), role user stories & backlog board | `docs`, `ai` |
| **M1 — Design** | `T-011`, `T-012`, `T-013` | ER diagram & 35-table data dictionary (`docs/design/`), OpenAPI 3.1 JSON & contract guide (`docs/api/`), Architecture / DFD 0 & 1 / Use-Case diagrams (`docs/diagrams/`) | `docs`, `backend` |
| **M2 — Foundation** | `T-020`–`T-025` | Docker, CI, Alembic auth/audit/catalog migrations, JWT/bcrypt RBAC, role price resolver, Next.js shell & design tokens, 40-case permission matrix | `backend`, `frontend`, `qa` |
| **M3 — Factory Records** | `T-030`–`T-034` | Suppliers, raw materials, lots, receipts, plans, batches, 6 stages, placeholder-safe quality checks/decisions, factory UI, B1 stock release tests | `backend`, `frontend`, `qa` |
| **M4 — Inventory** | `T-040`–`T-045` | Warehouses, balances, append-only ledger, transactional FEFO reservation, expiry/low-stock alerts, audited adjustments, warehouse UI, PostgreSQL concurrency tests | `backend`, `frontend`, `qa` |
| **M5 — Ordering** | `T-050`–`T-055` | Orders with snapshots & composite idempotency, reserve/pack/dispatch/cancel/return/return-decision, simulated invoices & shipments, store & partner portal UI, E2E fulfillment tests | `backend`, `frontend`, `qa` |
| **M6 — QR & Dashboards** | `T-060`–`T-063` | Public QR tokens, batch events, hashed scan logs, rate-limited allow-listed lookup, QR UI & dashboards, owner sales analytics & CSV export, privacy/unknown-token tests | `backend`, `frontend`, `qa` |
| **M7 — Forecasting** | `T-070`–`T-074` | Deterministic synthetic data generator, chronological & rolling-origin baseline vs candidate evaluation (`MAE/RMSE/MAPE/MASE`), reorder & expiry-risk recommendations, forecast UI, math tests | `ai`, `frontend`, `qa` |
| **M8 — AI Assistant & Agent** | `T-080`–`T-085` | Configurable `LLMAdapter`, BM25 RAG with verified citations & fallback, 5 whitelisted RBAC tools & `ai_tool_runs`, dealer reorder draft review/edit/approve/reject, chat & NL query UI, injection/refusal tests | `ai`, `backend`, `frontend`, `qa` |
| **M9 — Deployment** | `T-090`–`T-092` | Staging Compose + Caddy HTTPS, SHA-256 gzip backup/restore scripts, `/health/*` probes, `DEPLOYMENT_GUIDE.md` & `LOCAL_RUN_GUIDE.md` | `docs`, `backend` |
| **M10 — Hardening** | `T-100`–`T-102` | OWASP API audit & security hardening tests, RTM & Test Execution Report, feature freeze sign-off | `qa`, `docs`, `backend` |
| **M11 — Final** | `T-110`–`T-112` | Final report, PPT/DOCX, user manual, viva preparation guide, `CHANGELOG.md`, `README.md` | `docs` |
| **M12 — Motion & Local Stack** | `T-120`–`T-122`, `T-125`, `T-126` | Dependency-free motion system, 6-chapter pinned spice journey, sitewide loader/micro-interactions, real logo & licensed spice photography + horizontal gallery, demo users & synthetic data importer | `frontend`, `design`, `backend` |

### Optional Post-Core Backlog (Deferred per `spec-pack/task.md`)
- Flutter consumer mobile application using `/api/v1`
- Telegram bot for dealer reorder drafts
- FSSAI label draft generator (non-compliance helper)
- Vision inspection prototype on team-labelled photos
- Hindi/Marathi typed and voice query support
