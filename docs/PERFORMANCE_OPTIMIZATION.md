# Frontend performance notes

## Applied

- The homepage hero, shop banner, category cards, product cards, product detail view, journey frames, gallery cards, and sign-in/register image use `next/image` with responsive `sizes`, warm inline SVG `placeholder="blur"` (`blurDataURL` via `frontend/lib/image-blur.mjs`), and `formats: ["image/avif", "image/webp"]` configured in `frontend/next.config.ts`. The homepage hero, shop hero, first journey frame, and product detail photo are marked `priority`; other pages avoid remote font requests.
- Product artwork has a CSS fallback, so missing API image URLs do not trigger failed external requests.
- Charts, tables and filters are rendered from the data already returned by the backend; the frontend adds no charting dependency.
- The motion system adds **no dependency**: scroll scrubbing, reveals, text splits, magnetic pointers and the particle field are built on `requestAnimationFrame`, `IntersectionObserver` and Canvas 2D.
- Scroll scrubbing writes the progress to CSS custom properties instead of re-rendering React. Only the chapter index is React state, so a full pass through the six-chapter sequence causes six renders, not six hundred.
- The particle canvas pauses when it leaves the viewport or the tab is hidden, caps the device pixel ratio at 2, and paints a single static frame when reduced motion is requested.
- Pointer-only effects (magnetic buttons, hero depth) are disabled on coarse pointers.
- Production build route output is summarized in [TESTING_REPORT.md](TESTING_REPORT.md).

## Asset limitation

`frontend/public/images/cinematic-spices.png` is 2,249,558 bytes (about 2.25 MB). The built-in Next image optimizer serves responsive optimized output at runtime, but the original source remains PNG. Attempting a local WebP conversion failed because Windows Application Control blocked Sharp's native module. No unmeasured transfer-size savings are claimed, and no external image-conversion service or package was used.

## Measurement limits

No browser performance trace, Lighthouse report, or real-device measurement was captured in this session. Measure the deployed site on representative mobile and desktop devices before treating these implementation notes as performance scores.
