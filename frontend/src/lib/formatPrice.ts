const currencyFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(amount: number): string {
  return amount === 0 ? "Free" : currencyFormat.format(amount);
}