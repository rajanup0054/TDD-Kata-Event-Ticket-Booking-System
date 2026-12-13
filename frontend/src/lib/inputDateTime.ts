const pad = (value: number, length = 2): string => String(value).padStart(length, "0");

export function toInputDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const day = `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromInputDateTime(inputValue: string): string {
  // A date-time string without an offset is parsed as local time, which is
  // exactly what <input type="datetime-local"> means.
  const date = new Date(inputValue);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}