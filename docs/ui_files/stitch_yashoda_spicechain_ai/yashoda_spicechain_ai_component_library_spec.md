# Yashoda SpiceChain AI — Component Library Specification (shadcn/ui & Tailwind)
*Deliverable (C) — Group 9 Diploma CE Final Year Project*

---

## 1. Architectural Rules for Components
1. **shadcn/ui Alignment**: Standard Radix UI primitives with Tailwind styling and strict TypeScript props interfaces.
2. **Indian Rupee Formatting**: Currency display standard: `₹1,23,456.00` using standard Indian numbering format (Lakhs/Crores).
3. **Strict State Token Mapping**:
   - Order Statuses: `pending`, `reserved`, `packed`, `dispatched`, `delivered`, `cancelled`, `returned`
   - Batch Statuses: `draft`, `in_production`, `quality_pending`, `released`, `on_hold`, `rejected`
   - AI Synthetic Indicators: Purple pill with confidence interval & baseline delta (MAE/RMSE)
4. **Accessible Touch Targets**: Minimum 44×44px interactive bounds, visible 2px focus ring (`ring-2 ring-brand-maroon ring-offset-2`).

---

## 2. Core Component Inventory

### A. Buttons (`<Button />`)
- **Variants**:
  - `primary`: Background `#7A1D1D`, hover `#5A1212`, text white, shadow-subtle.
  - `secondary`: Border `1px solid #7A1D1D`, text `#7A1D1D`, hover `#FDF4F4`.
  - `outline`: Border `1px solid #E5DFD7`, text `#1C1917`, bg `#FFFFFF`, hover `#FAF7F2`.
  - `ghost`: Transparent bg, text `#57534E`, hover `#F3EFEA`.
  - `destructive`: Background `#991B1B`, text white, hover `#7F1D1D`.
  - `saffron`: Background `#C05621`, text white, hover `#9C4215` (Warm accent CTA).
- **Sizes**: `sm` (h-8 px-3 text-xs), `md` (h-10 px-4 text-sm), `lg` (h-12 px-6 text-base), `icon` (h-10 w-10).
- **States**: Default, Hover, Active/Pressed (scale-98), Disabled (`opacity-50 cursor-not-allowed`), Loading (Spinner + aria-busy).

### B. Status Badges & Chips (`<StatusBadge />`)
- **Batch State Chips**:
  - `draft`: bg `#F3EFEA`, text `#57534E`, border `#E5DFD7` (Icon: CircleDashed)
  - `in_production`: bg `#FEF3C7`, text `#8A4B08`, border `#FCD34D` (Icon: Cog)
  - `quality_pending`: bg `#FEF3C7`, text `#8A4B08`, border `#FCD34D` (Icon: Clock)
  - `released`: bg `#DCFCE7`, text `#166534`, border `#86EFAC` (Icon: CheckCircle2)
  - `on_hold`: bg `#FFEDD5`, text `#9A3412`, border `#FDBA74` (Icon: AlertTriangle)
  - `rejected`: bg `#FEE2E2`, text `#991B1B`, border `#FCA5A5` (Icon: XCircle)
- **Order State Chips**:
  - `pending` (Amber), `reserved` (Blue-tint), `packed` (Orange-amber), `dispatched` (Indigo `#DBEAFE`/`#1E40AF`), `delivered` (Green `#DCFCE7`), `cancelled` (Red `#FEE2E2`).
- **AI Synthetic Pill**:
  - Label: `AI Synthetic Forecast` (bg `#F3E8FF`, text `#6B21A8`, border `#D8B4FE`, Sparkles icon).
- **Stock Level Indicator (Consumer-safe)**:
  - `In Stock` (Green dot + text)
  - `Low Stock` (Amber dot + "Only 4 left")
  - `Out of Stock` (Muted red dot + text)

### C. Data Inputs & Form Controls
- **`<Input />`**: Crisp white card bg, border `#E5DFD7`, focus border `#7A1D1D`, label above with uppercase micro-label, helper/error text below.
- **`<Select />`**: Dropdown select with custom chevron, accessible keyboard navigation.
- **`<CurrencyInput />`**: Pre-pended Indian Rupee symbol `₹`, right-aligned numeric mask, two decimals.

### D. Governance & Safety Modals
- **`<ConfirmationDialog />`**: Dual-stage destructive confirmation. Explicit consequence preview (e.g., "Scrapping 150 kg Malvani Masale (Batch #YM-2024-B8) will write off ₹45,000.00 from Bin W-12").
- **`<AIReviewSheet />`**: "Draft, needs approval" slide-over drawer with Approve, Edit, Reject actions and explicit data source attribution chips.

### E. Tables & KPI Cards
- **`<DataTable />`**: Dense enterprise tabular display, uppercase muted headers (`#57534E`), hover highlight rows, action menu trigger.
- **`<KPICard />`**: Title, current value (`font-mono font-bold`), baseline comparison, trend indicator (+/-%), and synthetic badge if applicable.
