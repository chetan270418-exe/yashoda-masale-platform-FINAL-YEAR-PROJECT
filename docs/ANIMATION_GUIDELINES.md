# Animation guidelines

## Principles

- Use movement to show hierarchy, arrival or response; keep core content readable without motion.
- Keep each view to one or two noticeable entrance effects. Buttons and links may have subtle hover/press feedback.
- Animate opacity and transform. Avoid animating layout dimensions or table geometry.
- Do not rely on hover, scroll gestures or animation completion for an action.
- Honor `prefers-reduced-motion`; reduced-motion styles make nonessential transitions nearly instantaneous and disable smooth scrolling.

## Current motion

- Home hero photo settles from a small scale over about 1.2s; hero copy rises/fades over about 0.75s.
- Buttons shift up by 2px on hover; editorial links open spacing slightly.
- Product ornament scales gently on hover; navigation menu opens without blocking access.
- Loading indicator rotation is only used while the corresponding API request is pending.

## Future motion tokens

| Interaction | Duration | Movement |
| --- | ---: | --- |
| Hover/press | 160–220ms | Color or 1–2px transform |
| Menu/panel | 180–240ms | Fade plus short vertical translation |
| Route content | 220–320ms | Opacity/transform only; no route lock |
| Hero entrance | 700–1200ms | One-time photo/copy, no pinned scroll |

Use an ease-out curve for arrival and a faster exit when an exit is later added. Mobile keeps the hero entrance modest. No smooth-scroll library, pinned sections, heavy parallax or scroll hijacking is enabled; native history and scrolling remain intact.
