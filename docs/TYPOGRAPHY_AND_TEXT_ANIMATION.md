# Typography and text animation

## Typography

- **Hero/display:** Georgia regular, responsive 52–92px, tight but readable line height; italic serif emphasis for one short phrase.
- **Section headings:** Georgia 36–56px, normal weight; body copy remains sans serif.
- **Journey headlines:** Georgia 30–58px, centred inside the pinned sequence, one line per thought.
- **Product names:** Georgia 17–20px with natural wrapping.
- **Operations UI:** platform sans 10–15px; labels and table headers are compact but not used as the only explanation.
- **Numbers:** tabular numerals, right aligned for totals and measures.
- **Letter spacing:** restrained uppercase tracking for small section labels; body copy uses normal tracking.

The UI uses local system font stacks to avoid a network font dependency. If the team later approves a bundled font, include its license and WOFF2 subset in `public/fonts/` and retain fallback behavior.

## Text motion

The text reveal system lives in `frontend/components/motion/split-text.tsx`, `line-mask.tsx`, `scroll-highlight.tsx`, `gold-sweep.tsx`, and `typed-text.tsx`, driven by `frontend/app/motion.css`.

### Word mode (default)

- The sentence is split into real word elements plus real whitespace, so the DOM text content
  is unchanged. Screen readers read the sentence normally, the text stays selectable and it
  remains translatable.
- Each word carries `--word-index` and `--word-stagger`; the reveal is a CSS transition or
  keyframe on those custom properties. No JavaScript runs per word.
- Word stagger is 40–70 ms depending on the surface. The hero headline uses 50 ms, the product
  names 40 ms, the journey headline 50 ms.

### Line-mask reveals, scroll highlight, gold sweep, and typed AI answers

- **Line-mask reveal (`LineMask`):** section and hero display headings wrap each real text line in an overflow-clipped block (`padding-bottom` compensation preserves italic descenders) and glide upward on reveal (`useInView`, instant under `useReducedMotion` / `prefers-reduced-motion: reduce` / `<noscript>`).
- **Scroll-linked paragraph highlight (`ScrollHighlight`):** editorial lead paragraphs map viewport reading progress (`scrollHighlightProgress` + `wordHighlightOpacity`) onto per-word opacity directly via DOM refs in `requestAnimationFrame` (zero React re-renders during scroll; full opacity under `useReducedMotion` / `<noscript>`).
- **Gold sweep (`GoldSweep`):** short italic emphasis words sweep a warm metallic gold highlight across the characters once revealed (`@supports background-clip: text`, falling back to solid brand/gold color when reduced motion is preferred).
- **Typed AI replies (`TypedText`):** newly returned RAG answers in `AssistantPanel` (`/portal/assistant`) reveal word by word via `typedWordCount` (capped around ~2.2 s for long replies), displaying immediately in full when `useReducedMotion` is active.

### Character mode

- Character splitting breaks the sentence into single glyphs, which assistive technology would
  otherwise read letter by letter. In this mode the visual layer is `aria-hidden` and the full
  sentence is provided once in a visually hidden element, so the accessible name stays correct.
- Character mode is used for short display lines only, never for body copy.

### Scroll-triggered reveals

- A reveal never depends on the animation finishing: the text is in the DOM and readable
  before the transition starts, and it is never hidden behind a scroll hijack.
- The journey headlines re-reveal when the chapter changes, because the chapter key changes and
  the element is re-mounted.
- `prefers-reduced-motion: reduce` disables every word animation and renders the text at its
  final position.

### What was deliberately not done

- No text is animated per character in the body copy or in the operations portal. Long
  paragraphs that animate per word are tiring to read and slow to parse.
- No text is hidden behind a mask with the content clipped away, because that breaks
  right-to-left languages and text selection.
