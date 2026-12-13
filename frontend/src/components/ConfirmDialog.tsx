import type { ReactNode } from "react";
import { useSubmission } from "../hooks/useSubmission";
import { ErrorAlert } from "./Feedback";
import { Modal } from "./Modal";

export interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Label of the button that closes the dialog without doing anything. */
  cancelLabel: string;
  /** Shown on the confirm button while `onConfirm` is running. */
  busyLabel?: string;
  tone?: "primary" | "danger";
  /** A rejection keeps the dialog open and its message is shown inside it. */
  onConfirm(): Promise<void>;
  onClose(): void;
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel,
  busyLabel = "Working…",
  tone = "primary",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { error, busy, submit } = useSubmission();

  // Closing mid-request would leave the user unsure whether it went through.
  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal title={title} onClose={close}>
      <div className="space-y-4">
        <div className="text-sm text-slate-600">{children}</div>
        {error && <ErrorAlert message={error} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {/* The harmless choice has focus first, so Enter never confirms by accident. */}
          <button type="button" className="btn-secondary" autoFocus disabled={busy} onClick={close}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === "danger" ? "btn-danger" : "btn-primary"}
            disabled={busy}
            onClick={() => submit(onConfirm)}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}