import type { ReactNode } from "react";
import { ErrorAlert, LoadingNotice } from "./Feedback";

export function ErrorState({ message, onRetry }: { message: string; onRetry(): void }) {
  return (
    <div className="space-y-3">
      <ErrorAlert message={message} />
      <button type="button" className="btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export interface EmptyStateProps {
  message: string;
  hint?: string;
  action?: ReactNode;
}

export function EmptyState({ message, hint, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="text-base font-medium text-slate-700">{message}</p>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// The status text is for assistive technology and a visible hint; the grey
// cards only hold the layout steady while data loads.
export function CardGridSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div className="space-y-4">
      <LoadingNotice label={label} />
      <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="card animate-pulse space-y-3 border-t-4 border-t-slate-200">
            <div className="h-5 w-2/3 rounded bg-slate-200" />
            <div className="h-4 w-1/2 rounded bg-slate-100" />
            <div className="h-4 w-3/5 rounded bg-slate-100" />
            <div className="flex items-end justify-between pt-4">
              <div className="h-6 w-16 rounded bg-slate-200" />
              <div className="h-9 w-20 rounded-lg bg-slate-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}