# Product Requirements Document (PRD) — Yashoda SpiceChain AI

**Document ID:** `YSC-PRD-1.0`  
**Task:** `T-002` (M0 — Requirements)  
**Project:** Yashoda SpiceChain AI: An AI-Enabled Spice Manufacturing, Distribution and E-Commerce Management Platform  
**Authoritative Baseline:** [`spec-pack/prd.md`](../../spec-pack/prd.md)  
**Version:** 1.0 (Aligned with V1 Baseline)  
**Sponsor:** Yashoda Masale *(business specifics, real quality limits, and official packshots remain to be confirmed with sponsor — `T-001` / `T-124`)*

---

## 1. Purpose and Overview

**Yashoda SpiceChain AI** is a web-first modular monolithic platform designed to unify and enforce the operational lifecycle of a spice manufacturing and distribution enterprise:

1. **Inbound Raw-Material Procurement:** Supplier registration, raw-material catalog, goods-received notes, and traceable raw-material lots.
2. **Production & Quality Governance:** Production plans, uniquely coded production batches, sequential processing stages, placeholder-safe quality checks, and explicit quality release/hold/reject gates.
3. **Warehouse Inventory & FEFO Control:** Multi-warehouse batch balances, an append-only `stock_movements` ledger, First-Expired, First-Out (FEFO) transactional reservations, expiry alerts, low-stock alerts, and audited adjustments.
4. **Multi-Tier Commerce & Fulfilment:** Consumer storefront, Dealer/Distributor partner portal, server-resolved role-based price lists (`MRP`, `DEALER`, `DISTRIBUTOR`), immutable order-item price snapshots, simulated invoices/payments, shipments, and quarantine-gated returns.
5. **Public QR Batch Traceability:** Cryptographic random public tokens returning an allow-listed event timeline with zero leakage of supplier, cost, or customer records.
6. **Human-in-the-Loop AI Layer:** Demand forecasting evaluated chronologically against baselines, transparent reorder and expiry-risk recommendations, cited RAG answers with refusal fallback, and a permission-aware dealer reorder draft assistant requiring explicit human confirmation.

> **Scope Boundary:** Factory physical operations (roasting, grinding, packing) are performed by staff; the software records and enforces workflow rules and invariants. It does not interface with or control industrial machinery.

---

## 2. Problem Statement

Regional spice manufacturers frequently operate across disconnected paper registers, ad-hoc spreadsheets, and messaging apps for raw material receipts, batch production, expiry tracking, wholesale pricing, and retail/dealer orders. This fragmentation leads to:
- **Spoilage & Expiry Loss:** Older batches expire unnoticed when stock is picked arbitrarily instead of strictly by First-Expired, First-Out (FEFO).
- **Overselling & Concurrency Conflicts:** Simultaneous orders deplete the same limited batch stock without database-level reservation locks.
- **Channel Price Leakage:** Manual quoting or client-side filtering risks exposing distributor wholesale rates to retail consumers or dealers.
- **Lack of Batch Provenance:** Consumers have no reliable way to inspect recorded production and quality milestones for a pack.
- **Unvalidated Replenishment:** Ordering and production quantities are decided intuitively without structured demand comparisons or safety-stock visibility.

---

## 3. Goals and Non-Goals

### 3.1 Goals
- **G1:** Maintain one connected, auditable digital record from raw-material receipt to final delivery.
- **G2:** Guarantee consistent inventory balances (zero negative stock, zero overselling, and exclusion of held, rejected, or expired batches from FEFO).
- **G3:** Enforce 6-role access control and role-based pricing strictly on the server.
- **G4:** Provide a public QR traceability lookup displaying allow-listed batch events without exposing private commercial data.
- **G5:** Deliver AI features that are baseline-evaluated, source-cited, permission-checked, and human-approved for any mutation.
- **G6:** Ship a reproducible Docker-backed prototype with automated tests, migrations, and complete engineering documentation.

### 3.2 Non-Goals
- Controlling physical factory machinery or PLC/IoT equipment.
- Claiming physical product authenticity, FSSAI certification, or food-safety compliance from a QR token or photograph (`rules.md` §12, `B11`).
- Real payment gateway processing (credit cards, live UPI merchant rails), WhatsApp Business API, or external ERP synchronization unless separately approved (`D-009`).
- Presenting synthetic demo datasets or synthetic forecast outputs as live sponsor sales records.

---

## 4. Target Users and Canonical Roles

Per Decision `D-017`, the platform enforces exactly **six canonical roles** (plus unauthenticated public browsing/QR scanning):

| Role (`roles.name`) | Description & Operational Focus |
|---|---|
| `owner` | Full executive visibility: user/staff management, catalog & price lists, sales analytics & CSV exports, audit logs, QR scan logs, AI forecasts/tool-run logs, plus operational overrides. |
| `factory` | Suppliers, raw materials, goods receipts & lots, production plans, batch creation & stage progression, quality parameter checks, quality release/hold/reject decisions, and QR token issuance. |
| `warehouse` | Multi-warehouse inventory balances, append-only movement ledger, expiry & low-stock alerts, audited stock adjustments, order reservation (FEFO), packing, dispatch, shipment tracking, and return inspection decisions. |
| `distributor` | Distributor-tier pricing (`DISTRIBUTOR`), bulk ordering, order/invoice/shipment tracking, AI reorder chat & draft review. |
| `dealer` | Dealer-tier pricing (`DEALER`), repeat/bulk ordering, order/invoice/shipment tracking, AI reorder draft assistant (`"reorder my usual"`). |
| `consumer` | Public storefront & self-registration (`B10`), `MRP` pricing, cart & checkout, order/shipment tracking, public QR lookup, and cited AI product chat. |

---

## 5. Functional Scope Summary

| Tier | Capabilities |
|---|---|
| **Must Have (Core Platform)** | JWT auth & 6-role RBAC, audit logging, product catalogue & role-based price lists, suppliers/raw materials/lots/receipts, production plans/batches/stages/quality gates, warehouse balances & append-only ledger, transactional FEFO reservation, multi-tier orders with idempotency & price snapshots, simulated invoices & shipments, return quarantine inspection, public QR traceability, owner analytics & CSV export. |
| **Should Have (AI Layer)** | Reproducible synthetic demand dataset (`is_synthetic` labelled), chronological forecast evaluation (`seasonal_naive`, `moving_average_3m`, `linear_trend_seasonal` with MAE/RMSE/MAPE/MASE), transparent reorder & expiry-risk recommendations, cited RAG knowledge assistant with exact no-source fallback, whitelisted permission-checked NL analytics & dealer reorder draft workflow with human approval, `ai_tool_runs` audit log. |
| **Optional / Future** | Flutter mobile app, Telegram dealer reorder bot, FSSAI label draft generator (non-compliance tool), computer-vision inspection prototype, Hindi/Marathi voice interface. |

---

## 6. Business Invariants (B1–B12)

All requirements in this PRD and the accompanying SRS (`docs/requirements/SRS.md`) are bound by the 12 mandatory business invariants defined in [`spec-pack/rules.md`](../../spec-pack/rules.md):
- **B1:** Only `released` batches can be reserved or dispatched.
- **B2:** Expired, `on_hold`, and `rejected` batches are excluded from FEFO selection.
- **B3:** FEFO selects the earliest-expiring eligible batch first (`expiry_date ASC, id ASC`).
- **B4:** Stock never goes negative; reservations never exceed available stock (`on_hand - reserved`).
- **B5:** Every stock change writes a row to `stock_movements`; balances are never edited silently.
- **B6:** Cancelling an order releases its active reservations exactly once.
- **B7:** Returned goods remain unsellable until an explicit warehouse/quality inspection decision (`restock`, `quarantine`, or `scrap`).
- **B8:** `order_items` store immutable `unit_price_snapshot` and `price_list_code` values; later price updates do not mutate historical orders.
- **B9:** Price visibility is resolved strictly server-side based on authenticated role (`MRP`, `DEALER`, `DISTRIBUTOR`).
- **B10:** Public self-registration creates `consumer` accounts only.
- **B11:** Public QR lookup returns allow-listed fields only; unknown tokens return `"No record found."`; never claims `"Verified"` authenticity from a QR token alone.
- **B12:** Monetary values and decimal quantities use `Decimal` / SQL `NUMERIC` types—never binary `float`.

---

## 7. Open Sponsor Confirmation Items (`T-001` / `T-124`)

Until confirmed in writing by the sponsor (Yashoda Masale), the following items remain explicit placeholders or synthetic configurations (`rules.md` §12, `D-008`, `D-032`):
1. **Quality Parameter Limits (`min_value`, `max_value`):** Currently nullable and flagged `is_placeholder = true` (`to_be_confirmed_with_sponsor`). Checks without bounds record `passed = null`, never `true`.
2. **Minimum Dispatch Shelf-Life (`min_shelf_days`):** Exposed as a configurable parameter (`default = 0` days unless configured); final operational threshold to be confirmed with sponsor.
3. **Real Sales History:** All current demand forecasting runs on documented synthetic data (24 monthly periods across 12 variants). Real historical sales records (ideally 36+ months) are needed before evaluating production ML uplift (`D-028`).
4. **Authentic Product Packshots & Policy Copy:** Storefront concept packaging and illustrative stock spice photography are explicitly labelled; legal terms, return policy text, and real packshots await sponsor supply.
