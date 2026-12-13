import mongoose from "mongoose";
import { CreatedEvent } from "../helpers/eventInput";
import { expectApiError } from "../helpers/expectApiError";
import {
  BookingResponse,
  bearer,
  Session,
  startTestContext,
  TestContext,
} from "../helpers/testContext";

const SEATS = 10;
const BOOKED = 4;
const UNKNOWN_BOOKING_ID = new mongoose.Types.ObjectId().toString();
const MALFORMED_BOOKING_ID = "not-an-object-id";

describe("POST /api/bookings/:id/cancel", () => {
  let ctx: TestContext;
  let admin: Session;
  let owner: Session;
  let stranger: Session;
  let event: CreatedEvent;
  let booking: BookingResponse;

  const cancelAs = (session: Session, id: string = booking.id) =>
    ctx.requestCancel(bearer(session), id);

  beforeAll(async () => {
    ctx = await startTestContext();
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  beforeEach(async () => {
    await ctx.reset();
    admin = await ctx.signUpAdmin();
    owner = await ctx.signUp();
    stranger = await ctx.signUp();
    event = await ctx.createEvent(admin, { seatsAvailable: SEATS });
    booking = await ctx.book(owner, event, BOOKED);
  });

  it("requires a token", async () => {
    expectApiError(await ctx.requestCancel({}, booking.id), 401, "UNAUTHORIZED");
  });

  it("lets the owner cancel and returns the cancelled booking", async () => {
    const res = await cancelAs(owner);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...booking, status: "cancelled" });
  });

  it("returns the booked seats to the event", async () => {
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS - BOOKED);

    expect((await cancelAs(owner)).status).toBe(200);

    expect(await ctx.seatsLeft(event.id)).toBe(SEATS);
  });

  it("returns only the seats of the booking that was cancelled", async () => {
    const second = await ctx.book(stranger, event, 3);
    expect(await ctx.seatsLeft(event.id)).toBe(3);

    expect((await cancelAs(owner)).status).toBe(200);

    expect(await ctx.seatsLeft(event.id)).toBe(7);
    expect(await ctx.myBookings(stranger)).toEqual([
      expect.objectContaining({ id: second.id, status: "confirmed" }),
    ]);
  });

  it("makes a sold-out event bookable again", async () => {
    const small = await ctx.createEvent(admin, { seatsAvailable: 3 });
    const full = await ctx.book(owner, small, 3);
    const soldOut = await ctx.requestBooking(bearer(stranger), small.id, { tickets: 1 });
    expect(soldOut.status).toBe(409);

    expect((await ctx.requestCancel(bearer(owner), full.id)).status).toBe(200);

    expect((await ctx.book(stranger, small, 3)).status).toBe("confirmed");
  });

  it.each<[string, () => Session]>([
    ["another user", () => stranger],
    ["an admin who is not the owner", () => admin],
  ])("rejects %s with 403 NOT_BOOKING_OWNER and changes nothing", async (_label, who) => {
    const res = await cancelAs(who());

    expectApiError(res, 403, "NOT_BOOKING_OWNER");
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS - BOOKED);
    expect(await ctx.myBookings(owner)).toEqual([
      expect.objectContaining({ id: booking.id, status: "confirmed" }),
    ]);
  });

  it("rejects cancelling twice with 409 and returns the seats only once", async () => {
    expect((await cancelAs(owner)).status).toBe(200);

    const res = await cancelAs(owner);

    expectApiError(res, 409, "BOOKING_ALREADY_CANCELLED");
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS);
  });

  it("returns the seats only once when two cancellations arrive simultaneously", async () => {
    const responses = await Promise.all([cancelAs(owner), cancelAs(owner)]);

    expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS);
  });

  it.each<[string, number]>([
    ["exactly when the event starts", 0],
    ["after the event started", 60_000],
  ])("rejects cancelling %s with 409 CANCELLATION_WINDOW_CLOSED", async (_label, offsetMs) => {
    ctx.clock.setTo(new Date(Date.parse(event.startsAt) + offsetMs));

    const res = await cancelAs(owner);

    expectApiError(res, 409, "CANCELLATION_WINDOW_CLOSED");
    expect(await ctx.seatsLeft(event.id)).toBe(SEATS - BOOKED);
  });

  it("answers an unknown booking with 404 BOOKING_NOT_FOUND", async () => {
    expectApiError(await cancelAs(owner, UNKNOWN_BOOKING_ID), 404, "BOOKING_NOT_FOUND");
  });

  it("answers a malformed booking id with 404 BOOKING_NOT_FOUND", async () => {
    expectApiError(await cancelAs(owner, MALFORMED_BOOKING_ID), 404, "BOOKING_NOT_FOUND");
  });
});