// Null for anything that is not a whole number of at least `min`.
export function parseWholeNumber(text: string, min: number): number | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isInteger(value) && value >= min ? value : null;
}