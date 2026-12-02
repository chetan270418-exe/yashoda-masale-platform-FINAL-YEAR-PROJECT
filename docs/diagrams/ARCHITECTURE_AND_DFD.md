# Architecture, Data Flow Diagrams (DFD 0 & 1) & Use-Case Diagrams — Yashoda SpiceChain AI

**Document ID:** `YSC-ARCH-DFD-1.0`  
**Task:** `T-013` (M1 — Design)  
**Sources:** [`spec-pack/architecture.md`](../../spec-pack/architecture.md), [`backend/app/main.py`](../../backend/app/main.py), [`backend/app/production/state_machine.py`](../../backend/app/production/state_machine.py), [`backend/app/orders/service.py`](../../backend/app/orders/service.py)

> **Existing Supplementary Diagram Exports in `docs/diagrams/`:**  
> Auth/rate-limit flow ([`mermaid-diagram.svg`](./mermaid-diagram.svg)), Role pricing flow ([`mermaid-diagram1.svg`](./mermaid-diagram1.svg)), AI forecasting & RAG agent flow ([`mermaid-diagram5.svg`](./mermaid-diagram5.svg)), and backend visual exports (`Backend.png`).

---

## 1. High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Presentation Layer (Browser / Mobile Web)"]
        Store["Next.js Public Storefront<br/>/, /shop, /products/[id], /cart, /trace/[token]"]
        Portal["Next.js Role Workspace Portal<br/>/portal/* (Consumer, Dealer, Distributor, Warehouse, Factory, Owner)"]
    end

    subgraph Edge["Ingress & Security Edge"]
        Proxy["Caddy HTTPS Reverse Proxy<br/>(Staging TLS Termination)"]
        RateLimit["In-Memory Rate Limiter<br/>(Login, Password Reset, QR Lookup, AI)"]
        CORS["FastAPI CORS & Request Logging Middleware"]
    end

    subgraph Backend["FastAPI Modular Monolith (/api/v1 — Python 3.11)"]
        Auth["Auth & RBAC Module<br/>JWT HS256, Bcrypt, 6 Canonical Roles"]
        Audit["Audit Module<br/>Immutable audit_logs"]
        Catalog["Catalog & Pricing Module<br/>MRP / DEALER / DISTRIBUTOR Resolver (B8, B9)"]
        Procurement["Procurement Module<br/>Suppliers, Materials, GRN Receipts & Lots"]
        Production["Production & QA Module<br/>Plans, Batches, 6 Stages, Quality Gates (B1)"]
        Inventory["Inventory & FEFO Module<br/>Balances, Ledger (B5), FOR UPDATE FEFO (B3, B4)"]
        Orders["Orders, Invoices & Shipments<br/>State Machine, Idempotency, Returns (B6, B7)"]
        Trace["Traceability Module<br/>Allow-Listed Public Lookup & Hashed Scans (B11)"]
        Analytics["Analytics Module<br/>Sales Summary, CSV Export, Slow Movers"]
        AI["AI Subsystem (backend/app/ai)<br/>Forecasting, Reorder/Expiry, RAG, Whitelisted Tools, OrderDrafts"]
    end

    subgraph DataAndExternal["Persistence & External Adapters"]
        PG[("PostgreSQL 16 (Prod/CI) / SQLite (Local Tests)<br/>34 App Tables + alembic_version (0001-0009)")]
        KB[("Approved RAG Knowledge Base<br/>backend/app/ai/rag/knowledge_base/*.md")]
        LLM["Hosted LLM Provider (Optional)<br/>Behind LLMAdapter (MockLLMAdapter default)"]
    end

    Store -->|HTTPS JSON| Proxy
    Portal -->|HTTPS JSON + Bearer JWT| Proxy
    Proxy --> CORS
    CORS --> RateLimit
    RateLimit --> Auth
    Auth --> Catalog & Procurement & Production & Inventory & Orders & Trace & Analytics & AI
    Orders -->|Service Call: FEFO Reserve/Dispatch/Release| Inventory
    Production -->|Service Call: Release Stock| Inventory
    Production -->|Service Call: Batch Event| Trace
    AI -->|Service Call: Sales & Slow Movers| Analytics
    AI -->|Service Call: Create Order on Approval| Orders
    Auth & Catalog & Production & Inventory & Orders -->|Write Audit Events| Audit

    Auth & Audit & Catalog & Procurement & Production & Inventory & Orders & Trace & Analytics & AI --> PG
    AI --> KB
    AI -.->|Server-Side API Key Only| LLM
```

---

## 2. Modular Monolith Layer & Boundary Architecture

Per [`spec-pack/architecture.md`](../../spec-pack/architecture.md) §4, each domain package separates HTTP transport (`router.py`), business invariants (`service.py`), data persistence (`repository.py`), and schema definitions (`models.py`, `schemas.py`), forbidding direct cross-module table writes.

```mermaid
flowchart LR
    HTTP["HTTP Request (/api/v1/*)"] --> Router["Router Layer<br/>Pydantic Validation & RBAC Depends()"]
    Router --> Service["Service Layer<br/>Business Invariants B1-B12 & Transactions"]
    Service -->|Allowed Cross-Module Call| OtherSvc["Other Module Service"]
    Service --> Repo["Repository / ORM Queries<br/>Parameterized SQLAlchemy 2.0 + FOR UPDATE"]
    Repo --> DB[("PostgreSQL / SQLite")]
    Service -->|Sensitive Mutations| AuditSvc["Audit Service (audit_logs)"]
```

---

## 3. Data Flow Diagram (DFD) — Level 0 (Context Diagram)

```mermaid
flowchart LR
    Public["Public / QR Scanner"]
    Consumer["Consumer"]
    Dealer["Dealer"]
    Distributor["Distributor"]
    Warehouse["Warehouse Manager"]
    Factory["Factory Manager"]
    Owner["Owner / Admin"]
    LLM["Hosted LLM API<br/>(Optional Behind Adapter)"]

    System(("0.0<br/>Yashoda SpiceChain AI<br/>Platform"))

    Public -->|"Browse catalogue, register, scan QR token"| System
    System -->|"MRP catalogue, allow-listed batch events or No record found"| Public

    Consumer -->|"Login, cart order + Idempotency-Key, AI chat prompt"| System
    System -->|"JWT, order confirmation, shipment timeline, cited RAG answer"| Consumer

    Dealer -->|"Login, dealer order, AI reorder query, draft edit/approve/reject"| System
    System -->|"DEALER tier prices, invoices, OrderDraft for review"| Dealer

    Distributor -->|"Login, bulk order, AI reorder query, draft review"| System
    System -->|"DISTRIBUTOR tier prices, invoices, shipment status"| Distributor

    Warehouse -->|"FEFO reserve, pack, dispatch, return inspection, stock adjustment"| System
    System -->|"Batch balances, ledger movements, expiry/low-stock alerts"| Warehouse

    Factory -->|"Suppliers, GRN receipts, plans, batches, QA checks, quality decision, QR issue"| System
    System -->|"Batch stages, placeholder QA status, released stock receipt"| Factory

    Owner -->|"Staff provisioning, catalog/price updates, analytics/audit queries"| System
    System -->|"Sales summary/CSV, forecasts & MASE metrics, audit & scan logs, tool logs"| Owner

    System -.->|"Sanitized RAG / tool-selection prompt (no raw SQL)"| LLM
    LLM -.->|"Untrusted JSON / text response (validated server-side)"| System
```

---

## 4. Data Flow Diagram (DFD) — Level 1 (Process & Data Store Decomposition)

```mermaid
flowchart TB
    %% External Actors
    ExtCustomer["Consumer / Dealer / Distributor"]
    ExtFactory["Factory Manager"]
    ExtWarehouse["Warehouse Manager"]
    ExtOwner["Owner"]
    ExtPublic["Public QR Scanner"]
    ExtLLM["LLM Adapter (Mock / Hosted)"]

    %% Processes
    P1(["1.0<br/>Auth, RBAC & Audit"])
    P2(["2.0<br/>Catalog & Role Pricing"])
    P3(["3.0<br/>Procurement, Production & QA"])
    P4(["4.0<br/>Inventory & FEFO Allocation"])
    P5(["5.0<br/>Ordering, Invoicing & Shipments"])
    P6(["6.0<br/>Public QR Traceability"])
    P7(["7.0<br/>Analytics & Monitoring"])
    P8(["8.0<br/>AI Forecasting, RAG & Draft Agent"])

    %% Data Stores
    D1[("D1: users, roles, audit_logs")]
    D2[("D2: categories, products, product_variants, price_lists, price_list_items")]
    D3[("D3: suppliers, raw_materials, material_lots/receipts, production_plans/batches/stages, quality_*")]
    D4[("D4: warehouses, inventory_balances, stock_reservations, stock_movements")]
    D5[("D5: orders, order_items, invoices, shipments, shipment_events")]
    D6[("D6: batch_events, verification_scans")]
    D7[("D7: ai_tool_runs, sales_forecasts, forecast_evaluations, order_drafts")]
    D8[("D8: RAG Knowledge Base (.md)")]

    %% Flows
    ExtCustomer & ExtFactory & ExtWarehouse & ExtOwner -->|"Credentials / Admin updates"| P1
    P1 <-->|"Verify bcrypt, issue JWT, log actions"| D1

    ExtOwner -->|"Create/update products, variants & prices"| P2
    ExtCustomer -->|"Fetch catalogue"| P2
    P2 <-->|"Resolve role tier (MRP/DEALER/DISTRIBUTOR)"| D2

    ExtFactory -->|"GRN receipts, plans, batch stages, QA checks & decisions"| P3
    P3 <-->|"Persist lots, batches, QA decisions"| D3
    P3 -->|"Release approved batch stock (B1)"| P4
    P3 -->|"Record batch lifecycle events"| P6

    ExtWarehouse -->|"Manual adjustments, expiry/low-stock queries"| P4
    P4 <-->|"Lock & update balances, append stock_movements (B3-B5)"| D4

    ExtCustomer -->|"Place order (Idempotency-Key)"| P5
    ExtWarehouse -->|"Reserve, pack, dispatch, deliver, return decision"| P5
    P5 <-->|"Snapshot prices from D2"| D2
    P5 <-->|"Transactional FEFO reserve/consume/release (B6, B7)"| P4
    P5 <-->|"Persist orders, invoices & shipment timelines"| D5

    ExtPublic -->|"GET /traceability/{token}"| P6
    ExtFactory -->|"Issue/rotate token & record event"| P6
    P6 <-->|"Read allow-listed batch + events; log hashed scan"| D3
    P6 <-->|"Store events & hashed scans"| D6

    ExtOwner -->|"Query sales summary / CSV / slow movers / audit"| P7
    P7 <-- "Aggregate non-cancelled sales" --> D5
    P7 <-- "Read eligible stock (B2)" --> D4
    P7 <-- "Read audit logs" --> D1

    ExtCustomer & ExtWarehouse & ExtFactory & ExtOwner -->|"RAG chat, NL agent query, draft review, forecasts"| P8
    P8 <-->|"Retrieve approved docs"| D8
    P8 <-->|"Prompt & validated JSON/citations"| ExtLLM
    P8 <-->|"Log tool runs, save forecasts/evals & drafts"| D7
    P8 -->|"Read B2 stock & customer history"| D4 & D5
    P8 -->|"On explicit human approve: create real Order"| P5
```

---

## 5. Use-Case Diagram (All 6 Canonical Roles + Public Scanner)

```mermaid
flowchart LR
    %% Actors
    A_Pub["Public / Anonymous"]
    A_Con["Consumer"]
    A_Dlr["Dealer"]
    A_Dst["Distributor"]
    A_Wh["Warehouse Manager"]
    A_Fac["Factory Manager"]
    A_Own["Owner"]

    subgraph SystemBoundary["Yashoda SpiceChain AI System"]
        subgraph PublicAndStore["Storefront & Traceability"]
            UC_Browse(["Browse Catalogue & MRP"])
            UC_Reg(["Self-Register Consumer (B10)"])
            UC_QR(["Scan Public QR Batch Trace (B11)"])
            UC_Order(["Place Order & Track Shipments"])
            UC_Pay(["Record Simulated Invoice Payment"])
        end

        subgraph PartnerAndAI["Partner & AI Workflows"]
            UC_B2B(["Order at Dealer / Distributor Tier (B9)"])
            UC_RAG(["Ask Cited RAG Knowledge Chat"])
            UC_Agent(["Run Dealer Reorder Agent -> OrderDraft"])
            UC_Draft(["Review / Edit / Approve / Reject Draft"])
            UC_Forecast(["View Forecasts, MASE & Reorder Alerts"])
        end

        subgraph FactoryOps["Factory & Quality Operations"]
            UC_Proc(["Manage Suppliers, Materials & Receipts/Lots"])
            UC_Prod(["Create Plans, Batches & Stages"])
            UC_QA(["Record QA Checks & Release/Hold/Reject (B1)"])
            UC_Token(["Issue/Rotate QR Token & Batch Events"])
        end

        subgraph WarehouseOps["Warehouse & Fulfilment"]
            UC_Inv(["View Batch Balances, Ledger & Alerts"])
            UC_Adj(["Perform Audited Stock Adjustments (B5)"])
            UC_Fulfill(["FEFO Reserve, Pack, Dispatch & Deliver"])
            UC_Return(["Quarantine Return & Return Decision (B7)"])
        end

        subgraph OwnerGov["Owner Governance & Analytics"]
            UC_Staff(["Manage Staff Accounts & Roles"])
            UC_CatAdmin(["Manage Catalog, SKUs & Price Lists"])
            UC_Analytics(["View Sales Summary, CSV & Slow Movers"])
            UC_Audit(["Inspect Audit Logs, Scan Logs & AI Tool Runs"])
        end
    end

    A_Pub --> UC_Browse & UC_Reg & UC_QR
    A_Con --> UC_Browse & UC_QR & UC_Order & UC_Pay & UC_RAG
    A_Dlr --> UC_B2B & UC_Order & UC_Pay & UC_RAG & UC_Agent & UC_Draft
    A_Dst --> UC_B2B & UC_Order & UC_Pay & UC_RAG & UC_Agent & UC_Draft
    A_Wh --> UC_Inv & UC_Adj & UC_Fulfill & UC_Return & UC_Forecast
    A_Fac --> UC_Proc & UC_Prod & UC_QA & UC_Token & UC_Inv & UC_Return & UC_Forecast
    A_Own --> UC_Staff & UC_CatAdmin & UC_Analytics & UC_Audit & UC_Forecast & UC_Proc & UC_Prod & UC_QA & UC_Fulfill & UC_Inv & UC_Adj & UC_Order & UC_Agent & UC_Draft
```

---

## 6. Core Lifecycle State Machine Diagrams (Code-Authoritative)

### 6.1 Production Batch Lifecycle (`backend/app/production/state_machine.py`)
```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> in_production : advance_batch
    draft --> cancelled : advance_batch
    in_production --> quality_pending : advance_batch
    quality_pending --> released : quality_decision (released)
    quality_pending --> on_hold : quality_decision (on_hold)
    quality_pending --> rejected : quality_decision (rejected)
    on_hold --> released : quality_decision (released)
    on_hold --> rejected : quality_decision (rejected)
    released --> on_hold : Factory/Owner recall (audited)
    rejected --> [*]
    cancelled --> [*]
```

### 6.2 Order Lifecycle (`backend/app/orders/service.py`)
```mermaid
stateDiagram-v2
    [*] --> pending : POST /orders
    pending --> reserved : POST /orders/{id}/reserve (FEFO)
    pending --> cancelled : POST /orders/{id}/cancel
    reserved --> packed : POST /orders/{id}/pack
    reserved --> cancelled : POST /orders/{id}/cancel (release stock once)
    packed --> dispatched : POST /orders/{id}/dispatch (consume + invoice + shipment)
    packed --> cancelled : POST /orders/{id}/cancel (release stock once)
    dispatched --> delivered : POST /orders/{id}/deliver or PATCH /status
    delivered --> returned : POST /orders/{id}/return (quarantine B7)
    cancelled --> [*]
    returned --> [*] : Inspected via /return-decision (restock/quarantine/scrap)
```
