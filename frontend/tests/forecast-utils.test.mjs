import test from "node:test";
import assert from "node:assert/strict";
import { buildForecastChartGeometry, formatWapePercent } from "../lib/forecast-utils.mjs";

test("formatWapePercent formats decimals and handles null cleanly", () => {
  assert.equal(formatWapePercent("12.3456"), "12.35%");
  assert.equal(formatWapePercent(0), "0.00%");
  assert.equal(formatWapePercent(null), "—");
});

test("buildForecastChartGeometry builds polyline points and test split marker", () => {
  const geo = buildForecastChartGeometry([
    { period: "2026-01", actual_quantity: "100", is_train: true, predictions: { seasonal_naive: "95" } },
    { period: "2026-02", actual_quantity: "140", is_train: false, predictions: { seasonal_naive: "130" } },
    { period: "2026-03", actual_quantity: "120", is_train: false, predictions: { seasonal_naive: "125" } },
  ]);
  assert.ok(geo.actualPoints.split(" ").length === 3);
  assert.ok(geo.modelLines.seasonal_naive.split(" ").length === 3);
  assert.ok(geo.splitX !== null);
  assert.equal(geo.splitLabel, "2026-02");
  assert.equal(geo.ticks.length, 5);
});
