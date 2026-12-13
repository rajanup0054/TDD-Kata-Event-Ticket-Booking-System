import type {
  AuthResult,
  Booking,
  BookingReceipt,
  EventFilters,
  EventInput,
  EventItem,
} from "../types";
import { errorFromResponse, networkError } from "./errorResponse";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  /** Includes the /api prefix, e.g. http://localhost:4000/api */
  baseUrl: string;
  getToken: () => string | null;
  onUnauthorized: () => void;
  fetchImpl?: FetchLike;
}

export interface Credentials {
  email: string;
  password: string;
}

// PUT /api/events/:id ignores seatsAvailable, so the update type omits it.
export type EventDetails = Omit<EventInput, "seatsAvailable">;

export interface ApiClient {
  register(credentials: Credentials): Promise<AuthResult>;
  login(credentials: Credentials): Promise<AuthResult>;
  listEvents(): Promise<EventItem[]>;
  searchEvents(filters?: EventFilters): Promise<EventItem[]>;
  createEvent(input: EventInput): Promise<EventItem>;
  updateEvent(id: string, details: EventDetails): Promise<EventItem>;
  deleteEvent(id: string): Promise<void>;
  addSeats(id: string, seats: number): Promise<EventItem>;
  bookTickets(eventId: string, tickets: number): Promise<BookingReceipt>;
  myBookings(): Promise<Booking[]>;
  cancelBooking(id: string): Promise<BookingReceipt>;
}

export type Api = ApiClient;

function queryString(filters: EventFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") {
      params.set(key, value);
    }
  }
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

export function createApiClient({
  baseUrl,
  getToken,
  onUnauthorized,
  // Looked up on every call, so a replaced global fetch (as in tests) is honoured.
  fetchImpl = (input, init) => fetch(input, init),
}: ApiClientOptions): ApiClient {
  const root = baseUrl.replace(/\/+$/, "");

  async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const init: RequestInit = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }

    let response: Response;
    try {
      response = await fetchImpl(`${root}${path}`, init);
    } catch {
      throw networkError();
    }

    if (!response.ok) {
      // Only a 401 on a request that carried a token means the session ended;
      // a wrong password at login is also a 401 but has no token.
      if (response.status === 401 && token) {
        onUnauthorized();
      }
      throw await errorFromResponse(response);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  const eventPath = (id: string) => `/events/${encodeURIComponent(id)}`;

  return {
    register: (credentials) => send("POST", "/auth/register", credentials),
    login: (credentials) => send("POST", "/auth/login", credentials),
    listEvents: () => send("GET", "/events"),
    searchEvents: (filters = {}) => send("GET", `/events/search${queryString(filters)}`),
    createEvent: (input) => send("POST", "/events", input),
    updateEvent: (id, details) => send("PUT", eventPath(id), details),
    deleteEvent: (id) => send("DELETE", eventPath(id)),
    addSeats: (id, seats) => send("POST", `${eventPath(id)}/add-seats`, { seats }),
    bookTickets: (eventId, tickets) => send("POST", `${eventPath(eventId)}/book`, { tickets }),
    myBookings: () => send("GET", "/bookings/me"),
    cancelBooking: (id) => send("POST", `/bookings/${encodeURIComponent(id)}/cancel`),
  };
}



// import type {
//   AuthResult,
//   Booking,
//   BookingReceipt,
//   EventFilters,
//   EventInput,
//   EventItem,
// } from "../types";
// import { ApiError } from "./apiError";

// export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

// export interface ApiClientOptions {
//   /** Includes the /api prefix, e.g. http://localhost:4000/api */
//   baseUrl: string;
//   getToken: () => string | null;
//   onUnauthorized: () => void;
//   fetchImpl?: FetchLike;
// }

// export interface Credentials {
//   email: string;
//   password: string;
// }

// // PUT /api/events/:id ignores seatsAvailable.
// export type EventDetails = Omit<EventInput, "seatsAvailable">;

// export interface ApiClient {
//   register(credentials: Credentials): Promise<AuthResult>;
//   login(credentials: Credentials): Promise<AuthResult>;
//   listEvents(): Promise<EventItem[]>;
//   searchEvents(filters?: EventFilters): Promise<EventItem[]>;
//   createEvent(input: EventInput): Promise<EventItem>;
//   updateEvent(id: string, details: EventDetails): Promise<EventItem>;
//   deleteEvent(id: string): Promise<void>;
//   addSeats(id: string, seats: number): Promise<EventItem>;
//   bookTickets(eventId: string, tickets: number): Promise<BookingReceipt>;
//   myBookings(): Promise<Booking[]>;
//   cancelBooking(id: string): Promise<BookingReceipt>;
// }

// function formatValidationMessage(message: string): string {
//   const fieldNames: Record<string, string> = {
//     name: "Name",
//     email: "Email",
//     password: "Password",
//     venue: "Venue",
//     category: "Category",
//     startsAt: "Starts at",
//     ticketPrice: "Ticket price",
//     seatsAvailable: "Seats available",
//   };

//   return message
//     .split(";")
//     .map((part) => {
//       const trimmed = part.trim();
//       const separator = trimmed.indexOf(":");

//       if (separator === -1) return trimmed;

//       const field = trimmed.slice(0, separator);
//       const detail = trimmed.slice(separator + 1).trim();

//       const readableField =
//         fieldNames[field] ??
//         field.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
//           .replace(/^./, (char) => char.toUpperCase());

//       return `${readableField}: ${detail}.`;
//     })
//     .join(" ");
// }

// function getErrorMessage(
//   body: unknown,
//   status: number,
// ): { message: string; code: string } {
//   const fallback = {
//     message: "Something went wrong. Please try again.",
//     code: "UNKNOWN_ERROR",
//   };

//   if (
//     typeof body !== "object" ||
//     body === null ||
//     !("error" in body) ||
//     typeof body.error !== "object" ||
//     body.error === null
//   ) {
//     return fallback;
//   }

//   const error = body.error;

//   if (
//     !("message" in error) ||
//     typeof error.message !== "string" ||
//     !("code" in error) ||
//     typeof error.code !== "string"
//   ) {
//     return fallback;
//   }

//   return {
//     code: error.code,
//     message:
//       error.code === "VALIDATION_ERROR"
//         ? formatValidationMessage(error.message)
//         : error.message,
//   };
// }

// export function createApiClient(options: ApiClientOptions): ApiClient {
//   const baseUrl = options.baseUrl.replace(/\/+$/, "");
//   const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));

//   async function request<T>(
//     path: string,
//     method = "GET",
//     body?: unknown,
//   ): Promise<T> {
//     const token = options.getToken();

//     const headers: Record<string, string> = {};

//     if (body !== undefined) {
//       headers["Content-Type"] = "application/json";
//     }

//     if (token) {
//       headers["Authorization"] = `Bearer ${token}`;
//     }

//     let response: Response;

//     try {
//       response = await fetchImpl(`${baseUrl}${path}`, {
//         method,
//         headers,
//         ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
//       });
//     } catch {
//       throw new ApiError(
//         "Unable to reach the server. Please check your connection and try again.",
//         0,
//         "NETWORK_ERROR",
//       );
//     }

//     if (response.status === 204) {
//       return undefined as T;
//     }

//     if (!response.ok) {
//       let responseBody: unknown;

//       try {
//         responseBody = await response.json();
//       } catch {
//         responseBody = undefined;
//       }

//       const { message, code } = getErrorMessage(
//         responseBody,
//         response.status,
//       );

//       if (response.status === 401 && token !== null) {
//         options.onUnauthorized();
//       }

//       throw new ApiError(message, response.status, code);
//     }

//     return (await response.json()) as T;
//   }

//   function encodeId(id: string): string {
//     return encodeURIComponent(id);
//   }

//   return {
//     register: (credentials) =>
//       request<AuthResult>("/auth/register", "POST", credentials),

//     login: (credentials) =>
//       request<AuthResult>("/auth/login", "POST", credentials),

//     listEvents: () =>
//       request<EventItem[]>("/events"),

//     searchEvents: (filters = {}) => {
//       const params = new URLSearchParams();

//       for (const [key, value] of Object.entries(filters)) {
//         if (value !== undefined && value.trim() !== "") {
//           params.set(key, value);
//         }
//       }

//       const query = params.toString();

//       return request<EventItem[]>(
//         `/events/search${query ? `?${query}` : ""}`,
//       );
//     },

//     createEvent: (input) =>
//       request<EventItem>("/events", "POST", input),

//     updateEvent: (id, details) =>
//       request<EventItem>(
//         `/events/${encodeId(id)}`,
//         "PUT",
//         details,
//       ),

//     deleteEvent: (id) =>
//       request<void>(`/events/${encodeId(id)}`, "DELETE"),

//     addSeats: (id, seats) =>
//       request<EventItem>(
//         `/events/${encodeId(id)}/add-seats`,
//         "POST",
//         { seats },
//       ),

//     bookTickets: (eventId, tickets) =>
//       request<BookingReceipt>(
//         `/events/${encodeId(eventId)}/book`,
//         "POST",
//         { tickets },
//       ),

//     myBookings: () =>
//       request<Booking[]>("/bookings/me"),

//     cancelBooking: (id) =>
//       request<BookingReceipt>(
//         `/bookings/${encodeId(id)}/cancel`,
//         "POST",
//       ),
//   };
// }
