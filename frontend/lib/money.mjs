function toScaledInteger(value, scale) {
  const match = String(value).trim().match(/^([+-]?)(\d+)(?:\.(\d*))?$/);
  if (!match) return null;
  const sign = match[1] === "-" ? -1n : 1n;
  const fractional = match[3] || "";
  const unit = 10n ** BigInt(scale);
  const kept = fractional.slice(0, scale).padEnd(scale, "0");
  let amount = BigInt(match[2]) * unit + BigInt(kept || "0");
  if (fractional.length > scale && fractional[scale] >= "5") amount += 1n;
  return sign * amount;
}

function fromScaledInteger(value, scale) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const unit = 10n ** BigInt(scale);
  const whole = absolute / unit;
  const fraction = String(absolute % unit).padStart(scale, "0");
  return `${negative ? "-" : ""}${whole}${scale ? `.${fraction}` : ""}`;
}

export function multiplyMoney(price, quantity) {
  const priceCents = toScaledInteger(price, 2);
  const quantityMilli = toScaledInteger(quantity, 3);
  if (priceCents === null || quantityMilli === null) return null;
  const product = priceCents * quantityMilli;
  const sign = product < 0n ? -1n : 1n;
  const roundedCents = sign * ((product < 0n ? -product : product) + 500n) / 1000n;
  return fromScaledInteger(roundedCents, 2);
}

export function sumMoney(values) {
  let total = 0n;
  for (const value of values) {
    const amount = toScaledInteger(value, 2);
    if (amount === null) return null;
    total += amount;
  }
  return fromScaledInteger(total, 2);
}

export function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "Price set at checkout";
  const cents = toScaledInteger(value, 2);
  if (cents === null) return "Price set at checkout";
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const whole = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, "0");
  const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(whole);
  return `${negative ? "−" : ""}₹${grouped}.${fraction}`;
}
