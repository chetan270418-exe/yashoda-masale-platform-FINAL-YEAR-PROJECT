---
name: Heritage Spice Supply Architecture
colors:
  surface: '#fff8f5'
  surface-dim: '#e9d7c8'
  surface-bright: '#fff8f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff1e8'
  surface-container: '#feeadc'
  surface-container-high: '#f8e5d6'
  surface-container-highest: '#f2dfd1'
  on-surface: '#231a11'
  on-surface-variant: '#55423e'
  inverse-surface: '#392e25'
  inverse-on-surface: '#ffeee1'
  outline: '#88726d'
  outline-variant: '#dbc1bb'
  surface-tint: '#994532'
  primary: '#5c1809'
  on-primary: '#ffffff'
  primary-container: '#7a2e1d'
  on-primary-container: '#ff9a83'
  inverse-primary: '#ffb4a3'
  secondary: '#a53c09'
  on-secondary: '#ffffff'
  secondary-container: '#fc7b47'
  on-secondary-container: '#661f00'
  tertiary: '#00391d'
  on-tertiary: '#ffffff'
  tertiary-container: '#00522c'
  on-tertiary-container: '#77c591'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdad2'
  primary-fixed-dim: '#ffb4a3'
  on-primary-fixed: '#3d0600'
  on-primary-fixed-variant: '#7a2e1d'
  secondary-fixed: '#ffdbcf'
  secondary-fixed-dim: '#ffb59a'
  on-secondary-fixed: '#380d00'
  on-secondary-fixed-variant: '#802a00'
  tertiary-fixed: '#a4f4bc'
  tertiary-fixed-dim: '#88d7a1'
  on-tertiary-fixed: '#00210f'
  on-tertiary-fixed-variant: '#00522c'
  background: '#fff8f5'
  on-background: '#231a11'
  surface-variant: '#f2dfd1'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Playfair Display
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  title-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-base:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-xs:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.04em
  data-mono:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-tablet: 1.25rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
  space-2xl: 2rem
---

## Brand & Style

This design system establishes a dialogue between generational spice craft and rigorous algorithmic inventory logistics. Tailored for an end-to-end Indian spice manufacturing, distribution, and e-commerce ecosystem, the interface rejects cold, sterile Silicon Valley corporate templates and ornamental faux-kitsch alike. Instead, it balances the grounded dignity of artisanal heritage with modern enterprise density inspired by shadcn/ui.

The design movement is **Warm Functionalist Modernism**:
- **Tactile Warmth & Organic Substrates:** Surfaces draw from natural unbleached parchment, toasted linen, and warm spice cream rather than harsh blue-white screens, reducing glare during extended warehouse, factory, and supply-chain shifts.
- **Surgical Operational Clarity:** Every batch code, FEFO (First-Expired, First-Out) threshold, grain weight, and Indian Rupee value is anchored by precise borders, unambiguous tabular typography, and persistent visual status indicators.
- **Transparent AI & Human Safeguards:** AI-generated demand projections, RAG-assisted spice catalog sheets, and auto-generated purchase orders always live behind high-contrast, labeled human-in-the-loop review boundaries. Destructive actions carry explicit, deterministic confirmation paths.

## Colors

The palette is derived directly from raw, sun-cured, and ground Indian spices—heritage maroon, roasted chilli, saffron turmeric, and green cardamom—balanced against a warm, non-fatiguing backdrop.

- **Primary (`#7A2E1D` - Heritage Spice Maroon):** The authoritative anchor. Used for primary interactive triggers, active navigation markers, brand headers, and critical confirmation states.
- **Secondary (`#C2501F` - Roasted Chilli):** High-energy interactive accent. Used for text links, interactive focus outlines, callout tags, and active secondary toggles.
- **Tertiary (`#2E7D4F` - Cardamom Green):** Verified quality, batch release, and positive inventory states. Signifies pristine passing quality metrics and confirmed order dispatches.
- **Neutral (`#2B2118` - Deep Clove Espresso):** The high-contrast text and border anchor, replacing clinical stark blacks with deep, natural warmth. Meets strict WCAG AA contrast standards (minimum 4.5:1 for body copy and 3:1 for interactive states).

### Functional & Surface Architecture
- **Page Canvas (`#FAF5EC`):** Warm spice cream that grounds entire operational portals and public storefronts.
- **Card & Elevated Surfaces (`#FFFFFF`):** Crisp pure white applied to data tables, analytical KPI containers, modals, and input fields to ensure rapid visual isolation against the cream canvas.
- **Subtle Surface Container (`#F2EADE`):** Toasted linen tone for table column headers, nested panels, and inactive chip foundations.
- **Hairline Structural Outline (`#E6DDD0`):** 1px boundaries defining container limits, table rows, and input perimeters without harsh visual interruption.
- **Warning / Expiry Alert (`#B7791F`):** Saffron-fenugreek amber indicating holds, inventory expiring within 31–90 days, and pending review states. Paired with soft container `#FDF3DF` and text `#6E450A`.
- **Destructive / Expired (`#B3261E`):** Pure chilli red reserved strictly for rejected QC checks, expired stock (≤30 days), cancellations, and destructive data mutations.

## Typography

The typographic strategy orchestrates a distinct dual voice:
1. **The Heritage Voice (`Playfair Display`):** Reserved for high-level page titles, dashboard headings, consumer storefront heroes, and provenance sections. Its editorial serif structure grounds the platform in generational spice heritage.
2. **The Operational Engine (`Inter`):** Powers all system infrastructure—table rows, batch serials, inputs, navigational sidebars, and AI prompt bubbles. 

### Numerical Formatting Rules
- **Tabular Numerals:** All numeric data—including Indian Rupee values (`₹`), batch identifiers (`YSM-2026-001`), grain weights (`100g`, `500g`), moisture percentages, and forecast metrics (MAE, RMSE)—must render with `font-variant-numeric: tabular-nums`.
- **Alignment:** Quantitative values in tables are consistently right-aligned with matching column headers, enabling instant vertical visual scanning.

## Layout & Spacing

The layout is built upon an 8pt modular spatial scale, utilizing a responsive 12-column grid capped at a maximum container width of `1280px` for optimal eye-span efficiency during heavy administrative usage.

### Breakpoints & Adaptive Behaviors
- **Mobile (< 640px):** Single-column layout. Global margins scale down to `1rem` (`space-lg`), and complex data tables collapse into stacked semantic card lists with clear label-value pairings. The primary sidebar transitions into a full-height slide-over navigation drawer.
- **Tablet (640px – 1023px):** 2-to-4 column responsive grid for metric cards and catalog items. Sidebars become icon-collapsible rail layouts to preserve horizontal space for data forms.
- **Desktop (≥ 1024px):** Full 12-column grid with a dedicated fixed left navigation sidebar (`260px` fixed width) and a persistent `64px` top status bar containing universal search, role badges, and AI mode indicators.

### Component Spacing Rhythm
- **Internal Card Padding:** Compact tables and list items use `space-md` (`12px`), standard KPI containers and forms utilize `space-xl` (`24px`).
- **Section Intervals:** Maintain `space-2xl` (`32px`) between major operational clusters (e.g., metric summary row transitioning into the batch filter bar).

## Elevation & Depth

Visual hierarchy relies on structural, warm-tinted surface layers combined with hairline borders, rather than dramatic multi-layered drop shadows. This preserves visual crispness on rugged field tablets and factory touchscreens.

### Elevation Levels
- **Level 0 (Canvas):** Flat `#FAF5EC` page background without borders or shadows.
- **Level 1 (Card & Content Blocks):** `#FFFFFF` surfaces wrapped in a crisp, hairline border (`1px solid #E6DDD0`) and supported by a subtle, warm-tinted ambient shadow (`box-shadow: 0 1px 3px rgba(43, 33, 24, 0.05), 0 1px 2px rgba(43, 33, 24, 0.03)`).
- **Level 2 (Interactive Flyouts & Drawers):** Modals, RAG assistant drawers, drop-downs, and popovers utilize `#FFFFFF` surfaces, a prominent boundary (`1px solid #C9BCA9`), and an elevated warm diffuse shadow (`box-shadow: 0 10px 25px -5px rgba(43, 33, 24, 0.1), 0 8px 10px -6px rgba(43, 33, 24, 0.05)`).
- **Backdrop Overlays:** Modals and slide-over panels apply an espresso-tinted ambient veil (`rgba(43, 33, 24, 0.45)`) paired with a minimal backdrop blur (`blur(4px)`).

## Shapes

The geometric framework balances contemporary precision with tactile comfort. 

- **Level 2 Foundation (0.5rem / 8px):** Applied to standard interactive and functional primitives including form inputs, buttons, filter dropdowns, and batch search bars.
- **Expanded Enclosures (1rem / 16px):** Used for elevated parent structures including analytical dashboard cards, inventory tables, batch detail sheets, and public storefront item cards.
- **Status & Navigation Elements (Pill / 9999px):** Applied universally to lifecycle chips, category tags, batch state indicators, and AI lineage source tags.

## Components

Components follow the modular, accessible ethos of shadcn/ui, reinforced with domain-specific ergonomics for spice manufacturing and distribution.

### Buttons & Interactive Controls
- **Primary:** Solid Heritage Spice Maroon fill (`#7A2E1D`), `#FFFFFF` text, `8px` corner radius. Hover state transitions to `#632416`. Focus ring is `2px` Roasted Chilli (`#C2501F`) with a `2px` offset.
- **Secondary / Outline:** Pure white fill, `1px solid #C9BCA9` border, Deep Clove Espresso text (`#2B2118`), hovering to `#F2EADE`.
- **Destructive:** Solid `#B3261E` fill with `#FFFFFF` text. Destructive actions must invoke a Level 2 modal detailing downstream batch or balance consequences.
- **Touch Target Enforcements:** Minimum hit area of `44px × 44px` on all mobile and factory terminal interfaces; `36px` allowed only for dense desktop data grids.

### Input Fields & Selectors
- **Structure:** Explicit labels positioned above inputs (`14px`, `#2B2118`, semi-bold) with red asterisk indicators for required entries.
- **States:** Default border is `1px solid #C9BCA9` on `#FFFFFF`. Focus transitions border to `#C2501F` with a soft focus glow. Error states trigger a `#B3261E` perimeter paired with an inline icon and helper text below.

### Status Chips & Role Badges
- **Form:** Fully rounded pills (`rounded-full`), accompanied by an inline icon and high-contrast text—color alone is never used to convey state:
  - *Quality Released / Delivered:* Green container (`#E6F4EC`), `#1B4D30` text, check icon.
  - *Quality Pending / Hold / Low Stock:* Amber container (`#FDF3DF`), `#6E450A` text, warning clock icon.
  - *Rejected / Expired (≤30d):* Red container (`#FBE9E8`), `#69120D` text, alert octagram icon.
  - *In Production / In Transit:* Blue container (`#E6F0F8`), `#113654` text, transit icon.

### Data Tables & Expiry Highlight Rows
- Built with crisp `#FFFFFF` rows divided by hairline `#E6DDD0` dividers.
- Table headers utilize `#F2EADE` background, uppercase tracking, and bold labels.
- **FEFO Visual Alerts:** Batches nearing expiry (31–90 days) render with a persistent soft amber tint (`#FDF3DF`). Batches past expiry or under 30 days flash a soft crimson row highlight (`#FBE9E8`).

### AI & Traceability Specific Components
- **Human-in-the-Loop Reorder Banner:** A prominent yellow-amber banner at the head of every AI-recommended procurement order stating: *"Draft prepared by AI. No orders are placed without human approval."*
- **Source Citation Chips:** Micro-pills rendered beneath RAG responses referencing specific operational datasheets (`#FAF5EC` fill, `#6B5F52` text, `1px solid #E6DDD0` border).
- **QR Provenance Timeline:** Vertical connected stepper mapping the complete spice journey (Farm Lot -> Grinding & Roasting -> QC Test -> Dispatch) featuring verified green seals and graceful "No record found" fallback states.