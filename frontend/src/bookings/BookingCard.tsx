import { useId } from "react";
import { CalendarIcon, PinIcon } from "../components/icons";
import { formatDateTime } from "../lib/formatDateTime";
import { formatPrice } from "../lib/formatPrice";
import { pluralize } from "../lib/pluralize";
import type { Booking } from "../types";
import { CATEGORY_STYLES } from "../events/categories";

const STATUS_STYLES: Record<Booking["status"], string> = {
  confirmed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-slate-200 text-slate-600",
};

const STATUS_LABELS: Record<Booking["status"], string> = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

const NO_EVENT_TITLE = "Event no longer available";

export interface BookingCardProps {
  booking: Booking;
  onCancel(booking: Booking): void;
}

export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const headingId = useId();
  const { event } = booking;
  const accent = event ? CATEGORY_STYLES[event.category].accent : "border-t-slate-300";

  return (
    <article
      aria-labelledby={headingId}
      className={`card flex h-full w-full flex-col border-t-4 ${accent} ${
        booking.status === "cancelled" ? "opacity-80" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold leading-snug text-slate-900">
          {event?.name ?? NO_EVENT_TITLE}
        </h2>
        <span className={`badge shrink-0 ${STATUS_STYLES[booking.status]}`}>{STATUS_LABELS[booking.status]}</span>
      </div>

      {event && (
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
      )}

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-sm text-slate-600">{pluralize(booking.tickets, "ticket")}</p>
          {/* The price paid at booking time, never recomputed from the event's current price. */}
          <p className="text-xl font-bold text-slate-900">{`Total: ${formatPrice(booking.totalPrice)}`}</p>
          <p className="text-xs text-slate-500">{`Booked ${formatDateTime(booking.bookedAt)}`}</p>
        </div>
        {/* The server decides: the UI never works out cancellability from dates. */}
        {booking.cancellable && (
          <button type="button" className="btn-secondary text-red-700" onClick={() => onCancel(booking)}>
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}