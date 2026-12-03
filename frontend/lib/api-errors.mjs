/**
 * Reading an API error the way a person can act on it.
 *
 * The API answers with `{code, message, details}`; FastAPI's own validation
 * errors answer with `{detail}` that can be a string or a list of problems.
 * This lives in plain JavaScript so it can be unit tested with the Node test
 * runner, exactly like `money.mjs` and `cart-utils.mjs`.
 */

/**
 * Turn an error response into a sentence.
 *
 * @param {unknown} payload parsed response body, or null when it was not JSON
 * @param {number} status HTTP status code
 * @returns {string}
 */
export function apiErrorMessage(payload, status) {
  if (!payload || typeof payload !== "object") return `Request failed (${status}).`;
  const body = /** @type {{message?: unknown, detail?: unknown}} */ (payload);
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.detail === "string" && body.detail.trim()) return body.detail;
  if (Array.isArray(body.detail) && body.detail.length) {
    const first = body.detail[0];
    if (first && typeof first.msg === "string" && first.msg.trim()) return first.msg;
  }
  return `Request failed (${status}).`;
}

/**
 * Check whether a JWT's `exp` claim is already in the past.
 * Never used for authorization — only to clear an expired client session cleanly.
 *
 * @param {string | null | undefined} token
 * @param {number} [nowMs]
 * @returns {boolean}
 */
export function isJwtExpired(token, nowMs = Date.now()) {
  if (typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
    const json = typeof atob === "function"
      ? atob(base64 + pad)
      : Buffer.from(base64 + pad, "base64").toString("utf8");
    const payload = JSON.parse(json);
    if (typeof payload?.exp !== "number" || !Number.isFinite(payload.exp)) return false;
    return payload.exp * 1000 <= nowMs;
  } catch {
    return false;
  }
}

/**
 * Validate a post-login redirect target so protocol-relative URLs like
 * `//evil.com` or `/\evil.com` cannot redirect off-site.
 *
 * @param {string | null | undefined} next
 * @param {string} [fallback]
 * @returns {string}
 */
export function safeRedirectPath(next, fallback = "/portal") {
  if (typeof next !== "string") return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
