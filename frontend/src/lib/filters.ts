import type { EventCategory } from "../types";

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

// Query parameters understood by GET /api/events/search.
export type ApiFilters = Partial<{
  name: string;
  venue: string;
  category: EventCategory;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}>;

export const EMPTY_FILTER_VALUES: FilterFormValues = {
  name: "",
  venue: "",
  category: "",
  fromDate: "",
  toDate: "",
  minPrice: "",
  maxPrice: "",
};

export function toApiFilters(values: FilterFormValues): ApiFilters {
  throw new Error("Not implemented");
}

export function hasFilters(values: FilterFormValues): boolean {
  throw new Error("Not implemented");
}