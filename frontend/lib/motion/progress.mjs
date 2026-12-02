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
