import mongoose from "mongoose";
import { CreatedEvent } from "../helpers/eventInput";
import { expectApiError } from "../helpers/expectApiError";
import { bearer, Session, startTestContext, TestContext } from "../helpers/testContext";

const SEATS = 10;
const UNKNOWN_EVENT_ID = new mongoose.Types.ObjectId().toString();
const MALFORMED_EVENT_ID = "not-an-object-id";

const invalidTicketCounts: Array<[string, object | undefined]> = [
  ["zero tickets", { tickets: 0 }],
  ["negative tickets", { tickets: -1 }],
  ["fractional tickets", { tickets: 1.5 }],
  ["tickets sent as a string", { tickets: "2" }],
  ["a non-numeric string", { tickets: "abc" }],
  ["null tickets", { tickets: null }],
  ["a boolean", { tickets: true }],
  ["a missing tickets field", {}],
  ["no request body", undefined],
];

const badCredentials: Array<[string, Record<string, string>]> = [
  ["no Authorization header", {}],
  ["a malformed token", { Authorization: "Bearer not-a-jwt" }],
];

describe("POST /api/events/:id/book", () => {
  let ctx: TestContext;
  let admin: Session;
  let user: Session;
  let event: CreatedEvent;

  const attempt = (body: object | undefined, buyer: Session = user, eventId: string = event.id) =>
    ctx.requestBooking(bearer(buyer), eventId, body);

  async function expectNothingSold(): Promise<void> {
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS);
    expect(await ctx.myBookings(user)).toEqual([]);
  }

  beforeAll(async () => {
    ctx = await startTestContext();
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  beforeEach(async () => {
    await ctx.reset();
    admin = await ctx.signUpAdmin();
    user = await ctx.signUp();
    event = await ctx.createEvent(admin, { ticketPrice: 19.99, seatsAvailable: SEATS });
  });

  describe("a valid booking", () => {
    it("returns 201 with a confirmed booking priced at the current ticket price", async () => {
      const res = await attempt({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        userId: user.user.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 59.97,
        bookedAt: ctx.clock.now().toISOString(),
        status: "confirmed",
      });
    });

    it("reduces the seats left by the number of tickets", async () => {
      const res = await attempt({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(await ctx.seatsLeft(event.id)).toBe(7);
      expect((await ctx.listEvents())[0]?.seatsAvailable).toBe(7);
    });

    it("keeps reducing the seats across successive bookings", async () => {
      expect((await attempt({ tickets: 2 })).status).toBe(201);
      expect((await attempt({ tickets: 3 })).status).toBe(201);

      expect(await ctx.seatsLeft(event.id)).toBe(5);
    });

    it("lets different users book the same event", async () => {
      const other = await ctx.signUp();

      expect((await attempt({ tickets: 2 })).status).toBe(201);
      expect((await attempt({ tickets: 2 }, other)).status).toBe(201);

      expect(await ctx.seatsLeft(event.id)).toBe(6);
    });

    it("allows booking exactly the remaining seats, which sells the event out", async () => {
      expect((await attempt({ tickets: 4 })).status).toBe(201);

      const res = await attempt({ tickets: 6 });

      expect(res.status).toBe(201);
      expect(await ctx.seatsLeft(event.id)).toBe(0);
      // A sold-out event stays listed so the UI can show it as sold out.
      expect(await ctx.listEvents()).toEqual([expect.objectContaining({ id: event.id, seatsAvailable: 0 })]);
    });

    it("rejects any further booking once the event is sold out", async () => {
      expect((await attempt({ tickets: SEATS })).status).toBe(201);

      const res = await attempt({ tickets: 1 });

      expectApiError(res, 409, "INSUFFICIENT_SEATS");
      expect(await ctx.seatsLeft(event.id)).toBe(0);
    });
  });

  describe("authentication", () => {
    it.each(badCredentials)("rejects %s with 401 UNAUTHORIZED and books nothing", async (_label, headers) => {
      // Control: a valid token books, so the 401 below is about the credentials.
      expect((await attempt({ tickets: 1 })).status).toBe(201);

      const res = await ctx.requestBooking(headers, event.id, { tickets: 1 });

      expectApiError(res, 401, "UNAUTHORIZED");
      expect(await ctx.seatsLeft(event.id)).toBe(SEATS - 1);
    });
  });

  describe("ticket count validation", () => {
    it.each(invalidTicketCounts)("rejects %s with 400 INVALID_TICKET_COUNT", async (_label, body) => {
      const res = await attempt(body);

      expectApiError(res, 400, "INVALID_TICKET_COUNT");
      await expectNothingSold();
    });

    it("rejects more tickets than seats with 409 INSUFFICIENT_SEATS", async () => {
      const res = await attempt({ tickets: SEATS + 1 });

      expectApiError(res, 409, "INSUFFICIENT_SEATS");
      await expectNothingSold();
    });

    it("rejects more tickets than the seats that remain", async () => {
      expect((await attempt({ tickets: 8 })).status).toBe(201);

      const res = await attempt({ tickets: 3 });

      expectApiError(res, 409, "INSUFFICIENT_SEATS");
      expect(await ctx.seatsLeft(event.id)).toBe(2);
    });
  });

  describe("events that cannot be booked", () => {
    it.each<[string, number]>([
      ["exactly when it starts", 0],
      ["after it started", 60_000],
    ])("rejects booking an event %s with 409 EVENT_ALREADY_STARTED", async (_label, offsetMs) => {
      ctx.clock.setTo(new Date(Date.parse(event.startsAt) + offsetMs));

      const res = await attempt({ tickets: 1 });

      expectApiError(res, 409, "EVENT_ALREADY_STARTED");
      await expectNothingSold();
    });

    it("answers an unknown event with 404 EVENT_NOT_FOUND", async () => {
      expectApiError(await attempt({ tickets: 1 }, user, UNKNOWN_EVENT_ID), 404, "EVENT_NOT_FOUND");
    });

    it("answers a malformed event id with 404 EVENT_NOT_FOUND", async () => {
      expectApiError(await attempt({ tickets: 1 }, user, MALFORMED_EVENT_ID), 404, "EVENT_NOT_FOUND");
    });
  });

  describe("concurrency", () => {
    it("sells exactly the available seats when 10 single-ticket bookings race for 5 seats", async () => {
      const scarce = await ctx.createEvent(admin, { seatsAvailable: 5 });
      const buyers = await Promise.all(Array.from({ length: 10 }, () => ctx.signUp()));

      const responses = await Promise.all(
        buyers.map((buyer) => ctx.requestBooking(bearer(buyer), scarce.id, { tickets: 1 })),
      );

      const statuses = responses.map((res) => res.status).sort();
      expect(statuses).toEqual([...Array(5).fill(201), ...Array(5).fill(409)]);
      responses
        .filter((res) => res.status === 409)
        .forEach((res) => expectApiError(res, 409, "INSUFFICIENT_SEATS"));
      expect(await ctx.seatsLeft(scarce.id)).toBe(0);
      const stored = (await Promise.all(buyers.map((buyer) => ctx.myBookings(buyer)))).flat();
      expect(stored).toHaveLength(5);
    });

    it("never oversells when multi-ticket bookings race: 3 bookings of 2 for 5 seats", async () => {
      const scarce = await ctx.createEvent(admin, { seatsAvailable: 5 });
      const buyers = await Promise.all(Array.from({ length: 3 }, () => ctx.signUp()));

      const responses = await Promise.all(
        buyers.map((buyer) => ctx.requestBooking(bearer(buyer), scarce.id, { tickets: 2 })),
      );

      expect(responses.map((res) => res.status).sort()).toEqual([201, 201, 409]);
      expect(await ctx.seatsLeft(scarce.id)).toBe(1);
    });
  });
});