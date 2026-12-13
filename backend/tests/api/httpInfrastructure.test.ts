import express from "express";
import request from "supertest";
import { createApp } from "../../src/app";
import { DomainError } from "../../src/domain/errors";
import { createErrorHandler, ErrorLogger } from "../../src/http/errorHandler";
import { startTestContext, TestContext } from "../helpers/testContext";

class UnmappedDomainError extends DomainError {
  constructor() {
    super("SOMETHING_UNMAPPED", "Internal rule details.");
  }
}

function appThatFailsWith(error: unknown, logger: ErrorLogger) {
  const app = express();
  app.get("/boom", () => {
    throw error;
  });
  app.use(createErrorHandler(logger));
  return request(app);
}

describe("HTTP infrastructure", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await startTestContext();
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  it("answers the health check", async () => {
    const res = await ctx.api.get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("answers unknown routes with 404 in the standard error shape", async () => {
    const res = await ctx.api.get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: "NOT_FOUND", message: expect.any(String) } });
  });

  it("rejects malformed JSON with 400 INVALID_JSON", async () => {
    const res = await ctx.api
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send("{ not json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { code: "INVALID_JSON", message: expect.any(String) } });
  });

  it("sets security headers", async () => {
    const res = await ctx.api.get("/api/health");

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("sends no CORS headers when no origin is configured", async () => {
    const res = await ctx.api.get("/api/health").set("Origin", "https://other.example");

    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows the configured origin", async () => {
    const app = createApp(ctx.container, { corsOrigin: "http://localhost:5173" });

    const res = await request(app).get("/api/health").set("Origin", "http://localhost:5173");

    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  describe("error handler", () => {
    it("hides unexpected errors from the client and logs them", async () => {
      const logger = { error: jest.fn() };
      const failure = new Error("connection string with a password");

      const res = await appThatFailsWith(failure, logger).get("/boom");

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: { code: "INTERNAL_ERROR", message: "Something went wrong." },
      });
      expect(logger.error).toHaveBeenCalledWith(expect.any(String), failure);
    });

    it("treats a domain error without an HTTP mapping as unexpected", async () => {
      const logger = { error: jest.fn() };

      const res = await appThatFailsWith(new UnmappedDomainError(), logger).get("/boom");

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe("INTERNAL_ERROR");
      expect(logger.error).toHaveBeenCalledTimes(1);
    });

    it("maps an oversized body to 413 PAYLOAD_TOO_LARGE", async () => {
      // Synthetic, because streaming a real oversized body makes the
      // connection teardown flaky.
      const tooLarge = Object.assign(new Error("too large"), { type: "entity.too.large" });

      const res = await appThatFailsWith(tooLarge, { error: jest.fn() }).get("/boom");

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
    });
  });
});