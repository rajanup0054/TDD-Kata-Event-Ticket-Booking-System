import { vi } from "vitest";
import type { Api } from "../api/apiClient";

const METHODS = [
  "register",
  "login",
  "listEvents",
  "searchEvents",
  "createEvent",
  "updateEvent",
  "deleteEvent",
  "addSeats",
  "bookTickets",
  "myBookings",
  "cancelBooking",
] as const satisfies ReadonlyArray<keyof Api>;

export type FakeApi = { [K in keyof Api]: ReturnType<typeof vi.fn<Api[K]>> };

export function createFakeApi(overrides: Partial<Api> = {}): FakeApi {
  const fake = Object.fromEntries(
    METHODS.map((name) => [
      name,
      vi.fn(async () => {
        throw new Error(`api.${name} was called but not stubbed.`);
      }),
    ]),
  );
  return Object.assign(fake, overrides) as unknown as FakeApi;
}