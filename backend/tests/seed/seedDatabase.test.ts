import { DuplicateEventCodeError } from "../../src/domain/errors";
import { Event, NewEvent } from "../../src/domain/event";
import { seedDatabase, SeedDependencies } from "../../src/seed/seedDatabase";
import { FakePasswordHasher } from "../fakes/fakePasswordHasher";
import { InMemoryUserRepository } from "../fakes/inMemoryUserRepository";
import { NOW } from "../helpers/builders";

const ADMIN = { email: "Admin@Example.com", password: "seed-passw0rd" };

class InMemoryEventCreator {
  readonly codes = new Set<string>();

  async create(newEvent: NewEvent): Promise<Event> {
    if (this.codes.has(newEvent.code)) {
      throw new DuplicateEventCodeError(newEvent.code);
    }
    this.codes.add(newEvent.code);
    return { id: `event-${this.codes.size}`, ...newEvent };
  }
}

describe("seedDatabase", () => {
  let users: InMemoryUserRepository;
  let events: InMemoryEventCreator;
  let dependencies: SeedDependencies;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    events = new InMemoryEventCreator();
    dependencies = { users, passwordHasher: new FakePasswordHasher(), eventService: events };
  });

  it("creates a normalised admin with a hashed password, and the sample events", async () => {
    const report = await seedDatabase(dependencies, ADMIN, NOW);

    expect(report).toEqual({ adminCreated: true, eventsCreated: 8, eventsAlreadyPresent: 0 });
    expect(users.single()).toMatchObject({ email: "admin@example.com", role: "admin" });
    expect(users.single().passwordHash).not.toBe(ADMIN.password);
    expect(events.codes.size).toBe(8);
  });

  it("creates nothing the second time", async () => {
    await seedDatabase(dependencies, ADMIN, NOW);

    const report = await seedDatabase(dependencies, ADMIN, NOW);

    expect(report).toEqual({ adminCreated: false, eventsCreated: 0, eventsAlreadyPresent: 8 });
    expect(users.all()).toHaveLength(1);
    expect(events.codes.size).toBe(8);
  });

  it("leaves an existing admin account, and its password, untouched", async () => {
    await users.create({ email: "admin@example.com", passwordHash: "hashed:changed-later", role: "admin" });

    const report = await seedDatabase(dependencies, ADMIN, NOW);

    expect(report.adminCreated).toBe(false);
    expect(users.single().passwordHash).toBe("hashed:changed-later");
  });

  it("only creates the events that are missing", async () => {
    await seedDatabase(dependencies, ADMIN, NOW);
    events.codes.delete("SEED-AI-01");

    const report = await seedDatabase(dependencies, ADMIN, NOW);

    expect(report).toMatchObject({ eventsCreated: 1, eventsAlreadyPresent: 7 });
  });
});