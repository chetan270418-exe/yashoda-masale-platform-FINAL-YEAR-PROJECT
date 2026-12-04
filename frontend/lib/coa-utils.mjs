/**
 * Client-side helpers for COA file selection, size/MIME pre-check, and base64 encoding.
 */

export const MAX_COA_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_COA_TYPES = ["application/pdf", "image/png", "image/jpeg"];

export function validateCoaFileSelection(file) {
  if (!file) return { valid: false, error: "Choose a PDF, PNG, or JPEG certificate file." };
  const name = String(file.name || "");
  const type = String(file.type || "").toLowerCase();
  const size = Number(file.size || 0);
  if (size <= 0) return { valid: false, error: "Selected file is empty." };
  if (size > MAX_COA_FILE_BYTES) {
    return { valid: false, error: "File exceeds the 5 MB upload limit." };
  }
  const hasAllowedExt = /\.(pdf|png|jpe?g)$/i.test(name);
  const hasAllowedMime = !type || ALLOWED_COA_TYPES.includes(type) || type === "image/jpg";
  if (!hasAllowedExt || !hasAllowedMime) {
    return { valid: false, error: "Only PDF, PNG, or JPEG COA documents are accepted." };
  }
  return { valid: true, error: "" };
}

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
