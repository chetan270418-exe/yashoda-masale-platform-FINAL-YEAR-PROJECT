# Frontend and integration testing report

**Run date:** 2026-12-04<br>
**Scope:** Full-stack platform verification including Phases 1–5 upgrades (motion polish & loading skeletons, delivery checkout + Razorpay simulator, explainable AI forecasting, COA analysis assistant, recall lineage intelligence, and traceability/order timeline UI; international/multi-currency scope intentionally skipped)

## Backend checks

| Check | Result |
| --- | --- |
| `python -m pytest -q` from `backend/` (SQLite suite) | **508 passed, 6 skipped** (PostgreSQL-only concurrency/`pg_dump` tests skipped when `TEST_DATABASE_URL` is unset) |
| `python -m ruff check .` from `backend/` | **All checks passed** |
| `python -m black --check .` from `backend/` | **Clean** (`147` files) |
| `python -m scripts.check_migrations` from `backend/` | **Passed** (`39` tables matched, revision `0011_coa_and_recall_lineage`) |
| `python -m alembic current` against local PostgreSQL 18 (`yashoda_masale`) | `0011_coa_and_recall_lineage (head)` |

> Historical note: an earlier revision in this file claimed Python/`pytest`/`ruff` were unavailable; Python 3.11 and the full backend toolchain are installed and verified below and in [testing/TEST_EXECUTION_REPORT.md](testing/TEST_EXECUTION_REPORT.md).

## Frontend checks

| Check | Result |
| --- | --- |
| `npm run typecheck` from `frontend/` | **Passed** |
| `tsc --noEmit --noUnusedLocals --noUnusedParameters` from `frontend/` | **Passed** |
| `npm test` from `frontend/` (`node --test`) | **58 passed, 0 failed** |
| `npm run build` from `frontend/` | **Passed** (Next.js 16.4.6 production build) |

The frontend test command uses Node's built-in test runner and introduces no external test framework dependency.

## Live browser end-to-end verification (2026-12-04)

Verified against live FastAPI (`127.0.0.1:8000` backed by PostgreSQL 18 at `0011_coa_and_recall_lineage`) and Next.js production server (`http://localhost:3000`) with **0 browser console errors** and **0 application API errors** across all tested journeys:

| Area | Check | Outcome |
| --- | --- | --- |
| Motion & `/shop` layout | Phase 1 `#gallery` `--rail-shift` scroll pin (`1440x900` and `1280x800`), `/shop` warm parchment hero 3-photo mosaic + adaptive `SpiceParticles`, zero horizontal overflow across desktop/tablet/`390px` mobile | **Passed** |
| Checkout & Payments (Consumer) | `/shop` add-to-bag -> `/cart` sign-in (`consumer@yashoda-demo.com`) -> Pay on Delivery order + reload address pre-fill (`Aarav Deshmukh`, `Sangli`, `415001`) -> Razorpay Test Simulator (`Card`) `paid` confirmation | **Passed** |
| Orders & Invoices Portal | Consumer `/portal/orders` expanded `Track shipment` 5-stage progress timeline; `/portal/invoices` showed `Razorpay · Card` (`pay_sim_*`, `paid`) and `Pay on Delivery` (`unpaid`) | **Passed** |
| Explainable AI Forecasting & Reorder (Owner) | `/portal/forecasts` rendered Actual vs Predicted SVG chart (`Garam Masala`, 24-month series, `2026-05` test split) and `MAE` / `WAPE` / `RMSE` / `MAPE` / `MASE` cards; `/portal/reorder` rendered 509 rows with `30d Demand`, `Shortfall`, `Earliest Expiry`, and expanded `Why?` explanation | **Passed** |
| COA Quality Assistant (Owner) | `/portal/factory` uploaded `sample-coa.pdf` (`POST /api/v1/production/coa/analyze` -> `201`), extracted `Turmeric Powder` / `TUR-2026-014` / `Moisture 7.4 %`, displayed `Review Required` badge and mandatory QC safety notice with no auto-release | **Passed** |
| Recall Lineage & Public Trace | `/portal/recalls` ran bi-directional traces for batch `YS2608-00001` and raw lot `LOT-SUP-012` (sections 1–4 rendered cleanly, no holds applied); `/trace` and `/trace/INVALID-TOKEN-999` rendered clean lookup + `"No public record found"` state | **Passed** |

## Motion system checks (2026-12-02)

The motion pass was verified in the in-app browser against the Next.js dev server at
`http://localhost:3000`, at a 1219 × 945 viewport. The backend was not running, so every screen
showed its API-unreachable state, which is itself a valid state to confirm.

| Check | Result |
| --- | --- |
| Opening loader | Played on first visit: particles gather into the Y seal, wordmark resolves, powder wipe reveals the page. It did not repeat on the next visit in the same session. |
| Route wipe | Played on every navigation, fixed, `pointer-events: none`, never blocked the page. |
| Hero | Photograph, word-by-word headline, primary button and floating particles all render. |
| Pinned sequence | The stage pinned for the whole section. Scrolling moved the chapter from "The lot" to "The grind" to "The release" to "The kitchen", and the chapter label, headline and progress bar always agreed with the scroll position. |
| Reverse playback | Progress is derived from the scroll offset, so scrolling upwards replays the chapters in reverse. |
| Phase visuals | Vector spice glyphs (chilli, cardamom pod, seed, star anise, cinnamon bark, bay leaf), the counter-rotating grinder, the expanding powder bloom and the concept packaging illustration all rendered in their own chapter. |
| Concept packaging | The fifth chapter shows a clearly labelled "Concept packaging" illustration, not a real pack. |
| Process rail | Four checkpoints with icons, connecting rule and copy render correctly. |
| Product, story, trace promo, closing band and footer | All render; the footer closing line reveals word by word. |
| Empty and error states | The catalogue shows its empty state and the cart shows its API-unreachable error state when the backend is down. |

**Bugs found and fixed during this pass:** the journey spice glyphs were stuck at `opacity: 0`
because the fade was declared on the container but the glyph rule also set opacity to zero, and
the particle canvas could be left blank after a window resize because resizing resets the canvas
bitmap and the animation loop had already stopped.

**Second pass, after the real logo and the photographic frames were added:**

| Check | Result |
| --- | --- |
| Brand mark | The supplied logo renders as a gold circular seal in the header and the footer on the cream surface, with no black box and no blend mode. |
| Loader | The full logo appears in the loader with the gold shimmer. |
| Photographic frames | Chapter one shows the dark slate photograph behind the vector glyphs; chapter three shows the bowls of ground spice behind the grinder overlay. The captions stay legible over the frames. |
| Shade balance | The first shade was too heavy and flattened the photography, so it was lightened until the frames read while the text stayed legible. |
| Horizontal gallery | The intro, the rail and the card captions render, and the rail shifts sideways as the page scrolls. The first layout left a dead dark band above the trace promo, so the stage was changed to space the intro and the rail apart and the section now fades into the next one. |
| Responsive | The same pages were checked at a 497 px wide viewport: the sequence shortens, the chapter list is hidden, the gallery cards become 74 vw and the story section stacks. |

**Not verified (during the 2026-12-02 motion-only pass):** no automated visual regression test, no Lighthouse run, no real-device measurement, and no reduced-motion pass on a physical device. Backend-backed portal, checkout, COA, recall lineage, and trace flows were subsequently verified on 2026-12-04 in the live end-to-end section above; automated Lighthouse CI, real-device hardware benchmarks, and physical OS reduced-motion toggling remain unmeasured.
