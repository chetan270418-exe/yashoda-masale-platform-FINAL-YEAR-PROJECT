import test from "node:test";
import assert from "node:assert/strict";
import { arrayBufferToBase64, MAX_COA_FILE_BYTES, validateCoaFileSelection } from "../lib/coa-utils.mjs";

test("validateCoaFileSelection enforces size and PDF/PNG/JPEG types", () => {
  assert.equal(validateCoaFileSelection({ name: "coa.pdf", type: "application/pdf", size: 2048 }).valid, true);
  assert.equal(validateCoaFileSelection({ name: "scan.png", type: "image/png", size: 1024 }).valid, true);
  assert.equal(validateCoaFileSelection({ name: "script.exe", type: "application/octet-stream", size: 100 }).valid, false);
  assert.equal(validateCoaFileSelection({ name: "big.pdf", type: "application/pdf", size: MAX_COA_FILE_BYTES + 1 }).valid, false);
});

test("arrayBufferToBase64 encodes bytes cleanly", () => {
  const bytes = new TextEncoder().encode("%PDF-1.4");
  assert.equal(arrayBufferToBase64(bytes.buffer), "JVBERi0xLjQ=");
});
