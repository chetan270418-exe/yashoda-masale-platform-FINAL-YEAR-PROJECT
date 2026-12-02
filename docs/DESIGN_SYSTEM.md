# Design system

`spec-pack/design.md` remains the source of truth. These frontend tokens mirror it.

## Color

| Token | Value | Use |
| --- | --- | --- |
| Brand maroon | `#7A2E1D` | Primary actions, navigation and emphasis |
| Brand deep | `#542215` | Dark brand surfaces |
| Brand orange | `#C2501F` | Secondary accents |
| Brand gold | `#D4A52A` | Small highlights and status accents |
| Cream | `#FAF5EC` | Warm page surface |
| Paper | `#FFFDF9` | Main surface |
| Primary text | `#2B2118` | Body and headings |
| Muted text | `#6B5F52` | Supporting text |
| Success | `#2E7D4F` | Released/delivered/pass |
| Warning | `#8A5A08` | Hold/expiry/reorder attention |
| Danger | `#A12520` | Reject/error/cancel |
| Information | `#1F5A8A` | Neutral links and info |

## Type and scale

- Display/headings: Georgia or a compatible serif system font.
- UI/body: platform system sans stack, with tabular numbers for measures and currency.
- Type scale: 10/12/13/15/20/24/32/42/56px, with a responsive display heading.
- Body line-height: 1.55. Labels use concise copy and visible field names.

## Layout and components

- Spacing uses 4/8/12/16/24/32px increments.
- Cards use a restrained 4–12px radius depending on context; inputs are 3–8px.
- Content max width: 1220px; header max width: 1350px.
- Breakpoints: 420px, 760px, 1024px.
- Storefront: editorial top navigation; workspace: role-specific side navigation at desktop, scrollable tab row at mobile.
- Data tables retain headers and allow horizontal scrolling; all statuses include text labels.
- Focus rings are visible, icon-only controls have accessible names, and primary touch controls are at least 40–48px tall.

## States

API-driven views provide loading, error/retry, empty and success feedback. Role access is still validated by the API. Reduced-motion preferences suppress nonessential transitions.
