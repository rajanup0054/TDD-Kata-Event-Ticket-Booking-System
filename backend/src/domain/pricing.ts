const CENTS_PER_UNIT = 100;

function toCents(amount: number): number {
  // Rounding absorbs binary representation error, e.g. 4.35 * 100 = 434.99999999999994.
  return Math.round(amount * CENTS_PER_UNIT);
}

export function calculateTotalPrice(unitPrice: number, tickets: number): number {
  const totalCents = toCents(unitPrice) * tickets;
  return totalCents / CENTS_PER_UNIT;
}