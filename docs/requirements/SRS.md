# Software Requirements Specification (SRS) — Yashoda SpiceChain AI

**Document ID:** `YSC-SRS-1.0`  
**Task:** `T-002` (M0 — Requirements)  
**Standard:** Adapted from IEEE Std 830 / ISO/IEC/IEEE 29148  
**Authoritative Inputs:** [`spec-pack/prd.md`](../../spec-pack/prd.md), [`spec-pack/rules.md`](../../spec-pack/rules.md), [`spec-pack/architecture.md`](../../spec-pack/architecture.md), [`spec-pack/implementation.md`](../../spec-pack/implementation.md), [`spec-pack/memory.md`](../../spec-pack/memory.md)

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) translates the baseline Product Requirements Document ([`spec-pack/prd.md`](../../spec-pack/prd.md) and [`docs/requirements/PRD.md`](./PRD.md)) into numbered, testable functional, interface, data-integrity, and non-functional requirements for **Yashoda SpiceChain AI**. It serves as the authoritative specification for engineering implementation, API contracts, automated testing, and academic evaluation.

### 1.2 Scope
The system covers:
- **Backend Modular Monolith (`backend/`):** Python 3.11+, FastAPI REST API (`/api/v1`), SQLAlchemy 2.0 ORM, Alembic database migrations (`0001`–`0009`), PostgreSQL 16 (production/CI) with SQLite compatibility for local unit testing, and an integrated AI subsystem (`backend/app/ai/`).
- **Web Frontend (`frontend/`):** Next.js App Router + React + TypeScript (strict mode) consumer storefront, public QR traceability lookup, and role-filtered operational workspace portals.
- **Deployment & Ops:** Docker Compose topologies (`docker-compose.yml` for dev, `docker-compose.staging.yml` with Caddy TLS), backup/restore utilities, and GitHub Actions CI.

### 1.3 Definitions, Acronyms, and Abbreviations
| Term | Definition |
|---|---|
| **FEFO** | First-Expired, First-Out — inventory allocation ordered by earliest `expiry_date` first. |
| **Batch** | A uniquely coded production run (`production_batches`) with manufacture/expiry dates and quality lifecycle state. |
| **Lot** | A received quantity of a raw material (`material_lots`) tied to a supplier and receipt. |
| **Ledger** | Append-only `stock_movements` table recording every stock balance change. |
| **RBAC** | Role-Based Access Control enforced server-side across the 6 canonical roles. |
| **RAG** | Retrieval-Augmented Generation grounded exclusively in approved markdown knowledge files. |
| **MASE** | Mean Absolute Scaled Error (`MAE(model) / MAE(seasonal_naive, in-sample)`). |
| **Placeholder Limit** | A quality parameter without sponsor-confirmed bounds (`min_value`/`max_value = NULL`, `is_placeholder = true`). |

### 1.4 References
- [`spec-pack/rules.md`](../../spec-pack/rules.md) — Mandatory engineering rules and invariants `B1`–`B12`.
- [`spec-pack/memory.md`](../../spec-pack/memory.md) — Architectural decision log (`D-001`–`D-035`) and known caveats.
- [`docs/api/openapi.json`](../api/openapi.json) & [`docs/api/API_CONTRACT.md`](../api/API_CONTRACT.md) — OpenAPI 3.1 API contract.
- [`docs/design/ER_AND_DATA_DICTIONARY.md`](../design/ER_AND_DATA_DICTIONARY.md) — Complete schema and data dictionary.
- [`docs/diagrams/ARCHITECTURE_AND_DFD.md`](../diagrams/ARCHITECTURE_AND_DFD.md) — Architecture, DFD Level 0/1, and Use-Case diagrams.
- [`docs/testing/REQUIREMENTS_TRACEABILITY_MATRIX.md`](../testing/REQUIREMENTS_TRACEABILITY_MATRIX.md) — Requirement-to-test verification mapping.

---

## 2. Overall Description

### 2.1 Product Perspective
Yashoda SpiceChain AI is structured as a **modular monolith** (`architecture.md` §1) with strict internal module separation (`auth`, `audit`, `catalog`, `procurement`, `production`, `inventory`, `orders`, `traceability`, `analytics`, `ai`). Modules expose service interfaces and never query another module's internal repositories directly across domain boundaries where services exist.

### 2.2 Product Functions Summary
1. **Identity, Authentication & Audit (`FR-AUTH-*`, `FR-AUD-*`):** Consumer registration, JWT bearer login, single-use password reset, password change, owner-managed staff provisioning/deactivation, and immutable audit logging.
2. **Product Catalogue & Role Pricing (`FR-CAT-*`):** Categories, products, pack-size variants with safe `image_url` validation, price lists (`MRP`, `DEALER`, `DISTRIBUTOR`), effective-dated price items, and server-side price tier resolution.
3. **Procurement & Factory Production (`FR-PRD-*`):** Suppliers, raw materials, transactional multi-line receipts creating material lots, production plans, batch creation with 6 fixed processing stages, quality parameters (with nullable placeholder bounds), quality checks, quality decisions, and controlled stock release.
4. **Inventory & FEFO Allocation (`FR-INV-*`):** Named warehouses, per-batch balances with DB `CHECK` constraints, append-only `stock_movements`, transactional FEFO stock reservation (`SELECT ... FOR UPDATE`), expiry/low-stock alerts, and audited manual stock adjustments.
5. **Orders, Invoicing, Shipments & Returns (`FR-ORD-*`):** Role-scoped order creation with per-customer composite idempotency, immutable unit-price snapshots, dedicated stateful fulfilment endpoints (`reserve`, `pack`, `dispatch`, `deliver`, `cancel`, `return`, `return-decision`), auto-generated invoices with simulated payment tracking, and shipment event timelines.
6. **Public QR Traceability (`FR-QR-*`):** Cryptographic token issuance/rotation, batch event recording, rate-limited public lookup returning allow-listed fields only, and owner-visible hashed scan logs.
7. **Analytics & Monitoring (`FR-DSH-*`, `FR-HLT-*`):** Owner-only sales summary (JSON & synchronized CSV export), slow-mover stock analysis, liveness/readiness/DB health probes, and owner-only detailed runtime telemetry.
8. **AI Decision Support (`FR-AI-*`):** Chronological forecast evaluation against baselines, transparent reorder and expiry-risk recommendations, cited RAG knowledge assistant with exact refusal fallback, whitelisted permission-checked tools with `ai_tool_runs` logging, and human-approved `OrderDraft` lifecycle.

### 2.3 User Classes and Characteristics
| Role | Authentication | Record Scoping | Primary Capabilities |
|---|---|---|---|
| **Anonymous / Public** | None | Public catalog (`MRP`), public QR token only | Browse active catalog (`MRP`), self-register (`consumer`), scan QR token, check `/health`. |
| **`consumer`** | JWT Bearer | Own orders, invoices, shipments, AI drafts | Checkout at `MRP`, view own orders/invoices/shipments, use RAG chat (`POST /ai/chat`). |
| **`dealer`** | JWT Bearer | Own orders, invoices, shipments, AI drafts | Browse/order at `DEALER` prices, query own history via AI agent, review/edit/approve/reject AI `OrderDraft`s. |
| **`distributor`** | JWT Bearer | Own orders, invoices, shipments, AI drafts | Browse/order at `DISTRIBUTOR` prices, bulk orders, AI reorder drafts. |
| **`warehouse`** | JWT Bearer | All active warehouses, batches, orders | Read procurement/production/inventory/traceability events, adjust stock, reserve/pack/dispatch/deliver/cancel/return orders, manage shipments, inspect returns. |
| **`factory`** | JWT Bearer | Factory procurement, plans, batches, QA | Create/deactivate suppliers & raw materials, record receipts/lots, create plans/batches/stages, record quality checks & decisions, release batches, issue/rotate QR tokens, record batch events, inspect returns. |
| **`owner`** | JWT Bearer | Organization-wide | All staff operational rights plus user/staff provisioning & role updates, product/category/variant/price-list mutations, sales analytics & CSV, audit logs, QR scan logs, AI tool-run logs, and detailed health telemetry. |

### 2.4 Operating Environment
- **Backend Runtime:** Python 3.11+ / FastAPI / Uvicorn ASGI server.
- **Database:** PostgreSQL 16+ (primary production & CI target; `FOR UPDATE` row locks and `JSONB` native support) with SQLite compatibility mode for local developer tests.
- **Frontend Runtime:** Node.js 20+ / Next.js 16+ App Router rendered for modern desktop and mobile browsers.
- **Container & Proxy:** Docker Compose with Caddy reverse proxy for TLS termination in staging (`docker-compose.staging.yml`).

### 2.5 Design and Implementation Constraints
- **Stack Lock (`rules.md` §2):** Next.js + React + TypeScript, Python + FastAPI, PostgreSQL + Alembic, Docker + GitHub Actions, hosted LLM strictly behind an adapter. No unauthorized external microservices, Redis queues, or unapproved dependencies.
- **Numeric Precision (`B12`):** Monetary amounts use `Numeric(12, 2)`; physical quantities use `Numeric(14, 3)`; quality measurements and evaluation metrics use `Numeric(12, 4)`. Python uses `decimal.Decimal`.
- **Single-Process Modular Monolith (`D-001`):** AI services live in `backend/app/ai/` inside the monolith transaction/permission boundary (`TEAM_ROLES_AND_WORKFLOW.md`).
- **Placeholder Sponsor Values (`D-008`, `D-032`):** Quality thresholds and dispatch shelf-life minimums must not be fabricated.

### 2.6 Assumptions and Dependencies
- No live sponsor ERP, bank payment gateway, or WhatsApp business account is connected.
- Synthetic datasets and demo user seeds are clearly marked and never presented as real sponsor metrics.
- Offline/CI tests run against `MockLLMAdapter` (`LLM_PROVIDER=mock`) to stay deterministic (`rules.md` §9).

---

## 3. Specific Requirements

### 3.1 External Interface Requirements

#### 3.1.1 User Interfaces
- Responsive web application built on design tokens in [`spec-pack/design.md`](../../spec-pack/design.md) and [`docs/ui_files/stitch_yashoda_spicechain_ai/`](../ui_files/stitch_yashoda_spicechain_ai/).
- Storefront routes: `/`, `/shop`, `/products/[id]`, `/cart`, `/account/login`, `/account/register`, `/trace`, `/trace/[token]`.
- Role-aware workspace routes: `/portal` and role-filtered panels (`analytics`, `factory`, `warehouse`, `forecasts`, `reorder`, `orders`, `invoices`, `assistant`, `batch-qr`, `scan-log`).
- Every UI screen must handle loading, empty, error, and no-permission states, and show a `"Demo data"` indicator while synthetic data is displayed (`rules.md` §7).

#### 3.1.2 Application Programming Interfaces (HTTP / JSON)
- Versioned under `/api/v1` (plus `/health` root probe).
- Full OpenAPI 3.1 contract exported to [`docs/api/openapi.json`](../api/openapi.json) (`84` endpoints, `115` schema definitions).
- Consistent error JSON payload on all `AppError`, `HTTPException`, and `422` validation failures (`backend/app/core/errors.py`):
  ```json
  {
    "code": "STRING_ERROR_CODE",
    "message": "Human-readable explanation",
    "details": null
  }
  ```
- Authentication via `Authorization: Bearer <JWT>` header.
- Order creation supports idempotency via `Idempotency-Key` request header or body `idempotency_key`.

#### 3.1.3 Software & LLM Adapter Interfaces
- Relational persistence via SQLAlchemy 2.0 + Alembic migrations (`0001` through `0009`, 34 application tables + `alembic_version`).
- LLM provider selected via backend environment variables (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`) behind `LLMAdapter` (`MockLLMAdapter` default, `LiveHTTPLLMAdapter` supporting Gemini and OpenAI-compatible endpoints). API keys never leave the backend.

---

### 3.2 Functional Requirements

#### 3.2.1 Authentication, Authorization & Audit (`FR-AUTH`, `FR-AUD`)
- **FR-AUTH-01 (Login & Token Issuance):** `POST /api/v1/auth/login` validates email and bcrypt-hashed password, rejects inactive users (`403 ACCOUNT_DISABLED`), and returns an HS256 JWT (`access_token`, `expires_in`). Protected by `login_rate_limiter` (`5` req / `60` s by default).
- **FR-AUTH-02 (Password Reset & Change):** `POST /api/v1/auth/password-reset/request` generates a short-lived single-use reset token (returned in response body only when `ENVIRONMENT=local`; rate-limited). `POST /api/v1/auth/password-reset/confirm` validates the single-use token and updates `password_hash`. `POST /api/v1/auth/change-password` verifies current password for the authenticated user.
- **FR-AUTH-03 (Server-Side RBAC & Ownership):** Every protected route validates JWT signature, active user status, role membership (`require_roles(...)`), and record-level ownership (e.g., customer order/invoice/draft ownership).
- **FR-AUTH-04 (Consumer-Only Self-Registration & Owner Staff Provisioning):** `POST /api/v1/auth/register` unconditionally assigns the `consumer` role (`B10`). Only `owner` may call `POST /api/v1/auth/staff`, `GET /api/v1/auth/users`, and `PATCH /api/v1/auth/users/{user_id}` (which blocks deactivating/demoting self or assigning `consumer` via staff management).
- **FR-AUD-01 (Immutable Audit Logging):** Sensitive mutations (staff creation, user access/role updates, price changes, production plans, batch transitions, quality checks/decisions, batch releases, stock adjustments, order lifecycle transitions, invoice creation/payment, shipment mutations, AI draft approvals/rejections) insert rows into `audit_logs` with `actor_id`, `action`, `entity`, `entity_id`, `before`, and `after`. `GET /api/v1/audit-logs` is `owner`-only and supports filtering by `entity`, `action`, `actor_id`, `entity_id`.

#### 3.2.2 Catalogue & Role-Based Pricing (`FR-CAT`)
- **FR-CAT-01 (Categories, Products & Variants):** Public read endpoints `GET /api/v1/categories`, `GET /api/v1/products` (with `category_id`, search `q`, and staff-only `include_inactive`), and `GET /api/v1/products/{product_id}`. Owner-only creation/update endpoints validate unique SKUs, positive pack sizes (`pack_size_g`), and safe local or `http(s)://` `image_url` paths (rejecting `\` or control characters).
- **FR-CAT-02 (Price Lists & Effective History):** Maintains `MRP`, `DEALER`, and `DISTRIBUTOR` price lists (`GET /api/v1/price-lists` for staff). Owner updates variant prices via `PUT /api/v1/products/variants/{variant_id}/prices/{price_list_name}` (appending a new `price_list_items` row with `valid_from` and writing an audit log). Staff can query `GET /api/v1/products/variants/{variant_id}/prices/history`.
- **FR-CAT-03 (Server-Side Price Resolution — `B9`):** `dealer` callers receive `DEALER` price, `distributor` callers receive `DISTRIBUTOR` price, and `consumer` or unauthenticated callers receive `MRP`. Non-staff callers can never query other tiers' prices.
- **FR-CAT-04 (Order Item Price Snapshot — `B8`):** Order creation resolves the caller's latest effective price (`valid_from <= now`) and copies `unit_price_snapshot` and `price_list_code` onto `order_items`.

#### 3.2.3 Procurement, Production & Quality Gates (`FR-PRD`)
- **FR-PRD-01 (Suppliers, Raw Materials, Receipts & Lots):** Owner/factory users create/deactivate suppliers and raw materials and submit multi-line receipts (`POST /api/v1/procurement/receipts`). Each receipt atomically creates `material_receipts`, `material_receipt_lines`, and one `material_lots` row per line with positive `quantity` (`Numeric(14,3)`) and non-negative `unit_cost` (`Numeric(12,2)`). Owner/factory/warehouse may read these records.
- **FR-PRD-02 (Production Plans & Batches):** Owner/factory create production plans (`POST /api/v1/production/plans`, positive `planned_qty`, `planned_end >= planned_start`) and batches (`POST /api/v1/production/batches`) in initial status `draft` with unique `batch_code` and `expiry_date >= manufactured_at`.
- **FR-PRD-03 (Processing Stages):** Creating a batch automatically generates 6 ordered `production_stages`: `material_preparation`, `mixing`, `drying`, `milling`, `packing`, `quality_control`. Advancing batch status updates stage completion timestamps accordingly.
- **FR-PRD-04 (Quality Parameters & Checks — `D-032`):** Owner/factory define `quality_parameters` with nullable `min_value`/`max_value` (`min_value <= max_value` when both set) and `is_placeholder`. Recording a `QualityCheck` computes `passed = true/false` only when bounds exist; if both `min_value` and `max_value` are `NULL`, `passed` stays `NULL` (unjudged).
- **FR-PRD-05 (Batch State Machine & Quality Release Gate — `B1`):**
  Canonical states (`app/production/state_machine.py`):
  - `draft -> in_production | cancelled`
  - `in_production -> quality_pending`
  - `quality_pending -> released | on_hold | rejected`
  - `on_hold -> released | rejected`
  - `released -> on_hold` (recall/hold; audited; blocks new FEFO reservations)
  - `rejected -> (terminal)`
  - `cancelled -> (terminal)`
  Direct transition to `released` via `/transition` is rejected (`400 USE_QUALITY_DECISION`). Release requires `POST /quality-decisions` (decision `released|on_hold|rejected`) and `POST /release` (or decision-linked release), which creates `InventoryBalance` + `receipt` row in `stock_movements` only when batch status becomes `released`.

#### 3.2.4 Inventory & Warehouse Control (`FR-INV`)
- **FR-INV-01 (Multi-Warehouse Balances & Read APIs):** `GET /api/v1/inventory/warehouses`, `GET /api/v1/inventory` (balances with `on_hand`, `reserved`, computed `available = on_hand - reserved`, `expiry_date`, `batch_status`), `GET /api/v1/inventory/movements`, and `GET /api/v1/inventory/adjustment-options` are accessible to `owner`, `factory`, `warehouse`.
- **FR-INV-02 (Append-Only Ledger — `B5`):** Every receipt, reserve, release, dispatch, return restock, and adjustment inserts an idempotent row in `stock_movements` keyed by unique `operation_key`. No endpoint mutates or deletes historical movement rows.
- **FR-INV-03 (Transactional FEFO Reservation — `B1`, `B2`, `B3`, `B4`):** `reserve_stock_fefo` locks eligible `inventory_balances` rows (`SELECT ... FOR UPDATE` on PostgreSQL) where `warehouse.is_active == true`, `batch.status == 'released'`, `batch.expiry_date >= today + min_shelf_days`, and `on_hand - reserved > 0`, ordered by `batch.expiry_date ASC, batch.id ASC`. Multi-line orders sort items by `variant_id` to prevent deadlocks (`D-025`) and pass `commit=False` so failure on any line rolls back all allocations atomically (`D-024`).
- **FR-INV-04 (Database Non-Negative Constraints — `B4`):** `inventory_balances` enforces `on_hand >= 0`, `reserved >= 0`, `reserved <= on_hand`, and `UNIQUE (warehouse_id, batch_id)`.
- **FR-INV-05 (Expiry & Low-Stock Alerts):** `GET /api/v1/inventory/alerts/expiry` (1–365 day lookahead) and `GET /api/v1/inventory/alerts/low-stock` (configurable `threshold`) evaluate only `released`, non-expired batches in active warehouses (`B2`).
- **FR-INV-06 (Audited Stock Adjustments):** `POST /api/v1/inventory/adjustments` (`owner`, `warehouse`) requires a valid `reason_category` and non-zero `qty_delta`, refuses adjustments that drop `on_hand < reserved` or `on_hand < 0`, records `adjustment_in` or `adjustment_out` in `stock_movements`, and writes an `AuditLog` entry.

#### 3.2.5 Orders, Invoices, Shipments & Returns (`FR-ORD`)
- **FR-ORD-01 (Order Creation & Composite Idempotency):** `POST /api/v1/orders` (`consumer`, `dealer`, `distributor`, `owner`) caps orders at 50 line items and 10,000 quantity per line, enforces `UNIQUE (customer_id, idempotency_key)` (replaying matching payloads; rejecting mismatched payloads with `409 IDEMPOTENCY_CONFLICT`), snapshots prices (`B8`, `B9`), and creates orders in `pending` status.
- **FR-ORD-02 (Order Listing & Ownership Isolation):** Customers (`consumer`, `dealer`, `distributor`) view only their own orders, invoices, and shipments (`403` on cross-customer access). Staff (`owner`, `warehouse`, `factory`) view all orders with optional `customer_id` filter.
- **FR-ORD-03 (Order State Machine — `B7`):**
  Canonical states (`app/orders/service.py`):
  - `pending -> reserved | cancelled`
  - `reserved -> packed | cancelled`
  - `packed -> dispatched | cancelled`
  - `dispatched -> delivered`
  - `delivered -> returned`
  - `cancelled -> (terminal)`
  - `returned -> (terminal)`
  *(Note: Legacy statuses `open`, `shipped`, `partially_shipped` were removed in migration `0009`.)*
  `PATCH /api/v1/orders/{id}/status` accepts **only** `delivered` (`400 USE_DEDICATED_ENDPOINT` otherwise). All mutations acquire `.with_for_update(of=Order)` row locks.
- **FR-ORD-04 (Fulfilment & Single-Release Cancellation — `B6`):**
  - `POST /orders/{id}/reserve` (`owner`, `warehouse`): allocates stock via FEFO.
  - `POST /orders/{id}/pack` (`owner`, `warehouse`): moves `reserved -> packed`.
  - `POST /orders/{id}/dispatch` (`owner`, `warehouse`): consumes active reservations, decrements `on_hand` and `reserved`, inserts `dispatch` stock movements, and automatically creates an `Invoice` and `Shipment` (`manifested` / `dispatched` event).
  - `POST /orders/{id}/cancel` (customer for own order, or `owner`/`warehouse`): cancels `pending`/`reserved`/`packed` orders and releases any `active` reservations exactly once (`status -> released`, `release` movement).
- **FR-ORD-05 (Return Quarantine & Inspection Decision — `B7`):** `POST /orders/{id}/return` (`owner`, `warehouse`) transitions `delivered -> returned` without modifying `on_hand` stock (quarantine). `POST /orders/{id}/return-decision` (`owner`, `warehouse`, `factory`) records `restock`, `quarantine`, or `scrap` per batch up to the ordered variant quantity; only `restock` on a `released`, non-expired batch in an active warehouse increments stock via `stock_movements`.
- **FR-ORD-06 (Simulated Invoices & Payments — `D-009`):** `invoices` track `unpaid`, `paid`, `refunded`, `void` statuses. `POST /orders/invoices/{id}/pay` records simulated payment methods without storing cardholder data (`rules.md` §12). Cancelled orders cannot be invoiced or paid.
- **FR-ORD-07 (Shipments & Tracking Events):** Staff create shipments (`POST /orders/{id}/shipments`), update shipment status (`manifested`, `in_transit`, `out_for_delivery`, `delivered`, `failed`, `returned`), and append location-stamped `shipment_events`.

#### 3.2.6 Public QR Batch Traceability (`FR-QR`)
- **FR-QR-01 (Token Issuance & Rotation):** `POST /api/v1/traceability/batches/{batch_id}/token` and `/token/rotate` (`owner`, `factory`) generate high-entropy URL-safe random tokens (`secrets.token_urlsafe(24)`) and record a `qr_issued` public `BatchEvent`. Raw tokens are never written to `audit_logs`.
- **FR-QR-02 (Public Allow-Listed Lookup — `B11`):** `GET /api/v1/traceability/{public_token}` (unauthenticated, rate-limited at `30` req/`60` s per IP) constructs a field-by-field allow-list response: `product_name`, `variant_sku`, `pack_size_g`, `batch_code`, `manufactured_at`, `expiry_date`, `status`, and `events` (`event_type`, `event_at`, `public_text`). Internal IDs, suppliers, costs, and customer data are never exposed.
- **FR-QR-03 (Unknown Token Handling — `B11`):** Unknown tokens return HTTP `404` (`code: "TRACEABILITY_NOT_FOUND"`, `message: "No record found."`). The UI and API never display `"Verified"` or claim physical pack authenticity.
- **FR-QR-04 (Hashed Scan Logging):** Every lookup (found or not_found) writes a `verification_scans` row storing SHA-256 `token_hash` and HMAC-SHA-256 `ip_hash` (keyed with server `jwt_secret`), never raw IP or raw tokens (`D-033`). `GET /api/v1/traceability/scans` is `owner`-only.

#### 3.2.7 Analytics & Health Monitoring (`FR-DSH`, `FR-HLT`)
- **FR-DSH-01 (Sales Summary & Synchronized CSV Export):** `GET /api/v1/analytics/sales-summary` and `GET /api/v1/analytics/sales-summary.csv` (`owner`-only) aggregate non-cancelled orders by `variant`, `product`, or `category` over `last_7_days`, `last_30_days`, `last_90_days`, `all_time`, or explicit date bounds using one shared service query.
- **FR-DSH-02 (Slow-Moving Products Report):** `GET /api/v1/analytics/slow-movers` (`owner`-only) returns lowest-selling variants paired with current eligible (`released`, non-expired, active-warehouse) stock and earliest expiring batch (`B2`).
- **FR-HLT-01 (Health & Telemetry Endpoints):** `/health` (process ping), `/api/v1/health/live`, `/api/v1/health/ready`, `/api/v1/health/db` (public checks verifying DB connectivity without leaking system metadata), and `/api/v1/health/detailed` (`owner`-only runtime/OS telemetry).

#### 3.2.8 AI Forecasting, RAG Assistant & Dealer Reorder Agent (`FR-AI`)
- **FR-AI-01 (Demand Forecasting & Honest Evaluation — `D-015`, `D-027`, `D-028`):** `GET /api/v1/ai/forecasts` and `GET /api/v1/ai/forecasts/series` (`owner`, `warehouse`, `factory`) evaluate `seasonal_naive`, `moving_average_3m`, and `linear_trend_seasonal` chronologically (zero future leakage) and compute `MAE`, `RMSE`, `MAPE` (excluding zero-demand months), and `MASE`. Based on 24 months of synthetic history and rolling-origin backtesting (`docs/forecast-evaluation/EVALUATION_REPORT.md`), `seasonal_naive` remains the production forecast (`notes` and `is_synthetic` caveat exposed).
- **FR-AI-02 (Transparent Reorder & Expiry-Risk Recommendations):** `GET /api/v1/ai/recommendations/reorder` computes `reorder_point = forecast_demand_lead_time + safety_stock` and recommends `target_cover - available` using real B2-eligible stock and forecast inputs (`forecast_source` exposed). `GET /api/v1/ai/recommendations/expiry-risk` compares batch stock to forecast demand until expiry and suggests dispatch priority or review actions.
- **FR-AI-03 (Grounded RAG Assistant — `rules.md` §8):** `POST /api/v1/ai/chat` (authenticated, rate-limited `20` req/`60` s) retrieves chunks from `backend/app/ai/rag/knowledge_base/`, validates returned citations against retrieved source titles (`D-035`), and returns `"I don't have approved information on that."` when no relevant approved source exists.
- **FR-AI-04 (Whitelisted Permission-Checked Agent Tools — `rules.md` §8):** `POST /api/v1/ai/agent/query` (rate-limited `30` req/`60` s) accepts natural-language queries, maps intents through `LLMAdapter` to strictly whitelisted tools (`check_stock`, `get_sales_summary`, `get_slow_movers`, `get_dealer_history`, `create_order_draft`), validates Pydantic schemas, enforces caller role/ownership (`owner` vs `dealer`/`distributor`), and logs every invocation (`success`, `error`, `denied`) to `ai_tool_runs`. The LLM never constructs or executes SQL.
- **FR-AI-05 (Human-in-the-Loop Order Draft Lifecycle — `D-012`, `D-026`):** `create_order_draft` creates an `OrderDraft` in `draft` status with role-resolved `unit_price` (`B9`, `B12`). Callers review (`GET /ai/drafts`, `GET /ai/drafts/{id}`), edit (`PATCH /ai/drafts/{id}`, enforcing 10,000 qty cap), reject (`POST /ai/drafts/{id}/reject`), or approve (`POST /ai/drafts/{id}/approve`). Approval locks the draft (`FOR UPDATE`), blocks empty or inactive-variant drafts, creates a real `Order` with idempotency, attempts FEFO reservation, and explicitly reports `reservation_status` + `reservation_message`.

---

### 3.3 Non-Functional Requirements

| Category | Requirement ID | Specification |
|---|---|---|
| **Security** | `NFR-SEC-01` | Passwords hashed with `bcrypt`; HS256 JWTs require non-default `>=32` char `JWT_SECRET` outside `environment=local` (`D-019`). |
| **Security** | `NFR-SEC-02` | SQLAlchemy parameterised queries only; Pydantic input validation across all payloads; `TRUST_PROXY_HEADERS=false` default prevents rate-limiter IP spoofing (`D-018`). |
| **Security** | `NFR-SEC-03` | Secrets and LLM keys live exclusively in backend environment variables (`.env` gitignored; `.env.example` committed); never in frontend code or repo (`rules.md` §4). |
| **Security** | `NFR-SEC-04` | Error responses mask stack traces; OWASP API Top 10 defenses verified in `tests/test_security_hardening.py`. |
| **Data Integrity** | `NFR-DAT-01` | All schema changes via Alembic migrations; FK `RESTRICT`/`CASCADE`, `NOT NULL`, `UNIQUE`, and `CHECK` constraints enforced at DB layer. |
| **Data Integrity** | `NFR-DAT-02` | Atomic multi-line transactions with deterministic `variant_id` lock ordering (`D-025`) prevent deadlocks and overselling. |
| **Data Integrity** | `NFR-DAT-03` | All currency and weight quantities use fixed-precision `Decimal` / `NUMERIC` (`B12`). |
| **Performance** | `NFR-PRF-01` | Prototype target: list/read endpoints respond within `500 ms` under demo dataset load (100 products, 500 variants, 10,000 synthetic orders) with eager loading (`selectinload`/`joinedload`) avoiding N+1 queries. |
| **Usability** | `NFR-USA-01` | Responsive desktop/tablet/mobile UI (`640px`, `1024px`, `1280px` breakpoints), WCAG AA (`>=4.5:1`) contrast verified in tokens spec, keyboard focus rings, reduced-motion fallback. |
| **Maintainability** | `NFR-MNT-01` | Python formatted with `black` (line length 100) and linted with `ruff`; TypeScript strict mode (`tsc --noEmit`); modular monolith boundaries. |
| **Reproducibility** | `NFR-REP-01` | Clean machine setup documented in `README.md` & `docs/LOCAL_RUN_GUIDE.md`; deterministic tests (`pytest`, `node --test`) and CI pipeline (`.github/workflows/ci.yml`). |
| **Data Honesty** | `NFR-HON-01` | Synthetic data labelled in CSV manifests, evaluation reports, and UI badges; placeholder quality bounds never fabricated (`D-032`). |

---

## 4. Verification & Acceptance Criteria Traceability

Every functional requirement and invariant `B1`–`B12` maps to automated test suites documented in [`docs/testing/REQUIREMENTS_TRACEABILITY_MATRIX.md`](../testing/REQUIREMENTS_TRACEABILITY_MATRIX.md) and [`docs/testing/TEST_EXECUTION_REPORT.md`](../testing/TEST_EXECUTION_REPORT.md), including:
- 6-role RBAC route matrix (`test_permissions.py`, `test_empirical_m1_rbac_and_migrations.py`)
- FEFO, held/expired exclusion, and single-unit concurrency (`test_inventory_service.py`, `test_concurrency.py`, `test_transaction_atomicity.py`)
- Order hardening, idempotency, invoices, shipments, return decisions (`test_orders_fulfillment.py`, `test_orders_hardening.py`, `test_invoices_and_shipments.py`)
- Public QR allow-list, unknown token `"No record found"`, scan hashing (`test_traceability.py`)
- AI RAG citations, prompt-injection safety, tool RBAC, draft lifecycle, forecast backtesting (`test_ai_endpoints.py`, `test_ai_review_fixes.py`, `test_forecast_evaluation.py`)
- OpenAPI & documentation consistency (`test_m0_m1_docs_and_contracts.py`)
