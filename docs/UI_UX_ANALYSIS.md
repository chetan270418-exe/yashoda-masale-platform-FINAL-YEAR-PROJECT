# UI/UX analysis

## References inspected

The two Stitch archives supplied with the project were extracted into `docs/design-references/`. Inspected screens include consumer trace success/not-found, factory quality gate, warehouse pick/pack, owner forecast dashboard, distributor bulk portal, dealer ledger and driver handover. A separate Figma Make prototype archive supplied a cinematic spice image and a sample React concept; its hard-coded product data was not reused.

The Stitch screens use a warm cream, maroon and terracotta palette, rounded cards, soft surfaces and dense role-specific operations layouts. This direction aligns with `spec-pack/design.md`, which is the authoritative token source. Where a reference contains sample values, legal claims or supplier/driver data, only its layout was used.

## Structure and interaction

- **Storefront:** quiet sticky header, editorial hero, short story section, API-fed catalogue, product detail, bag and public trace lookup.
- **Workspace:** left navigation on wide screens; horizontally scrolling role menu on small screens. Owner, factory, warehouse and customer/partner navigation differ by role.
- **Data views:** tables become horizontally scrollable; key alert and record states also have labels and summaries.
- **Forms:** visible labels, inline API feedback, disabled submit state, explicit confirm before batch release decisions, decimal-preserving goods receipts and audited stock adjustments.
- **AI:** source citations stay next to the answer; a data-changing tool displays a reviewable draft and requires a separate approval click.
- **Traceability:** only the public response allow-list is rendered; a no-record page avoids authenticity claims.

## Motion opportunities used

The home hero uses a short image settle and copy rise. Product cards, buttons, navigation and search use small state transitions. The story is laid out as editorial content and stays readable without animation. Reduced-motion CSS disables the nonessential movement.

## Design limits

The archive does not contain an approved Figma file or a single shared design for all routes. A UX Pilot MCP canvas was not available. Store and operations screens therefore share the repository token system while adopting the reference layouts that fit each role. Actual responsive screenshots still need a browser pass after dependencies are installed.
