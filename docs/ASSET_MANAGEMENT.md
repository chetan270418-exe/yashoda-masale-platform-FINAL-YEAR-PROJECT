# Asset management

| Asset | Location | Source / rights | Purpose | Optimization |
| --- | --- | --- | --- | --- |
| Cinematic spices photo | `frontend/public/images/cinematic-spices.png` | Extracted from user-supplied `Yashoda Masale Platform.zip`; presumed group prototype asset. Confirm ownership/licensing before public release. | Home and sign-in background | Both placements use `next/image` with responsive size hints. Source PNG is 2.25 MB; Sharp's native encoder was blocked by Windows Application Control, so no converted derivative is committed |
| Stitch consumer/operations exports | `docs/design-references/stitch-*` | User-supplied design archives by Sanika | Local UI layout reference | Original exports retained; not shipped in frontend bundle |
| Product illustration | Inline CSS in product components | Created in code; no external image | Fallback when API has no product image | Vector-like CSS, no image request |
| Fonts | System stack in `frontend/app/globals.css` | Installed operating system fonts | UI and editorial typography | No remote font request or font license dependency |
| QR image | Generated at runtime by `qrcode.react` from the one-time API token | Backend-issued token | Staff printing flow | SVG; no QR image is stored in the repo |
| Brand logo | `frontend/public/brand/yashoda-masale-logo.png` | Supplied by the project owner (the real Yashoda Masale mark) | Header seal, footer seal, opening loader, concept pack | Original 1536×1024 PNG with the black background removed to a transparent PNG by the background-removal tool. 810 KB source; served through `next/image` |
| Journey spice frames | `frontend/public/images/journey/*.jpg` | Pexels/Unsplash stock (`01`–`10`) plus studio spice visuals (`11`–`12`) stored locally | Two photographic frames per chapter across all 6 chapters of the opening sequence | 1376–1600 px wide JPEG, 101–339 KB each, served through `next/image` at quality 72 |
| Shop hero & category visuals | `frontend/public/images/shop/shop-hero.jpg`, `frontend/public/images/categories/*.jpg` | Studio spice visuals (`shop-hero`, `category-blended`, `category-masala-blends`, `category-powders`, `category-seasonings`) and Pexels/Unsplash stock (`category-pure`, `category-whole`) stored locally | Shop hero banner, shop category showcase, and homepage category cards | Optimized local JPEG, 51–359 KB each, served through `next/image` |
| Product catalogue pool | `frontend/public/images/products/product-01.jpg`–`product-12.jpg` | Local Pexels/Unsplash spice shots and studio spice visuals | Seeded/imported catalogue cards, pinned showcase, and product detail views (illustrative only; never official packshots) | Optimized local JPEG, 72–266 KB each, served through `next/image` |
| Gallery photographs | `frontend/public/images/gallery/*.jpg` | Pexels and Unsplash free-licence stock, stored locally | The horizontal gallery sequence | 1200×1500 JPEG, 231–489 KB each, served through `next/image` |
| Story photograph | `frontend/public/images/story/story-01-wooden-spoons.jpg` | Pexels free-licence stock, stored locally | Arch-masked image in the brand story section | 1200×1500 JPEG, 384 KB, served through `next/image` |
| Promotional photographs | `frontend/public/images/promo/*.jpg` | Pexels free-licence stock, stored locally | Trace-a-batch promo image, closing CTA, and closing band backdrop | 1200×900 and 1600×900 JPEG, 216–437 KB, served through `next/image` |
| Journey spice glyphs | Inline SVG in `frontend/components/cinematic/spice-journey.tsx` | Drawn in code for this project | Chilli, pod, seed, star, bark and leaf shapes in the scroll sequence | Vector, no image request, no external licence |
| Concept packaging illustration | Inline SVG in `frontend/components/cinematic/spice-journey.tsx` | Drawn in code; **concept artwork, not a real pack** | Fifth chapter of the homepage sequence | Labelled "Concept packaging" on screen until the sponsor packshot is supplied |
| Scan frame pattern | Inline SVG in `frontend/components/cinematic/scan-frame.tsx` | Drawn in code | Decorative frame on the batch-trace lookup | Decorative only, **not a scannable QR code**; the real lookup uses the text field |
| Brand video (planned) | `frontend/public/videos/` | Prompt in [FRAMES_AND_VIDEO_PROMPTS.md](FRAMES_AND_VIDEO_PROMPTS.md); player ready in `components/cinematic/scroll-video.tsx` | Homepage brand film | Not generated: video generation is a paid action and was not funded (`T-123`) |

External product images use the API-provided image URL when present; they are not copied or permanently hotlinked from arbitrary sources by this frontend.

## Photography licences

Every downloaded photograph was chosen from a source with a free commercial licence (Pexels or
Unsplash) and is stored in the repository, so nothing is hotlinked at runtime. Paywalled stock
(iStock, Alamy, Shutterstock, Getty) was rejected during the search and none of it was used.

| Local file | Source page | Licence |
| --- | --- | --- |
| `journey/journey-01-whole-spices.jpg` | https://www.pexels.com/photo/spices-on-a-dark-background-5741508/ | Pexels licence |
| `journey/journey-02-spice-table.jpg` | https://www.pexels.com/photo/assorted-spices-on-the-table-5740375/ | Pexels licence |
| `journey/journey-03-dark-spices.jpg` | https://www.pexels.com/search/whole%20spices/ (photo 5741507) | Pexels licence |
| `journey/journey-04-powders.jpg` | https://www.pexels.com/search/powdered%20spices/ (photo 31280796) | Pexels licence |
| `journey/journey-05-bowls-cinnamon.jpg` | https://www.pexels.com/photo/assorted-spices-in-bowls-with-cinnamon-sticks-32281706/ | Pexels licence |
| `journey/journey-06-wooden-surface.jpg` | https://www.pexels.com/search/spices/ (photo 30296301) | Pexels licence |
| `gallery/gallery-01-colourful-bowls.jpg` | https://www.pexels.com/photo/vibrant-moroccan-spices-in-colorful-bowls-31116539/ | Pexels licence |
| `gallery/gallery-02-black-bowls.jpg` | https://www.pexels.com/search/spices/ (photo 32281630) | Pexels licence |
| `gallery/gallery-03-ceramic-bowls.jpg` | https://www.pexels.com/photo/assorted-spices-near-white-ceramic-bowls-678414/ | Pexels licence |
| `gallery/gallery-04-market-stall.jpg` | https://unsplash.com/photos/spices-are-displayed-in-a-market-stall-jaQdGWNJ2WA | Unsplash licence |
| `gallery/gallery-05-single-spoon.jpg` | https://www.pexels.com/photo/spices-on-a-wooden-spoon-10458248/ | Pexels licence |
| `story/story-01-wooden-spoons.jpg` | https://www.pexels.com/photo/close-up-photograph-of-wooden-spoons-with-spices-6245955/ | Pexels licence |
| `story/story-02-spice-spoons.jpg` | https://www.pexels.com/photo/spices-on-wooden-spoons-9575086/ | Pexels licence |
| `promo/promo-01-dark-array.jpg` | https://www.pexels.com/photo/colorful-array-of-spices-on-dark-background-2802527/ | Pexels licence |
| `promo/promo-02-table-spoons.jpg` | https://www.pexels.com/photo/spices-on-tablespoons-4589161/ | Pexels licence |
| `promo/promo-03-cooked-table.jpg` | https://www.pexels.com/photo/cooked-food-on-the-table-8983398/ | Pexels licence |

These photographs show generic spices. They are **not** Yashoda Masale products and the pages
that use them say so on screen.

## What was not generated

An AI image-generation request for six photographic frames was submitted on 2026-12-02 and every
request was rejected with HTTP 402 because no purchased credits were available; the rejection log
is kept in [FRAMES_AND_VIDEO_PROMPTS.md](FRAMES_AND_VIDEO_PROMPTS.md). The stock frames above
fill that role instead.
