/**
 * Pure motion maths for the Yashoda Masale motion system.
 *
 * Deliberately dependency-free and framework-free:
 * - no animation library is added (spec-pack/rules.md section 12),
 * - the maths is unit tested with the Node built-in test runner (`npm test`),
 * - the same helpers are reused by the scroll timeline, the reveals and the
 *   particle field so every animated surface agrees on timing.
 */

/** Clamp any value into the 0..1 range. Non-finite input resolves to 0. */
export function clamp01(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/** Linear interpolation. */
export function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

/** Re-map a value from one range to another. */
export function mapRange(value, inMin, inMax, outMin, outMax) {
  if (inMax === inMin) return outMin;
  return lerp(outMin, outMax, (value - inMin) / (inMax - inMin));
}

/** Ease-out cubic: fast start, soft landing. Default for entrances. */
export function easeOutCubic(amount) {
  const t = clamp01(amount);
  return 1 - Math.pow(1 - t, 3);
}

/** Ease-in-out cubic: used for scroll-scrubbed values that change direction. */
export function easeInOutCubic(amount) {
  const t = clamp01(amount);
  if (t < 0.5) return 4 * t * t * t;
  return 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Smoothstep between two edges. */
export function smoothstep(amount) {
  const t = clamp01(amount);
  return t * t * (3 - 2 * t);
}

/**
 * Progress of one segment inside a global 0..1 timeline.
 * Returns 0 before the segment starts and 1 after it ends.
 */
export function segmentProgress(progress, start, end) {
  if (end <= start) return clamp01(progress) >= end ? 1 : 0;
  return clamp01((clamp01(progress) - start) / (end - start));
}

/**
 * Resolve which phase a 0..1 timeline is currently in.
 * Equal-length phases: `phaseCount` slices of the timeline.
 */
export function resolvePhase(progress, phaseCount) {
  const total = Math.max(1, Math.floor(phaseCount));
  const scaled = clamp01(progress) * total;
  const index = Math.min(total - 1, Math.floor(scaled));
  const local = clamp01(scaled - index);
  return { index, local, eased: easeInOutCubic(local) };
}

/**
 * Resolve a phase from a weighted timeline. Each weight is the relative
 * length of one phase; the weights do not need to sum to 1.
 */
export function resolveWeightedPhase(progress, weights) {
  const list = Array.isArray(weights) ? weights.filter((w) => Number.isFinite(w) && w > 0) : [];
  if (!list.length) return { index: 0, local: 0, eased: 0 };
  const total = list.reduce((sum, weight) => sum + weight, 0);
  let cursor = clamp01(progress) * total;
  for (let index = 0; index < list.length; index += 1) {
    if (cursor < list[index] || index === list.length - 1) {
      const local = clamp01(cursor / list[index]);
      return { index, local, eased: easeInOutCubic(local) };
    }
    cursor -= list[index];
  }
  return { index: list.length - 1, local: 1, eased: 1 };
}

/**
 * Progress of a tall section as it scrolls past a sticky viewport.
 * `sectionHeight` is the full scrollable height of the element.
 */
export function scrollThroughProgress(scrollY, sectionTop, sectionHeight, viewportHeight) {
  const scrollable = sectionHeight - viewportHeight;
  if (!Number.isFinite(scrollable) || scrollable <= 0) return 0;
  return clamp01((scrollY - sectionTop) / scrollable);
}

/** Delay for a staggered child, in seconds. Rounded to avoid float noise. */
export function staggerDelay(index, step = 0.06, base = 0) {
  return Math.round((base + Math.max(0, index) * step) * 10000) / 10000;
}

/** Split a string into word tokens while keeping the original spacing. */
export function tokenizeWords(text) {
  if (typeof text !== "string" || !text.length) return [];
  return text.split(/(\s+)/).filter((token) => token.length > 0);
}

/**
 * Deterministic pseudo random generator (mulberry32).
 * The particle field must look organic but stay reproducible so tests and
 * screenshots do not drift between renders.
 */
export function mulberry32(seed) {
  let state = Number.isFinite(seed) ? Math.floor(seed) : 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build a deterministic particle field.
 * Each particle carries a normalised position, a size, a drift and a delay so
 * the canvas can animate them without ever calling Math.random().
 */
export function buildParticles(count, seed, options = {}) {
  const total = Math.max(0, Math.floor(count));
  const random = mulberry32(seed);
  const spread = Number.isFinite(options.spread) ? options.spread : 1;
  const particles = [];
  for (let index = 0; index < total; index += 1) {
    particles.push({
      id: index,
      x: random(),
      y: random(),
      size: lerp(1.8, 5.6, random()),
      drift: lerp(0.25, 1, random()) * spread,
      speed: lerp(0.2, 0.9, random()),
      spin: lerp(-1, 1, random()),
      delay: random(),
    });
  }
  return particles;
}

/**
 * Playback time of a scroll-scrubbed video for a given scroll progress.
 * Stops a hair before the end so the last frame stays on screen instead of
 * the element resetting to the poster.
 */
export function videoTimeFromProgress(progress, duration) {
  if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0) return 0;
  return clamp01(progress) * Math.max(0, duration - 0.05);
}

/**
 * Compute an inverted FLIP transform from `sourceRect` onto `targetRect`.
 * Returns `null` when either rect is missing or has zero/non-finite dimensions.
 */
export function computeFlipTransform(sourceRect, targetRect) {
  if (!sourceRect || !targetRect) return null;
  const sw = sourceRect.width;
  const sh = sourceRect.height;
  const tw = targetRect.width;
  const th = targetRect.height;
  if (
    !Number.isFinite(sw) || !Number.isFinite(sh) ||
    !Number.isFinite(tw) || !Number.isFinite(th) ||
    sw <= 0 || sh <= 0 || tw <= 0 || th <= 0 ||
    !Number.isFinite(sourceRect.left) || !Number.isFinite(sourceRect.top) ||
    !Number.isFinite(targetRect.left) || !Number.isFinite(targetRect.top)
  ) {
    return null;
  }
  const dx = (sourceRect.left + sw / 2) - (targetRect.left + tw / 2);
  const dy = (sourceRect.top + sh / 2) - (targetRect.top + th / 2);
  const scaleX = Math.min(20, Math.max(0.05, sw / tw));
  const scaleY = Math.min(20, Math.max(0.05, sh / th));
  return { dx, dy, scaleX, scaleY };
}

/**
 * Map a paragraph's vertical position in the viewport onto a 0..1 reading progress.
 */
export function scrollHighlightProgress(rectTop, rectHeight, viewportHeight) {
  if (
    typeof rectTop !== "number" || !Number.isFinite(rectTop) ||
    typeof viewportHeight !== "number" || !Number.isFinite(viewportHeight) || viewportHeight <= 0
  ) {
    return 1;
  }
  const safeHeight = typeof rectHeight === "number" && Number.isFinite(rectHeight) && rectHeight > 0 ? rectHeight : 0;
  const span = Math.max(safeHeight, viewportHeight * 0.45);
  return clamp01((viewportHeight * 0.85 - rectTop) / span);
}

/**
 * Opacity of word `wordIndex` out of `totalWords` for a 0..1 scroll progress.
 */
export function wordHighlightOpacity(wordIndex, totalWords, progress, minOpacity = 0.34) {
  if (!Number.isFinite(totalWords) || totalWords <= 0) return 1;
  const safeMin = clamp01(minOpacity);
  const index = Math.max(0, Math.min(totalWords - 1, Math.floor(wordIndex)));
  const start = (index / totalWords) * 0.82;
  const end = Math.min(1, start + 0.18);
  const local = segmentProgress(progress, start, end);
  return lerp(safeMin, 1, smoothstep(local));
}

/**
 * Number of words to display for a typed-in AI reply at `elapsedMs`.
 */
export function typedWordCount(elapsedMs, totalWords, maxDurationMs = 2200, wordIntervalMs = 34) {
  if (!Number.isFinite(totalWords) || totalWords <= 0) return 0;
  const total = Math.floor(totalWords);
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 1;
  const maxMs = Number.isFinite(maxDurationMs) && maxDurationMs > 0 ? maxDurationMs : 2200;
  const baseMs = Number.isFinite(wordIntervalMs) && wordIntervalMs > 0 ? wordIntervalMs : 34;
  const step = Math.min(baseMs, maxMs / total);
  return Math.min(total, Math.max(1, Math.floor(elapsedMs / step) + 1));
}

/**
 * Scale canvas particle counts by viewport width and device power so phones
 * stay smooth while desktop hero sections stay lush.
 */
export function adaptiveParticleCount(
  requestedCount,
  viewportWidth,
  reducedMotion = false,
  lowPower = false,
) {
  if (reducedMotion || !Number.isFinite(requestedCount) || requestedCount <= 0) return 0;
  const base = Math.floor(requestedCount);
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return Math.min(base, 12);
  if (viewportWidth < 640) return Math.min(base, 10);
  if (viewportWidth < 1024) return Math.min(base, 16);
  if (lowPower) return Math.min(base, 18);
  return base;
}

/**
 * Horizontal travel distance (in px) for the pinned gallery shelf.
 */
export function horizontalRailDistance(railScrollWidth, stageWidth) {
  if (!Number.isFinite(railScrollWidth) || !Number.isFinite(stageWidth)) return 0;
  return Math.max(0, railScrollWidth - stageWidth);
}
