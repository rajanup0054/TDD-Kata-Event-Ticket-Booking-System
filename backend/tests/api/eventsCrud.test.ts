import mongoose from "mongoose";
import { buildEventInput, CreatedEvent } from "../helpers/eventInput";
import { bearer, Session, startTestContext, TestContext } from "../helpers/testContext";

const EVENTS = "/api/events";
const DAY_MS = 24 * 60 * 60 * 1000;
const UNKNOWN_EVENT_ID = new mongoose.Types.ObjectId().toString();
const MALFORMED_EVENT_ID = "not-an-object-id";

const VALIDATION_ERROR = { error: { code: "VALIDATION_ERROR", message: expect.any(String) } };
const EVENT_NOT_FOUND = { error: { code: "EVENT_NOT_FOUND", message: expect.any(String) } };

describe("events API: admin operations", () => {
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

  describe("POST /api/events", () => {
    const submit = (body: object) => ctx.api.post(EVENTS).set(bearer(admin)).send(body);

    const invalidFields: Array<[string, Record<string, unknown>]> = [
      ["an empty name", { name: "" }],
      ["a whitespace-only name", { name: "   " }],
      ["an empty venue", { venue: "" }],
      ["an empty code", { code: "" }],
      ["a missing code", { code: undefined }],
      ["a negative price", { ticketPrice: -1 }],
      ["a price with more than two decimals", { ticketPrice: 10.999 }],
      ["a price sent as a string", { ticketPrice: "10" }],
      ["an unknown category", { category: "opera" }],
      ["a category in the wrong case", { category: "Concert" }],
      ["fractional seats", { seatsAvailable: 10.5 }],
      ["negative seats", { seatsAvailable: -1 }],
      ["seats sent as a string", { seatsAvailable: "10" }],
      ["an invalid date", { startsAt: "not-a-date" }],
      ["a missing date", { startsAt: undefined }],
    ];

    it("creates the event and returns 201 with it", async () => {
      const input = buildEventInput(ctx.clock);

      const res = await submit(input);

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: expect.any(String), ...input });
    });

    it("makes the new event visible in the public listing", async () => {
      const res = await submit(buildEventInput(ctx.clock));

      expect(res.status).toBe(201);
      expect(await ctx.listEvents()).toEqual([res.body]);
    });

    it("accepts a price with two decimals", async () => {
      const res = await submit(buildEventInput(ctx.clock, { ticketPrice: 19.99 }));

      expect(res.status).toBe(201);
      expect(res.body.ticketPrice).toBe(19.99);
    });

    it.each(["concert", "conference", "sports", "theatre"] as const)(
      "accepts the %s category",
      async (category) => {
        const res = await submit(buildEventInput(ctx.clock, { category }));

        expect(res.status).toBe(201);
        expect(res.body.category).toBe(category);
      },
    );

    it("rejects a duplicate code with 409 DUPLICATE_EVENT_CODE naming the code", async () => {
      await ctx.createEvent(admin, { code: "SUMMER-1" });

      const res = await submit(buildEventInput(ctx.clock, { code: "SUMMER-1", name: "Imposter" }));

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: { code: "DUPLICATE_EVENT_CODE", message: expect.stringContaining("SUMMER-1") },
      });
      expect(await ctx.listEvents()).toHaveLength(1);
    });

    it("accepts exactly one of two simultaneous creations with the same code", async () => {
      const responses = await Promise.all([
        submit(buildEventInput(ctx.clock, { code: "RACE-1", name: "First" })),
        submit(buildEventInput(ctx.clock, { code: "RACE-1", name: "Second" })),
      ]);

      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
    });

    it.each(invalidFields)("rejects %s with 400 VALIDATION_ERROR", async (_label, fault) => {
      const res = await submit({ ...buildEventInput(ctx.clock), ...fault });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(VALIDATION_ERROR);
    });

    it("creates nothing when validation fails", async () => {
      const res = await submit({ ...buildEventInput(ctx.clock), name: "" });

      expect(res.status).toBe(400);
      expect(await ctx.listEvents()).toEqual([]);
    });
  });

  describe("PUT /api/events/:id", () => {
    let event: CreatedEvent;
    let other: CreatedEvent;

    beforeEach(async () => {
      event = await ctx.createEvent(admin, { code: "UPD-1", name: "Original", seatsAvailable: 40 });
      other = await ctx.createEvent(admin, { code: "UPD-2", name: "Other" });
    });

    const change = (overrides: Record<string, unknown> = {}) => ({
      code: event.code,
      name: "Renamed",
      venue: "New Venue",
      category: "theatre",
      startsAt: new Date(ctx.clock.now().getTime() + 14 * DAY_MS).toISOString(),
      ticketPrice: 49.5,
      ...overrides,
    });

    const submit = (id: string, body: object) =>
      ctx.api.put(`${EVENTS}/${id}`).set(bearer(admin)).send(body);

    async function expectBothEventsUnchanged(): Promise<void> {
      const listed = await ctx.listEvents();
      expect(listed).toHaveLength(2);
      expect(listed).toEqual(expect.arrayContaining([event, other]));
    }

    it("updates the editable fields and keeps the seat count", async () => {
      const body = change({ code: "UPD-1-NEW" });

      const res = await submit(event.id, body);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id: event.id, ...body, seatsAvailable: 40 });
    });

    it("persists the update", async () => {
      const res = await submit(event.id, change());

      expect(res.status).toBe(200);
      expect(await ctx.listEvents()).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: event.id, name: "Renamed" })]),
      );
    });

    it("lets an event keep its own code", async () => {
      const res = await submit(event.id, change({ code: event.code }));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe("UPD-1");
    });

    it("rejects another event's code with 409 DUPLICATE_EVENT_CODE naming the code", async () => {
      const res = await submit(event.id, change({ code: other.code }));

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: { code: "DUPLICATE_EVENT_CODE", message: expect.stringContaining("UPD-2") },
      });
      await expectBothEventsUnchanged();
    });

    it("ignores seatsAvailable: seats change only through add-seats and bookings", async () => {
      const res = await submit(event.id, change({ seatsAvailable: 5 }));

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(40);
    });

    it("answers an unknown id with 404 EVENT_NOT_FOUND", async () => {
      const res = await submit(UNKNOWN_EVENT_ID, change());

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it("answers a malformed id with 404 EVENT_NOT_FOUND", async () => {
      const res = await submit(MALFORMED_EVENT_ID, change());

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it.each<[string, Record<string, unknown>]>([
      ["an empty name", { name: "" }],
      ["a negative price", { ticketPrice: -1 }],
      ["an unknown category", { category: "opera" }],
      ["an invalid date", { startsAt: "not-a-date" }],
    ])("rejects %s with 400 VALIDATION_ERROR and changes nothing", async (_label, fault) => {
      const res = await submit(event.id, change(fault));

      expect(res.status).toBe(400);
      expect(res.body).toEqual(VALIDATION_ERROR);
      await expectBothEventsUnchanged();
    });
  });

  describe("DELETE /api/events/:id", () => {
    let event: CreatedEvent;
    let other: CreatedEvent;

    beforeEach(async () => {
      event = await ctx.createEvent(admin, { code: "DEL-1" });
      other = await ctx.createEvent(admin, { code: "DEL-2" });
    });

    const remove = (id: string) => ctx.api.delete(`${EVENTS}/${id}`).set(bearer(admin));

    it("returns 204 with an empty body", async () => {
      const res = await remove(event.id);

      expect(res.status).toBe(204);
      expect(res.text).toBe("");
    });

    it("removes only that event from the public listing", async () => {
      const res = await remove(event.id);

      expect(res.status).toBe(204);
      expect(await ctx.listEvents()).toEqual([other]);
    });

    it("answers an unknown id with 404 EVENT_NOT_FOUND", async () => {
      const res = await remove(UNKNOWN_EVENT_ID);

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it("answers a malformed id with 404 EVENT_NOT_FOUND", async () => {
      const res = await remove(MALFORMED_EVENT_ID);

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it("answers 404 EVENT_NOT_FOUND when the event was already deleted", async () => {
      expect((await remove(event.id)).status).toBe(204);

      const res = await remove(event.id);

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it("frees the code of a deleted event for reuse", async () => {
      expect((await remove(event.id)).status).toBe(204);

      const res = await ctx.api
        .post(EVENTS)
        .set(bearer(admin))
        .send(buildEventInput(ctx.clock, { code: "DEL-1" }));

      expect(res.status).toBe(201);
    });
  });

  describe("POST /api/events/:id/add-seats", () => {
    let event: CreatedEvent;

    beforeEach(async () => {
      event = await ctx.createEvent(admin, { seatsAvailable: 10 });
    });

    const addSeats = (id: string, body: object) =>
      ctx.api.post(`${EVENTS}/${id}/add-seats`).set(bearer(admin)).send(body);

    const invalidSeatCounts: Array<[string, object]> = [
      ["zero seats", { seats: 0 }],
      ["negative seats", { seats: -5 }],
      ["fractional seats", { seats: 1.5 }],
      ["seats sent as a string", { seats: "5" }],
      ["null seats", { seats: null }],
      ["a missing seats field", {}],
      ["a boolean", { seats: true }],
    ];

    it("adds seats and returns the updated event", async () => {
      const res = await addSeats(event.id, { seats: 15 });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ...event, seatsAvailable: 25 });
    });

    it("persists the new seat count", async () => {
      const res = await addSeats(event.id, { seats: 15 });

      expect(res.status).toBe(200);
      expect(await ctx.listEvents()).toEqual([{ ...event, seatsAvailable: 25 }]);
    });

    it("accumulates successive additions", async () => {
      expect((await addSeats(event.id, { seats: 5 })).status).toBe(200);

      const res = await addSeats(event.id, { seats: 7 });

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(22);
    });

    it("loses no seats when additions arrive simultaneously", async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => addSeats(event.id, { seats: 10 })),
      );

      expect(responses.map((res) => res.status)).toEqual([200, 200, 200, 200, 200]);
      expect((await ctx.listEvents())[0]?.seatsAvailable).toBe(60);
    });

    it.each(invalidSeatCounts)("rejects %s with 400 VALIDATION_ERROR", async (_label, body) => {
      const res = await addSeats(event.id, body);

      expect(res.status).toBe(400);
      expect(res.body).toEqual(VALIDATION_ERROR);
      expect(await ctx.listEvents()).toEqual([event]);
    });

    it("answers an unknown id with 404 EVENT_NOT_FOUND", async () => {
      const res = await addSeats(UNKNOWN_EVENT_ID, { seats: 5 });

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });

    it("answers a malformed id with 404 EVENT_NOT_FOUND", async () => {
      const res = await addSeats(MALFORMED_EVENT_ID, { seats: 5 });

      expect(res.status).toBe(404);
      expect(res.body).toEqual(EVENT_NOT_FOUND);
    });
  });
});