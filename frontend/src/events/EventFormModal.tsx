import { type ChangeEvent, type FormEvent, useState } from "react";
import { useApi } from "../api/ApiContext";
import { ErrorAlert } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { useSubmission } from "../hooks/useSubmission";
import { EVENT_CATEGORIES, type EventItem } from "../types";
import { CATEGORY_LABELS } from "./categories";
import {
  EMPTY_EVENT_FORM,
  type EventFormValues,
  parseEventDetails,
  parseSeats,
  toFormValues,
} from "./eventForm";

export interface EventFormModalProps {
  /** The event being edited. Omitted when creating a new one. */
  event?: EventItem;
  onClose(): void;
  onSaved(saved: EventItem): void;
}

type TextValueField = Exclude<keyof EventFormValues, "category">;

export function EventFormModal({ event, onClose, onSaved }: EventFormModalProps) {
  const api = useApi();
  const [values, setValues] = useState<EventFormValues>(() => (event ? toFormValues(event) : EMPTY_EVENT_FORM));
  const { error, busy, setError, submit } = useSubmission();

  const close = () => {
    if (!busy) onClose();
  };

  const bind = (field: TextValueField) => ({
    value: values[field],
    onChange: (change: ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [field]: change.target.value })),
  });

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const details = parseEventDetails(values);
    if (!details.ok) {
      setError(details.message);
      return;
    }
    if (event) {
      await submit(async () => onSaved(await api.updateEvent(event.id, details.value)));
      return;
    }
    const seats = parseSeats(values.seatsAvailable);
    if (!seats.ok) {
      setError(seats.message);
      return;
    }
    await submit(async () =>
      onSaved(await api.createEvent({ ...details.value, seatsAvailable: seats.value })),
    );
  }

  return (
    <Modal title={event ? "Edit event" : "Add event"} onClose={close}>
      {/* noValidate: one consistent message, instead of the browser's own bubble. */}
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Code" autoFocus {...bind("code")} />
          <TextField label="Name" {...bind("name")} />
        </div>
        <TextField label="Venue" {...bind("venue")} />
        <SelectField
          label="Category"
          value={values.category}
          onChange={(change) =>
            setValues((current) => ({ ...current, category: change.target.value as EventFormValues["category"] }))
          }
        >
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>
        <TextField label="Date and time" type="datetime-local" {...bind("startsAt")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Ticket price" type="number" min={0} step="0.01" inputMode="decimal" {...bind("ticketPrice")} />
          {!event && (
            <TextField label="Seats available" type="number" min={0} step={1} inputMode="numeric" {...bind("seatsAvailable")} />
          )}
        </div>
        {error && <ErrorAlert message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : event ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}