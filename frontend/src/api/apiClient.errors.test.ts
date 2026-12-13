import type { ApiClient } from "./apiClient";
import {
  apiErrorFrom,
  buildClient,
  jsonResponse,
  textResponse,
  type BuildClientOptions,
} from "../test/apiTestUtils";

const failureBody = (code: string, message: string) => ({ error: { code, message } });

function failingWith(status: number, code: string, message: string): BuildClientOptions["respond"] {
  return () => jsonResponse(status, failureBody(code, message));
}

describe("createApiClient errors", () => {
  describe("errors reported by the backend", () => {
    it("throws an ApiError carrying the status, code and message of the response", async () => {
      const { client } = buildClient({
        respond: failingWith(409, "INSUFFICIENT_SEATS", "Not enough seats are available."),
      });

      const error = await apiErrorFrom(client.bookTickets("event-1", 5));

      expect(error).toMatchObject({
        name: "ApiError",
        status: 409,
        code: "INSUFFICIENT_SEATS",
        message: "Not enough seats are available.",
      });
    });

    it("leaves the message of other codes unchanged, even when it contains a semicolon", async () => {
      const { client } = buildClient({
        respond: failingWith(409, "SOMETHING_ELSE", "first: part; second: part"),
      });

      const error = await apiErrorFrom(client.listEvents());

      expect(error.message).toBe("first: part; second: part");
    });
  });

  describe("validation errors", () => {
    it.each<[string, string, string]>([
      ["one problem", "name: Required", "Name: Required."],
      [
        "several problems",
        "email: Invalid email; password: String must contain at least 8 character(s)",
        "Email: Invalid email. Password: String must contain at least 8 character(s).",
      ],
      [
        "a camelCase field name",
        "ticketPrice: Expected number, received string",
        "Ticket price: Expected number, received string.",
      ],
    ])("joins %s into one readable sentence", async (_label, backendMessage, expected) => {
      const { client } = buildClient({
        respond: failingWith(400, "VALIDATION_ERROR", backendMessage),
      });

      const error = await apiErrorFrom(client.register({ email: "x", password: "y" }));

      expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR", message: expected });
    });
  });

  describe("responses that are not the expected error JSON", () => {
    it.each<[string, () => Response, number]>([
      ["an HTML page", () => textResponse(502, "<html><body>Bad Gateway</body></html>"), 502],
      ["an empty body", () => textResponse(500, ""), 500],
      ["JSON without an error object", () => jsonResponse(500, { message: "boom" }), 500],
      ["JSON whose error is a string", () => jsonResponse(503, { error: "boom" }), 503],
    ])("falls back to a generic message for %s", async (_label, respond, status) => {
      const { client } = buildClient({ respond });

      const error = await apiErrorFrom(client.listEvents());

      expect(error).toMatchObject({ status, code: "UNKNOWN_ERROR" });
      expect(error.message).toMatch(/something went wrong/i);
    });
  });

  describe("network failures", () => {
    const unreachable = () => {
      throw new TypeError("Failed to fetch");
    };

    it("reports status 0 with the NETWORK_ERROR code and a friendly message", async () => {
      const { client } = buildClient({ respond: unreachable });

      const error = await apiErrorFrom(client.listEvents());

      expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
      expect(error.message).toMatch(/reach the server/i);
      expect(error.message).not.toContain("Failed to fetch");
    });

    it("does not treat a network failure as an expired session", async () => {
      const { client, onUnauthorized } = buildClient({ token: "jwt-123", respond: unreachable });

      await apiErrorFrom(client.myBookings());

      expect(onUnauthorized).not.toHaveBeenCalled();
    });
  });

  describe("onUnauthorized", () => {
    it("is called once for a 401 when a token was sent, and the error is still thrown", async () => {
      const { client, onUnauthorized } = buildClient({
        token: "expired-token",
        respond: failingWith(401, "UNAUTHORIZED", "A valid access token is required."),
      });

      const error = await apiErrorFrom(client.myBookings());

      expect(error).toMatchObject({ status: 401, code: "UNAUTHORIZED" });
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
      expect(onUnauthorized).toHaveBeenCalledWith();
    });

    it("is not called for a 401 when no token was sent, such as a wrong password at login", async () => {
      const { client, onUnauthorized } = buildClient({
        token: null,
        respond: failingWith(401, "INVALID_CREDENTIALS", "Invalid email or password."),
      });

      const error = await apiErrorFrom(client.login({ email: "a@b.co", password: "wrong-pass" }));

      expect(error).toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
      expect(onUnauthorized).not.toHaveBeenCalled();
    });

    it.each<[number, string]>([
      [403, "FORBIDDEN"],
      [404, "EVENT_NOT_FOUND"],
      [409, "INSUFFICIENT_SEATS"],
      [500, "INTERNAL_ERROR"],
    ])("is not called for a %p response with a token", async (status, code) => {
      const { client, onUnauthorized } = buildClient({
        token: "jwt-123",
        respond: failingWith(status, code, "Failure."),
      });

      await apiErrorFrom(client.deleteEvent("event-1"));

      expect(onUnauthorized).not.toHaveBeenCalled();
    });

    it("is not called for a successful response", async () => {
      const { client, onUnauthorized } = buildClient({
        token: "jwt-123",
        respond: () => jsonResponse(200, []),
      });

      await client.myBookings();

      expect(onUnauthorized).not.toHaveBeenCalled();
    });
  });
});

// Keeps the ApiClient type referenced so a renamed method breaks the build.
export type _ClientMethods = keyof ApiClient;