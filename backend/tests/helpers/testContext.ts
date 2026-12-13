import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../../src/app";
import { Container, createContainer } from "../../src/compositionRoot";
import { UserRole } from "../../src/domain/user";
import { NOW } from "./builders";
import { buildEventInput, CreatedEvent, EventInput } from "./eventInput";
import { FakeClock } from "./fakeClock";

export const TEST_JWT_SECRET = "test-secret-that-is-at-least-32-characters";
const TEST_BCRYPT_COST = 4; // bcrypt's minimum, to keep the suite fast
const DEFAULT_PASSWORD = "Passw0rd!-test";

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
  listEvents(): Promise<CreatedEvent[]>;
  reset(): Promise<void>;
  stop(): Promise<void>;
}

export function bearer(session: Pick<Session, "token">): Record<string, string> {
  return { Authorization: `Bearer ${session.token}` };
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
      const response = await api
        .post("/api/events")
        .set(bearer(admin))
        .send(buildEventInput(clock, overrides));
      if (response.status !== 201) {
        throw new Error(`POST /api/events returned ${response.status}: ${JSON.stringify(response.body)}`);
      }
      return response.body as CreatedEvent;
    },

    async listEvents() {
      const response = await api.get("/api/events");
      if (response.status !== 200) {
        throw new Error(`GET /api/events returned ${response.status}: ${JSON.stringify(response.body)}`);
      }
      return response.body as CreatedEvent[];
    },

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