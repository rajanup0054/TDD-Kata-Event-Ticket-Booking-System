import { useApi } from "../api/ApiContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { pluralize } from "../lib/pluralize";
import type { EventItem } from "../types";
import { AddSeatsModal } from "./AddSeatsModal";
import { BookModal } from "./BookModal";
import { EventFormModal } from "./EventFormModal";

// Which dialog is open. One value, so two dialogs can never be open at once.
export type DialogState =
  | { kind: "none" }
  | { kind: "book"; event: EventItem }
  | { kind: "create" }
  | { kind: "edit"; event: EventItem }
  | { kind: "add-seats"; event: EventItem }
  | { kind: "delete"; event: EventItem };

export const NO_DIALOG: DialogState = { kind: "none" };

export interface EventDialogsProps {
  dialog: DialogState;
  onClose(): void;
  /** Closes the dialog, shows the notice and reloads the list. */
  finish(message: string): void;
}

export function EventDialogs({ dialog, onClose, finish }: EventDialogsProps) {
  const api = useApi();

  switch (dialog.kind) {
    case "none":
      return null;

    case "book": {
      const { event } = dialog;
      return (
        <BookModal
          event={event}
          onClose={onClose}
          onBooked={(receipt) => finish(`Booked ${pluralize(receipt.tickets, "ticket")} for ${event.name}.`)}
        />
      );
    }

    case "create":
      return <EventFormModal onClose={onClose} onSaved={(saved) => finish(`Created event ${saved.name}.`)} />;

    case "edit":
      return (
        <EventFormModal
          event={dialog.event}
          onClose={onClose}
          onSaved={(saved) => finish(`Updated event ${saved.name}.`)}
        />
      );

    case "add-seats": {
      const { event } = dialog;
      return (
        <AddSeatsModal
          event={event}
          onClose={onClose}
          onAdded={(seats) => finish(`Added ${pluralize(seats, "seat")} to ${event.name}.`)}
        />
      );
    }

    case "delete": {
      const { event } = dialog;
      return (
        <ConfirmDialog
          title="Delete this event?"
          tone="danger"
          confirmLabel="Yes, delete event"
          cancelLabel="Keep event"
          busyLabel="Deleting…"
          onClose={onClose}
          onConfirm={async () => {
            await api.deleteEvent(event.id);
            finish(`Deleted event ${event.name}.`);
          }}
        >
          <p>{`${event.name} will be removed for good. An event with confirmed bookings cannot be deleted.`}</p>
        </ConfirmDialog>
      );
    }
  }
}