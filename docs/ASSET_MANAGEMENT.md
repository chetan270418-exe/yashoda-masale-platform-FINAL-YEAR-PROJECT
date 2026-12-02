# Asset management

| Asset | Location | Source / rights | Purpose | Optimization |
| --- | --- | --- | --- | --- |
| Cinematic spices photo | `frontend/public/images/cinematic-spices.png` | Extracted from user-supplied `Yashoda Masale Platform.zip`; presumed group prototype asset. Confirm ownership/licensing before public release. | Home and sign-in background | Both placements use `next/image` with responsive size hints. Source PNG is 2.25 MB; Sharp's native encoder was blocked by Windows Application Control, so no converted derivative is committed |
| Stitch consumer/operations exports | `docs/design-references/stitch-*` | User-supplied design archives by Sanika | Local UI layout reference | Original exports retained; not shipped in frontend bundle |
| Product illustration | Inline CSS in product components | Created in code; no external image | Fallback when API has no product image | Vector-like CSS, no image request |
| Fonts | System stack in `frontend/app/globals.css` | Installed operating system fonts | UI and editorial typography | No remote font request or font license dependency |
| QR image | Generated at runtime by `qrcode.react` from the one-time API token | Backend-issued token | Staff printing flow | SVG; no QR image is stored in the repo |

External product images use the API-provided image URL when present; they are not copied or permanently hotlinked from arbitrary sources by this frontend. No video or stock image was generated/downloaded.
