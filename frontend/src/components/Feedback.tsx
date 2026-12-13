export function ErrorAlert({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </div>
  );
}

export function LoadingNotice({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-slate-600">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"
      />
      {label}
    </div>
  );
}

export interface SuccessNoticeProps {
  message: string;
  onDismiss(): void;
}

export function SuccessNotice({ message, onDismiss }: SuccessNoticeProps) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
    >
      <p>{message}</p>
      <button type="button" onClick={onDismiss} className="shrink-0 font-medium underline">
        Dismiss
      </button>
    </div>
  );
}