import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../src/app";
import { Container, createContainer } from "../../src/compositionRoot";
import { UserRole } from "../../src/domain/user";
import { EventModel } from "../../src/infrastructure/mongo/eventModel";
import { NOW } from "./builders";
import { buildEventInput, CreatedEvent, EventInput } from "./eventInput";
import { FakeClock } from "./fakeClock";

export const TEST_JWT_SECRET = "test-secret-that-is-at-least-32-characters";
const TEST_BCRYPT_COST = 4; // bcrypt's minimum, to keep the suite fast
const DEFAULT_PASSWORD = "Passw0rd!-test";

export interface ApiResponse {
  status: number;
  body: any;
}

export type RequestHeaders = Record<string, string>;

export interface Session {
  email: string;
  password: string;
  token: string;
  user: { id: string; email: string; role: UserRole };
}

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
}

export interface MyBooking {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  cancellable: boolean;
  event: Pick<CreatedEvent, "id" | "code" | "name" | "venue" | "category" | "startsAt" | "ticketPrice">;
}

export interface TestContext {
  readonly api: ReturnType<typeof request>;
  readonly clock: FakeClock;
  readonly container: Container;
  signUp(email?: string, password?: string): Promise<Session>;
  signUpAdmin(email?: string, password?: string): Promise<Session>;
  createEvent(admin: Session, overrides?: Partial<EventInput>): Promise<CreatedEvent>;
  listEvents(): Promise<CreatedEvent[]>;
  /** Books and requires 201, for test setup. */
  book(session: Session, event: Pick<CreatedEvent, "id">, tickets?: number): Promise<BookingResponse>;
  /** Fetches the caller's bookings and requires 200. */
  myBookings(session: Session): Promise<MyBooking[]>;
  /** Reads the database directly: the public listing hides events that have started. */
  seatsLeft(eventId: string): Promise<number>;
  requestBooking(headers: RequestHeaders, eventId: string, body?: object): PromiseLike<ApiResponse>;
  requestCancel(headers: RequestHeaders, bookingId: string): PromiseLike<ApiResponse>;
  requestMyBookings(headers: RequestHeaders): PromiseLike<ApiResponse>;
  reset(): Promise<void>;
  stop(): Promise<void>;
}

export function bearer(session: Pick<Session, "token">): RequestHeaders {
  return { Authorization: `Bearer ${session.token}` };
}

async function bodyOf<T>(
  label: string,
  pending: PromiseLike<ApiResponse>,
  expectedStatus: number,
): Promise<T> {
  const response = await pending;
  if (response.status !== expectedStatus) {
    throw new Error(`${label} returned ${response.status}: ${JSON.stringify(response.body)}`);
  }
  return response.body as T;
}

let sequence = 0;
const nextNumber = (): number => ++sequence;

// reset() wipes every collection, so refuse to run against a database that
// is not obviously disposable.
async function assertDisposableDatabase(): Promise<void> {
  const name = mongoose.connection.name;
  if (!/test/i.test(name)) {
    await mongoose.disconnect();
    throw new Error(`Refusing to use database "${name}" for tests: its name must contain "test".`);
  }
}

async function connectToTestDatabase(): Promise<MongoMemoryServer | undefined> {
  const externalUri = process.env.TEST_MONGO_URI;
  if (externalUri) {
    await mongoose.connect(externalUri);
    await assertDisposableDatabase();
    return undefined;
  }
  const memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri("event-ticketing-test"));
  return memoryServer;
}

// Unique indexes build in the background after models compile; waiting here
// stops duplicate-key tests from racing the index build.
async function waitForIndexes(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function startTestContext(): Promise<TestContext> {
  const memoryServer = await connectToTestDatabase();
  const clock = new FakeClock();
  const container = createContainer({
    jwtSecret: TEST_JWT_SECRET,
    jwtExpiresIn: "1h",
    bcryptCost: TEST_BCRYPT_COST,
    clock,
  });
  await waitForIndexes();

  const api = request(createApp(container));

  const requestBooking = (headers: RequestHeaders, eventId: string, body?: object) => {
    const call = api.post(`/api/events/${eventId}/book`).set(headers);
    return body === undefined ? call : call.send(body);
  };
  const requestCancel = (headers: RequestHeaders, bookingId: string) =>
    api.post(`/api/bookings/${bookingId}/cancel`).set(headers);
  const requestMyBookings = (headers: RequestHeaders) => api.get("/api/bookings/me").set(headers);

  async function authenticate(
    action: "register" | "login",
    email: string,
    password: string,
    expectedStatus: number,
  ): Promise<Session> {
    const body = await bodyOf<{ token: string; user: Session["user"] }>(
      `POST /api/auth/${action}`,
      api.post(`/api/auth/${action}`).send({ email, password }),
      expectedStatus,
    );
    return { email, password, token: body.token, user: body.user };
  }

  return {
    api,
    clock,
    container,

    signUp: (email = `user${nextNumber()}@example.com`, password = DEFAULT_PASSWORD) =>
      authenticate("register", email, password, 201),

    // The API never grants admin, so the account is created through the
    // repository and then logs in like any other user.
    async signUpAdmin(email = `admin${nextNumber()}@example.com`, password = DEFAULT_PASSWORD) {
      const passwordHash = await container.passwordHasher.hash(password);
      await container.users.create({ email, passwordHash, role: "admin" });
      return authenticate("login", email, password, 200);
    },

    createEvent: (admin, overrides = {}) =>
      bodyOf<CreatedEvent>(
        "POST /api/events",
        api.post("/api/events").set(bearer(admin)).send(buildEventInput(clock, overrides)),
        201,
      ),

    listEvents: () => bodyOf<CreatedEvent[]>("GET /api/events", api.get("/api/events"), 200),

    book: (session, event, tickets = 1) =>
      bodyOf<BookingResponse>(
        `POST /api/events/${event.id}/book`,
        requestBooking(bearer(session), event.id, { tickets }),
        201,
      ),

    myBookings: (session) =>
      bodyOf<MyBooking[]>("GET /api/bookings/me", requestMyBookings(bearer(session)), 200),

    async seatsLeft(eventId) {
      const event = await EventModel.findById(eventId).lean().exec();
      if (!event) {
        throw new Error(`Event ${eventId} is not in the test database.`);
      }
      return event.seatsAvailable;
    },

    requestBooking,
    requestCancel,
    requestMyBookings,

    // deleteMany keeps collections and their unique indexes, unlike dropDatabase.
    async reset() {
      clock.setTo(NOW);
      const collections = Object.values(mongoose.connection.collections);
      await Promise.all(collections.map((collection) => collection.deleteMany({})));
    },

    async stop() {
      await mongoose.disconnect();
      await memoryServer?.stop();
    },
  };
}