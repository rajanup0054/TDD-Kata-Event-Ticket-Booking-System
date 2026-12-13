const CENTS_PER_UNIT = 100;

// Mirrors the backend's calculateTotalPrice: round the unit price to whole
// cents first, so the multiplication happens on integers.
export function calculateTotal(unitPrice: number, tickets: number): number {
  return (Math.round(unitPrice * CENTS_PER_UNIT) * tickets) / CENTS_PER_UNIT;
}