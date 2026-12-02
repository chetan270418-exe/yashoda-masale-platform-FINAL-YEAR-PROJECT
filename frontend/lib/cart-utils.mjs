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

export function setCartLineQuantity(lines, variantId, quantity) {
  const normalizedQuantity = normalizeQuantity(quantity);
  if (normalizedQuantity === null) return lines.filter(line => line.variantId !== variantId);
  return lines.map(line => line.variantId === variantId ? { ...line, quantity: normalizedQuantity } : line);
}

function normalizeQuantity(quantity) {
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const milliunits = Math.round(quantity * 1000);
  return milliunits > 0 ? milliunits / 1000 : null;
}
