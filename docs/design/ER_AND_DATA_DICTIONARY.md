# Entity-Relationship Diagrams, Table List & Data Dictionary — Yashoda SpiceChain AI

**Document ID:** `YSC-EDD-1.0`  
**Task:** `T-011` (M1 — Design)  
**Source of Truth:** SQLAlchemy 2.0 ORM (`backend/app/*/models.py`) and Alembic Migrations `0001`–`0011` (`backend/alembic/versions/`), verified by `backend/scripts/check_migrations.py` (`39` tables total: `38` application tables + `alembic_version`).

---

## 1. Master Table List (39 Tables)

| # | Table Name | Domain Module | Migration | Purpose |
|---:|---|---|---|---|
| 1 | `roles` | `auth` | `0001` | 6 canonical RBAC roles (`owner`, `factory`, `warehouse`, `distributor`, `dealer`, `consumer`) |
| 2 | `users` | `auth` | `0001` | Platform accounts with bcrypt hashes, role FK, and active flag |
| 3 | `audit_logs` | `audit` | `0001` | Immutable audit trail for sensitive mutations (`before`/`after` JSONB snapshots) |
| 4 | `categories` | `catalog` | `0002` | Product categories (e.g., Blended Masalas, Pure Spices, Whole Spices) |
| 5 | `products` | `catalog` | `0002` | Master spice product catalog entries |
| 6 | `product_variants` | `catalog` | `0002` | Pack-size SKUs (`pack_size_g`, unique `sku`, validated `image_url`) |
| 7 | `price_lists` | `catalog` | `0002` | Role pricing tiers (`MRP`, `DEALER`, `DISTRIBUTOR`) |
| 8 | `price_list_items` | `catalog` | `0002` | Effective-dated variant prices (`valid_from`, `NUMERIC(12,2)`) |
| 9 | `suppliers` | `procurement` | `0007` | Raw-material suppliers with active status |
| 10 | `raw_materials` | `procurement` | `0007` | Raw ingredients (whole spices, packaging, etc.) with base unit |
| 11 | `material_lots` | `procurement` | `0007` | Individual received raw-material lots (`quantity`, `unit_cost`, `expiry_date`) |
| 12 | `material_receipts` | `procurement` | `0007` | Goods-received notes (GRN) per supplier delivery |
| 13 | `material_receipt_lines` | `procurement` | `0007` | Line items tying a receipt to the `material_lots` row created |
| 14 | `production_plans` | `production` | `0007` | Planned production runs for a `product_variants` SKU |
| 15 | `production_batches` | `inventory`/`production` | `0003`, `0007` | Production runs with lifecycle `status`, `manufactured_at`, `expiry_date`, `public_token`, `planned_qty`, `actual_qty` |
| 16 | `production_stages` | `production` | `0007` | Ordered processing stages per batch (6 canonical stages) |
| 17 | `quality_parameters` | `production` | `0007` | Measurable quality metrics; `min_value`/`max_value` nullable (`is_placeholder=true` until sponsor confirms bounds) |
| 18 | `quality_checks` | `production` | `0007` | Measured batch parameter values; `passed` nullable when bounds are unset |
| 19 | `quality_decisions` | `production` | `0007` | Formal batch quality disposition (`released`, `on_hold`, `rejected`) |
| 20 | `batch_material_lots` | `production` | `0011` | Many-to-many lineage linking raw `material_lots` consumed to `production_batches` |
| 21 | `coa_analyses` | `production` | `0011` | Magic-byte verified supplier COA extraction and quality parameter comparison awaiting human QC |
| 22 | `warehouses` | `inventory` | `0003` | Physical/logical storage hubs (`is_primary`, `is_active`) |
| 23 | `inventory_balances` | `inventory` | `0003` | Current `(warehouse_id, batch_id)` stock (`on_hand`, `reserved`, `available = on_hand - reserved`) |
| 24 | `stock_reservations` | `inventory` | `0003` | Batch-level allocations linked to `order_items` (`active`, `released`, `consumed`) |
| 25 | `stock_movements` | `inventory` | `0003` | Append-only stock ledger (`receipt`, `reserve`, `release`, `dispatch`, `adjustment_in`, `adjustment_out`) |
| 26 | `orders` | `orders` | `0003`, `0005`, `0009`, `0010` | Customer/partner orders with status state machine, delivery address, payment mode, and composite idempotency |
| 27 | `order_items` | `orders` | `0003`, `0005` | Order lines with immutable `unit_price_snapshot` (`B8`) and `price_list_code` |
| 28 | `invoices` | `orders` | `0009`, `0010` | One-to-one order invoices with Razorpay/Pay-on-Delivery references and payment status |
| 29 | `shipments` | `orders` | `0009` | Logistics consignments tied to an order |
| 30 | `shipment_events` | `orders` | `0009` | Ordered tracking timeline events for a shipment |
| 31 | `user_addresses` | `orders` | `0010` | Saved checkout delivery addresses remembered per customer account |
| 32 | `batch_events` | `traceability` | `0008` | Public-safe recorded milestones for a `production_batches` record |
| 33 | `verification_scans` | `traceability` | `0008` | Audit log of QR lookups storing SHA-256 `token_hash` and HMAC-SHA-256 `ip_hash` |
| 34 | `recall_investigations` | `traceability` | `0011` | Human-approved recall impact reports, lineage snapshots, and partner notification drafts |
| 35 | `ai_tool_runs` | `ai` | `0004` | Audit log of every AI agent tool call (`success`, `error`, `denied`) |
| 36 | `sales_forecasts` | `ai` | `0004` | Monthly predicted demand quantities per variant and model |
| 37 | `forecast_evaluations` | `ai` | `0004`, `0006`, `0011` | Chronological backtest error metrics (`mae`, `rmse`, `mape`, `mase`, `wape`) |
| 38 | `order_drafts` | `ai` | `0004` | Human-in-the-loop AI reorder drafts (`draft`, `approved`, `rejected`) |
| 39 | `alembic_version` | *(system)* | `0001`–`0011` | Alembic migration head tracker (`version_num VARCHAR(32)`) |

> **Schema Conventions:**
> - **Primary Keys:** UUIDv4 strings stored as `VARCHAR(36)` for cross-dialect PostgreSQL/SQLite portability.
> - **Decimal Precision (`B12`):** Currency (`NUMERIC(12, 2)`), stock/quantities (`NUMERIC(14, 3)`), and quality/forecast metrics (`NUMERIC(12, 4)`).
> - **JSON Columns:** Native `JSONB` on PostgreSQL with `.with_variant(JSONB, "postgresql")` falling back to `JSON` on SQLite.

---

## 2. Entity-Relationship (ER) Diagrams

### 2.1 End-to-End Core Relationship Map
```mermaid
erDiagram
    roles ||--o{ users : "assigns"
    users ||--o{ audit_logs : "performs (actor_id)"
    users ||--o{ orders : "places (customer_id)"
    users ||--o{ order_drafts : "owns (customer_id)"
    users ||--o{ ai_tool_runs : "invokes (user_id)"

    categories ||--o{ products : "groups"
    products ||--o{ product_variants : "has SKUs"
    price_lists ||--o{ price_list_items : "contains"
    product_variants ||--o{ price_list_items : "priced in"

    suppliers ||--o{ material_lots : "supplies"
    suppliers ||--o{ material_receipts : "delivers"
    raw_materials ||--o{ material_lots : "categorises"
    material_receipts ||--o{ material_receipt_lines : "contains"
    material_lots ||--o{ material_receipt_lines : "created by"

    product_variants ||--o{ production_plans : "scheduled for"
    product_variants ||--o{ production_batches : "produced as"
    production_batches ||--o{ production_stages : "progresses through"
    production_batches ||--o{ quality_checks : "measured in"
    quality_parameters ||--o{ quality_checks : "defines"
    production_batches ||--o{ quality_decisions : "governed by"

    warehouses ||--o{ inventory_balances : "stores"
    production_batches ||--o{ inventory_balances : "stocked in"
    inventory_balances ||--o{ stock_reservations : "reserves"
    inventory_balances ||--o{ stock_movements : "audited by"
    warehouses ||--o{ stock_movements : "records"
    production_batches ||--o{ stock_movements : "tracks"

    orders ||--o{ order_items : "contains"
    product_variants ||--o{ order_items : "ordered as"
    order_items ||--o{ stock_reservations : "allocated via FEFO"
    orders ||--o| invoices : "billed by"
    orders ||--o{ shipments : "fulfilled via"
    shipments ||--o{ shipment_events : "tracks"

    production_batches ||--o{ batch_events : "publishes"
    production_batches ||--o{ verification_scans : "scanned in (nullable)"

    product_variants ||--o{ sales_forecasts : "forecasted in"
    product_variants ||--o{ forecast_evaluations : "evaluated in (nullable)"
```

### 2.2 Procurement, Production & Quality Sub-Domain
```mermaid
erDiagram
    suppliers {
        varchar id PK
        varchar code UK
        varchar name
        boolean is_active
    }
    raw_materials {
        varchar id PK
        varchar code UK
        varchar name
        varchar unit
    }
    material_receipts {
        varchar id PK
        varchar receipt_no UK
        varchar supplier_id FK
        varchar received_by FK
        date received_on
    }
    material_receipt_lines {
        varchar id PK
        varchar receipt_id FK
        varchar material_lot_id FK
        numeric quantity
        numeric unit_cost
    }
    material_lots {
        varchar id PK
        varchar lot_code UK
        varchar supplier_id FK
        varchar raw_material_id FK
        numeric quantity
        numeric unit_cost
        date received_on
        date expiry_date
    }
    production_plans {
        varchar id PK
        varchar plan_no UK
        varchar variant_id FK
        numeric planned_qty
        date planned_start
        date planned_end
        varchar status
        varchar created_by FK
    }
    production_batches {
        varchar id PK
        varchar variant_id FK
        varchar batch_code UK
        date manufactured_at
        date expiry_date
        varchar status
        varchar public_token UK
        numeric planned_qty
        numeric actual_qty
    }
    production_stages {
        varchar id PK
        varchar batch_id FK
        varchar stage_name
        int sequence
        varchar status
    }
    quality_parameters {
        varchar id PK
        varchar code UK
        varchar name
        varchar unit
        numeric min_value
        numeric max_value
        boolean is_placeholder
    }
    quality_checks {
        varchar id PK
        varchar batch_id FK
        varchar parameter_id FK
        numeric measured_value
        boolean passed
        varchar checked_by FK
    }
    quality_decisions {
        varchar id PK
        varchar batch_id FK
        varchar decision
        varchar decided_by FK
    }

    suppliers ||--o{ material_receipts : "receives from"
    suppliers ||--o{ material_lots : "origin"
    raw_materials ||--o{ material_lots : "material"
    material_receipts ||--o{ material_receipt_lines : "lines"
    material_lots ||--o{ material_receipt_lines : "creates lot"
    production_batches ||--o{ production_stages : "6 stages"
    production_batches ||--o{ quality_checks : "checked"
    quality_parameters ||--o{ quality_checks : "parameter"
    production_batches ||--o{ quality_decisions : "decided"
```

> **Implementation Note:** `production_batches` does not store a physical `plan_id` FK column; `app.production.service.create_batch_from_plan` reads `variant_id` and `planned_qty` from `production_plans` and transitions the plan status to `in_progress`.

---

## 3. Complete Data Dictionary (All 39 Tables)

### 3.1 Auth & Audit (`roles`, `users`, `audit_logs`)

#### `roles`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `name` | `VARCHAR(50)` | NO | — | `UNIQUE` | Canonical role (`owner`, `factory`, `warehouse`, `distributor`, `dealer`, `consumer`) |

#### `users`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `email` | `VARCHAR(320)` | NO | — | `UNIQUE`, `INDEX (ix_users_email)` | Lowercased login email |
| `password_hash` | `VARCHAR(128)` | NO | — | — | Bcrypt password hash (`rules.md` §4) |
| `full_name` | `VARCHAR(200)` | NO | — | — | User display name |
| `role_id` | `VARCHAR(36)` | NO | — | `FK -> roles.id` | Assigned canonical role |
| `is_active` | `BOOLEAN` | NO | `true` | — | Deactivated users fail auth checks (`403`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Last modification timestamp |

#### `audit_logs`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `actor_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id` | Authenticated user performing action |
| `action` | `VARCHAR(100)` | NO | — | — | Action identifier (e.g., `PRICE_CHANGE`, `ADJUST_STOCK`, `ORDER_RETURN_DECISION`) |
| `entity` | `VARCHAR(100)` | NO | — | — | Target table/domain name |
| `entity_id` | `VARCHAR(36)` | YES | `NULL` | — | Target record UUID |
| `before` | `JSONB` | YES | `NULL` | — | State snapshot before change |
| `after` | `JSONB` | YES | `NULL` | — | State snapshot after change |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Immutable log timestamp |

---

### 3.2 Catalog & Role Pricing (`categories`, `products`, `product_variants`, `price_lists`, `price_list_items`)

#### `categories`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `name` | `VARCHAR(100)` | NO | — | `UNIQUE`, `INDEX (ix_categories_name)` | Category name |
| `description` | `TEXT` | YES | `NULL` | — | Category summary |

#### `products`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `name` | `VARCHAR(200)` | NO | — | `INDEX (ix_products_name)` | Product display name |
| `category_id` | `VARCHAR(36)` | NO | — | `FK -> categories.id` | Category FK |
| `description` | `TEXT` | YES | `NULL` | — | Product description |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active visibility flag |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `product_variants`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `product_id` | `VARCHAR(36)` | NO | — | `FK -> products.id` | Parent product FK |
| `sku` | `VARCHAR(50)` | NO | — | `UNIQUE`, `INDEX (ix_product_variants_sku)` | Unique SKU code (e.g., `GM-100G`) |
| `pack_size_g` | `INTEGER` | NO | — | — | Net pack weight in grams |
| `image_url` | `VARCHAR(500)` | YES | `NULL` | — | Validated local `/...` or `http(s)://...` image path |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active SKU flag |

#### `price_lists`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `name` | `VARCHAR(50)` | NO | — | `UNIQUE` | Canonical list name (`MRP`, `DEALER`, `DISTRIBUTOR`) |
| `description` | `VARCHAR(200)` | YES | `NULL` | — | Tier description |

#### `price_list_items`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `price_list_id` | `VARCHAR(36)` | NO | — | `FK -> price_lists.id` | Target price tier |
| `variant_id` | `VARCHAR(36)` | NO | — | `FK -> product_variants.id`, `INDEX (ix_price_list_items_variant_id)` | Target SKU |
| `price` | `NUMERIC(12, 2)` | NO | — | — | Tier price in INR (`B12`) |
| `valid_from` | `TIMESTAMPTZ` | NO | `now()` | — | Effective timestamp; latest `<= now` wins |

---

### 3.3 Procurement (`suppliers`, `raw_materials`, `material_lots`, `material_receipts`, `material_receipt_lines`)

#### `suppliers`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `code` | `VARCHAR(60)` | NO | — | `UNIQUE`, `INDEX (ix_suppliers_code)` | Unique supplier code |
| `name` | `VARCHAR(160)` | NO | — | — | Supplier name |
| `contact_email` | `VARCHAR(320)` | YES | `NULL` | — | Contact email |
| `phone` | `VARCHAR(40)` | YES | `NULL` | — | Contact phone |
| `address` | `TEXT` | YES | `NULL` | — | Supplier address |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active supplier flag |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `raw_materials`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `code` | `VARCHAR(60)` | NO | — | `UNIQUE`, `INDEX (ix_raw_materials_code)` | Unique material code |
| `name` | `VARCHAR(160)` | NO | — | — | Raw material name |
| `unit` | `VARCHAR(30)` | NO | — | — | Unit of measure (`kg`, `g`, `unit`) |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active material flag |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `material_lots`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `lot_code` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX (ix_material_lots_lot_code)` | Unique lot identifier |
| `supplier_id` | `VARCHAR(36)` | NO | — | `FK -> suppliers.id (RESTRICT)`, `INDEX` | Source supplier |
| `raw_material_id` | `VARCHAR(36)` | NO | — | `FK -> raw_materials.id (RESTRICT)`, `INDEX` | Material type |
| `quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity > 0)` | Received lot quantity |
| `unit_cost` | `NUMERIC(12, 2)` | NO | — | `CHECK (unit_cost >= 0)` | Cost per unit (`B12`) |
| `received_on` | `DATE` | NO | — | — | Date received |
| `expiry_date` | `DATE` | YES | `NULL` | — | Optional raw material expiry |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active lot flag |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX (supplier_id, raw_material_id)` | Creation timestamp |

#### `material_receipts`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `receipt_no` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX (ix_material_receipts_receipt_no)` | Unique GRN number |
| `supplier_id` | `VARCHAR(36)` | NO | — | `FK -> suppliers.id (RESTRICT)`, `INDEX` | Delivering supplier |
| `received_on` | `DATE` | NO | — | — | Receipt date |
| `received_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Receiving staff user |
| `notes` | `TEXT` | YES | `NULL` | — | Receipt remarks |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `material_receipt_lines`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `receipt_id` | `VARCHAR(36)` | NO | — | `FK -> material_receipts.id (CASCADE)`, `INDEX` | Parent receipt |
| `material_lot_id` | `VARCHAR(36)` | NO | — | `FK -> material_lots.id (RESTRICT)`, `INDEX` | Lot created by this line |
| `quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity > 0)` | Line quantity |
| `unit_cost` | `NUMERIC(12, 2)` | NO | — | `CHECK (unit_cost >= 0)` | Line unit cost |

---

### 3.4 Production & Quality (`production_plans`, `production_batches`, `production_stages`, `quality_parameters`, `quality_checks`, `quality_decisions`)

#### `production_plans`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `plan_no` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX` | Unique plan number (`PLAN-YYYYMMDD-...`) |
| `variant_id` | `VARCHAR(36)` | NO | — | `FK -> product_variants.id (RESTRICT)`, `INDEX` | Planned SKU |
| `planned_qty` | `NUMERIC(14, 3)` | NO | — | `CHECK (planned_qty > 0)` | Target output quantity |
| `planned_start` | `DATE` | NO | — | — | Planned start date |
| `planned_end` | `DATE` | NO | — | `CHECK (planned_end >= planned_start)` | Planned end date |
| `status` | `VARCHAR(30)` | NO | `'planned'` | `INDEX` | Plan lifecycle status (`planned`, `in_progress`, `completed`, `cancelled`) |
| `created_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Creator user |
| `notes` | `TEXT` | YES | `NULL` | — | Plan notes |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX (variant_id, status)` | Creation timestamp |

#### `production_batches`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `variant_id` | `VARCHAR(36)` | NO | — | `FK -> product_variants.id (RESTRICT)` | Produced SKU |
| `batch_code` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX` | Unique batch code |
| `manufactured_at` | `DATE` | YES | `NULL` | — | Manufacture date |
| `expiry_date` | `DATE` | NO | — | `CHECK (manufactured_at IS NULL OR expiry_date >= manufactured_at)` | Batch expiry date used by FEFO |
| `status` | `VARCHAR(20)` | NO | `'draft'` | `CHECK (status IN ('draft','in_production','quality_pending','released','on_hold','rejected','cancelled'))` | Canonical lifecycle state (`D-031`) |
| `public_token` | `VARCHAR(128)` | YES | `NULL` | `UNIQUE` | High-entropy random public QR token |
| `planned_qty` | `NUMERIC(14, 3)` | YES | `NULL` | — | Planned batch quantity (added in migration `0007`) |
| `actual_qty` | `NUMERIC(14, 3)` | YES | `NULL` | — | Measured produced output quantity (added in migration `0007`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX ix_batches_variant_expiry (variant_id, expiry_date, id)` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

#### `production_stages`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (CASCADE)`, `INDEX` | Parent batch |
| `stage_name` | `VARCHAR(60)` | NO | — | — | Stage (`material_preparation`, `mixing`, `drying`, `milling`, `packing`, `quality_control`) |
| `sequence` | `INTEGER` | NO | — | `CHECK (sequence >= 0)`, `UNIQUE (batch_id, sequence)` | 1-based stage order |
| `status` | `VARCHAR(30)` | NO | `'pending'` | `INDEX` | Stage status (`pending`, `in_progress`, `completed`) |
| `started_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Stage start time |
| `completed_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Stage completion time |
| `notes` | `TEXT` | YES | `NULL` | — | Stage notes |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX (batch_id, sequence)` | Creation timestamp |

#### `quality_parameters`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `code` | `VARCHAR(60)` | NO | — | `UNIQUE`, `INDEX` | Parameter code |
| `name` | `VARCHAR(160)` | NO | — | — | Parameter display name |
| `unit` | `VARCHAR(30)` | NO | — | — | Measurement unit (`%`, `ppm`, etc.) |
| `min_value` | `NUMERIC(12, 4)` | YES | `NULL` | `CHECK (min_value IS NULL OR max_value IS NULL OR min_value <= max_value)` | Lower bound; `NULL` until sponsor supplies (`D-032`) |
| `max_value` | `NUMERIC(12, 4)` | YES | `NULL` | *(same range check)* | Upper bound; `NULL` until sponsor supplies (`D-032`) |
| `is_placeholder` | `BOOLEAN` | NO | `true` | — | Flag marking bounds as unconfirmed placeholder |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active flag |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `quality_checks`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (CASCADE)`, `INDEX` | Measured batch |
| `parameter_id` | `VARCHAR(36)` | NO | — | `FK -> quality_parameters.id (RESTRICT)`, `INDEX` | Quality parameter |
| `measured_value` | `NUMERIC(12, 4)` | NO | — | — | Recorded lab measurement |
| `passed` | `BOOLEAN` | YES | `NULL` | — | Verdict (`NULL` when parameter is an unjudged placeholder) |
| `checked_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Inspector user |
| `checked_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX (batch_id, parameter_id)` | Inspection timestamp |
| `notes` | `TEXT` | YES | `NULL` | — | Inspection remarks |

#### `quality_decisions`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (CASCADE)`, `INDEX` | Target batch |
| `decision` | `VARCHAR(20)` | NO | — | `CHECK (decision IN ('released', 'on_hold', 'rejected'))`, `INDEX` | Formal quality disposition (`B1`) |
| `remarks` | `TEXT` | YES | `NULL` | — | Decision remarks |
| `decided_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Approver user |
| `decided_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX (batch_id, decided_at)` | Decision timestamp |

#### `batch_material_lots`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (CASCADE)`, `UNIQUE (batch_id, material_lot_id)`, `INDEX` | Target production batch |
| `material_lot_id` | `VARCHAR(36)` | NO | — | `FK -> material_lots.id (RESTRICT)`, `UNIQUE (batch_id, material_lot_id)`, `INDEX` | Consumed raw material lot |
| `quantity_used` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity_used > 0)` | Quantity drawn from the raw lot |
| `notes` | `TEXT` | YES | `NULL` | — | Lineage remarks |
| `created_by` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)` | Recording staff user |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `coa_analyses`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> production_batches.id (SET NULL)`, `INDEX` | Optional linked batch |
| `supplier_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> suppliers.id (SET NULL)`, `INDEX` | Optional linked supplier |
| `original_filename` | `VARCHAR(255)` | NO | — | — | Sanitized original upload name |
| `stored_filename` | `VARCHAR(255)` | NO | — | — | UUID-renamed file stored outside static web root |
| `content_type` | `VARCHAR(80)` | NO | — | — | Magic-byte verified MIME type (`application/pdf`, `image/png`, `image/jpeg`) |
| `file_size_bytes` | `INTEGER` | NO | — | `CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)` | Uploaded file size in bytes (max 5 MB) |
| `file_sha256` | `VARCHAR(64)` | NO | — | — | SHA-256 digest of uploaded COA bytes |
| `extracted_data` | `JSONB` | NO | `{}` | — | Structured JSON extraction (treated as untrusted input) |
| `threshold_comparison` | `JSONB` | NO | `[]` | — | Comparison rows against `quality_parameters` (`is_placeholder` respected) |
| `ai_summary` | `TEXT` | NO | — | — | Human-review summary note |
| `overall_status` | `VARCHAR(30)` | NO | `'review_required'` | `CHECK (overall_status IN ('review_required','approved','rejected'))` | QC review state |
| `safety_warning` | `TEXT` | NO | — | — | Mandatory non-safety-claim notice (`rules.md` §12) |
| `uploaded_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Uploading staff user |
| `reviewed_by` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)` | Human QC approver/reviewer |
| `review_remarks` | `TEXT` | YES | `NULL` | — | Reviewer comments |
| `reviewed_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Review timestamp |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

---

### 3.5 Inventory & FEFO (`warehouses`, `inventory_balances`, `stock_reservations`, `stock_movements`)

#### `warehouses`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `code` | `VARCHAR(60)` | NO | — | `UNIQUE`, `INDEX` | Warehouse code (e.g., `WH-CENTRAL-01`) |
| `name` | `VARCHAR(160)` | NO | — | — | Warehouse name |
| `is_primary` | `BOOLEAN` | NO | `false` | — | Default primary warehouse indicator |
| `is_active` | `BOOLEAN` | NO | `true` | — | Active warehouse flag (inactive excluded from FEFO & alerts) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `inventory_balances`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `warehouse_id` | `VARCHAR(36)` | NO | — | `FK -> warehouses.id (RESTRICT)`, `UNIQUE (warehouse_id, batch_id)` | Warehouse FK |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (RESTRICT)`, `INDEX (warehouse_id, batch_id)` | Batch FK |
| `on_hand` | `NUMERIC(14, 3)` | NO | `0` | `CHECK (on_hand >= 0)`, `CHECK (reserved <= on_hand)` | Physical stock balance (`B4`) |
| `reserved` | `NUMERIC(14, 3)` | NO | `0` | `CHECK (reserved >= 0)`, `CHECK (reserved <= on_hand)` | Currently reserved stock (`B4`) |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Last update timestamp |

#### `stock_reservations`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `order_item_id` | `VARCHAR(36)` | NO | — | `FK -> order_items.id (RESTRICT)`, `INDEX (order_item_id, status)` | Reserved order line |
| `balance_id` | `VARCHAR(36)` | NO | — | `FK -> inventory_balances.id (RESTRICT)`, `INDEX (balance_id, status)` | Source batch balance |
| `quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity > 0)` | Reserved quantity |
| `status` | `VARCHAR(16)` | NO | `'active'` | `CHECK (status IN ('active','released','consumed'))` | Reservation state (`B6`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Allocation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

#### `stock_movements`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `warehouse_id` | `VARCHAR(36)` | NO | — | `FK -> warehouses.id (RESTRICT)`, `INDEX (warehouse_id, created_at)` | Target warehouse |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (RESTRICT)`, `INDEX (batch_id, created_at)` | Target batch |
| `balance_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> inventory_balances.id (RESTRICT)` | Associated balance row |
| `movement_type` | `VARCHAR(24)` | NO | — | `CHECK (movement_type IN ('receipt','reserve','release','dispatch','adjustment_in','adjustment_out'))` | Append-only ledger event (`B5`) |
| `quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity > 0)` | Unsigned positive movement magnitude |
| `reference_type` | `VARCHAR(40)` | NO | — | — | Originating entity (`batch_release`, `order_item`, `manual_adjustment`, `return_inspection`, etc.) |
| `reference_id` | `VARCHAR(100)` | NO | — | — | Originating entity UUID/reference |
| `operation_key` | `VARCHAR(160)` | NO | — | `UNIQUE` | Idempotency key guarding against duplicate movement rows |
| `reason_category` | `VARCHAR(60)` | YES | `NULL` | — | Mandatory category on manual adjustments |
| `notes` | `TEXT` | YES | `NULL` | — | Movement remarks |
| `actor_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)` | Staff actor |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Immutable timestamp |

---

### 3.6 Orders, Invoices & Shipments (`orders`, `order_items`, `invoices`, `shipments`, `shipment_events`)

#### `orders`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `order_number` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX` | Unique order reference (`ORD-YYYYMMDD-...`) |
| `customer_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)`, `INDEX` | Ordering user |
| `order_type` | `VARCHAR(30)` | NO | `'sales'` | — | Standardized order type |
| `status` | `VARCHAR(30)` | NO | `'pending'` | `CHECK (status IN ('pending','reserved','packed','dispatched','delivered','cancelled','returned'))` | Canonical order state (`B7`) |
| `idempotency_key` | `VARCHAR(128)` | YES | `NULL` | `UNIQUE (customer_id, idempotency_key)`, `INDEX` | Per-customer replay key (`0009`) |
| `total_amount` | `NUMERIC(12, 2)` | NO | `0.00` | `CHECK (total_amount >= 0)` | Sum of line totals (`B12`) |
| `currency` | `VARCHAR(3)` | NO | `'INR'` | — | ISO currency code |
| `recipient_name` | `VARCHAR(120)` | YES | `NULL` | — | Delivery recipient name (`0010`) |
| `shipping_phone` | `VARCHAR(20)` | YES | `NULL` | — | Delivery contact phone (`0010`) |
| `shipping_address_line1` | `VARCHAR(200)` | YES | `NULL` | — | Delivery address line 1 (`0010`) |
| `shipping_address_line2` | `VARCHAR(200)` | YES | `NULL` | — | Delivery address line 2 (`0010`) |
| `shipping_city` | `VARCHAR(100)` | YES | `NULL` | — | Delivery city (`0010`) |
| `shipping_state` | `VARCHAR(100)` | YES | `NULL` | — | Delivery state (`0010`) |
| `shipping_postal_code` | `VARCHAR(12)` | YES | `NULL` | — | Delivery 6-digit PIN (`0010`) |
| `payment_method_preference` | `VARCHAR(30)` | YES | `NULL` | `CHECK (payment_method_preference IS NULL OR payment_method_preference IN ('razorpay_online','pay_on_delivery'))` | Checkout payment preference (`0010`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Order placement timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Last update timestamp |

#### `order_items`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `order_id` | `VARCHAR(36)` | NO | — | `FK -> orders.id (CASCADE)`, `INDEX` | Parent order |
| `variant_id` | `VARCHAR(36)` | NO | — | `FK -> product_variants.id (RESTRICT)`, `INDEX` | Ordered SKU |
| `quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (quantity > 0)` | Ordered quantity |
| `unit_price_snapshot` | `NUMERIC(12, 2)` | NO | `0.00` | `CHECK (unit_price_snapshot >= 0)` | Immutable role-resolved unit price (`B8`, `B9`) |
| `price_list_code` | `VARCHAR(30)` | NO | `'MRP'` | — | Price tier captured (`MRP`, `DEALER`, `DISTRIBUTOR`) |
| `line_total` | `NUMERIC(12, 2)` | NO | `0.00` | `CHECK (line_total >= 0)` | `quantity * unit_price_snapshot` rounded to 2dp |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Line creation timestamp |

#### `invoices`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `order_id` | `VARCHAR(36)` | NO | — | `FK -> orders.id (CASCADE)`, `UNIQUE`, `INDEX` | 1:1 linked order |
| `customer_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)`, `INDEX` | Customer reference |
| `invoice_number` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX` | Unique invoice number |
| `total_amount` | `NUMERIC(12, 2)` | NO | `0.00` | `CHECK (total_amount >= 0)` | Invoice total (`B12`) |
| `currency` | `VARCHAR(3)` | NO | `'INR'` | — | ISO currency code |
| `payment_status` | `VARCHAR(30)` | NO | `'unpaid'` | `CHECK (payment_status IN ('unpaid','paid','refunded','void'))`, `INDEX` | Simulated payment state |
| `payment_method` | `VARCHAR(50)` | YES | `NULL` | — | Payment method (`razorpay_card`, `razorpay_upi`, `razorpay_netbanking`, `pay_on_delivery`, simulated) |
| `payment_reference` | `VARCHAR(128)` | YES | `NULL` | — | Payment gateway / simulated transaction reference (zero card data stored) |
| `razorpay_order_id` | `VARCHAR(80)` | YES | `NULL` | `INDEX (ix_invoices_razorpay_order_id)` | Razorpay / simulator order reference (`0010`) |
| `razorpay_payment_id` | `VARCHAR(80)` | YES | `NULL` | — | Verified Razorpay / simulator payment ID (`0010`) |
| `paid_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Payment timestamp |
| `notes` | `VARCHAR(255)` | YES | `NULL` | — | Invoice remarks |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

#### `shipments`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `order_id` | `VARCHAR(36)` | NO | — | `FK -> orders.id (CASCADE)`, `INDEX` | Parent order |
| `shipment_number` | `VARCHAR(80)` | NO | — | `UNIQUE`, `INDEX` | Unique shipment number |
| `carrier` | `VARCHAR(100)` | NO | — | — | Carrier name |
| `tracking_ref` | `VARCHAR(128)` | YES | `NULL` | `INDEX` | External/mock tracking reference |
| `status` | `VARCHAR(30)` | NO | `'manifested'` | `CHECK (status IN ('manifested','in_transit','out_for_delivery','delivered','failed','returned'))` | Consignment status |
| `dispatched_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Dispatch timestamp |
| `delivered_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Delivery timestamp |
| `notes` | `VARCHAR(255)` | YES | `NULL` | — | Shipment notes |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

#### `shipment_events`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `shipment_id` | `VARCHAR(36)` | NO | — | `FK -> shipments.id (CASCADE)`, `INDEX` | Parent shipment |
| `event_type` | `VARCHAR(50)` | NO | — | `CHECK (event_type IN ('manifested','dispatched','in_transit','out_for_delivery','delivered','failed','returned'))` | Logistics milestone type |
| `location` | `VARCHAR(100)` | YES | `NULL` | — | Hub / city location |
| `description` | `VARCHAR(255)` | NO | — | — | Milestone description |
| `event_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX` | Event timestamp |

#### `user_addresses`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `user_id` | `VARCHAR(36)` | NO | — | `FK -> users.id (CASCADE)`, `INDEX` | Owning customer account |
| `recipient_name` | `VARCHAR(120)` | NO | — | — | Saved recipient full name |
| `phone` | `VARCHAR(20)` | NO | — | — | Saved 10-digit Indian mobile number |
| `address_line1` | `VARCHAR(200)` | NO | — | — | Street / house / flat address line 1 |
| `address_line2` | `VARCHAR(200)` | YES | `NULL` | — | Landmark / apartment / address line 2 |
| `city` | `VARCHAR(100)` | NO | — | — | City |
| `state` | `VARCHAR(100)` | NO | — | — | State |
| `postal_code` | `VARCHAR(12)` | NO | — | — | 6-digit PIN code |
| `is_default` | `BOOLEAN` | NO | `true` | — | Default remembered checkout address |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

---

### 3.7 Public QR Traceability (`batch_events`, `verification_scans`)

#### `batch_events`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | NO | — | `FK -> production_batches.id (CASCADE)`, `INDEX` | Parent batch |
| `event_type` | `VARCHAR(30)` | NO | — | `CHECK (event_type IN ('manufactured','quality_checked','released','held','rejected','dispatched','qr_issued'))` | Recorded lifecycle milestone |
| `event_at` | `TIMESTAMPTZ` | NO | — | `INDEX`, `INDEX (batch_id, event_at, id)` | Milestone timestamp |
| `public_text` | `TEXT` | NO | — | — | Public-safe description (no supplier, cost, or customer info) |
| `actor_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)` | Recording staff member (never returned in public API) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `verification_scans`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `batch_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> production_batches.id (CASCADE)`, `INDEX` | Resolved batch (`NULL` when unknown token scanned) |
| `token_hash` | `VARCHAR(64)` | NO | — | `INDEX` | SHA-256 hex digest of scanned token |
| `scanned_at` | `TIMESTAMPTZ` | NO | — | — | Scan timestamp |
| `ip_hash` | `VARCHAR(64)` | NO | — | — | HMAC-SHA-256 hex digest of client IP (never raw IP) |
| `result` | `VARCHAR(16)` | NO | — | `CHECK (result IN ('found','not_found'))` | Lookup outcome |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Record insertion timestamp |

#### `recall_investigations`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `recall_code` | `VARCHAR(60)` | NO | — | `UNIQUE`, `INDEX` | Unique investigation identifier |
| `title` | `VARCHAR(200)` | NO | — | — | Recall investigation title |
| `trigger_type` | `VARCHAR(30)` | NO | — | `CHECK (trigger_type IN ('material_lot','production_batch','supplier'))` | Initiating source type |
| `trigger_id` | `VARCHAR(36)` | NO | — | `INDEX` | Initiating entity UUID |
| `reason` | `TEXT` | NO | — | — | Documented quality/contamination reason |
| `severity` | `VARCHAR(20)` | NO | `'high'` | `CHECK (severity IN ('low','medium','high','critical'))` | Recall severity |
| `status` | `VARCHAR(30)` | NO | `'draft'` | `CHECK (status IN ('draft','approved','notifications_sent','closed','cancelled'))` | Human-approval status (`rules.md` §8) |
| `trace_graph` | `JSONB` | NO | `{}` | — | Full upstream/downstream supply-chain lineage snapshot |
| `impact_summary` | `JSONB` | NO | `{}` | — | Quantitative exposure across batches, warehouses, and partners |
| `ai_report` | `TEXT` | NO | — | — | Structured factual recall briefing |
| `notification_drafts` | `JSONB` | NO | `[]` | — | Partner notification drafts awaiting owner approval |
| `created_by` | `VARCHAR(36)` | NO | — | `FK -> users.id (RESTRICT)`, `INDEX` | Drafting staff user |
| `approved_by` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)` | Approving owner user |
| `approved_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Approval timestamp |
| `approval_notes` | `TEXT` | YES | `NULL` | — | Owner approval notes |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Update timestamp |

---

### 3.8 AI & Forecasting (`ai_tool_runs`, `sales_forecasts`, `forecast_evaluations`, `order_drafts`)

#### `ai_tool_runs`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `user_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> users.id (SET NULL)`, `INDEX` | Invoking user |
| `tool` | `VARCHAR(80)` | NO | — | `INDEX` | Whitelisted tool name |
| `args` | `JSONB` | NO | `{}` | — | Validated tool arguments |
| `result` | `JSONB` | YES | `NULL` | — | Serialized tool response |
| `status` | `VARCHAR(20)` | NO | `'success'` | `CHECK (status IN ('success','error','denied'))` | Execution outcome |
| `error_message` | `TEXT` | YES | `NULL` | — | Error or RBAC denial message |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | `INDEX` | Invocation timestamp |

#### `sales_forecasts`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `variant_id` | `VARCHAR(36)` | NO | — | `FK -> product_variants.id (CASCADE)`, `INDEX` | Target SKU |
| `period` | `VARCHAR(20)` | NO | — | `INDEX`, `INDEX (variant_id, period, model)` | Month key (`YYYY-MM`) |
| `model` | `VARCHAR(50)` | NO | — | `INDEX` | Model identifier (`seasonal_naive`, `moving_average_3m`, `linear_trend_seasonal`) |
| `predicted_quantity` | `NUMERIC(14, 3)` | NO | — | `CHECK (predicted_quantity >= 0)` | Predicted monthly demand units |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |

#### `forecast_evaluations`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `model` | `VARCHAR(50)` | NO | — | `INDEX` | Evaluated model name |
| `variant_id` | `VARCHAR(36)` | YES | `NULL` | `FK -> product_variants.id (CASCADE)`, `INDEX` | Evaluated SKU |
| `mae` | `NUMERIC(12, 4)` | NO | — | — | Mean Absolute Error |
| `rmse` | `NUMERIC(12, 4)` | NO | — | — | Root Mean Squared Error |
| `mape` | `NUMERIC(12, 4)` | YES | `NULL` | — | Mean Absolute Percentage Error (excluding zero-demand months) |
| `mase` | `NUMERIC(12, 4)` | YES | `NULL` | — | Mean Absolute Scaled Error vs in-sample seasonal naive baseline (`0006`) |
| `wape` | `NUMERIC(12, 4)` | YES | `NULL` | — | Weighted Absolute Percentage Error (`0011`) |
| `test_period` | `VARCHAR(60)` | NO | — | — | Evaluated chronological window label |
| `notes` | `TEXT` | YES | `NULL` | — | Synthetic caveat / evaluation summary |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Evaluation timestamp |

#### `order_drafts`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `VARCHAR(36)` | NO | UUIDv4 | `PK` | Primary key UUID |
| `customer_id` | `VARCHAR(36)` | NO | — | `FK -> users.id (CASCADE)`, `INDEX` | Draft owner (dealer/distributor/owner) |
| `items` | `JSONB` | NO | `[]` | — | Array of `{variant_id, sku, quantity, unit_price, line_total, available_stock, reason}` |
| `total_estimated` | `NUMERIC(12, 2)` | NO | `0.00` | `CHECK (total_estimated >= 0)` | Estimated total in INR (`B12`) |
| `status` | `VARCHAR(24)` | NO | `'draft'` | `CHECK (status IN ('draft','approved','rejected'))` | Human-approval status (`B11`, `D-012`) |
| `created_by_ai` | `BOOLEAN` | NO | `true` | — | AI provenance flag |
| `notes` | `TEXT` | YES | `NULL` | — | Draft or rejection notes |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | — | Last edit/approval timestamp |

---

### 3.9 Database Migration Version Table (`alembic_version`)

#### `alembic_version`
| Column | Type | Null | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `version_num` | `VARCHAR(32)` | NO | — | `PK` | Active Alembic revision ID (`0011_coa_and_recall_lineage`, <=32 chars) |
