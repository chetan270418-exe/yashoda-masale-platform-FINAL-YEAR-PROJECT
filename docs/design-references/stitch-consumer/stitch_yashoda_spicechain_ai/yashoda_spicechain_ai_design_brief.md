# Yashoda SpiceChain AI — Design Brief & Specification
*Sponsor: Yashoda Masale | Target Audience: Diploma CE Project Group 9*

---

## 1. Product Vision & Architecture Principles
**Yashoda SpiceChain AI** is an end-to-end enterprise supply chain, quality governance, predictive inventory, and multi-tier commerce ecosystem tailored specifically for traditional Indian spice manufacturing.

### Core Architectural Principles:
1. **Role-Isolated Integrity**: Strict contextual isolation across 6 independent personas (Owner, Factory Supervisor, Warehouse Dispatcher, Regional Distributor, Retail Dealer, Retail Consumer). No cross-exposure of sensitive margin structures, dealer pricing, or administrative panels.
2. **Deterministic Governance & State Gates**: Physical actions (manufacturing, packaging, warehouse dispatch, retail acceptance) map 1:1 to strict backend finite state machines. No batch enters inventory without signed Quality Release.
3. **Transparent & Trustworthy AI**: Every recommendation, synthetic forecast, and replenishment order carries confidence bounds, synthetic indicators, baseline deltas (MAE/RMSE), and mandatory human-in-the-loop review ("Draft, needs approval").
4. **Authentic Heritage with Modern Craft**: Traditional spice warm tones (Heritage Maroon, Saffron Ochre, Cardamom Green) grounded in high-efficiency Swiss-style enterprise data density and shadcn/ui mechanics.
5. **Zero Speculative Leakage**: Public QR traceability strictly surfaces verified immutable event logs (harvest origin, processing, lab testing, batch packing). No customer identities or private supplier margins.

---

## 2. Audience Profiles & Operational Realities

| Role | Environment / Device | Primary Goals | Key Pain Points & UX Directives |
| :--- | :--- | :--- | :--- |
| **Owner / Executive** | Tablet / Desktop / Mobile | Strategic visibility, revenue velocity, cash flow, system-wide bottlenecks, AI forecast auditing | Overwhelmed by raw logs; needs executive summaries, anomaly chips, and quick approval gates. |
| **Factory Supervisor** | Rugged tablets / Mobile floor | Batch scheduling, raw spice grinding ratios, QA test logging, yield loss tracking | Dusty environments, hurried entries; requires high-contrast large touch targets, single-tap status advancements. |
| **Warehouse Manager** | Handheld barcode scanner / Mobile | Fast pick-pack-dispatch, bin allocation, stock adjustments, manifest validation | Fast turnaround; needs loud visual states (Packed vs Dispatched), barcode feedback, and irreversible action dialogs. |
| **Distributor** | Desktop / Mobile portal | Bulk quota allocation, downline dealer order approvals, credit limit tracking | Requires clear distributor-tier pricing, bulk reordering in standard pack cartons, real-time shipment status. |
| **Dealer (Kirana / Retail)**| Mobile primary | Quick stock restocking, payment status, dealer margin transparency, promotional bundles | Low bandwidth, small screens; requires mobile-first compact SKU lists, local currency formatting (₹), quick reorder. |
| **Consumer (B2C)** | Mobile Browser | Authentic spice purchasing, recipe-ready packs, public batch traceability via QR scan | Demands immediate trust, clear stock indicators (In Stock / Low / Out), clean recipe cards, transparent origin proofs. |

---

## 3. Top 5 Design Risks & Mitigation Strategies

1. **Risk 1: Accidental Role Price Leakage**
   * *Danger*: Exposing distributor base rates or dealer wholesale discounts to end consumers or Kirana dealers destroys trade channel trust.
   * *Mitigation*: Hard architectural token isolation in UI components. Price components explicitly validate `user.role` before rendering. Consumer screens never bundle multi-tier pricing objects in client-side state.
2. **Risk 2: Premature Batch Dispatch without Lab Clearance**
   * *Danger*: In-production spice batches contaminated or failing moisture/aflatoxin tests mistakenly marked for packing.
   * *Mitigation*: High-visibility badge hierarchy and disabled action states. A batch strictly requires a "Quality Released" state stamp with inspector ID before "Create Dispatch" triggers can be physically engaged.
3. **Risk 3: Opaque or Runaway AI Actions**
   * *Danger*: Autonomous order placement or inaccurate ML demand forecasts causing massive overproduction of perishable ground spices.
   * *Mitigation*: Mandatory "Synthetic Data" warning banners, baseline comparison indicators (MAE/RMSE displayed on KPI cards), and strict 2-step "Approve / Edit / Reject" human approval modals for any AI-drafted restock order.
4. **Risk 4: Accidental Destructive Warehouse Actions**
   * *Danger*: Accidental taps on "Cancel Order", "Scrap Batch", or "Stock Adjustment" during hurried warehouse operations.
   * *Mitigation*: Dual-stage destructive confirmation dialogs explicitly enumerating business consequences (e.g. "This will write off 150 kg of Malvani Masale worth ₹45,000.00 from Bin W-12").
5. **Risk 5: Public Traceability Misrepresentation**
   * *Danger*: Public scanning a QR code and misinterpreting marketing phrases like "100% Genuine" as legal purity guarantees.
   * *Mitigation*: Strictly neutral timeline UI displaying recorded verification milestones only (Harvest Location, Milling Date, Lab Certificate ID, Packaging Timestamp) paired with explicit "No Record Found" fallback states.
