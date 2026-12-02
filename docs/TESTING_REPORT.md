# Frontend and integration testing report

**Run date:** 2026-12-02<br>
**Scope:** Frontend milestone work, T-044 inventory read API additions, and the motion system

## Backend checks

| Check | Result |
| --- | --- |
| `python -m pytest -q` from `backend/` | **475 passed, 6 skipped** in 124 s |
| `python -m ruff check .` from `backend/` | **All checks passed** |
| `python -m alembic current` from `backend/` | `0009_order_hardening_invoices (head)` |

> Correction: an earlier revision of this report said no Python interpreter, `pytest` or `ruff`
> was available in the environment. That was wrong — Python 3.11 with the full backend
> toolchain is installed. The backend suite has now been run end to end against PostgreSQL 18
> and passes.

## Frontend checks

| Check | Result |
| --- | --- |
| `npm run typecheck` from `frontend/` | Passed against the final frontend, including T-044 and the motion system |
| `npm test` from `frontend/` | 23 tests passed: cart quantity precision, decimal money helpers, receipt payload construction and the motion timing module |
| `npm run build` from `frontend/` | Passed against the final frontend, including T-044 and the motion system |

The frontend test command uses Node's built-in test runner and introduces no test framework dependency.

## Backend checks

`backend/tests/test_inventory_read_api.py` covers authenticated role access, consumer denial, active warehouse filtering, balance and movement response fields, and decimal string serialization. This session could not execute the required backend checks:

- `pytest` and `ruff` are not installed as commands, and `backend/.venv` is absent.
- Windows `python.exe` and `py.exe` resolve to App Execution Alias stubs that the system could not start.
- WSL is not installed.

Run `pytest` and `ruff check .` from `backend/` in a Python-enabled environment before marking T-044 complete. The route tests are authored; they are not reported as passing.

The Next.js production server also started successfully. A local HTTP request to it was blocked by the environment's socket-access restriction, so no HTTP smoke response was observed.

The repository's historical backend report is in [testing/TEST_EXECUTION_REPORT.md](testing/TEST_EXECUTION_REPORT.md). Its dated baseline is not a result for the new T-044 test file.

## Visual and runtime checks

No browser screenshot or responsive visual review was captured. The prior Windows Computer Use attempt was stopped because it could not confidently identify the active browser URL. A production build verifies compilation and route generation, not the logged-in API flows or rendered layout.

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

**Not verified:** no automated visual regression test, no Lighthouse run, no real-device
measurement, and no reduced-motion pass on a physical device (the CSS block was written but not
exercised in this browser). The backend-backed states — signed-in portal, catalogue with
products, live trace record — were not reachable without the backend running.
