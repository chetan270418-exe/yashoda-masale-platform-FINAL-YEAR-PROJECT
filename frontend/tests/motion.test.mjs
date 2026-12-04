import test from "node:test";
import assert from "node:assert/strict";
import {
  adaptiveParticleCount,
  buildParticles,
  clamp01,
  computeFlipTransform,
  easeInOutCubic,
  easeOutCubic,
  horizontalRailDistance,
  lerp,
  mapRange,
  mulberry32,
  resolvePhase,
  resolveWeightedPhase,
  scrollHighlightProgress,
  videoTimeFromProgress,
  scrollThroughProgress,
  segmentProgress,
  smoothstep,
  staggerDelay,
  tokenizeWords,
  typedWordCount,
  wordHighlightOpacity,
} from "../lib/motion/progress.mjs";

test("clamp01 keeps every value inside the 0..1 range", () => {
  assert.equal(clamp01(-3), 0);
  assert.equal(clamp01(0.25), 0.25);
  assert.equal(clamp01(4), 1);
  assert.equal(clamp01(Number.NaN), 0);
  assert.equal(clamp01(Number.POSITIVE_INFINITY), 0);
});

test("lerp and mapRange move values linearly between two points", () => {
  assert.equal(lerp(0, 10, 0.5), 5);
  assert.equal(mapRange(5, 0, 10, 100, 200), 150);
  assert.equal(mapRange(5, 10, 10, 100, 200), 100, "a zero-width input range returns the output start");
});

test("easing curves stay inside 0..1 and never move backwards", () => {
  for (const ease of [easeOutCubic, easeInOutCubic, smoothstep]) {
    assert.equal(ease(0), 0);
    assert.equal(ease(1), 1);
    let previous = -1;
    for (let step = 0; step <= 20; step += 1) {
      const value = ease(step / 20);
      assert.ok(value >= 0 && value <= 1, "easing output must stay inside 0..1");
      assert.ok(value >= previous, "easing must be monotonic");
      previous = value;
    }
  }
});

test("segmentProgress isolates one slice of a shared timeline", () => {
  assert.equal(segmentProgress(0, 0.25, 0.5), 0);
  assert.equal(segmentProgress(0.375, 0.25, 0.5), 0.5);
  assert.equal(segmentProgress(0.5, 0.25, 0.5), 1);
  assert.equal(segmentProgress(0.9, 0.25, 0.5), 1);
});

test("resolvePhase splits the timeline into equal chapters", () => {
  assert.deepEqual(resolvePhase(0, 6).index, 0);
  assert.deepEqual(resolvePhase(0.34, 6).index, 2);
  assert.deepEqual(resolvePhase(0.99, 6).index, 5);
  assert.equal(resolvePhase(1, 6).index, 5, "the last chapter is still the last chapter at the end");
  assert.equal(resolvePhase(0.5, 6).local, 0, "a chapter starts at its own local zero");
});

test("resolveWeightedPhase supports chapters of different lengths", () => {
  const weights = [1, 2, 1];
  assert.equal(resolveWeightedPhase(0, weights).index, 0);
  assert.equal(resolveWeightedPhase(0.3, weights).index, 1, "the second chapter is twice as long as the first");
  assert.equal(resolveWeightedPhase(0.9, weights).index, 2);
  assert.equal(resolveWeightedPhase(1, weights).index, 2);
});

test("scrollThroughProgress maps a tall section onto the pinned scroll length", () => {
  // A 500vh section in a 100vh viewport can be scrolled through for 400vh.
  assert.equal(scrollThroughProgress(0, 1000, 5000, 1000), 0);
  assert.equal(scrollThroughProgress(5000, 1000, 5000, 1000), 1);
  assert.equal(scrollThroughProgress(3000, 1000, 5000, 1000), 0.5);
  assert.equal(scrollThroughProgress(0, 1000, 500, 1000), 0, "a section shorter than the viewport never scrolls");
});

test("staggerDelay spaces children evenly and never goes negative", () => {
  assert.equal(staggerDelay(0, 0.05), 0);
  assert.equal(staggerDelay(3, 0.05), 0.15);
  assert.equal(staggerDelay(2, 0.05, 0.2), 0.3);
  assert.equal(staggerDelay(-4, 0.05), 0);
});

test("tokenizeWords keeps the original spacing of the sentence", () => {
  const tokens = tokenizeWords("Good food begins with a little spice.");
  assert.equal(tokens.join(""), "Good food begins with a little spice.");
  assert.ok(tokens.includes(" "), "the whitespace between the words is preserved");
  assert.deepEqual(tokenizeWords(""), []);
});

test("mulberry32 is deterministic for the same seed", () => {
  const first = mulberry32(42);
  const second = mulberry32(42);
  const left = [first(), first(), first()];
  const right = [second(), second(), second()];
  assert.deepEqual(left, right);
});

test("buildParticles produces a reproducible field with normalised positions", () => {
  const first = buildParticles(24, 20261202);
  const second = buildParticles(24, 20261202);
  assert.equal(first.length, 24);
  assert.deepEqual(first, second, "the same seed must always produce the same field");
  for (const particle of first) {
    assert.ok(particle.x >= 0 && particle.x <= 1);
    assert.ok(particle.y >= 0 && particle.y <= 1);
    assert.ok(particle.size > 0);
  }
  assert.equal(buildParticles(0, 1).length, 0);
});

test("videoTimeFromProgress maps scroll progress onto the video duration", () => {
  assert.equal(videoTimeFromProgress(0, 8), 0);
  assert.ok(Math.abs(videoTimeFromProgress(0.5, 8) - 3.975) < 1e-9);
  assert.ok(Math.abs(videoTimeFromProgress(1, 8) - 7.95) < 1e-9);
});

test("videoTimeFromProgress is safe for bad input", () => {
  assert.equal(videoTimeFromProgress(0.5, 0), 0);
  assert.equal(videoTimeFromProgress(0.5, Number.NaN), 0);
  assert.equal(videoTimeFromProgress(2, 8), videoTimeFromProgress(1, 8));
  assert.equal(videoTimeFromProgress(-1, 8), 0);
});

test("computeFlipTransform calculates centred FLIP offset and scale", () => {
  const flip = computeFlipTransform(
    { left: 100, top: 200, width: 120, height: 150 },
    { left: 240, top: 160, width: 240, height: 300 },
  );
  assert.ok(flip !== null);
  assert.equal(flip.dx, -200);
  assert.equal(flip.dy, -35);
  assert.equal(flip.scaleX, 0.5);
  assert.equal(flip.scaleY, 0.5);
  assert.equal(computeFlipTransform(null, { left: 0, top: 0, width: 10, height: 10 }), null);
  assert.equal(
    computeFlipTransform({ left: 0, top: 0, width: 0, height: 10 }, { left: 0, top: 0, width: 10, height: 10 }),
    null,
  );
});

test("scrollHighlightProgress and wordHighlightOpacity light up all words smoothly", () => {
  assert.equal(scrollHighlightProgress(900, 120, 900), 0);
  assert.equal(scrollHighlightProgress(100, 120, 900), 1);
  assert.equal(scrollHighlightProgress(Number.NaN, 100, 900), 1);

  const atStart = wordHighlightOpacity(0, 10, 0, 0.34);
  const lastAtStart = wordHighlightOpacity(9, 10, 0, 0.34);
  const lastAtEnd = wordHighlightOpacity(9, 10, 1, 0.34);
  assert.equal(atStart, 0.34);
  assert.equal(lastAtStart, 0.34);
  assert.equal(lastAtEnd, 1);
  assert.equal(wordHighlightOpacity(0, 0, 0.5), 1);
});

test("typedWordCount reveals words cleanly and caps long replies", () => {
  assert.equal(typedWordCount(0, 12), 1);
  assert.equal(typedWordCount(-50, 12), 1);
  assert.equal(typedWordCount(0, 0), 0);
  assert.equal(typedWordCount(5000, 12), 12);
  assert.equal(typedWordCount(2200, 200, 2200, 34), 200);
});

test("adaptiveParticleCount scales down cleanly for mobile, low-power, and reduced motion", () => {
  assert.equal(adaptiveParticleCount(26, 1440, false, false), 26);
  assert.equal(adaptiveParticleCount(26, 390, false, false), 10);
  assert.equal(adaptiveParticleCount(26, 768, false, false), 16);
  assert.equal(adaptiveParticleCount(26, 1440, false, true), 18);
  assert.equal(adaptiveParticleCount(26, 1440, true, false), 0);
  assert.equal(adaptiveParticleCount(0, 1440, false, false), 0);
});

test("horizontalRailDistance never returns negative values", () => {
  assert.equal(horizontalRailDistance(2400, 1280), 1120);
  assert.equal(horizontalRailDistance(1100, 1280), 0);
  assert.equal(horizontalRailDistance(Number.NaN, 1280), 0);
});
