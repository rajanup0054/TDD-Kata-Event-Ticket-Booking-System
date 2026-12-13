import { useState } from "react";
import { useApi } from "../api/ApiContext";
import { SuccessNotice } from "../components/Feedback";
import { CardGridSkeleton, EmptyState, ErrorState } from "../components/ResultStates";
import { EMPTY_FILTER_VALUES, type FilterFormValues, hasFilters, toApiFilters } from "../lib/filters";
import { pluralize } from "../lib/pluralize";
import { useAsyncData } from "../hooks/useAsyncData";
import type { BookingReceipt, EventItem } from "../types";
import { BookModal } from "./BookModal";
import { EventCard } from "./EventCard";
import { SearchFilters } from "./SearchFilters";

export function EventsPage() {
  const api = useApi();
  const [filters, setFilters] = useState<FilterFormValues>(EMPTY_FILTER_VALUES);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // A search with nothing filled in is just the full list.
  const events = useAsyncData(
    () => (hasFilters(filters) ? api.searchEvents(toApiFilters(filters)) : api.listEvents()),
    [api, filters],
    "Could not load events. Please try again.",
  );

  function handleBooked(event: EventItem, receipt: BookingReceipt) {
    setBookingEvent(null);
    setNotice(`Booked ${pluralize(receipt.tickets, "ticket")} for ${event.name}.`);
    // Reloads with the filters that are active now, so a search survives booking.
    events.reload();
  }

  // Taken at render time, so a page left open notices events that have started.
  const now = new Date();

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-6 py-8 text-white shadow-md sm:px-10 sm:py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Upcoming events</h1>
        <p className="mt-2 max-w-xl text-indigo-100">
          Concerts, conferences, sports and theatre. Pick an event and book your seats in a few clicks.
        </p>
      </section>

      <SearchFilters
        onSearch={setFilters}
        // A fresh object, so clearing reloads even when nothing was applied.
        onClear={() => setFilters({ ...EMPTY_FILTER_VALUES })}
      />

      {notice && <SuccessNotice message={notice} onDismiss={() => setNotice(null)} />}

      {events.error ? (
        <ErrorState message={events.error} onRetry={events.reload} />
      ) : events.data === undefined ? (
        <CardGridSkeleton label="Loading events…" />
      ) : events.data.length === 0 ? (
        <EmptyState message="No events match your search." hint="Try different words or clear the filters." />
      ) : (
        <ul
          aria-busy={events.loading}
          className={`grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${events.loading ? "opacity-60" : ""}`}
        >
          {events.data.map((event) => (
            <li key={event.id} className="flex">
              <EventCard event={event} now={now} onBook={setBookingEvent} />
            </li>
          ))}
        </ul>
      )}

      {bookingEvent && (
        <BookModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBooked={(receipt) => handleBooked(bookingEvent, receipt)}
        />
      )}
    </div>
  );
}