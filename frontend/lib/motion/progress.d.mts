export declare function clamp01(value: number): number;
export declare function lerp(from: number, to: number, amount: number): number;
export declare function mapRange(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number;
export declare function easeOutCubic(amount: number): number;
export declare function easeInOutCubic(amount: number): number;
export declare function smoothstep(amount: number): number;
export declare function segmentProgress(progress: number, start: number, end: number): number;
export declare function resolvePhase(progress: number, phaseCount: number): { index: number; local: number; eased: number };
export declare function resolveWeightedPhase(progress: number, weights: number[]): { index: number; local: number; eased: number };
export declare function scrollThroughProgress(scrollY: number, sectionTop: number, sectionHeight: number, viewportHeight: number): number;
export declare function staggerDelay(index: number, step?: number, base?: number): number;
export declare function tokenizeWords(text: string): string[];
export declare function mulberry32(seed: number): () => number;
export declare function buildParticles(
  count: number,
  seed: number,
  options?: { spread?: number },
): Array<{
  id: number;
  x: number;
  y: number;
  size: number;
  drift: number;
  speed: number;
  spin: number;
  delay: number;
}>;
