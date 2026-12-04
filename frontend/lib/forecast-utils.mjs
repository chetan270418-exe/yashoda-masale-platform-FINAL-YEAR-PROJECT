/**
 * Pure SVG geometry and formatting helpers for Explainable Demand Forecasting (Phase 3).
 */

export function formatWapePercent(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return `${num.toFixed(2)}%`;
}

export function buildForecastChartGeometry(series, width = 760, height = 250) {
  const rows = Array.isArray(series) ? series : [];
  if (!rows.length) {
    return {
      width,
      height,
      actualPoints: "",
      modelLines: {},
      ticks: [],
      splitX: null,
      splitLabel: null,
      labels: [],
    };
  }

  const padLeft = 52;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = Math.max(100, width - padLeft - padRight);
  const plotH = Math.max(80, height - padTop - padBottom);

  const modelKeys = ["seasonal_naive", "moving_average_3m", "linear_trend_seasonal"];
  let maxVal = 10;
  for (const row of rows) {
    const act = Number(row.actual_quantity);
    if (Number.isFinite(act) && act > maxVal) maxVal = act;
    for (const mKey of modelKeys) {
      const pred = Number(row.predictions?.[mKey]);
      if (Number.isFinite(pred) && pred > maxVal) maxVal = pred;
    }
  }
  const yMax = Math.ceil(maxVal * 1.12);
  const xAt = index =>
    rows.length === 1
      ? padLeft + plotW / 2
      : padLeft + (index / (rows.length - 1)) * plotW;
  const yAt = val => padTop + plotH - (Math.max(0, val) / yMax) * plotH;

  const actualCoords = [];
  const modelCoords = Object.fromEntries(modelKeys.map(k => [k, []]));
  let splitIndex = -1;

  rows.forEach((row, index) => {
    const x = xAt(index);
    if (splitIndex === -1 && row.is_train === false) {
      splitIndex = index;
    }
    const act = Number(row.actual_quantity);
    if (row.actual_quantity !== null && row.actual_quantity !== undefined && Number.isFinite(act)) {
      actualCoords.push(`${x.toFixed(1)},${yAt(act).toFixed(1)}`);
    }
    for (const mKey of modelKeys) {
      const rawPred = row.predictions?.[mKey];
      const pred = Number(rawPred);
      if (rawPred !== null && rawPred !== undefined && Number.isFinite(pred)) {
        modelCoords[mKey].push(`${x.toFixed(1)},${yAt(pred).toFixed(1)}`);
      }
    }
  });

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
    const value = Math.round(yMax * ratio);
    return { value, y: Number(yAt(value).toFixed(1)) };
  });

  const labels = rows
    .map((row, index) => ({ period: row.period, x: Number(xAt(index).toFixed(1)), index }))
    .filter((item, _i, arr) => item.index === 0 || item.index === arr.length - 1 || item.index % 4 === 0);

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    yMax,
    actualPoints: actualCoords.join(" "),
    modelLines: Object.fromEntries(
      Object.entries(modelCoords).map(([k, coords]) => [k, coords.join(" ")]),
    ),
    ticks,
    splitX: splitIndex >= 0 ? Number(xAt(splitIndex).toFixed(1)) : null,
    splitLabel: splitIndex >= 0 ? rows[splitIndex]?.period || "Test split" : null,
    labels,
  };
}
