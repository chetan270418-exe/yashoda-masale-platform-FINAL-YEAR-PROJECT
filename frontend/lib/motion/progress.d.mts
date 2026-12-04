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
export declare function videoTimeFromProgress(progress: number, duration: number): number;
export declare type RectBox = { left: number; top: number; width: number; height: number };
export declare function computeFlipTransform(
  sourceRect: RectBox | null | undefined,
  targetRect: RectBox | null | undefined,
): { dx: number; dy: number; scaleX: number; scaleY: number } | null;
export declare function scrollHighlightProgress(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
): number;
export declare function wordHighlightOpacity(
  wordIndex: number,
  totalWords: number,
  progress: number,
  minOpacity?: number,
): number;
export declare function typedWordCount(
  elapsedMs: number,
  totalWords: number,
  maxDurationMs?: number,
  wordIntervalMs?: number,
): number;
export declare function adaptiveParticleCount(
  requestedCount: number,
  viewportWidth: number,
  reducedMotion?: boolean,
  lowPower?: boolean,
): number;
export declare function horizontalRailDistance(
  railScrollWidth: number,
  stageWidth: number,
): number;

