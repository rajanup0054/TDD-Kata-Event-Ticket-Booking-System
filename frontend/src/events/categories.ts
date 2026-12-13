import type { EventCategory } from "../types";

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  concert: "Concert",
  conference: "Conference",
  sports: "Sports",
  theatre: "Theatre",
};

// Full class names, so Tailwind's scanner finds them.
export const CATEGORY_STYLES: Record<EventCategory, { accent: string; badge: string }> = {
  concert: { accent: "border-t-violet-500", badge: "bg-violet-100 text-violet-800" },
  conference: { accent: "border-t-sky-500", badge: "bg-sky-100 text-sky-800" },
  sports: { accent: "border-t-emerald-500", badge: "bg-emerald-100 text-emerald-800" },
  theatre: { accent: "border-t-rose-500", badge: "bg-rose-100 text-rose-800" },
};