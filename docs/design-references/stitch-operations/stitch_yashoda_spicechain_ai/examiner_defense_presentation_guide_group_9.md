# Yashoda SpiceChain AI Enterprise Platform
## Final Year Project Presentation & Viva Defense Walkthrough Script
**Academic Year:** 2024–2025 | **Department:** Diploma in Computer Engineering | **Group:** 9<br>
**GitHub Repository:** `chetan270418-exe/yashoda-masale-platform-FINAL-YEAR-PROJECT`<br>
**Industry Domain:** Agro-Food Processing & Supply Chain Provenance (Yashoda Masale, Western Maharashtra)

---

## 1. Executive Summary & Problem Definition

### 1.1 Problem Statement
Traditional regional spice manufacturing in India suffers from three systemic vulnerabilities:
1. **Pesticide & Adulteration Blindspots**: Inability to prove pesticide compliance (Aflatoxin B1, Ethylene Oxide, Moisture) to consumers at the pouch level, leading to brand mistrust.
2. **First-Expiry-First-Out (FEFO) Failures**: Inefficient warehouse staging and lack of batch tracking results in inventory spoilage and stockouts during seasonal festival demand spikes (e.g., Diwali, Ganeshotsav).
3. **Kirana Credit & Working Capital Bottlenecks**: Traditional manual "Khata" ledgers cause reconciliation delays, credit defaults, and distributor order leakage.

### 1.2 Our Solution: Yashoda SpiceChain AI Enterprise Platform
A production-grade, multi-tenant agro-supply chain ecosystem connecting **six distinct personas** with strict role isolation, real-time FEFO tracking, automated AI demand forecasting, and consumer QR public traceability.

---

## 2. System Architecture & Role-Based Isolation Matrix

The platform enforces **Role-Based Access Control (RBAC)** across distinct client devices:

| Flow # | Persona / Role | Device Form Factor | Access Clearance | Primary Governance Responsibility |
|---|---|---|---|---|
| **Flow 1** | Owner / Executive Director | Desktop Web (`1280px+`) | Level 1 (Full Enterprise) | Financial velocity, AI demand spike sign-off, multi-hub QA oversight |
| **Flow 2** | Factory Floor Supervisor | Mobile / Tablet Floor (`390px`) | Level 3 (Production Floor) | Mill grinding telemetry, roasting temps, Aflatoxin B1 QA release gate |
| **Flow 3** | Warehouse Dispatcher | Rugged Handheld Mobile (`390px`) | Level 4 (Logistics Node) | FEFO bin pick validation, barcode scanning, vehicle dispatch manifest |
| **Flow 4** | Regional Distributor | Desktop Portal (`1280px+`) | Level 2 (B2B Commercial) | Master carton quota allocation, Kirana indents, Lorry Receipt (LR) tracking |
| **Flow 5** | Retail Kirana Dealer | Mobile App (`390px`) | Level 5 (Retail Partner) | Wholesale bundle restocking, margin tracking (profit/pouch), Khata credit, OTP handover |
| **Flow 6** | End Consumer | Mobile Web (Public QR) | Public (Zero Auth) | Farm-to-packet provenance verification, anti-counterfeit checks |

---

## 3. End-to-End Examiner Demonstration Script (Step-by-Step Viva Walkthrough)

### Step 1: Flow 1 — Executive Strategic Governance & Predictive AI Gate (Desktop)
*Target Screen:* `Executive Overview & AI Demand Forecast`
* **What to Show Examiners:**
  - **Live Multi-Hub Telemetry**: Point out Ratnagiri Unit 2 and Jalgaon Central Hub live nodes. Monthly revenue `₹48,24,500.00` formatted according to Indian numbering standards (`₹ Lakhs`).
  - **FEFO Dispatch Velocity (98.4%)**: Explaining zero stockouts across Western Maharashtra distribution circles (Zones MH-01 to GA-04).
  - **Human-in-the-Loop AI Demand Sign-Off**: Show the **LightGBM + Prophet hybrid model (v2.4)** forecasting a **+42% surge** for *Yashoda Special Malvani Masale* ahead of the festive season. Explain why the system does *not* auto-trigger milling: executive approval is strictly mandatory before factory raw material is allocated.
  - **Lab QA Oversight Ledger**: Highlight `#YM-2024-B9` on `Quality Pending` (Aflatoxin B1 test awaiting CFTRI Pune lab clearance).

### Step 2: Flow 2 — Factory Supervisor Milling & QA Release Gate (Mobile)
*Target Screen:* `Factory - Grinding Batch Schedule & QA Gate`
* **What to Show Examiners:**
  - **Floor Context**: Supervisor *Anand Patil* operating at Ratnagiri Unit 2, Roasting & Pulverization Bay 3.
  - **Sensor Telemetry**: Real-time grinding batch `#YM-2024-B10` (Kanda Lasun Masale) maintaining 62°C wood-fire roasting to preserve natural oleoresins and aromatic essential oils.
  - **Irreversible QA Gate**: Demonstrate the two-parameter gate: Moisture `8.6%` (Max allowable `10%`) and CFTRI Lab Certificate `#CFTRI-PN-8821`. Highlight the irreversible consequence of the `Release Batch to Warehouse Packaging` action.

### Step 3: Flow 3 — Warehouse Dispatcher Barcode Manifest Staging (Handheld Mobile)
*Target Screen:* `Warehouse - Pick, Pack & Dispatch Manifest`
* **What to Show Examiners:**
  - **Handheld Ergonomics**: Designed with large thumb zones, high-contrast badges, and tactile barcode scanner integration for warehouse logistics worker *Sunil Shinde*.
  - **Strict FEFO Enforcement**: The system directs the worker to `Aisle 3, Bin W-12` specifically to pick batch `#YM-2024-B8` because it expires first (`18-Oct-2025`), preventing stale spice batches from sitting in storage.
  - **Consignment Staging**: Vehicle `MH-19-CV-4421` (Van 3) departing for Pune Central Transhipment Hub with tamper-evident digital seal verification.

### Step 4: Flow 4 — Regional Distributor Bulk Carton Allocation (Desktop Portal)
*Target Screen:* `Regional Distributor - Bulk Allocation & Indent Portal`
* **What to Show Examiners:**
  - **B2B Wholesale Portal**: Dedicated to distributor *Suresh Deshmukh* (`Hub-Pune-W4`), managing 600-carton festival quotas.
  - **Tiered Master Carton Indenting**: Show wholesale carton calculations (`₹3,120/carton`, 48 pouches), GST tax slabs (5% masala rate), and volume discount engine (`4%` off for >40 cartons).
  - **Downstream Indent Approval**: Point out incoming orders from local Kiranas (*Maheshwari Supermarket*, *Ganesh Provisions*) and the `Stage for Delivery Van 3` workflow.
  - **Lorry Receipt (LR) Tracking**: Show inbound shipment `#IND-2024-884` from Jalgaon Hub with e-Way Bill `#88129031` GPS transit link.

### Step 5: Flow 5 — Retail Kirana Dealer Restocking & Digital Margin Ledger (Mobile)
*Target Screen:* `Retail Dealer - Restocking & Margin Ledger`
* **What to Show Examiners:**
  - **Shopkeeper-Centric UX**: Tailored for *Maheshwari Supermarket* (Swargate, Pune). Unlike complex ERPs, every SKU card explicitly breaks down **profit per pouch** (e.g., `₹15.60 profit / pouch (20% Margin)`).
  - **Van 3 Hyperlocal Cutoff Timer**: 3-hour countdown creating operational discipline for morning delivery replenishment.
  - **Anti-Leakage Handover OTP (`4829`)**: Driver cannot mark the 8 cartons delivered without entering the Kirana owner's secret OTP, eliminating inventory disputes.
  - **15-Day Rolling Khata Ledger**: Real-time credit monitoring (`₹24,080` available / `₹50,000` limit) with GSTR-2B Input Tax Credit (ITC) synchronisation.

### Step 6: Flow 6 — Public Consumer Batch Traceability (Mobile QR Web)
*Target Screens:* `Consumer - Public Batch Traceability (QR Scan)` & `Consumer - Batch Traceability (No Record Found)`
* **What to Show Examiners:**
  - **Zero-Friction Provenance**: Consumer scans the QR code on the back of any 100g/200g spice pouch without needing to download an app.
  - **Complete Genealogy Chain**: Shows Byadgi chillies sourced from *Farmer Shivanand Patil (Hubballi)*, cold-stone ground at Ratnagiri Unit 2, lab-tested at CFTRI Pune (`Aflatoxin: Pass <2 ppb`), and packaged with nitrogen flushing.
  - **Anti-Counterfeit Fallback Screen**: Demonstrate the companion screen (`No Record Found`) simulating what happens if a duplicate or invalid QR code is scanned, providing immediate customer care escalation and counterfeit reporting.

---

## 4. Key Engineering & Design Technical Highlights to Emphasize in Viva

1. **Design System Consistency ("Heritage Spice Supply Architecture")**:
   - Palette inspired by authentic Indian spice varieties: Deep Masala Maroon (`#7a2e1d`), Turmeric Gold (`#d97706`), Coriander Emerald (`#15803d`), and Warm Earth Paper surfaces (`#fff8f5`).
   - Strict adherence to **WCAG 2.1 AA/AAA contrast ratios** across mobile sunlight viewing conditions (field warehouse and open-air retail market).
2. **Industrial Information Architecture**:
   - Zero generic placeholder text: realistic Indian agro-business context (GSTIN numbers, FSSAI licenses, Lorry Receipts, CFTRI lab stamps, APMC mandi origins).
3. **Data Integrity & Traceability**:
   - Direct mathematical continuity across screens: Consignment `#DSP-2024-884` dispatched on Van `MH-19-CV-4421` in Flow 3 is the exact consignment received by the distributor in Flow 4 and delivered to Maheshwari Supermarket in Flow 5.

---
*Created by Group 9, Diploma Computer Engineering. Ready for academic defense and project evaluation.*
