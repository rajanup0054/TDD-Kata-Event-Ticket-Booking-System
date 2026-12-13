import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../src/app";
import { Container, createContainer } from "../../src/compositionRoot";
import { UserRole } from "../../src/domain/user";
import { FakeClock } from "./fakeClock";

export const TEST_JWT_SECRET = "test-secret-that-is-at-least-32-characters";
const TEST_BCRYPT_COST = 4; // bcrypt's minimum, to keep the suite fast
const DEFAULT_PASSWORD = "Passw0rd!-test";
const DAY_MS = 24 * 60 * 60 * 1000;

export type EventCategory = "concert" | "conference" | "sports" | "theatre";

// Mirrors the event API contract the later event steps will implement.
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type CreatedEvent = EventInput & { id: string };

export interface Session {
  email: string;
  password: string;
  token: string;
  user: { id: string; email: string; role: UserRole };
}

export interface TestContext {
  readonly api: ReturnType<typeof request>;
  readonly clock: FakeClock;
  readonly container: Container;
  signUp(email?: string, password?: string): Promise<Session>;
  signUpAdmin(email?: string, password?: string): Promise<Session>;
  createEvent(admin: Session, overrides?: Partial<EventInput>): Promise<CreatedEvent>;
  reset(): Promise<void>;
  stop(): Promise<void>;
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
  const container = createContainer({
    jwtSecret: TEST_JWT_SECRET,
    jwtExpiresIn: "1h",
    bcryptCost: TEST_BCRYPT_COST,
  });
  await waitForIndexes();

  const api = request(createApp(container));
  const clock = new FakeClock();

  async function authenticate(
    action: "register" | "login",
    email: string,
    password: string,
    expectedStatus: number,
  ): Promise<Session> {
    const response = await api.post(`/api/auth/${action}`).send({ email, password });
    if (response.status !== expectedStatus) {
      throw new Error(
        `POST /api/auth/${action} returned ${response.status}: ${JSON.stringify(response.body)}`,
      );
    }
    return { email, password, token: response.body.token, user: response.body.user };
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

    async createEvent(admin, overrides = {}) {
      const n = nextNumber();
      const input: EventInput = {
        code: `EVT-${n}`,
        name: `Event ${n}`,
        venue: "Main Hall",
        category: "concert",
        startsAt: new Date(clock.now().getTime() + 7 * DAY_MS).toISOString(),
        ticketPrice: 25,
        seatsAvailable: 100,
        ...overrides,
      };
      const response = await api
        .post("/api/events")
        .set("Authorization", `Bearer ${admin.token}`)
        .send(input);
      if (response.status !== 201) {
        throw new Error(`POST /api/events returned ${response.status}: ${JSON.stringify(response.body)}`);
      }
      return response.body as CreatedEvent;
    },

    // deleteMany keeps collections and their unique indexes, unlike dropDatabase.
    async reset() {
      const collections = Object.values(mongoose.connection.collections);
      await Promise.all(collections.map((collection) => collection.deleteMany({})));
    },

    async stop() {
      await mongoose.disconnect();
      await memoryServer?.stop();
    },
  };
}