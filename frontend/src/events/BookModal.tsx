import { type FormEvent, useState } from "react";
import { useApi } from "../api/ApiContext";
import { ErrorAlert } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { TextField } from "../components/TextField";
import { useSubmission } from "../hooks/useSubmission";
import { calculateTotal } from "../lib/calculateTotal";
import { formatDateTime } from "../lib/formatDateTime";
import { formatPrice } from "../lib/formatPrice";
import { pluralize } from "../lib/pluralize";
import type { BookingReceipt, EventItem } from "../types";
import { checkTicketCount, parseTicketCount } from "./ticketQuantity";

export interface BookModalProps {
  event: EventItem;
  onClose(): void;
  onBooked(receipt: BookingReceipt): void;
}

export function BookModal({ event, onClose, onBooked }: BookModalProps) {
  const api = useApi();
  const [quantity, setQuantity] = useState("1");
  const { error, busy, setError, submit } = useSubmission();

  const tickets = parseTicketCount(quantity);
  const totalText = tickets === null ? "—" : formatPrice(calculateTotal(event.ticketPrice, tickets));

  // Closing mid-request would leave the user unsure whether they booked.
  const close = () => {
    if (!busy) onClose();
  };

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const check = checkTicketCount(quantity, event.seatsAvailable);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    await submit(async () => onBooked(await api.bookTickets(event.id, check.tickets)));
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={close}>
      <p className="mb-4 text-sm text-slate-600">
        {event.venue} · {formatDateTime(event.startsAt)}
      </p>
      {/* noValidate: one consistent message, instead of the browser's own bubble. */}
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Tickets"
          type="number"
          min={1}
          max={event.seatsAvailable}
          step={1}
          inputMode="numeric"
          autoFocus
          hint={`${pluralize(event.seatsAvailable, "seat")} left`}
          value={quantity}
          onChange={(change) => {
            setQuantity(change.target.value);
            setError(null);
          }}
        />
        <div className="rounded-lg bg-slate-50 px-4 py-3">
          <p className="text-sm text-slate-500">{`Price per ticket: ${formatPrice(event.ticketPrice)}`}</p>
          <p className="text-lg font-semibold text-slate-900" aria-live="polite">
            {`Total: ${totalText}`}
          </p>
        </div>
        {error && <ErrorAlert message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Booking…" : "Confirm booking"}
          </button>
        </div>
      </form>
    </Modal>
  );
}