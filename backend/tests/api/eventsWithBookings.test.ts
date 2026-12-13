import { expectApiError } from "../helpers/expectApiError";
import { bearer, Session, startTestContext, TestContext } from "../helpers/testContext";

describe("deleting events that have bookings", () => {
  let ctx: TestContext;
  let admin: Session;
  let user: Session;
  let other: Session;

  const remove = (eventId: string) => ctx.api.delete(`/api/events/${eventId}`).set(bearer(admin));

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
    other = await ctx.signUp();
  });

  it("is blocked with 409 EVENT_HAS_BOOKINGS while a confirmed booking exists", async () => {
    const event = await ctx.createEvent(admin, { seatsAvailable: 100 });
    const booking = await ctx.book(user, event, 2);

    const res = await remove(event.id);

    expectApiError(res, 409, "EVENT_HAS_BOOKINGS");
    expect(await ctx.listEvents()).toEqual([{ ...event, seatsAvailable: 98 }]);
    expect(await ctx.myBookings(user)).toEqual([
      expect.objectContaining({ id: booking.id, status: "confirmed" }),
    ]);
  });

  it("stays blocked while any one of several bookings is still confirmed", async () => {
    const event = await ctx.createEvent(admin);
    const first = await ctx.book(user, event, 1);
    await ctx.book(other, event, 1);
    expect((await ctx.requestCancel(bearer(user), first.id)).status).toBe(200);

    expectApiError(await remove(event.id), 409, "EVENT_HAS_BOOKINGS");
  });

  it("is allowed once every booking has been cancelled", async () => {
    const event = await ctx.createEvent(admin);
    const booking = await ctx.book(user, event, 2);
    expect((await ctx.requestCancel(bearer(user), booking.id)).status).toBe(200);

    const res = await remove(event.id);

    expect(res.status).toBe(204);
    expect(await ctx.listEvents()).toEqual([]);
  });

  it("is not affected by bookings on a different event", async () => {
    const booked = await ctx.createEvent(admin);
    const untouched = await ctx.createEvent(admin);
    await ctx.book(user, booked, 1);

    const res = await remove(untouched.id);

    expect(res.status).toBe(204);
    expect(await ctx.listEvents()).toEqual([expect.objectContaining({ id: booked.id })]);
  });
});