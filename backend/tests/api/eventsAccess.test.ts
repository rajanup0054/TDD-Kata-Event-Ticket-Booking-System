import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { buildEventInput } from "../helpers/eventInput";
import {
  bearer,
  Session,
  startTestContext,
  TEST_JWT_SECRET,
  TestContext,
} from "../helpers/testContext";

interface ApiResponse {
  status: number;
  body: any;
}

type AdminCall = (
  ctx: TestContext,
  eventId: string,
  headers: Record<string, string>,
) => PromiseLike<ApiResponse>;

const EVENTS = "/api/events";
const OTHER_SECRET = "another-secret-that-is-at-least-32-chars";
// Access rules must fire before any lookup, so a well-formed id of an event
// that does not exist is enough, and it also proves 401/403 beat 404.
const SOME_EVENT_ID = new mongoose.Types.ObjectId().toString();

const UNAUTHORIZED = { error: { code: "UNAUTHORIZED", message: expect.any(String) } };
const FORBIDDEN = { error: { code: "FORBIDDEN", message: expect.any(String) } };

const adminEndpoints: Array<[string, AdminCall]> = [
  [
    "POST /api/events",
    (ctx, _id, headers) => ctx.api.post(EVENTS).set(headers).send(buildEventInput(ctx.clock)),
  ],
  [
    "PUT /api/events/:id",
    (ctx, id, headers) =>
      ctx.api.put(`${EVENTS}/${id}`).set(headers).send(buildEventInput(ctx.clock)),
  ],
  [
    "DELETE /api/events/:id",
    (ctx, id, headers) => ctx.api.delete(`${EVENTS}/${id}`).set(headers),
  ],
  [
    "POST /api/events/:id/add-seats",
    (ctx, id, headers) =>
      ctx.api.post(`${EVENTS}/${id}/add-seats`).set(headers).send({ seats: 5 }),
  ],
];

const badCredentials: Array<[string, (admin: Session) => Record<string, string>]> = [
  ["no Authorization header", () => ({})],
  ["a malformed token", () => ({ Authorization: "Bearer not-a-jwt" })],
  ["an empty bearer token", () => ({ Authorization: "Bearer " })],
  ["a valid token under a non-Bearer scheme", (admin) => ({ Authorization: `Basic ${admin.token}` })],
  [
    "a token signed with another secret",
    (admin) =>
      bearer({ token: jwt.sign({ role: "admin" }, OTHER_SECRET, { subject: admin.user.id }) }),
  ],
  [
    "an expired token",
    (admin) =>
      bearer({
        token: jwt.sign(
          { role: "admin", exp: Math.floor(Date.now() / 1000) - 60 },
          TEST_JWT_SECRET,
          { subject: admin.user.id },
        ),
      }),
  ],
  [
    "an unsigned token",
    (admin) =>
      bearer({ token: jwt.sign({ role: "admin" }, "", { algorithm: "none", subject: admin.user.id }) }),
  ],
];

describe("events API access control", () => {
  let ctx: TestContext;
  let admin: Session;

  beforeAll(async () => {
    ctx = await startTestContext();
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  beforeEach(async () => {
    await ctx.reset();
    admin = await ctx.signUpAdmin();
  });

  describe.each(adminEndpoints)("%s", (_label, call) => {
    it.each(badCredentials)("rejects %s with 401 UNAUTHORIZED", async (_credential, headersFor) => {
      const res = await call(ctx, SOME_EVENT_ID, headersFor(admin));

      expect(res.status).toBe(401);
      expect(res.body).toEqual(UNAUTHORIZED);
    });

    it("rejects a signed-in non-admin with 403 FORBIDDEN, before looking the event up", async () => {
      const user = await ctx.signUp();

      const res = await call(ctx, SOME_EVENT_ID, bearer(user));

      expect(res.status).toBe(403);
      expect(res.body).toEqual(FORBIDDEN);
    });
  });

  it.each(adminEndpoints.slice(1))(
    "leaves an existing event untouched when a non-admin tries %s",
    async (_label, call) => {
      const event = await ctx.createEvent(admin);
      const user = await ctx.signUp();

      const res = await call(ctx, event.id, bearer(user));

      expect(res.status).toBe(403);
      expect(await ctx.listEvents()).toEqual([event]);
    },
  );
});