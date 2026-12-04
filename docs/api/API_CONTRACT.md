# API Contract — Yashoda SpiceChain AI (`/api/v1`)

**Document ID:** `YSC-API-1.0`  
**Task:** `T-012` (M1 — Design)  
**Machine-Readable Specification:** [`docs/api/openapi.json`](./openapi.json) (`OpenAPI 3.1.0`, `100` paths, `133` component schemas)

---

## 1. Global Conventions

- **Base Path:** `/api/v1` (plus root health probe `GET /health`).
- **Media Type:** `application/json` (except CSV download `GET /api/v1/analytics/sales-summary.csv` returning `text/csv`).
- **Authentication:** `Authorization: Bearer <JWT>` (HS256 signed token returned by `POST /api/v1/auth/login`). Deactivated users (`is_active=false`) are rejected with HTTP `403 ACCOUNT_DISABLED`.
- **Consistent Error Envelope (`rules.md` §6):**
  ```json
  {
    "code": "ERROR_CODE",
    "message": "Clear human-readable message",
    "details": null
  }
  ```
- **Decimal Serialization (`B12`):** Currency (`Numeric(12, 2)`), quantities (`Numeric(14, 3)`), and metrics are formatted as fixed-precision decimal strings/decimals in JSON payloads—never binary `float`.
- **Idempotency (`POST /api/v1/orders`):** Accepts `Idempotency-Key` header or `idempotency_key` body field, enforced uniquely per `(customer_id, idempotency_key)`. Replaying identical items returns the original order; altering items with the same key returns HTTP `409 IDEMPOTENCY_CONFLICT`.
- **Rate Limits:**
  - `POST /api/v1/auth/login`: `5` requests / `60` seconds per client IP (`LOGIN_RATE_LIMIT_MAX`).
  - `POST /api/v1/auth/password-reset/request` & `/confirm`: rate-limited per IP.
  - `GET /api/v1/traceability/{public_token}`: `30` requests / `60` seconds per client IP.
  - `POST /api/v1/ai/chat`: `20` requests / `60` seconds per IP/user.
  - `POST /api/v1/ai/agent/query`: `30` requests / `60` seconds per IP/user.

---

## 2. Core Contract Endpoint Summary

> Full request bodies, query parameters, response models, and status codes are defined in [`docs/api/openapi.json`](./openapi.json).

### 2.1 Auth (`tag: auth`)
| Method | Path | Allowed Roles | Notes |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Consumer self-registration only (`B10`) |
| `POST` | `/api/v1/auth/login` | Public (Rate Limited) | Returns JWT `access_token` |
| `GET` | `/api/v1/auth/me` | Any Authenticated | Current user profile |
| `POST` | `/api/v1/auth/staff` | `owner` | Create staff / dealer / distributor user |
| `GET` | `/api/v1/auth/users` | `owner` | List all users |
| `PATCH` | `/api/v1/auth/users/{user_id}` | `owner` | Update `is_active`, `full_name`, or non-consumer `role_name` |
| `POST` | `/api/v1/auth/change-password` | Any Authenticated | Self-service password change |
| `POST` | `/api/v1/auth/password-reset/request` | Public (Rate Limited) | Issue single-use reset token (token exposed only in `ENVIRONMENT=local`) |
| `POST` | `/api/v1/auth/password-reset/confirm` | Public (Rate Limited) | Consume single-use reset token |

### 2.2 Catalog & Role Pricing (`tag: catalog`)
| Method | Path | Allowed Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/categories` | Public | List product categories |
| `POST` | `/api/v1/categories` | `owner` | Create category |
| `GET` | `/api/v1/products` | Public / Any Authenticated | Filter by `category_id`, search `q`, staff-only `include_inactive`; resolves role price (`B9`) |
| `POST` | `/api/v1/products` | `owner` | Create product + initial variants |
| `GET` | `/api/v1/products/{product_id}` | Public / Any Authenticated | Product detail with role-resolved prices (`B9`) |
| `PATCH` | `/api/v1/products/{product_id}` | `owner` | Update product details/status |
| `POST` | `/api/v1/products/{product_id}/variants` | `owner` | Add pack variant |
| `PATCH` | `/api/v1/products/variants/{variant_id}` | `owner` | Update variant `image_url`, `pack_size_g`, or `is_active` |
| `GET` | `/api/v1/price-lists` | `owner`, `factory`, `warehouse` | List price tiers (`MRP`, `DEALER`, `DISTRIBUTOR`) |
| `GET` | `/api/v1/products/variants/{variant_id}/prices/history` | `owner`, `factory`, `warehouse` | Effective price history |
| `PUT` | `/api/v1/products/variants/{variant_id}/prices/{price_list_name}` | `owner` | Set new effective price & write audit log |

### 2.3 Inventory & Warehouses (`tag: inventory`)
| Method | Path | Allowed Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/inventory/warehouses` | `owner`, `factory`, `warehouse` | List warehouses |
| `GET` | `/api/v1/inventory` | `owner`, `factory`, `warehouse` | Paginated batch balances (`warehouse_id`, `batch_id`, `variant_id`) |
| `GET` | `/api/v1/inventory/movements` | `owner`, `factory`, `warehouse` | Paginated append-only `stock_movements` ledger (`B5`) |
| `GET` | `/api/v1/inventory/adjustment-options` | `owner`, `factory`, `warehouse` | Production batch options for adjustments |
| `GET` | `/api/v1/inventory/alerts/expiry` | `owner`, `factory`, `warehouse` | Expiring `released` batches in active warehouses (`B2`) |
| `GET` | `/api/v1/inventory/alerts/low-stock` | `owner`, `factory`, `warehouse` | Variants at or below threshold across eligible stock (`B2`) |
| `POST` | `/api/v1/inventory/adjustments` | `owner`, `warehouse` | Audited manual stock adjustment (`B4`, `B5`) |

### 2.4 Orders, Invoices & Shipments (`tag: orders`)
| Method | Path | Allowed Roles | Notes |
|---|---|---|---|
| `POST` | `/api/v1/orders` | `consumer`, `dealer`, `distributor`, `owner` | Create `pending` order with price snapshot (`B8`) & idempotency |
| `GET` | `/api/v1/orders` | Customer (own) / Staff (all) | List role-scoped orders |
| `GET` | `/api/v1/orders/{order_id}` | Customer (own) / Staff (all) | Order detail |
| `POST` | `/api/v1/orders/{order_id}/reserve` | `owner`, `warehouse` | Transactional FEFO allocation (`B1`–`B4`) |
| `POST` | `/api/v1/orders/{order_id}/pack` | `owner`, `warehouse` | `reserved -> packed` |
| `POST` | `/api/v1/orders/{order_id}/dispatch` | `owner`, `warehouse` | Consume reservations, decrement stock, auto-create `Invoice` + `Shipment` |
| `POST` | `/api/v1/orders/{order_id}/deliver` | `owner`, `warehouse` | `dispatched -> delivered` |
| `PATCH` | `/api/v1/orders/{order_id}/status` | `owner`, `warehouse` | Accepts `delivered` only (`400 USE_DEDICATED_ENDPOINT` otherwise) |
| `POST` | `/api/v1/orders/{order_id}/cancel` | Owner/Warehouse or Customer (own) | Single-release reservation cancellation (`B6`) |
| `POST` | `/api/v1/orders/{order_id}/return` | `owner`, `warehouse` | Quarantine return without changing `on_hand` (`B7`) |
| `POST` | `/api/v1/orders/{order_id}/return-decision` | `owner`, `warehouse`, `factory` | Inspect return (`restock`, `quarantine`, `scrap`) (`B7`) |
| `GET` | `/api/v1/orders/invoices/all` | Customer (own) / Staff (all) | List invoices |
| `GET` | `/api/v1/orders/invoices/{invoice_id}` | Customer (own) / Staff (all) | Invoice detail |
| `GET` | `/api/v1/orders/addresses/me` | Any Authenticated | Get customer's saved default delivery address |
| `PUT` | `/api/v1/orders/addresses/me` | Any Authenticated | Save/update customer's default delivery address |
| `POST` | `/api/v1/orders/{order_id}/payments/razorpay/create-order` | Customer (own) / Staff | Initiate Razorpay Checkout order (`razorpay_live` or local `simulator`) |
| `POST` | `/api/v1/orders/{order_id}/payments/razorpay/simulate` | Customer (own) / Staff | Local offline simulator payment confirmation/failure (dev/test only) |
| `POST` | `/api/v1/orders/{order_id}/payments/razorpay/verify` | Customer (own) / Staff | Verify HMAC-SHA256 signature and mark invoice `paid` |
| `POST` | `/api/v1/orders/invoices/{invoice_id}/pay` | Customer (own) / Staff (all) | Simulated / Pay-on-Delivery settlement record (`D-009`) |
| `GET` | `/api/v1/orders/{order_id}/invoices` | Customer (own) / Staff (all) | Invoice for order |
| `POST` | `/api/v1/orders/{order_id}/invoices` | `owner`, `warehouse` | Manual invoice generation |
| `GET` | `/api/v1/orders/{order_id}/shipments` | Customer (own) / Staff (all) | Shipments for order |
| `POST` | `/api/v1/orders/{order_id}/shipments` | `owner`, `warehouse` | Create shipment |
| `GET` | `/api/v1/orders/shipments/{shipment_id}` | Customer (own) / Staff (all) | Shipment + tracking events |
| `PATCH` | `/api/v1/orders/shipments/{shipment_id}/status` | `owner`, `warehouse` | Update shipment status |
| `POST` | `/api/v1/orders/shipments/{shipment_id}/events` | `owner`, `warehouse` | Append shipment checkpoint event |

### 2.5 Procurement, Production, Traceability, Recalls, Analytics, Audit, AI & Health
- **Procurement (`/api/v1/procurement/*`):** `suppliers`, `raw-materials`, `receipts`, `lots` (`owner`/`factory` write; `owner`/`factory`/`warehouse` read).
- **Production (`/api/v1/production/*`):** `plans`, `batches`, `transition`, `quantity`, `release`, `quality-checks`, `quality-decisions`, `quality-status`, `quality-parameters`, `state-machine`, batch-lot lineage (`GET/POST /batches/{id}/material-lots`), and COA Intelligence (`POST /coa/analyze`, `GET /coa`, `GET /coa/{id}`, `POST /coa/{id}/review`).
- **Traceability & Recall Intelligence (`/api/v1/traceability/*`, `/api/v1/recalls/*`):** Public allow-listed `GET /{public_token}` (`30`/min rate limit), `POST /batches/{id}/token`, `/token/rotate`, `GET/POST /batches/{id}/events`, owner-only `GET /scans`, staff lineage queries (`GET /recalls/lineage/batch/{id}`, `/material-lot/{id}`, `/order/{id}`), and recall investigation lifecycle (`GET/POST /recalls`, `GET /recalls/{id}`, owner `POST /recalls/{id}/approve`, `/reject`).
- **Analytics & Audit (`/api/v1/analytics/*`, `/api/v1/audit-logs`):** Owner-only `sales-summary`, `sales-summary.csv`, `slow-movers`, and `audit-logs`.
- **AI (`/api/v1/ai/*`):** `POST /chat`, `POST /agent/query`, `GET/PATCH /drafts/*`, `POST /drafts/{id}/approve`, `/reject`, staff `GET /forecasts`, `/forecasts/series`, `/recommendations/reorder` (with `WAPE`, shortfall & explainable rationale), `/recommendations/expiry-risk`, owner-only `GET /tool-runs`.
- **Health (`/health`, `/api/v1/health/*`):** Public `live`, `ready`, `db`; owner-only `detailed`.

---

## 3. Regenerating and Verifying `openapi.json`

To regenerate [`docs/api/openapi.json`](./openapi.json) from the FastAPI application:

```powershell
cd backend
python -c "import json; from pathlib import Path; from app.main import app; Path('../docs/api/openapi.json').write_text(json.dumps(app.openapi(), indent=2) + '\n', encoding='utf-8')"
```

Automated contract verification runs inside `backend/tests/test_m0_m1_docs_and_contracts.py`, asserting zero drift between `docs/api/openapi.json` and the live FastAPI `app.openapi()` specification.
