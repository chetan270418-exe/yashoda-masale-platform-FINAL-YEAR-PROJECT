# Scroll-sequence frames and brand video prompts

**Date:** 2026-12-02
**Status:** prompts ready, generation not paid for — see "What still needs the team" below.

The cinematic homepage sequence ships with locally drawn vector scenes so it runs offline,
crisp at any resolution and free of licensing questions. This file keeps the photographic
frames and the brand-video prompts on record, ready to be produced the moment image and video
generation is funded.

---

## 1. Why the shipped sequence is vector, not photographic

| Approach | Pros | Cons | Decision |
|---|---|---|---|
| AI-generated photographic frames | Premium look, real texture | Needs paid generation credits, ~6 frames to keep consistent, slower first paint | **Deferred** |
| Locally drawn vector scenes | Free, offline, tiny, themeable through the design tokens, animatable per element | Less photoreal | **Shipped** |

The shipped implementation lives in `frontend/components/cinematic/spice-journey.tsx` and
`frontend/app/motion.css`. The six chapters are the lot, the grind, the quality check, the
release, the pack and the kitchen.

**Every caption in the sequence describes behaviour that already exists in the backend.** No
history, certification or sourcing claim is invented (spec-pack/rules.md section 12).

---

## 2. Photographic frame prompts

Six frames, 16:9, 2K, JPEG. Each frame is a still from the same imaginary film so the
sequence can cross-fade between them.

| # | File name | Prompt |
|---|---|---|
| 1 | `journey-01-whole-spices.jpg` | Premium Indian spice macro photography: an arranged assortment of whole spices — dried red chillies, coriander seeds, cumin, cardamom pods, cloves, cinnamon bark and black peppercorns — scattered across a dark warm slate surface, single soft window light from the left, shallow depth of field, deep shadows, editorial food film still, rich earthy palette, wide cinematic composition with calm empty dark space on the right side of the frame |
| 2 | `journey-02-red-chilli.jpg` | Extreme macro photograph of glossy dried red chillies piled together, warm amber rim light picking out the wrinkled skin, fine texture detail, deep dark background, cinematic editorial food photography, shallow depth of field |
| 3 | `journey-03-turmeric.jpg` | Macro photograph of vibrant golden turmeric powder in a soft mound, fine powder dust suspended and caught in warm directional light, dark textured stone surface, cinematic editorial food photography, deep shadows |
| 4 | `journey-04-coriander.jpg` | Macro photograph of whole coriander seeds spilling across a dark wooden board with a few fresh green coriander leaves, warm side light, cinematic editorial food photography, shallow depth of field, natural colour |
| 5 | `journey-05-blend.jpg` | Macro photograph of a rich brown ground spice blend powder in a loose pile, a warm cloud of fine dust drifting in the air, dark stone surface, dramatic low-key lighting, cinematic editorial food photography |
| 6 | `journey-06-grinding.jpg` | Cinematic macro photograph of traditional dark stone grinding equipment crushing spices, crushed fragments and powder in motion, warm golden light, dark background, editorial food film still with subtle motion blur on the moving parts |

**Drop-in path:** save the six files in `frontend/public/images/journey/` and the sequence can
layer them under the vector scenes. Keep the file names above so the mapping stays obvious.

### Generation attempt log

An image-generation call for the six frames was submitted on 2026-12-02 through the Matrix
image connector and every request was rejected with HTTP 402:

> image generation needs at least 100 credits, or the equivalent plan allowance, available
> before it starts (1 paid image) … free check-in credits normally cannot be used for image or
> video generation.

No image was produced and nothing is claimed as produced. The frames remain optional polish;
the sequence is complete without them.

---

## 3. Brand video prompt (MiniMax-H3, text-to-video)

Use this when video generation is funded. It is the same concept as
`docs/AI_VIDEO_PRODUCTION.md`, written as a single H3 prompt.

- **Model:** MiniMax-H3 (MiniMax-H3-Max for the fast variant, but it only supports a first
  and last frame)
- **Duration:** 12 seconds
- **Resolution:** 768P
- **Ratio:** 16:9
- **Input mode:** text to video, no reference media
- **Cost:** charged. On M Plan tiers that cover the model it draws on the weekly limit when
  the remaining allowance covers the whole video, otherwise it draws on account credits.
  Legacy Token Plan limits cannot pay for MiniMax-H3.

### The prompt

```
A warm cinematic macro food film of Indian spices on a dark textured stone surface.
Open on a slow push-in over an arranged assortment of whole spices — dried red chillies,
coriander seeds, cardamom pods, cloves and cinnamon bark — lit by a single soft window
light from the left. Hard cuts move through a close-up of glossy dried red chillies, then
a mound of golden turmeric powder with fine dust suspended in warm light, then whole
coriander seeds spilling across dark wood. The sequence ends on a rich brown ground spice
blend in a loose pile with a slow cloud of fine dust drifting through the light. Warm
amber and deep brown colour grade, shallow depth of field, no hands, no packaging, no
logos, no on-screen text, no people. Quiet kitchen ambience with a faint low wooden
rumble and a soft sizzle underneath.
```

### Notes for the edit

- Composite the approved Yashoda wordmark and real pack art in editing. Never let the video
  model typeset a logo or invent label copy.
- Keep a poster frame under `frontend/public/images/` and serve the poster first on mobile
  and when reduced motion is requested.
- The current homepage uses a static image fallback in `frontend/components/cinematic/hero-depth.tsx`;
  a video would slot into the same element behind the poster.

---

## 4. What still needs the team

| Item | Needed for | Owner |
|---|---|---|
| Authentic Yashoda packshot, transparent or clean background | Replacing the clearly labelled concept pack in the fifth chapter | Frontend + sponsor |
| Authentic logo as SVG or transparent PNG | Loader wordmark and pack reveal | Frontend + sponsor |
| Paid image or video generation credits | Photographic frames and the brand film | Project owner |
| Confirmed brand line for the footer | The footer currently reuses the approved line "Warm flavour for everyday tables." | Project owner |
