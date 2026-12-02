# Typography and text animation

## Typography

- **Hero/display:** Georgia regular, responsive 52–92px, tight but readable line height; italic serif emphasis for one short phrase.
- **Section headings:** Georgia 36–56px, normal weight; body copy remains sans serif.
- **Product names:** Georgia 17–20px with natural wrapping.
- **Operations UI:** platform sans 10–15px; labels and table headers are compact but not used as the only explanation.
- **Numbers:** tabular numerals, right aligned for totals and measures.
- **Letter spacing:** restrained uppercase tracking for small section labels; body copy uses normal tracking.

The UI uses local system font stacks to avoid a network font dependency. If the team later approves a bundled font, include its license and WOFF2 subset in `public/fonts/` and retain fallback behavior.

## Text motion

The hero copy enters once with a short vertical fade. Its three-line headline is intentionally kept as a readable semantic heading rather than split into character spans. Section headings and long content do not depend on scroll reveals. Buttons and links use small color/position feedback. Motion must not delay input or hide focus.

For future word/line reveals, use one phrase at a time, preserve the original accessible text in the accessibility tree, animate transform/opacity, and provide a static state for `prefers-reduced-motion: reduce`.
