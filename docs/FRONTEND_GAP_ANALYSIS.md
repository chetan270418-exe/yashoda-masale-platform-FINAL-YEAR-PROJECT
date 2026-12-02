# Frontend gap analysis — merged PR #1 vs. the original "premium motion website" brief

**Date:** 2026-12-02
**Subject of review:** `origin/main` @ `20e3e6c` — *Merge pull request #1 from chetan270418-exe/feature/premium-motion-frontend* (work commit `9b59186`)
**Reviewer method:** read every frontend source file in the merge, read the 18 docs it added, and independently installed, typechecked, tested and built the merged tree in a clean git worktree. No claim below is copied from the PR's own reports.

---

## 1. Headline

The merged PR is **solid, honest, production-buildable work that is not the thing the brief asked for.**

It delivers a complete, API-connected Next.js application — a consumer storefront *plus* a role-based operations workspace for all six canonical roles — with clean typecheck, green tests and a passing production build. It does **not** deliver the cinematic, scroll-driven "motion website" that was the centrepiece of the brief. There is **no GSAP, no Framer Motion and no Lenis anywhere in the frontend** — zero occurrences of `gsap`, `ScrollTrigger`, `framer-motion` or `lenis` in the merged tree.

This is not a sloppiness gap. It is a deliberate, documented scope decision (see `docs/ANIMATION_GUIDELINES.md`: *"No smooth-scroll library, pinned sections, heavy parallax or scroll hijacking is enabled"*). It is the right engineering call for an academic platform whose grading rubric is the supply-chain traceability story — but it means the brief's signature requirement is currently unmet.

---

## 2. Independent verification results

Run in a clean worktree at `origin/main`, not on the author's machine:

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm install` | 31 packages, exit 0 |
| Type safety | `npm run typecheck` | **Passed** — `tsc --noEmit`, no errors |
| Unit tests | `npm test` (`node --test`) | **12 passed, 0 failed** (money/decimal helpers, cart quantity precision, procurement payload shape) |
| Production build | `npm run build` | **Passed** — Next.js 16.4.6 (Turbopack), compiled in 1.66 s, 10 routes generated |

Generated routes:

```
ƒ /                      ƒ /products/[id]     ƒ /shop
ƒ /portal/[[...slug]]    ƒ /trace/[token]     ○ /trace
○ /account/login         ○ /account/register  ○ /cart        ○ /_not-found
```

**Not verified in this environment:** no Python interpreter, `pytest` or `ruff` was available, so the backend half of PR #1 (`backend/app/inventory/*`, `backend/tests/test_inventory_read_api.py`) is **unverified**. The PR's own `docs/TESTING_REPORT.md` says the same thing and does not claim otherwise — that honesty is worth keeping. T-044 is still unticked, which is correct.

---

## 3. Brief coverage matrix

The brief (the prompt given to the frontend build) has 15 phases. Coverage:

### Phase 5 — Homepage (11 sections required → **6 delivered**)

| # | Required section | Status | Evidence |
|---|---|---|---|
| 1 | Full-screen hero, CTA, spice imagery, scroll indicator | **Done** | `frontend/app/page.tsx` — `.hero-section`, `cinematic-spices.png`, `.hero-index` |
| 2 | **Cinematic scroll storytelling** (zoom, progressive reveal, parallax, colour transitions) | **Missing** | No scroll-driven code of any kind |
| 3 | Brand introduction | **Done** | `.story-section` |
| 4 | Product category cards linking to filtered listings | **Missing** on home | Categories exist only as filter pills on `/shop` |
| 5 | Featured products from live API | **Done** | `ProductGrid limit={4}` ← `getProducts()` |
| 6 | **Horizontal-scroll / pinned product showcase** | **Missing** | No horizontal scroll section exists |
| 7 | Quality & authenticity | **Missing** on home | (Exists as role portal panels) |
| 8 | Why choose us | **Missing** | — |
| 9 | Testimonials | **Missing** | Correctly omitted rather than invented |
| 10 | Final CTA | **Partial** | `.closing-band` — one line + one link |
| 11 | Footer | **Done** | `frontend/components/footer.tsx` |

### Phase 6 — Motion design (**the big one**)

| Required | Status | Evidence |
|---|---|---|
| GSAP + ScrollTrigger: pinned sections, horizontal scroll, parallax, text reveals, image zoom | **Not implemented** | 0 matches for `gsap` / `ScrollTrigger` across `frontend/` |
| Motion / Framer Motion: nav, dropdowns, product cards, modals, entrances | **Not implemented** | 0 matches for `framer`; dependency list is `lucide-react`, `next`, `qrcode.react`, `react`, `react-dom` only |
| Lenis smooth scrolling | **Not implemented (declined)** | `docs/ANIMATION_GUIDELINES.md` states it is intentionally not enabled |
| Micro-interactions | **Partial** | CSS only: 3 `@keyframes`, 8 `transition` declarations, 5 `animation` declarations across 556 lines of `globals.css` |
| `prefers-reduced-motion` | **Done** | One reduced-motion block in `globals.css` |
| Word-by-word / character text animation | **Not implemented** | `docs/TYPOGRAPHY_AND_TEXT_ANIMATION.md` explicitly keeps the headline as readable semantic text and defers the technique to "future" work |

### Phase 7 — AI brand video

| Required | Status |
|---|---|
| Generate an actual video into `public/videos/` | **Not done** — no video file exists |
| Production-ready script, storyboard, scene prompts | **Done** — `docs/AI_VIDEO_PRODUCTION.md`: 22 s concept, 7-scene storyboard with timecodes, 3 generation prompts, VO script, export spec |
| Honest reporting if generation was unavailable | **Done, and done well** — the doc opens with *"No video file was generated… This document is a production-ready brief and prompt set, not a claim that footage exists."* |

This is the correct behaviour under both the brief (§9) and `spec-pack/rules.md` §12. Do not let anyone "fix" this by faking it.

### Phase 4 — Information architecture (20 public/account pages)

Delivered routes: `/`, `/shop`, `/products/[id]`, `/cart`, `/account/login`, `/account/register`, `/trace`, `/trace/[token]`, `/portal/*` (12 workspaces).

**Missing vs the brief:** `/checkout` (the order is placed directly from the cart), `/search` (search is an inline field on `/shop`), order-confirmation route (rendered inline after placing), forgot/reset password, About, Contact, FAQ, Privacy, Terms, Shipping, Return/Refund, consumer My Orders / Order Detail / Addresses / Wishlist / Reviews / Profile.

**Missing vs `spec-pack/ui-pages.md` (≈70 screens):** 403/404/500 pages, price-list admin, users-and-roles admin, pick-and-pack queue, dispatch form, returns inspection, audit log, AI tool log, settings.

This is the single largest scope gap. The PR's own `docs/PAGE_REQUIREMENTS.md` states the omissions and justifies them: those screens need approved company/legal copy or backend behaviour that does not exist. `docs/BACKEND_INTEGRATION_REQUIREMENTS.md` lists exactly two blocking gaps — checkout details (address/tax/payment) and legal copy. **Both need sponsor input; neither is a coding problem.** Until then the correct move is what the PR did: leave them out and document them.

### Phases 1–4, 9–15 (analysis, docs, assets, architecture, DSA, functionality, responsive, testing, documentation, git)

| Phase | Status | Note |
|---|---|---|
| 1 — Repo analysis + 3 docs | **Done** | `PROJECT_ANALYSIS.md`, `EXISTING_FILE_STRUCTURE.md`, `FEATURE_AUDIT.md` |
| 2 — UI/UX + design system + typography docs | **Done** | 4 docs, plus the Stitch exports committed under `docs/design-references/` |
| 3 — Skills | **Done** | `INSTALLED_SKILLS.md` records status per skill rather than claiming false installs |
| 9 — Images / local assets | **Partial** | Exactly **one** image: `cinematic-spices.png`, a 1536×1024 / 2.2 MB PNG. `next/image` serves it optimised at runtime, but the source is heavy, there is no WebP/AVIF master, and no per-product imagery — product cards fall back to CSS-drawn "YM" pack art |
| 10 — Architecture | **Done** | 41 files, clear separation (`app/`, `components/`, `components/portal/`, `lib/`) |
| 11 — Functionality | **Done for the milestone set** | Real API calls, no fake responses, no dead buttons |
| 12 — Responsive | **Done** | Fluid `clamp()` type, grid layouts, mobile nav with `aria-expanded` |
| 13 — Testing | **Partial** | 12 unit tests; no component, integration, visual or accessibility test; no browser screenshot review (the PR documents this honestly) |
| 14 — Documentation | **Done** | All 18 required doc files exist and are accurate |
| 15 — Git | **Done** | Feature branch → reviewed PR → merge to `main`, no force-push |

---

## 4. What is genuinely strong (keep it)

1. **The build is real.** `npm run typecheck`, `npm test` (12/12) and `npm run build` all pass from a clean checkout. This is not a mockup.
2. **No fabricated business data.** Every screen reads from the live API. Products, prices, orders, batches and traceability records all come from the backend; the design-reference sample content was explicitly treated as reference material, not project data (`docs/IMPLEMENTATION_LOG.md`).
3. **Business invariants are respected in the UI.** Prices are resolved server-side per role (B9). The public trace view renders only the allow-listed fields and states *"A QR link by itself does not verify product authenticity"* (B11, `rules.md` §12). Money is decimal-string arithmetic end-to-end, with `multiplyMoney`/`sumMoney` helpers and tests that specifically assert no float drift (B12).
4. **Role separation is real, not cosmetic.** `linksFor(role)` gives six different navigation sets; the frontend treats server authorization as authoritative and hides UI only as convenience.
5. **The documentation is honest.** `AI_VIDEO_PRODUCTION.md` says no video exists. `TESTING_REPORT.md` says the backend tests could not run. `PAGE_REQUIREMENTS.md` lists what was deliberately left out and why. `IMPLEMENTATION_LOG.md` states the scope limit in plain words: *"It does not claim to implement every one of the roughly 70 screens."* This is exactly the reporting discipline `rules.md` §12 and the brief §18.20 demand.
6. **`prefers-reduced-motion`, focus-visible outlines, skip-to-content link, `aria-expanded`, `role="alert"`** are all present.

---

## 5. Gaps, ranked

### P1 — The motion layer does not exist

The brief's defining experience is absent: no cinematic scroll storytelling, no pinned or horizontal-scroll sections, no text-reveal choreography, no scroll-driven parallax, no GSAP/Framer/Lenis.

Two implementation options, both need sign-off before coding because `spec-pack/rules.md` §12 forbids adding dependencies without approval:

- **Option A — add GSAP + ScrollTrigger (+ optional Lenis).** Matches the brief exactly and matches the T-010 storyboard that Sanika already handed off (six numbered desktop frames, six mobile frames, scroll direction/progress labels, with an explicit *Next.js + GSAP ScrollTrigger + HTML Canvas/WebP* handoff). Cost: 2–3 dependencies (~30 KB gzipped for GSAP core + ScrollTrigger), a new approval line in `memory.md`, and a mobile/reduced-motion performance pass.
- **Option B — no new dependencies.** Implement the same choreography with CSS `animation-timeline: view()` where supported plus `IntersectionObserver` fallbacks. Free of approval, but browser support and choreography fidelity are worse than Option A, and it will not match the Figma storyboard as closely.

**Recommendation: Option A**, on a separate branch, because the storyboard already specifies it.

### P2 — Homepage section coverage (6 of 11)

Missing: cinematic scroll section, homepage category cards, horizontal product showcase, quality & authenticity, why-choose-us. Most can be built from data that already exists (`getProducts()`, `getCategories()`) — no backend change needed. The quality/authenticity section must use only verified copy (no invented certifications), per `rules.md` §12.

### P3 — Missing pages behind missing data, not missing code

`/checkout` needs address/tax/payment fields; the order API currently accepts only items, order type, idempotency key and optional warehouse. Legal/policy pages need approved sponsor copy. **Both are sponsor-dependent.** Do not fill them with plausible-looking invented text — that is the one thing this project must not ship.

### P4 — Frontend rule compliance nits

| Rule | Finding |
|---|---|
| `rules.md` §7 "Show a *Demo data* badge while synthetic data is used" | Only one caveat line, inside the forecast panel. The Stitch master prompt in `spec-pack/ui-pages.md` also asks for a small *Demo data* badge in the top bar of staff portals. Not implemented. |
| `rules.md` §7 "Use the design tokens in `design.md`. No hard-coded colours." | `:root` tokens exist (18 of them) and are used for primary surfaces, but `globals.css` still contains ~150 distinct hard-coded hex values (`#d8cbb9`, `#e8ddcd`, `#5e4b34`, …). |
| `rules.md` §7 "Every screen handles loading, empty, error and no-permission states." | Mostly done via `api-feedback.tsx` (`LoadingState` / `ErrorState` / `EmptyState`). No-permission is thin: it renders the generic loading state, not an explicit "you do not have access" state. |
| Asset hygiene | `product-grid.tsx` renders `variant.image_url` through a plain `<img>` — no `next/image`, no optimisation, and `next.config.ts` has `images.remotePatterns: []`, so any DB-held image URL is an unconfigured external hotlink. |
| Test depth | 12 pure-function tests only. No component test, no API-integration test, no accessibility check, no visual regression. `ui-pages.md` asks for loading/empty/error/no-permission states on every screen — nothing asserts them. |

### P5 — Repository hygiene

1. **Your local clone was behind.** Local `main` sat at `8c55384` with `frontend/` containing only `.gitkeep`, while GitHub `main` was at `20e3e6c` with the whole frontend merged. Fixed: local `main` is now fast-forwarded to `origin/main`, and your uncommitted T-010 Figma-storyboard line in `spec-pack/memory.md` was re-applied on top of the merged session log (both entries preserved, date order kept).
2. **`docs/ui_files/` is untracked.** It holds the raw Stitch exports (already committed, in a better form, under `docs/design-references/`) plus `Yashoda Masale Platform.zip` (2.2 MB Vite/React prototype — the source of `cinematic-spices.png`, which is *not* the Next.js app that was merged). Decide explicitly: either commit the prototype as a reference artefact, or ignore the zip and keep the repo lean. Right now it is in limbo and will confuse the next person who clones.
3. The frontend's `AGENTS.md` was auto-generated by `next dev` (Next.js 16 writes it). It is committed — that is intended by the generator, so leave it.

---

## 6. Recommended order of work

One task at a time, per `spec-pack/rules.md` §1. Each needs a branch, a PR, tests and a `memory.md` line.

| # | Task | Depends on |
|---|---|---|
| 1 | **Motion layer** — GSAP + ScrollTrigger cinematic homepage, mobile-safe, reduced-motion honoured | Approval to add the dependency (`rules.md` §12); Sanika's T-010 storyboard |
| 2 | **Homepage completion** — categories, horizontal showcase, quality section, why-choose-us | Task 1 |
| 3 | **Error/permission states + Demo data badge + token-ise the hard-coded colours** | — |
| 4 | **`/checkout` page** | Sponsor confirms address/delivery/tax/payment fields; backend order endpoint extended |
| 5 | **Legal/policy pages** | Approved sponsor copy |
| 6 | **Component + accessibility test pass** (Playwright or Testing Library) | — |
| 7 | **Backend verification of the T-044 read endpoints** — run `pytest` and `ruff check .` from `backend/`, then tick T-044 | Python environment |

Items 4 and 5 are blocked on people, not code. Start them as sponsor emails now so they are not on the critical path in week 24.

---

## 7. Direct answers to the two questions asked

**"Can you see what he built?"** — Yes, all of it: PR #1 is merged into `main` as `20e3e6c`, and I read every frontend file it added plus every doc. It is a complete Next.js 16 app with a consumer storefront, a 12-workspace role portal for owner/factory/warehouse/dealer/distributor/consumer, public QR traceability, cart-to-order flow with exact decimal maths, and all 18 required documentation files. It typechecks, its 12 tests pass and it builds.

**"Is it what I asked for?"** — **About 70% of it, and not the 30% that mattered most.** Everything in the brief that could be satisfied by careful API wiring and honest documentation *was* satisfied — often to a high standard. The entire cinematic/motion layer, which was the emotional and commercial core of the brief, was consciously traded away for a stable, defensible academic platform. That trade is defensible for your examiners; it is not what the brief asked for. If the "premium motion brand site" impression is part of the demo, task 1 in §6 is the work that closes the gap.
