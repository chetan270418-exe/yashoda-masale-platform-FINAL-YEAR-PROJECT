# Animation guidelines

**Status:** implemented and verified in `frontend/` on 2026-12-02.

This document describes the motion system that actually ships. It replaces the earlier
"future motion tokens" list, which described a system that was never built.

---

## 1. Principles

- **Motion explains, it does not decorate.** The homepage sequence exists to explain how a
  batch moves through SpiceChain. Every caption describes behaviour that is implemented in the
  backend.
- **Nothing moves that the visitor cannot opt out of.** One system preference,
  `prefers-reduced-motion: reduce`, removes every transform, every loop and every transition
  across the whole site.
- **Transform and opacity only.** Nothing animates width, height, top or left, so no animation
  triggers layout.
- **The content always arrives.** If JavaScript fails, the `<noscript>` rule in
  `frontend/app/layout.tsx` un-hides every revealed block, so no copy is ever trapped behind an
  animation.
- **No scroll hijacking.** Native scrolling, native history and browser back/forward keep
  working. The pinned sequence uses `position: sticky`, not scroll interception.

---

## 2. No animation library was added

`spec-pack/rules.md` section 12 forbids adding a dependency without approval, so the motion
system is built on the platform:

| Capability | Implementation | Files |
|---|---|---|
| Scroll scrubbing | `requestAnimationFrame` + scroll listener, progress written to a CSS custom property | `frontend/lib/motion/use-scroll-timeline.ts` |
| Element reveal | `IntersectionObserver` | `frontend/lib/motion/use-in-view.ts`, `frontend/components/motion/reveal.tsx` |
| Word / character reveals | CSS transitions and keyframes on `--word-index` | `frontend/components/motion/split-text.tsx` |
| Line-mask, highlight & gold sweep | Overflow-clipped heading lines, scroll-linked word opacity (`rAF` refs), and gold sheen sweep | `frontend/components/motion/line-mask.tsx`, `scroll-highlight.tsx`, `gold-sweep.tsx` |
| Typed AI answers | Word-by-word reply streaming in `AssistantPanel` | `frontend/components/motion/typed-text.tsx` |
| Category mask & product FLIP | `clip-path` image reveal and card-to-detail FLIP transition | `frontend/components/motion/image-mask.tsx`, `frontend/lib/motion/product-transition.ts` |
| Particles | Canvas 2D with a seeded generator | `frontend/components/motion/spice-particles.tsx`, `frontend/lib/motion/progress.mjs` |
| Pointer depth | Pointer events + rAF easing | `frontend/components/motion/magnetic.tsx`, `frontend/components/cinematic/hero-depth.tsx` |
| Reduced motion | `matchMedia("(prefers-reduced-motion: reduce)")` | `frontend/lib/motion/use-reduced-motion.ts` |
| Timing maths | One pure module, unit tested | `frontend/lib/motion/progress.mjs` |

The pure module is plain JavaScript with a hand-written `.d.mts` declaration, so it can be
tested with the Node built-in test runner without adding a test framework, exactly like the
existing `money.mjs` and `cart-utils.mjs` helpers.

**Upgrade path:** GSAP + ScrollTrigger would replace `use-scroll-timeline.ts` and most of the
CSS custom-property plumbing, and it is what the T-010 Figma storyboard was drawn for. It needs
one approval line in `spec-pack/memory.md` before it can be added.

---

## 3. The homepage sequence

`frontend/components/cinematic/spice-journey.tsx`

A sticky stage inside a tall section. The scroll offset is the only clock, so scrolling upwards
replays the sequence in reverse for free.

| # | Chapter | Visual | Caption source |
|---|---|---|---|
| 1 | The lot | Eight vector spice glyphs drift in | Procurement module |
| 2 | The grind | The field converges toward the centre | Production stages |
| 3 | The check | Counter-rotating grinder stones | Quality module |
| 4 | The release | Expanding powder bloom | Rule B1 |
| 5 | The pack | Concept packaging assembles | Traceability tokens |
| 6 | The kitchen | Call to action appears | Shop and trace routes |

Each chapter fades in over the first fifth of its slice, holds, and fades out over the last
fifth. The chapter label on the left, the progress bar at the bottom and the headline reveal
all follow the same progress value, so they can never disagree.

### Photographic frames

Each chapter also has a photograph behind it, in
`frontend/public/images/journey/`. The frames cross-fade with the chapter envelope and zoom
slowly from 1.14 to 1.00 across the chapter, so the sequence plays like a film rather than a
slideshow. The vector spice glyphs sit on top at reduced opacity, so the illustration and the
photography read as two layers of the same scene. A dark gradient keeps the caption legible
over every frame.

### The second sequence: the horizontal gallery

`frontend/components/cinematic/spice-gallery.tsx`, placed below the process rail.

The vertical scroll drives a horizontal rail of photographic cards, so the page reads like a
filmstrip. It uses the same scrubbed-progress mechanism as the opening sequence: the scroll
offset is converted into a pixel shift on the rail, which is written to a custom property so
the rail never re-renders React. The rail ends with a "browse the collection" card instead of
a hard stop, and a closing panel follows the pinned stage so the section never ends on an
empty band of colour.

**Two traps worth remembering:**

1. **`overflow: hidden` on the section silently breaks the sticky stage.** It turns the section
   into a scroll container, the pinned stage stops being pinned, and the user scrolls past a
   tall empty band while the rail keeps moving. The horizontal clipping belongs on the stage,
   never on the section that owns it.
2. **A sticky section always has a run-out.** The stage is one viewport tall, so the last
   viewport of the section is the stage scrolling away. Fill it — the gallery does it with a
   closing panel; do not leave it as bare colour.

---

## 4. Timing tokens

| Interaction | Duration | Easing |
|---|---:|---|
| Hover and press | 180 ms | `cubic-bezier(.22, 1, .36, 1)` |
| Panel and menu | 320 ms | same |
| Route wipe | 720 ms | `cubic-bezier(.65, .05, .36, 1)` |
| Reveal on scroll | 720 ms | `cubic-bezier(.22, 1, .36, 1)` |
| Word stagger | 40–70 ms per word | same |
| Opening loader | 1,900 ms total | mixed |
| Chapter change | 620 ms | `cubic-bezier(.22, 1, .36, 1)` |

Never exceed 500 ms for a control the visitor is waiting on. The loader and the route wipe are
the only longer animations and both are decorative.

---

## 5. Micro-interactions

| Surface | Behaviour |
|---|---|
| Brand mark | The real Yashoda Masale logo. A gold shimmer sweeps across it while the loader is on screen, and the header seal rotates 9° and grows on hover. |
| Opening loader | Spice particles gather into the Y seal, the wordmark resolves, a powder wipe reveals the page. First visit of a session only (`sessionStorage`). |
| Route change | Short spice-powder wipe (`frontend/app/template.tsx`), `pointer-events: none`, never delays content. |
| Hero | Cursor-responsive depth on the photograph, floating spice particles, magnetic primary button, word-by-word headline reveal. |
| Navigation | Underline draws from the left on hover and focus, header shifts to translucent frosted glass (`backdrop-filter: saturate(165%) blur(18px)`) after 16 px of scroll, the bag badge bumps when the count changes. |
| Trust strip | Three items fade up in sequence behind the hero. |
| Product cards & detail | Card lifts 4 px, image scales smoothly, the add button wipes in from the left, the product name reveals word by word, and clicking a card grows its image into `/products/[id]` via a FLIP transform (while stepping aside `.route-wipe`). |
| Category cards | Photographs unmask upward via `ImageMask` on scroll into view and drift with `ParallaxImage`. |
| Story section | The arch-masked photograph scales down from 1.14 as the section reveals, and the round stamp rotates upright on hover. |
| Trace lookup | Scan frame with animated corners and a light sweep. The pattern inside is decorative artwork, not a scannable code. |
| Trace record | Timeline nodes appear in sequence and the connecting line draws downwards, the status pill pulses. |
| Process rail | Marker lifts, fills with the brand colour and turns its icon on hover. |
| Closing band | A dark spice photograph sits behind the line, and the arrow slides out of the button on hover. |
| Footer | Closing line reveals word by word, with a slow particle drift behind it. |

---

## 6. Reduced motion

`frontend/app/motion.css` ends with a `prefers-reduced-motion: reduce` block that:

- shows every revealed block immediately, with no movement;
- stops the loader, the route wipe, the glyph float, the grinder spin, the scan sweep and the
  status pulse;
- turns off the magnetic pull and the nav underline animation;
- switches `scroll-behavior` back to `auto`.

The particle canvas paints a single static frame instead of animating, and the journey still
shows every chapter in order, because the chapters are driven by scroll position and not by time.

---

## 7. Mobile

- The sequence is shorter on a phone (320 vh instead of 520 vh) and the chapter list is hidden.
- The grinder and the powder bloom scale down, the concept pack is smaller.
- Pointer-only effects (magnetic buttons, hero depth) are disabled on coarse pointers.
- The particle count drops with the component, not with a separate code path.

---

## 8. Performance

- Scroll scrubbing writes to CSS custom properties instead of re-rendering React. Only the
  chapter index is React state, so a full pass through the sequence triggers six renders.
- The particle loop pauses when the canvas leaves the viewport or the tab is hidden.
- The particle field is generated from a fixed seed, so it is reproducible and never calls
  `Math.random()`.
- Device pixel ratio is capped at 2.
- No animation library, no canvas library, no web font request.
