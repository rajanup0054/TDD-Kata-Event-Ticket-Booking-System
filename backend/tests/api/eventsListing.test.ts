import { CreatedEvent } from "../helpers/eventInput";
import { Session, startTestContext, TestContext } from "../helpers/testContext";

const EVENTS = "/api/events";
const SEARCH = "/api/events/search";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const ROCK = "Rock Night";
const JAZZ = "Jazz Evening";
const TECH = "Tech Summit";
const DERBY = "City Derby (Live)";
const PLAY = "Hamlet";

const VALIDATION_ERROR = { error: { code: "VALIDATION_ERROR", message: expect.any(String) } };

const invalidFilters: Array<[string, string]> = [
  ["an unknown category", "category=opera"],
  ["a category in the wrong case", "category=Concert"],
  ["a non-numeric minimum price", "minPrice=abc"],
  ["a non-numeric maximum price", "maxPrice=abc"],
  ["a negative minimum price", "minPrice=-1"],
  ["a negative maximum price", "maxPrice=-5"],
  ["an invalid from date", "from=not-a-date"],
  ["an invalid to date", "to=not-a-date"],
  ["a minimum price above the maximum", "minPrice=50&maxPrice=10"],
  ["a from date after the to date", "from=2031-01-02T00:00:00.000Z&to=2031-01-01T00:00:00.000Z"],
  ["a repeated filter", "name=a&name=b"],
];

interface ListResponse {
  status: number;
  body: CreatedEvent[];
}

const names = (res: ListResponse): string[] => res.body.map((event) => event.name);

function expectNames(res: ListResponse, expected: string[]): void {
  expect(res.status).toBe(200);
  expect(names(res)).toEqual(expected);
}

describe("events listing and search (public)", () => {
  let ctx: TestContext;
  let admin: Session;

  const at = (offsetMs: number): string =>
    new Date(ctx.clock.now().getTime() + offsetMs).toISOString();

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

  describe("GET /api/events", () => {
    it("lists nothing for an anonymous visitor when there are no events", async () => {
      const res = await ctx.api.get(EVENTS);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it("lists an event with its full public shape", async () => {
      const event = await ctx.createEvent(admin);

      const res = await ctx.api.get(EVENTS);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([event]);
    });

    it("lists events soonest first", async () => {
      await ctx.createEvent(admin, { name: "Third", startsAt: at(5 * DAY_MS) });
      await ctx.createEvent(admin, { name: "First", startsAt: at(1 * DAY_MS) });
      await ctx.createEvent(admin, { name: "Second", startsAt: at(3 * DAY_MS) });

      expectNames(await ctx.api.get(EVENTS), ["First", "Second", "Third"]);
    });

    it("lists only upcoming events, treating an event starting right now as started", async () => {
      await ctx.createEvent(admin, { name: "Started", startsAt: at(HOUR_MS) });
      await ctx.createEvent(admin, { name: "Starting now", startsAt: at(2 * HOUR_MS) });
      await ctx.createEvent(admin, { name: "Just upcoming", startsAt: at(2 * HOUR_MS + 1) });
      ctx.clock.advanceBy(2 * HOUR_MS);

      expectNames(await ctx.api.get(EVENTS), ["Just upcoming"]);
    });
  });

  describe("GET /api/events/search", () => {
    let start: Record<"rock" | "jazz" | "tech" | "derby" | "play", string>;

    const search = (query: string | Record<string, string>) => ctx.api.get(SEARCH).query(query);

    beforeEach(async () => {
      start = {
        rock: at(2 * DAY_MS),
        jazz: at(4 * DAY_MS),
        tech: at(6 * DAY_MS),
        derby: at(8 * DAY_MS),
        play: at(10 * DAY_MS),
      };
      await ctx.createEvent(admin, {
        name: ROCK, venue: "Grand Arena", category: "concert", ticketPrice: 30, startsAt: start.rock,
      });
      await ctx.createEvent(admin, {
        name: JAZZ, venue: "Blue Note Club", category: "concert", ticketPrice: 20, startsAt: start.jazz,
      });
      await ctx.createEvent(admin, {
        name: TECH, venue: "Convention Centre", category: "conference", ticketPrice: 100, startsAt: start.tech,
      });
      await ctx.createEvent(admin, {
        name: DERBY, venue: "Grand Stadium", category: "sports", ticketPrice: 10, startsAt: start.derby,
      });
      await ctx.createEvent(admin, {
        name: PLAY, venue: "Old Theatre", category: "theatre", ticketPrice: 50, startsAt: start.play,
      });
    });

    it("returns every upcoming event, soonest first, when no filter is given", async () => {
      expectNames(await search({}), [ROCK, JAZZ, TECH, DERBY, PLAY]);
    });

    describe("by name", () => {
      // "ven" also occurs in the venue "Convention Centre", which a name
      // search must not match.
      it.each<[string, string, string[]]>([
        ["a differently cased name", "NIGHT", [ROCK]],
        ["a partial name", "ven", [JAZZ]],
      ])("matches %s", async (_label, name, expected) => {
        expectNames(await search({ name }), expected);
      });

      it("trims whitespace around the filter", async () => {
        expectNames(await search({ name: "  rock  " }), [ROCK]);
      });
    });

    it("filters by venue, case-insensitively and partially", async () => {
      expectNames(await search({ venue: "GRAND" }), [ROCK, DERBY]);
    });

    it("filters by category", async () => {
      expectNames(await search({ category: "concert" }), [ROCK, JAZZ]);
    });

    describe("by date range (inclusive)", () => {
      it("includes events starting exactly at from", async () => {
        expectNames(await search({ from: start.tech }), [TECH, DERBY, PLAY]);
      });

      it("includes events starting exactly at to", async () => {
        expectNames(await search({ to: start.jazz }), [ROCK, JAZZ]);
      });

      it("includes both boundaries of a closed range", async () => {
        expectNames(await search({ from: start.tech, to: start.derby }), [TECH, DERBY]);
      });

      it("returns nothing for a range with no events", async () => {
        expectNames(await search({ from: at(20 * DAY_MS) }), []);
      });
    });

    describe("by price range (inclusive)", () => {
      it("includes events priced exactly at the minimum", async () => {
        expectNames(await search({ minPrice: "50" }), [TECH, PLAY]);
      });

      it("includes events priced exactly at the maximum", async () => {
        expectNames(await search({ maxPrice: "20" }), [JAZZ, DERBY]);
      });

      it("includes both boundaries of a closed range", async () => {
        expectNames(await search({ minPrice: "20", maxPrice: "50" }), [ROCK, JAZZ, PLAY]);
      });

      it("matches a single price when minimum equals maximum", async () => {
        expectNames(await search({ minPrice: "30", maxPrice: "30" }), [ROCK]);
      });
    });

    describe("combined filters", () => {
      it("requires every filter to match", async () => {
        expectNames(
          await search({ venue: "grand", category: "concert", minPrice: "25" }),
          [ROCK],
        );
      });

      it("combines category, date and price", async () => {
        expectNames(
          await search({ category: "concert", from: start.jazz, maxPrice: "25" }),
          [JAZZ],
        );
      });
    });

    it("returns only upcoming events", async () => {
      ctx.clock.advanceBy(3 * DAY_MS);

      expectNames(await search({}), [JAZZ, TECH, DERBY, PLAY]);
    });

    it("returns an empty list, not an error, when nothing matches", async () => {
      expectNames(await search({ name: "zzz" }), []);
    });

    describe("blank filters", () => {
      it("ignores filters that are present but empty", async () => {
        const blank = { name: "", venue: "", category: "", from: "", to: "", minPrice: "", maxPrice: "" };

        expectNames(await search(blank), [ROCK, JAZZ, TECH, DERBY, PLAY]);
      });

      it("ignores text filters that are only whitespace", async () => {
        expectNames(await search({ name: "   ", venue: "   " }), [ROCK, JAZZ, TECH, DERBY, PLAY]);
      });
    });

    it.each(invalidFilters)("rejects %s with 400 VALIDATION_ERROR", async (_label, query) => {
      const res = await search(query);

      expect(res.status).toBe(400);
      expect(res.body).toEqual(VALIDATION_ERROR);
    });

    describe("regex characters", () => {
      it("treats parentheses literally", async () => {
        // Unescaped, "(Live)" would also match this decoy.
        await ctx.createEvent(admin, { name: "City Derby Live", startsAt: start.play });

        expectNames(await search({ name: "(Live)" }), [DERBY]);
      });

      it.each(["name", "venue"])("treats the wildcard '.*' literally in %s", async (field) => {
        expectNames(await search({ [field]: ".*" }), []);
      });

      it.each(["name", "venue"])("survives an unbalanced bracket in %s", async (field) => {
        expectNames(await search({ [field]: "[" }), []);
      });
    });
  });
});