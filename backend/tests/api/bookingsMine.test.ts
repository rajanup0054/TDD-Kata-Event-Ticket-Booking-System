import { CreatedEvent } from "../helpers/eventInput";
import { expectApiError } from "../helpers/expectApiError";
import { bearer, Session, startTestContext, TestContext } from "../helpers/testContext";

const MINUTE_MS = 60_000;

describe("GET /api/bookings/me", () => {
  let ctx: TestContext;
  let admin: Session;
  let user: Session;
  let other: Session;
  let event: CreatedEvent;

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
    event = await ctx.createEvent(admin, {
      name: "Summer Gig",
      venue: "Main Hall",
      category: "concert",
      ticketPrice: 19.99,
      seatsAvailable: 50,
    });
  });

  it("requires a token", async () => {
    expectApiError(await ctx.requestMyBookings({}), 401, "UNAUTHORIZED");
  });

  it("returns an empty list for a user without bookings", async () => {
    const res = await ctx.requestMyBookings(bearer(user));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns only the caller's bookings", async () => {
    const mine = await ctx.book(user, event, 1);
    const theirs = await ctx.book(other, event, 2);

    expect((await ctx.myBookings(user)).map((booking) => booking.id)).toEqual([mine.id]);
    expect((await ctx.myBookings(other)).map((booking) => booking.id)).toEqual([theirs.id]);
  });

  it("returns each booking with its event details and a cancellable flag", async () => {
    const booking = await ctx.book(user, event, 3);

    expect(await ctx.myBookings(user)).toEqual([
      {
        id: booking.id,
        tickets: 3,
        totalPrice: 59.97,
        bookedAt: booking.bookedAt,
        status: "confirmed",
        cancellable: true,
        event: expect.objectContaining({
          id: event.id,
          code: event.code,
          name: "Summer Gig",
          venue: "Main Hall",
          category: "concert",
          startsAt: event.startsAt,
          ticketPrice: 19.99,
        }),
      },
    ]);
  });

  it("lists the newest booking first", async () => {
    const laterEvent = await ctx.createEvent(admin);
    const first = await ctx.book(user, event, 1);
    ctx.clock.advanceBy(MINUTE_MS);
    const second = await ctx.book(user, laterEvent, 1);

    expect((await ctx.myBookings(user)).map((booking) => booking.id)).toEqual([second.id, first.id]);
  });

  it("keeps the price paid after the event price changes, while new bookings pay the new price", async () => {
    await ctx.book(user, event, 3);

    const update = await ctx.api
      .put(`/api/events/${event.id}`)
      .set(bearer(admin))
      .send({
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt,
        ticketPrice: 99,
      });
    expect(update.status).toBe(200);

    const [mine] = await ctx.myBookings(user);
    expect(mine?.totalPrice).toBe(59.97);
    expect((await ctx.book(other, event, 1)).totalPrice).toBe(99);
  });

  it.each<[string, number, boolean]>([
    ["one millisecond before the event starts", -1, true],
    ["exactly when the event starts", 0, false],
    ["after the event started", 60 * MINUTE_MS, false],
  ])("reports cancellable correctly %s", async (_label, offsetMs, expected) => {
    await ctx.book(user, event, 1);
    ctx.clock.setTo(new Date(Date.parse(event.startsAt) + offsetMs));

    const [mine] = await ctx.myBookings(user);

    expect(mine).toMatchObject({ status: "confirmed", cancellable: expected });
  });

  it("keeps a cancelled booking in the history as not cancellable", async () => {
    const booking = await ctx.book(user, event, 2);
    expect((await ctx.requestCancel(bearer(user), booking.id)).status).toBe(200);

    expect(await ctx.myBookings(user)).toEqual([
      expect.objectContaining({ id: booking.id, status: "cancelled", cancellable: false }),
    ]);
  });
});