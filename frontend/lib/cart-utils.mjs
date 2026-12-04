export function addCartLine(lines, variantId, quantity = 1) {
  const normalizedQuantity = normalizeQuantity(quantity);
  if (!variantId || normalizedQuantity === null) return lines;
  const existing = lines.find(line => line.variantId === variantId);
  if (existing) {
    return lines.map(line => line.variantId === variantId
      ? { ...line, quantity: normalizeQuantity(line.quantity + normalizedQuantity) ?? line.quantity }
      : line);
  }
  return [...lines, { variantId, quantity: normalizedQuantity }];
}

export function addCartLines(lines, entries) {
  if (!Array.isArray(entries) || !entries.length) return lines;
  let updated = lines;
  for (const entry of entries) {
    if (!entry) continue;
    updated = addCartLine(updated, entry.variantId, entry.quantity ?? 1);
  }
  return updated;
}

export function setCartLineQuantity(lines, variantId, quantity) {
  const normalizedQuantity = normalizeQuantity(quantity);
  if (normalizedQuantity === null) return lines.filter(line => line.variantId !== variantId);
  return lines.map(line => line.variantId === variantId ? { ...line, quantity: normalizedQuantity } : line);
}

export function sumCartQuantity(lines) {
  let milliunits = 0;
  for (const line of lines) {
    const normalizedQuantity = normalizeQuantity(line?.quantity);
    if (normalizedQuantity !== null) milliunits += Math.round(normalizedQuantity * 1000);
  }
  return milliunits / 1000;
}

function normalizeQuantity(quantity) {
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const milliunits = Math.round(quantity * 1000);
  return milliunits > 0 ? milliunits / 1000 : null;
}
