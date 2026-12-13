import { type FormEvent, useState } from "react";
import { useApi } from "../api/ApiContext";
import { ErrorAlert } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { TextField } from "../components/TextField";
import { useSubmission } from "../hooks/useSubmission";
import { parseWholeNumber } from "../lib/parseWholeNumber";
import { pluralize } from "../lib/pluralize";
import type { EventItem } from "../types";

export interface AddSeatsModalProps {
  event: EventItem;
  onClose(): void;
  onAdded(seats: number): void;
}

export function AddSeatsModal({ event, onClose, onAdded }: AddSeatsModalProps) {
  const api = useApi();
  const [seats, setSeats] = useState("");
  const { error, busy, setError, submit } = useSubmission();

  const close = () => {
    if (!busy) onClose();
  };

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const count = parseWholeNumber(seats, 1);
    if (count === null) {
      setError("Enter a whole number of seats, at least 1.");
      return;
    }
    await submit(async () => {
      await api.addSeats(event.id, count);
      onAdded(count);
    });
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={close}>
      <p className="mb-4 text-sm text-slate-600">{`Currently ${pluralize(event.seatsAvailable, "seat")} available.`}</p>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Seats to add"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          autoFocus
          placeholder="e.g. 10"
          value={seats}
          onChange={(change) => {
            setSeats(change.target.value);
            setError(null);
          }}
        />
        {error && <ErrorAlert message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Adding…" : "Add seats"}
          </button>
        </div>
      </form>
    </Modal>
  );
}