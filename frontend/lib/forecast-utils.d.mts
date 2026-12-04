export type ForecastChartPoint = {
  period: string;
  actual_quantity: string | number | null;
  is_train?: boolean | null;
  predictions: Record<string, string | number>;
};

export function formatWapePercent(value: string | number | null | undefined): string;
export function buildForecastChartGeometry(
  series: ForecastChartPoint[],
  width?: number,
  height?: number,
): {
  width: number;
  height: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
  yMax?: number;
  actualPoints: string;
  modelLines: Record<string, string>;
  ticks: Array<{ value: number; y: number }>;
  splitX: number | null;
  splitLabel: string | null;
  labels: Array<{ period: string; x: number; index: number }>;
};
