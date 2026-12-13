import { useState } from "react";
import { useApi } from "../api/ApiContext";
import { useAuth } from "../auth/AuthContext";
import { SuccessNotice } from "../components/Feedback";
import { CardGridSkeleton, EmptyState, ErrorState } from "../components/ResultStates";
import { useAsyncData } from "../hooks/useAsyncData";
import { EMPTY_FILTER_VALUES, type FilterFormValues, hasFilters, toApiFilters } from "../lib/filters";
import { type DialogState, EventDialogs, NO_DIALOG } from "./EventDialogs";
import { type EventAdminActions, EventCard } from "./EventCard";
import { SearchFilters } from "./SearchFilters";

export function EventsPage() {
  const api = useApi();
  const { isAdmin } = useAuth();
  const [filters, setFilters] = useState<FilterFormValues>(EMPTY_FILTER_VALUES);
  const [dialog, setDialog] = useState<DialogState>(NO_DIALOG);
  const [notice, setNotice] = useState<string | null>(null);

  // A search with nothing filled in is just the full list.
  const events = useAsyncData(
    () => (hasFilters(filters) ? api.searchEvents(toApiFilters(filters)) : api.listEvents()),
    [api, filters],
    "Could not load events. Please try again.",
  );

  const closeDialog = () => setDialog(NO_DIALOG);

  // The one way every dialog ends in success. Reloading uses the filters that
  // are active now, so a search survives booking and admin changes.
  function finish(message: string) {
    setDialog(NO_DIALOG);
    setNotice(message);
    events.reload();
  }

  const adminActions: EventAdminActions | undefined = isAdmin
    ? {
        onEdit: (event) => setDialog({ kind: "edit", event }),
        onAddSeats: (event) => setDialog({ kind: "add-seats", event }),
        onDelete: (event) => setDialog({ kind: "delete", event }),
      }
    : undefined;

  // Taken at render time, so a page left open notices events that have started.
  const now = new Date();

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 px-6 py-8 text-white shadow-md sm:flex-row sm:items-end sm:justify-between sm:px-10 sm:py-12">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Upcoming events</h1>
          <p className="mt-2 max-w-xl text-indigo-100">
            Concerts, conferences, sports and theatre. Pick an event and book your seats in a few clicks.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn shrink-0 bg-white text-indigo-700 enabled:hover:bg-indigo-50 focus-visible:ring-white"
            onClick={() => setDialog({ kind: "create" })}
          >
            Add event
          </button>
        )}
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
              <EventCard
                event={event}
                now={now}
                adminActions={adminActions}
                onBook={(booked) => setDialog({ kind: "book", event: booked })}
              />
            </li>
          ))}
        </ul>
      )}

      <EventDialogs dialog={dialog} onClose={closeDialog} finish={finish} />
    </div>
  );
}