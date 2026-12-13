import type { EventCategory, EventFilters } from "../types";

// Everything is a string because it comes straight from form controls;
// "" means "not set".
export interface FilterFormValues {
  name: string;
  venue: string;
  category: EventCategory | "";
  fromDate: string; // YYYY-MM-DD from <input type="date">
  toDate: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_FILTER_VALUES: FilterFormValues = {
  name: "",
  venue: "",
  category: "",
  fromDate: "",
  toDate: "",
  minPrice: "",
  maxPrice: "",
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function trimmedOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

// A whole day in the user's local time. Date silently rolls impossible dates
// over (2030-13-45 becomes 2031-02-14), so the parts are compared back.
function localDayBound(date: string, bound: "start" | "end"): string | undefined {
  const match = DATE_PATTERN.exec(date.trim());
  if (!match) {
    return undefined;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const instant =
    bound === "start"
      ? new Date(year, month - 1, day, 0, 0, 0, 0)
      : new Date(year, month - 1, day, 23, 59, 59, 999);
  const isRealDate =
    instant.getFullYear() === year && instant.getMonth() === month - 1 && instant.getDate() === day;
  return isRealDate ? instant.toISOString() : undefined;
}

export function toApiFilters(values: FilterFormValues): EventFilters {
  const candidates = {
    name: trimmedOrUndefined(values.name),
    venue: trimmedOrUndefined(values.venue),
    category: trimmedOrUndefined(values.category),
    from: localDayBound(values.fromDate, "start"),
    to: localDayBound(values.toDate, "end"),
    minPrice: trimmedOrUndefined(values.minPrice),
    maxPrice: trimmedOrUndefined(values.maxPrice),
  };
  // Unset filters are omitted, not sent as undefined keys.
  return Object.fromEntries(
    Object.entries(candidates).filter(([, value]) => value !== undefined),
  ) as EventFilters;
}

export function hasFilters(values: FilterFormValues): boolean {
  return Object.values(values).some((value) => value.trim() !== "");
}