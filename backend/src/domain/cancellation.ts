import { Booking } from "./booking";

export interface CancellationRequest {
  booking: Pick<Booking, "userId" | "status">;
  requesterId: string;
  eventStart: Date;
  now: Date;
}

export function assertCancellable(request: CancellationRequest): void {
  throw new Error("Not implemented");
}