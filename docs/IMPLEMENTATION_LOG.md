# Frontend implementation log

The frontend was built from the project API contracts and the user-supplied Stitch exports attributed to Sanika. Those exports informed the visual direction; their sample content and embedded notes were treated as reference material, not as project requirements or real business records.

## Phase 1 — Review and setup

- Installed and read the requested development skills; recorded their status in [INSTALLED_SKILLS.md](INSTALLED_SKILLS.md).
- Reviewed the consumer and operations references and documented the selected screen direction and API gaps.
- Set up the Next.js App Router frontend, strict TypeScript, design tokens, shared providers, API client and local environment example.

## Phase 2 — Store and account flows

- Built the storefront, catalogue filters, product details, session login/consumer registration, cart and server-authoritative checkout.
- Added order history, recorded shipment timelines, invoices and repeat-order support.
- Added exact decimal helpers for INR totals and three-decimal order quantities.

## Phase 3 — Role workspaces

- Added owner, factory, warehouse, dealer, distributor and consumer navigation.
- Connected analytics, production plans/batches/quality, trace QR issue/print, forecast/reorder panels and cited AI chat/draft review.
- Added supplier/material registration, multi-line goods receipts and material lot history.
- Added inventory balance and stock-movement read contracts, warehouse/batch selectors and audited adjustments for T-044.

## Phase 5 — Motion system and cinematic homepage

- Built a dependency-free motion engine: a pure timing module (`frontend/lib/motion/progress.mjs`) with unit tests, a scroll timeline hook, an in-view hook, a reduced-motion hook, and the reveal, split-text, magnetic and particle components.
- Rebuilt the homepage around a pinned six-chapter sequence that tells the SpiceChain story from a recorded lot to a traceable pack: the lot, the grind, the quality check, the release, the pack and the kitchen. Every caption describes backend behaviour, so no history or quality claim is invented.
- Added the manufacturing journey rail, the opening loader with the Y seal, the route transition wipe, cursor-responsive hero depth, magnetic call to actions, animated navigation underlines, the bag badge reaction, product card micro-interactions, the decorative scan frame and the sequential trace timeline.
- Added the "Demo data" badge to the role workspace top bar, which the frontend rules require while synthetic data is on screen, and replaced the silent portal fallback with an explicit no-permission state.
- Photographic frames and the brand video could not be generated: the image connector rejected six requests with HTTP 402 because no purchased credits were available, and video generation is a paid action. The prompts, the rejection log and the drop-in path for the frames are kept in `docs/FRAMES_AND_VIDEO_PROMPTS.md`.

## Phase 6 — Real brand assets and a second sequence

- Installed the real Yashoda Masale logo supplied by the project owner: the black background was removed to a transparent PNG with the background-removal tool, and the mark now drives the header seal, the footer seal, the opening loader and the concept pack. A gold shimmer sweeps the mark while the loader plays, and the header seal rotates on hover.
- Replaced the plain gradient backdrop of the opening sequence with real photographic frames. Six licence-free Pexels and Unsplash photographs of spices are stored locally, one per chapter, and they cross-fade and slowly zoom with the scroll position, so the sequence plays like a film instead of a slideshow. Paywalled stock (iStock, Alamy, Shutterstock) was rejected during the search and none of it was used; every source and licence is listed in `docs/ASSET_MANAGEMENT.md`.
- Added a second scroll sequence lower on the page: a pinned horizontal gallery where the vertical scroll drives a rail of photographic cards, built on the same scrubbed-progress mechanism as the opening sequence.
- Added photography to the sections that had none: an arch-masked image in the brand story, an image in the trace-a-batch promo and a dark spice backdrop behind the closing band.
- Tightened the micro-interactions: a shimmer on the logo, a staggered trust strip, a moving hero index, a stamp that rotates upright on hover, an arrow that slides out of the closing button and an icon that turns in the process rail.

## Phase 4 — Handoff

- Added tests for money formatting/arithmetic, cart quantities and decimal-preserving procurement payloads.
- Added T-044 route tests for role access, pagination data and decimal serialization. They are present but could not be executed in this Windows environment because Python, pytest and Ruff are unavailable.
- Updated the feature audit, API handoff, deployment instructions, test report and performance notes.

## Scope notes

- The implemented app covers the milestone workflows represented by checked M1 tasks. It does not claim to implement every one of the roughly 70 screens in the larger design reference set.
- Inventory ledger read routes were added for the T-044 workflow. Leave T-044 unchecked until the backend test and Ruff checks pass in a Python-enabled environment.
- Checkout address/tax/payment details and company/legal copy remain out of scope until approved API behavior and content are supplied.
- A browser screenshot/responsive review was not completed because the Windows Computer Use browser safety check could not establish the active URL in the earlier pass. Production build and type checks are recorded separately.
