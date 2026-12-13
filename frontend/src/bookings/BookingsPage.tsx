import { useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../api/ApiContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { SuccessNotice } from "../components/Feedback";
import { CardGridSkeleton, EmptyState, ErrorState } from "../components/ResultStates";
import { useAsyncData } from "../hooks/useAsyncData";
import { pluralize } from "../lib/pluralize";
import type { Booking } from "../types";
import { BookingCard } from "./BookingCard";

export function BookingsPage() {
  const api = useApi();
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const bookings = useAsyncData(
    () => api.myBookings(),
    [api],
    "Could not load your bookings. Please try again.",
  );

  // A rejection propagates to ConfirmDialog, which shows it inside the dialog.
  async function confirmCancellation(booking: Booking): Promise<void> {
    await api.cancelBooking(booking.id);
    setCancelling(null);
    setNotice(`Cancelled your booking for ${booking.event?.name ?? "this event"}.`);
    bookings.reload();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">My bookings</h1>

      {notice && <SuccessNotice message={notice} onDismiss={() => setNotice(null)} />}

      {bookings.error ? (
        <ErrorState message={bookings.error} onRetry={bookings.reload} />
      ) : bookings.data === undefined ? (
        <CardGridSkeleton label="Loading bookings…" />
      ) : bookings.data.length === 0 ? (
        <EmptyState
          message="You have no bookings yet."
          hint="Find an event you like and book your seats."
          action={
            <Link to="/" className="btn-primary">
              Browse events
            </Link>
          }
        />
      ) : (
        <ul
          aria-busy={bookings.loading}
          className={`grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${
            bookings.loading ? "opacity-60" : ""
          }`}
        >
          {bookings.data.map((booking) => (
            <li key={booking.id} className="flex">
              <BookingCard booking={booking} onCancel={setCancelling} />
            </li>
          ))}
        </ul>
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel this booking?"
          tone="danger"
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep booking"
          busyLabel="Cancelling…"
          onConfirm={() => confirmCancellation(cancelling)}
          onClose={() => setCancelling(null)}
        >
          <p>
            {`${cancelling.event?.name ?? "This event"}, ${pluralize(cancelling.tickets, "ticket")}. `}
            The seats go back on sale.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}