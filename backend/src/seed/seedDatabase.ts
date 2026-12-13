import { EventService } from "../application/eventService";
import { PasswordHasher } from "../application/ports/passwordHasher";
import { UserRepository } from "../application/ports/userRepository";
import { normalizeEmail } from "../domain/email";
import { DuplicateEventCodeError, EmailAlreadyRegisteredError } from "../domain/errors";
import { NewEvent } from "../domain/event";
import { buildSampleEvents } from "./sampleEvents";

export interface SeedDependencies {
  users: UserRepository;
  passwordHasher: PasswordHasher;
  eventService: Pick<EventService, "create">;
}

export interface AdminCredentials {
  email: string;
  password: string;
}

export interface SeedReport {
  adminCreated: boolean;
  eventsCreated: number;
  eventsAlreadyPresent: number;
}

// "Create, and treat a duplicate as already done" is what makes the seed safe
// to repeat, including two seeds racing: the unique indexes decide.
async function createIfAbsent(attempt: () => Promise<unknown>, duplicate: new (...args: never[]) => Error): Promise<boolean> {
  try {
    await attempt();
    return true;
  } catch (error) {
    if (error instanceof duplicate) {
      return false;
    }
    throw error;
  }
}

// An existing account is never touched, so re-seeding cannot reset a
// password that was changed after the first run.
function ensureAdmin({ users, passwordHasher }: SeedDependencies, admin: AdminCredentials): Promise<boolean> {
  return createIfAbsent(
    async () =>
      users.create({
        email: normalizeEmail(admin.email),
        passwordHash: await passwordHasher.hash(admin.password),
        role: "admin",
      }),
    EmailAlreadyRegisteredError,
  );
}

function ensureEvent({ eventService }: SeedDependencies, event: NewEvent): Promise<boolean> {
  return createIfAbsent(() => eventService.create(event), DuplicateEventCodeError);
}

export async function seedDatabase(
  dependencies: SeedDependencies,
  admin: AdminCredentials,
  now: Date,
): Promise<SeedReport> {
  const adminCreated = await ensureAdmin(dependencies, admin);

  let eventsCreated = 0;
  const events = buildSampleEvents(now);
  for (const event of events) {
    if (await ensureEvent(dependencies, event)) {
      eventsCreated++;
    }
  }
  return { adminCreated, eventsCreated, eventsAlreadyPresent: events.length - eventsCreated };
}