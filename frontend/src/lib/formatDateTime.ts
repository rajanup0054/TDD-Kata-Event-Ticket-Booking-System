export function formatDateTime(value: string | Date, timeZone?: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }
  const text = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
  // Newer ICU versions put a narrow no-break space before AM/PM. A plain
  // space keeps the text identical across Node and browser versions.
  return text.replace(/\u202f/g, " ");
}