# AI video production: Yashoda Masale

## Status

No video file was generated. The installed video-generation skill requires a configured external CLI/provider and may incur paid inference. No provider credentials were available or authorized. The homepage uses a local image from the supplied prototype as a fallback. This document is a production-ready brief and prompt set, not a claim that footage exists.

## Concept

**Title:** From Nature to Your Kitchen — The Essence of Indian Spices<br>
**Duration:** 22 seconds<br>
**Primary delivery:** 16:9, 1920×1080, 24 or 25 fps, H.264 MP4; also make a 9:16 crop for social preview.<br>
**Mood:** Warm macro food film, earthy colour, considered camera moves, no false product/quality certification claims.

## Voice-over script

“Some flavours feel like home. A little warmth, a little colour, the aroma that calls everyone to the table. Yashoda Masale. Make room for something lovely.”

## Storyboard

| Time | Scene | Camera and movement | On-screen copy / audio |
| --- | --- | --- | --- |
| 0–3s | Whole spices in a shallow bowl, warm window light | Slow macro push-in, shallow depth of field | Soft kitchen room tone; VO: “Some flavours feel like home.” |
| 3–6s | Turmeric and chilli textures in separate close-ups | Gentle lateral slide; fine particles in natural light | Subtle percussion starts; no health claim |
| 6–9s | Coriander seeds and spice blend on a wooden surface | Overhead move into an angled macro | VO: “A little warmth, a little colour…” |
| 9–12s | A spoon folds a spice blend into a home-cooked dish | Slow-motion pour, short rack focus | Quiet sizzle; VO: “the aroma that calls everyone to the table.” |
| 12–16s | Table setting, hands sharing a meal | Slow pull-back; faces optional and consented | Warm instrumental lift |
| 16–19s | Yashoda pack/product reveal | Static composed product hero; use only approved local pack art | Brand wordmark; no generated fake label text |
| 19–22s | Cream backdrop and brand sign-off | Gentle fade, stable end frame | “Yashoda Masale — Make room for something lovely.” |

## Generation prompts

1. “Premium Indian food editorial, macro close-up of whole red chillies, coriander seeds and turmeric powder in separate natural arrangements, warm side light, tactile spice texture, shallow depth of field, realistic colour, slow camera movement, no labels, no text, no logos.”
2. “Overhead-to-macro transition of a wooden spoon folding a small spice blend into a home-cooked Indian dish, natural kitchen light, warm cream and terracotta colour grade, realistic motion, no people’s faces, no text.”
3. “A welcoming Indian dining table with a plated home-cooked meal and spice bowl, intimate warm light, restrained camera pull-back, editorial food film, no branded packaging, no text.”

Generate clean plates without logos. Composite the approved Yashoda wordmark and actual product packaging in editing; do not ask a video model to typeset the logo or invent label claims.

## Sound and export

Use a light, original instrumental with quiet kitchen ambience. Keep speech intelligible, peak true loudness under −1 dBTP, and music below the voice. Export a 1080p H.264 MP4 with AAC audio and a muted 8–12 second looping WebM only if separately optimized. Poster image should be AVIF/WebP. Autoplay only muted, provide a pause control, and preserve the static image fallback and reduced-motion behavior.

## Integration

Place approved media under `frontend/public/videos/` and a poster under `frontend/public/images/`. Load below-fold/story media lazily. For the hero, serve a local poster first and avoid a large video download on mobile or reduced-motion settings. Add captions when speech is present.

## Generation status and the H3 prompt

A MiniMax-H3 text-to-video prompt for this concept, with the model, duration, resolution and
ratio settled, is kept in [FRAMES_AND_VIDEO_PROMPTS.md](FRAMES_AND_VIDEO_PROMPTS.md). No video
has been generated: the generation is a charged action and no confirmation was given, and the
image connector separately rejected the six photographic frame requests with HTTP 402 because no
purchased credits were available. The homepage therefore ships with a still hero image and a
locally drawn scroll sequence instead, and the video stays a documented production brief.
