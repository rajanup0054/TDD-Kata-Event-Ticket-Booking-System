import { AuthService } from "../../src/application/authService";
import { EmailAlreadyRegisteredError, InvalidCredentialsError } from "../../src/domain/errors";
import { FakePasswordHasher } from "../fakes/fakePasswordHasher";
import { FakeTokenService } from "../fakes/fakeTokenService";
import { InMemoryUserRepository } from "../fakes/inMemoryUserRepository";
import { captureRejection, expectDomainErrorAsync } from "../helpers/expectDomainError";

const ALICE = { email: "alice@example.com", password: "s3cret-passw0rd" };

describe("AuthService", () => {
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let tokens: FakeTokenService;
  let service: AuthService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    tokens = new FakeTokenService();
    service = new AuthService(users, hasher, tokens);
  });

  describe("register", () => {
    it("returns a token and the public user profile", async () => {
      const result = await service.register(ALICE);

      const stored = users.single();
      expect(result.token).toBe(tokens.issue({ userId: stored.id, role: "user" }));
      expect(result.user).toEqual({ id: stored.id, email: ALICE.email, role: "user" });
    });

    it("stores a hash of the password, never the password itself", async () => {
      await service.register(ALICE);

      const stored = users.single();
      expect(stored.passwordHash).not.toBe(ALICE.password);
      expect(await hasher.verify(ALICE.password, stored.passwordHash)).toBe(true);
    });

    it("does not expose the password hash in its result", async () => {
      const result = await service.register(ALICE);

      expect(result.user).not.toHaveProperty("passwordHash");
      expect(JSON.stringify(result)).not.toContain(users.single().passwordHash);
    });

    it("normalises the email to lower case", async () => {
      const result = await service.register({ ...ALICE, email: "Alice@Example.COM" });

      expect(result.user.email).toBe("alice@example.com");
      expect(users.single().email).toBe("alice@example.com");
    });

    it("always assigns the user role, ignoring a requested role", async () => {
      const sneaky = { ...ALICE, role: "admin" };

      const result = await service.register(sneaky);

      expect(result.user.role).toBe("user");
      expect(users.single().role).toBe("user");
    });

    it("rejects an email that is already registered", async () => {
      await service.register(ALICE);

      await expectDomainErrorAsync(
        () => service.register(ALICE),
        EmailAlreadyRegisteredError,
        "EMAIL_ALREADY_REGISTERED",
      );
      expect(users.all()).toHaveLength(1);
    });

    it("treats emails that differ only by case as the same account", async () => {
      await service.register(ALICE);

      await expectDomainErrorAsync(
        () => service.register({ ...ALICE, email: "ALICE@EXAMPLE.COM" }),
        EmailAlreadyRegisteredError,
        "EMAIL_ALREADY_REGISTERED",
      );
    });
  });

  describe("login", () => {
    beforeEach(async () => {
      await service.register(ALICE);
    });

    it("returns a token and the public user profile for correct credentials", async () => {
      const result = await service.login(ALICE);

      const stored = users.single();
      expect(result).toEqual({
        token: tokens.issue({ userId: stored.id, role: "user" }),
        user: { id: stored.id, email: ALICE.email, role: "user" },
      });
    });

    it("matches the email regardless of case", async () => {
      const result = await service.login({ ...ALICE, email: "ALICE@Example.com" });

      expect(result.user.email).toBe("alice@example.com");
    });

    it("rejects a wrong password", async () => {
      await expectDomainErrorAsync(
        () => service.login({ ...ALICE, password: "not-the-password" }),
        InvalidCredentialsError,
        "INVALID_CREDENTIALS",
      );
    });

    it("rejects an unknown email", async () => {
      await expectDomainErrorAsync(
        () => service.login({ ...ALICE, email: "nobody@example.com" }),
        InvalidCredentialsError,
        "INVALID_CREDENTIALS",
      );
    });

    it("gives the same error for a wrong password and an unknown email", async () => {
      const wrongPassword = await captureRejection(() =>
        service.login({ ...ALICE, password: "not-the-password" }),
      );
      const unknownEmail = await captureRejection(() =>
        service.login({ ...ALICE, email: "nobody@example.com" }),
      );

      expect(wrongPassword).toBeInstanceOf(InvalidCredentialsError);
      expect(unknownEmail).toBeInstanceOf(InvalidCredentialsError);
      expect(unknownEmail).toHaveProperty("message", (wrongPassword as Error).message);
    });
  });
});