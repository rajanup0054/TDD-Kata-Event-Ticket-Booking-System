import { useId } from "react";
import { CalendarIcon, PinIcon } from "../components/icons";
import { type Availability, getAvailability } from "../lib/availability";
import { formatDateTime } from "../lib/formatDateTime";
import { formatPrice } from "../lib/formatPrice";
import { pluralize } from "../lib/pluralize";
import type { EventItem } from "../types";
import { CATEGORY_STYLES } from "./categories";

const BUTTON_LABEL: Record<Availability, string> = {
  available: "Book",
  "sold-out": "Sold out",
  started: "Started",
};

const FEW_SEATS = 10;

const ADMIN_BUTTON = "btn-secondary px-3 py-1.5 text-xs";

export interface EventAdminActions {
  onEdit(event: EventItem): void;
  onAddSeats(event: EventItem): void;
  onDelete(event: EventItem): void;
}

export interface EventCardProps {
  event: EventItem;
  now: Date;
  onBook(event: EventItem): void;
  /** Passed only for admins; without it the card shows no admin controls. */
  adminActions?: EventAdminActions;
}

export function EventCard({ event, now, onBook, adminActions }: EventCardProps) {
  const headingId = useId();
  const availability = getAvailability(event, now);
  const canBook = availability === "available";
  const style = CATEGORY_STYLES[event.category];
  const seatsAreFew = canBook && event.seatsAvailable <= FEW_SEATS;

  return (
    <article
      aria-labelledby={headingId}
      className={`card flex h-full w-full flex-col border-t-4 transition-shadow hover:shadow-md ${style.accent}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold leading-snug text-slate-900">
          {event.name}
        </h2>
        <span className={`badge shrink-0 capitalize ${style.badge}`}>{event.category}</span>
      </div>

      <div className="mt-3 space-y-1.5 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <PinIcon />
          <span>{event.venue}</span>
        </p>
        <p className="flex items-center gap-2">
          <CalendarIcon />
          <span>{formatDateTime(event.startsAt)}</span>
        </p>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-xl font-bold text-slate-900">{formatPrice(event.ticketPrice)}</p>
          <p className={`text-sm ${seatsAreFew ? "font-medium text-amber-700" : "text-slate-500"}`}>
            {`${pluralize(event.seatsAvailable, "seat")} left`}
          </p>
        </div>
        <button
          type="button"
          className={canBook ? "btn-primary" : "btn-secondary"}
          disabled={!canBook}
          onClick={() => onBook(event)}
        >
          {BUTTON_LABEL[availability]}
        </button>
      </div>

      {adminActions && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button type="button" className={ADMIN_BUTTON} onClick={() => adminActions.onEdit(event)}>
            Edit
          </button>
          <button type="button" className={ADMIN_BUTTON} onClick={() => adminActions.onAddSeats(event)}>
            Add seats
          </button>
          <button type="button" className={`${ADMIN_BUTTON} text-red-700`} onClick={() => adminActions.onDelete(event)}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}