import test from "node:test";
import assert from "node:assert/strict";
import { apiErrorMessage, isJwtExpired, safeRedirectPath } from "../lib/api-errors.mjs";

test("apiErrorMessage prefers the API's own message", () => {
  const payload = { code: "BAD_CREDENTIALS", message: "Invalid email or password.", details: null };
  assert.equal(apiErrorMessage(payload, 401), "Invalid email or password.");
});

test("apiErrorMessage shows the rate limit sentence", () => {
  const payload = {
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many requests. Please try again in 42 seconds.",
    details: { retry_after_seconds: 42 },
  };
  assert.equal(apiErrorMessage(payload, 429), "Too many requests. Please try again in 42 seconds.");
});

test("apiErrorMessage falls back to a string detail", () => {
  assert.equal(apiErrorMessage({ detail: "Not Found" }, 404), "Not Found");
});

test("apiErrorMessage reads the first validation problem", () => {
  const payload = {
    detail: [
      { loc: ["body", "email"], msg: "value is not a valid email address", type: "value_error" },
    ],
  };
  assert.equal(apiErrorMessage(payload, 422), "value is not a valid email address");
});

test("apiErrorMessage never returns an empty message", () => {
  assert.equal(apiErrorMessage(null, 500), "Request failed (500).");
  assert.equal(apiErrorMessage({}, 403), "Request failed (403).");
  assert.equal(apiErrorMessage({ detail: [] }, 422), "Request failed (422).");
  assert.equal(apiErrorMessage({ message: "   " }, 400), "Request failed (400).");
});

function makeJwtWithExp(expSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: "user-1", exp: expSeconds })).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("isJwtExpired detects expired JWTs and tolerates malformed tokens", () => {
  const now = 1_800_000_000_000;
  assert.equal(isJwtExpired(makeJwtWithExp(1_799_999_999), now), true);
  assert.equal(isJwtExpired(makeJwtWithExp(1_800_000_060), now), false);
  assert.equal(isJwtExpired("tampered.token", now), false);
  assert.equal(isJwtExpired(null, now), false);
});

test("safeRedirectPath permits relative paths and blocks protocol-relative/external redirects", () => {
  assert.equal(safeRedirectPath("/portal/orders"), "/portal/orders");
  assert.equal(safeRedirectPath(" /cart?foo=1 "), "/cart?foo=1");
  assert.equal(safeRedirectPath("//evil.com"), "/portal");
  assert.equal(safeRedirectPath("/\\evil.com"), "/portal");
  assert.equal(safeRedirectPath("https://evil.com"), "/portal");
  assert.equal(safeRedirectPath(null), "/portal");
});
