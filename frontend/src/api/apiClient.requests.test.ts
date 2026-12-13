import { afterEach } from "vitest";
import { vi } from "vitest";
import { createApiClient, type ApiClient, type EventDetails } from "./apiClient";
import type { EventInput } from "../types";
import {
  BASE_URL,
  buildClient,
  emptyResponse,
  jsonResponse,
  lastRequest,
  mockFetch,
} from "../test/apiTestUtils";

const ID = "64b7f0c2a1b2c3d4e5f60789";
const CREDENTIALS = { email: "alice@example.com", password: "s3cret-passw0rd" };
const EVENT_DETAILS: EventDetails = {
  code: "SUMMER-1",
  name: "Summer Gig",
  venue: "Main Hall",
  category: "concert",
  startsAt: "2030-06-20T18:00:00.000Z",
  ticketPrice: 19.99,
};
const EVENT_INPUT: EventInput = { ...EVENT_DETAILS, seatsAvailable: 100 };

interface Endpoint {
  name: string;
  call: (client: ApiClient) => Promise<unknown>;
  method: string;
  path: string;
  body?: unknown;
}

const endpoints: Endpoint[] = [
  {
    name: "register",
    call: (c) => c.register(CREDENTIALS),
    method: "POST",
    path: "/auth/register",
    body: CREDENTIALS,
  },
  {
    name: "login",
    call: (c) => c.login(CREDENTIALS),
    method: "POST",
    path: "/auth/login",
    body: CREDENTIALS,
  },
  { name: "listEvents", call: (c) => c.listEvents(), method: "GET", path: "/events" },
  { name: "searchEvents", call: (c) => c.searchEvents({}), method: "GET", path: "/events/search" },
  {
    name: "createEvent",
    call: (c) => c.createEvent(EVENT_INPUT),
    method: "POST",
    path: "/events",
    body: EVENT_INPUT,
  },
  {
    name: "updateEvent",
    call: (c) => c.updateEvent(ID, EVENT_DETAILS),
    method: "PUT",
    path: `/events/${ID}`,
    body: EVENT_DETAILS,
  },
  { name: "deleteEvent", call: (c) => c.deleteEvent(ID), method: "DELETE", path: `/events/${ID}` },
  {
    name: "addSeats",
    call: (c) => c.addSeats(ID, 5),
    method: "POST",
    path: `/events/${ID}/add-seats`,
    body: { seats: 5 },
  },
  {
    name: "bookTickets",
    call: (c) => c.bookTickets(ID, 2),
    method: "POST",
    path: `/events/${ID}/book`,
    body: { tickets: 2 },
  },
  { name: "myBookings", call: (c) => c.myBookings(), method: "GET", path: "/bookings/me" },
  {
    name: "cancelBooking",
    call: (c) => c.cancelBooking(ID),
    method: "POST",
    path: `/bookings/${ID}/cancel`,
  },
];

const withBody = endpoints.filter((endpoint) => endpoint.body !== undefined);
const withoutBody = endpoints.filter((endpoint) => endpoint.body === undefined);

describe("createApiClient requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("method and path", () => {
    it.each(endpoints)("$name sends $method to $path", async ({ call, method, path }) => {
      const { client, fetchImpl } = buildClient();

      await call(client);

      const request = lastRequest(fetchImpl);
      expect(request.method).toBe(method);
      expect(request.url.origin).toBe("http://localhost:4000");
      expect(request.url.pathname).toBe(`/api${path}`);
    });

    it("tolerates a trailing slash on the base URL", async () => {
      const { client, fetchImpl } = buildClient({ baseUrl: `${BASE_URL}/` });

      await client.listEvents();

      expect(lastRequest(fetchImpl).url.pathname).toBe("/api/events");
    });

    it("URL-encodes ids", async () => {
      const { client, fetchImpl } = buildClient();

      await client.deleteEvent("a/b c");

      expect(lastRequest(fetchImpl).url.pathname).toBe("/api/events/a%2Fb%20c");
    });
  });

  describe("request bodies", () => {
    it.each(withBody)("$name sends its JSON body with a content type", async ({ call, body }) => {
      const { client, fetchImpl } = buildClient();

      await call(client);

      const request = lastRequest(fetchImpl);
      expect(request.body).toEqual(body);
      expect(request.headers["Content-Type"]).toBe("application/json");
    });

    it.each(withoutBody)("$name sends no body and no content type", async ({ call }) => {
      const { client, fetchImpl } = buildClient();

      await call(client);

      const request = lastRequest(fetchImpl);
      expect(request.body).toBeUndefined();
      expect(request.headers).not.toHaveProperty("Content-Type");
    });
  });

  describe("authorization", () => {
    it.each(endpoints)("$name sends the bearer token when logged in", async ({ call }) => {
      const { client, fetchImpl } = buildClient({ token: "jwt-123" });

      await call(client);

      expect(lastRequest(fetchImpl).headers["Authorization"]).toBe("Bearer jwt-123");
    });

    it.each(endpoints)("$name sends no Authorization header when logged out", async ({ call }) => {
      const { client, fetchImpl } = buildClient({ token: null });

      await call(client);

      expect(lastRequest(fetchImpl).headers).not.toHaveProperty("Authorization");
    });

    it("reads the token again on every request", async () => {
      const { client, fetchImpl, setToken } = buildClient({ token: null });

      await client.listEvents();
      expect(lastRequest(fetchImpl).headers).not.toHaveProperty("Authorization");

      setToken("fresh-token");
      await client.listEvents();
      expect(lastRequest(fetchImpl).headers["Authorization"]).toBe("Bearer fresh-token");

      setToken(null);
      await client.listEvents();
      expect(lastRequest(fetchImpl).headers).not.toHaveProperty("Authorization");
    });
  });

  describe("searchEvents query string", () => {
    it("sends every filter under the API's parameter names", async () => {
      const { client, fetchImpl } = buildClient();

      await client.searchEvents({
        name: "rock",
        venue: "arena",
        category: "concert",
        from: "2030-06-15T00:00:00.000Z",
        to: "2030-06-20T23:59:59.999Z",
        minPrice: "10",
        maxPrice: "50.5",
      });

      expect(Object.fromEntries(lastRequest(fetchImpl).url.searchParams)).toEqual({
        name: "rock",
        venue: "arena",
        category: "concert",
        from: "2030-06-15T00:00:00.000Z",
        to: "2030-06-20T23:59:59.999Z",
        minPrice: "10",
        maxPrice: "50.5",
      });
    });

    it("skips filters that are empty or undefined", async () => {
      const { client, fetchImpl } = buildClient();

      await client.searchEvents({ name: "rock", venue: "", minPrice: "", maxPrice: undefined });

      expect(Object.fromEntries(lastRequest(fetchImpl).url.searchParams)).toEqual({ name: "rock" });
    });

    it.each<[string, Parameters<ApiClient["searchEvents"]>]>([
      ["no filters object", []],
      ["an empty filters object", [{}]],
      ["only empty filters", [{ name: "", category: undefined }]],
    ])("adds no query string for %s", async (_label, args) => {
      const { client, fetchImpl } = buildClient();

      await client.searchEvents(...args);

      expect(lastRequest(fetchImpl).url.search).toBe("");
    });

    it("encodes characters that would break a query string", async () => {
      const { client, fetchImpl } = buildClient();

      await client.searchEvents({ name: "R&B = rock+roll #1", venue: "Café ñ" });

      const { searchParams } = lastRequest(fetchImpl).url;
      expect(searchParams.get("name")).toBe("R&B = rock+roll #1");
      expect(searchParams.get("venue")).toBe("Café ñ");
    });
  });

  describe("successful responses", () => {
    it("returns the parsed JSON body", async () => {
      const events = [{ id: ID, name: "Summer Gig" }];
      const { client } = buildClient({ respond: () => jsonResponse(200, events) });

      await expect(client.listEvents()).resolves.toEqual(events);
    });

    it("returns the parsed JSON body of a 201 response", async () => {
      const result = { token: "jwt-123", user: { id: ID, email: "a@b.co", role: "user" } };
      const { client } = buildClient({ respond: () => jsonResponse(201, result) });

      await expect(client.register(CREDENTIALS)).resolves.toEqual(result);
    });

    it("returns undefined for 204 No Content", async () => {
      const { client } = buildClient({ respond: () => emptyResponse(204) });

      await expect(client.deleteEvent(ID)).resolves.toBeUndefined();
    });
  });

  it("uses the global fetch when no fetchImpl is given", async () => {
    const globalFetch = mockFetch(() => jsonResponse(200, []));
    vi.stubGlobal("fetch", globalFetch);
    const client = createApiClient({
      baseUrl: BASE_URL,
      getToken: () => null,
      onUnauthorized: vi.fn(),
    });

    await client.listEvents();

    expect(globalFetch).toHaveBeenCalledTimes(1);
    expect(lastRequest(globalFetch).url.pathname).toBe("/api/events");
  });
});