import jwt from "jsonwebtoken";
import { startTestContext, TEST_JWT_SECRET, TestContext } from "../helpers/testContext";

const REGISTER = "/api/auth/register";
const LOGIN = "/api/auth/login";
const ALICE = { email: "alice@example.com", password: "s3cret-passw0rd" };

function verifiedClaims(token: string): jwt.JwtPayload {
  return jwt.verify(token, TEST_JWT_SECRET) as jwt.JwtPayload;
}

describe("auth API", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestContext();
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  beforeEach(async () => {
    await ctx.reset();
  });

  describe("POST /api/auth/register", () => {
    it("creates the user and returns 201 with a token and the public profile", async () => {
      const res = await ctx.api.post(REGISTER).send(ALICE);

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        token: expect.any(String),
        user: { id: expect.any(String), email: ALICE.email, role: "user" },
      });
    });

    it("issues a signed JWT whose subject is the new user", async () => {
      const res = await ctx.api.post(REGISTER).send(ALICE);

      expect(res.status).toBe(201);
      expect(verifiedClaims(res.body.token)).toMatchObject({ sub: res.body.user.id, role: "user" });
    });

    it("never returns the password hash", async () => {
      const res = await ctx.api.post(REGISTER).send(ALICE);

      expect(res.status).toBe(201);
      expect(res.body.user).not.toHaveProperty("passwordHash");
      expect(JSON.stringify(res.body)).not.toContain("$2");
    });

    it("stores a bcrypt hash, never the password", async () => {
      const res = await ctx.api.post(REGISTER).send(ALICE);

      expect(res.status).toBe(201);
      const stored = await ctx.container.users.findByEmail(ALICE.email);
      expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
      expect(stored?.passwordHash).not.toContain(ALICE.password);
    });

    it("normalises the email to lower case", async () => {
      const res = await ctx.api.post(REGISTER).send({ ...ALICE, email: "Alice@Example.COM" });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe("alice@example.com");
      expect(await ctx.container.users.findByEmail("alice@example.com")).not.toBeNull();
    });

    it("ignores a role supplied by the client", async () => {
      const res = await ctx.api.post(REGISTER).send({ ...ALICE, role: "admin" });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe("user");
      expect((await ctx.container.users.findByEmail(ALICE.email))?.role).toBe("user");
    });

    it("rejects a duplicate email with 409 EMAIL_ALREADY_REGISTERED", async () => {
      await ctx.signUp(ALICE.email, ALICE.password);

      const res = await ctx.api.post(REGISTER).send(ALICE);

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ error: { code: "EMAIL_ALREADY_REGISTERED" } });
    });

    it("treats emails that differ only by case as duplicates", async () => {
      await ctx.signUp(ALICE.email, ALICE.password);

      const res = await ctx.api.post(REGISTER).send({ ...ALICE, email: "ALICE@EXAMPLE.COM" });

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ error: { code: "EMAIL_ALREADY_REGISTERED" } });
    });

    it("accepts exactly one of two simultaneous registrations for the same email", async () => {
      const responses = await Promise.all([
        ctx.api.post(REGISTER).send(ALICE),
        ctx.api.post(REGISTER).send(ALICE),
      ]);

      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
    });

    const invalidRegistrations: Array<[string, Record<string, unknown>]> = [
      ["a missing email", { password: ALICE.password }],
      ["a missing password", { email: ALICE.email }],
      ["an empty body", {}],
      ["a malformed email", { email: "not-an-email", password: ALICE.password }],
      ["a password shorter than 8 characters", { email: ALICE.email, password: "1234567" }],
      ["a password longer than 72 characters", { email: ALICE.email, password: "x".repeat(73) }],
      ["a non-string password", { email: ALICE.email, password: 12345678 }],
    ];

    it.each(invalidRegistrations)("rejects %s with 400 VALIDATION_ERROR", async (_label, body) => {
      const res = await ctx.api.post(REGISTER).send(body);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        error: { code: "VALIDATION_ERROR", message: expect.any(String) },
      });
    });

    it("does not create a user when validation fails", async () => {
      const res = await ctx.api.post(REGISTER).send({ email: ALICE.email, password: "short" });

      expect(res.status).toBe(400);
      expect(await ctx.container.users.findByEmail(ALICE.email)).toBeNull();
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await ctx.signUp(ALICE.email, ALICE.password);
    });

    it("returns 200 with a token and the public profile", async () => {
      const res = await ctx.api.post(LOGIN).send(ALICE);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        token: expect.any(String),
        user: { id: expect.any(String), email: ALICE.email, role: "user" },
      });
      expect(verifiedClaims(res.body.token)).toMatchObject({ sub: res.body.user.id, role: "user" });
    });

    it("matches the email regardless of case", async () => {
      const res = await ctx.api.post(LOGIN).send({ ...ALICE, email: "ALICE@Example.com" });

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe("alice@example.com");
    });

    it("rejects a wrong password with 401 INVALID_CREDENTIALS", async () => {
      const res = await ctx.api.post(LOGIN).send({ ...ALICE, password: "not-the-password" });

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ error: { code: "INVALID_CREDENTIALS" } });
    });

    it("rejects an unknown email with 401 INVALID_CREDENTIALS", async () => {
      const res = await ctx.api.post(LOGIN).send({ ...ALICE, email: "nobody@example.com" });

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ error: { code: "INVALID_CREDENTIALS" } });
    });

    it("answers a wrong password and an unknown email with identical responses", async () => {
      const wrongPassword = await ctx.api.post(LOGIN).send({ ...ALICE, password: "not-the-password" });
      const unknownEmail = await ctx.api.post(LOGIN).send({ ...ALICE, email: "nobody@example.com" });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it("rejects a missing password with 400 VALIDATION_ERROR", async () => {
      const res = await ctx.api.post(LOGIN).send({ email: ALICE.email });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    });

    it("reports the stored role for an admin account", async () => {
      const admin = await ctx.signUpAdmin();

      const res = await ctx.api.post(LOGIN).send({ email: admin.email, password: admin.password });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe("admin");
      expect(verifiedClaims(res.body.token).role).toBe("admin");
    });
  });
});