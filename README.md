# Event Ticket Booking System

A full-stack web app for browsing events and booking tickets. Admins manage events and seats; users book and cancel their own tickets. Built test-first, with a REST API on a real MongoDB database and a responsive React single-page app.

| | |

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Architecture](#architecture)
4. [API](#api)
5. [Business rules and where they are enforced](#business-rules-and-where-they-are-enforced)
6. [Running locally](#running-locally)
7. [Testing and the TDD workflow](#testing-and-the-tdd-workflow)
8. [Deploying for free](#deploying-for-free)
9. [Design decisions and trade-offs](#design-decisions-and-trade-offs)
10. [My AI usage](#my-ai-usage)

## Features

**Everyone (signed in)**
- Register, sign in, log out. Sessions survive a page reload, and an expired token signs you out.
- Browse upcoming events, soonest first, with price, venue, date, category and seats left.
- Search by name, venue, category, date range and price range, alone or combined.
- Book tickets with a quantity chooser and a live total. The Book button is disabled and relabelled **Sold out** or **Started** when it cannot be used.
- **My bookings** shows what you booked, the price you paid and the status, and lets you cancel while the event has not started.

**Admins**
- Add, edit and delete events.
- Add seats to an event.
- Deleting an event with confirmed bookings is refused, with the reason shown.

**Quality**
- Responsive layout (one, two or three columns), accessible dialogs (focus trap, Escape, labelled controls), loading skeletons, empty and error states with retry.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Node 20, Express 5, TypeScript, MongoDB with Mongoose, Zod, JWT (`jsonwebtoken`), bcrypt (`bcryptjs`), helmet, cors |
| Backend tests | Jest, Supertest, `mongodb-memory-server` (tests only) or any MongoDB via `TEST_MONGO_URI` |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS 3, React Router 6 |
| Frontend tests | Vitest, Testing Library, user-event, jsdom |
| Delivery | GitHub Actions, Docker (multi-stage image and Compose), MongoDB Atlas, Render, Vercel |

The application itself always talks to a real MongoDB. The in-memory server is a test-only choice.

## Architecture

### Folder structure

```
.
├── backend/
│   ├── src/
│   │   ├── domain/            # pure business rules and errors, no I/O, no frameworks
│   │   ├── application/       # services (use cases) and ports (interfaces)
│   │   │   └── ports/
│   │   ├── infrastructure/    # adapters: Mongoose, bcrypt, JWT, system clock
│   │   │   ├── mongo/
│   │   │   ├── security/
│   │   │   └── clock/
│   │   ├── http/              # routers, Zod schemas, auth middleware, error mapping
│   │   ├── seed/              # idempotent sample data
│   │   ├── compositionRoot.ts # the only place adapters are wired to services
│   │   ├── bootstrap.ts       # connect to MongoDB, build the container
│   │   ├── app.ts             # createApp(container, options)
│   │   ├── config.ts          # loadConfig(env), fails fast
│   │   └── server.ts          # entry point
│   ├── tests/                 # domain, application, api (real DB), seed, config
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/               # API client, error handling, context
│   │   ├── auth/              # session store, provider, guards, sign in / register
│   │   ├── events/            # events page, cards, dialogs, admin forms
│   │   ├── bookings/          # My bookings page
│   │   ├── components/        # Modal, ConfirmDialog, fields, feedback, layout
│   │   ├── hooks/             # useAsyncData, useSubmission
│   │   ├── lib/               # pure helpers: prices, dates, filters, availability
│   │   └── test/              # fake API, factories, renderApp
│   ├── vercel.json
│   └── .env.example
├── .github/workflows/ci.yml
├── docker-compose.yml
├── render.yaml
└── README.md
```

### Backend layers

Dependencies point inwards: `http` and `infrastructure` depend on `application`, which depends on `domain`. Nothing in `domain` or `application` imports Express or Mongoose.

```
HTTP request
   │
   ▼
http (router, Zod, auth middleware)  ──►  application (services)  ──►  domain (pure rules)
                                                  │
                                                  ▼
                                          ports (interfaces)
                                                  ▲
                                                  │ implemented by
                                        infrastructure (Mongoose, bcrypt, JWT, clock)
```

### How each SOLID principle shows up

| Principle | Where |
|---|---|
| **Single responsibility** | Each business rule is its own small pure function (`validateTicketCount`, `assertEventNotStarted`, `calculateTotalPrice`, `assertCancellable`). Routers only translate HTTP, services only orchestrate, repositories only persist. One module, `errorHandler.ts`, maps errors to HTTP. |
| **Open/closed** | Adding a rule or an error means adding a function or a class and one line in the status table of `errorHandler.ts`, not editing the existing rules. Event search criteria are built from optional filters, so a new filter is an additive clause. |
| **Liskov substitution** | Any `UserRepository`, `EventRepository`, `BookingRepository` or `Clock` can replace another. The in-memory fakes and the Mongo adapters are interchangeable behind the same contract, and the service unit tests run unchanged against fakes. |
| **Interface segregation** | Ports are small and separate: `TokenService` issues tokens, `TokenVerifier` only verifies them, so the middleware never sees `issue`. `Clock` has one method. |
| **Dependency inversion** | Services take ports in their constructors (`BookingService(bookings, events, clock)`). `compositionRoot.ts` is the single place that chooses concrete classes. On the frontend, components get the API through `ApiProvider`, so tests pass a fake. |

## API

All bodies are JSON. Errors always look like `{ "error": { "code": "...", "message": "..." } }`. Authenticated routes need `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose | Main errors |
|---|---|---|---|---|
| GET | `/api/health` | public | Liveness check | |
| POST | `/api/auth/register` | public | Create a user account. Returns `{ token, user }` (201) | 400 `VALIDATION_ERROR`, 409 `EMAIL_ALREADY_REGISTERED` |
| POST | `/api/auth/login` | public | Sign in. Returns `{ token, user }` | 400 `VALIDATION_ERROR`, 401 `INVALID_CREDENTIALS` |
| GET | `/api/events` | public | Upcoming events, soonest first | |
| GET | `/api/events/search` | public | Same, filtered by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` | 400 `VALIDATION_ERROR` |
| POST | `/api/events` | admin | Create an event (201) | 400, 401, 403, 409 `DUPLICATE_EVENT_CODE` |
| PUT | `/api/events/:id` | admin | Edit an event. `seatsAvailable` is ignored | 400, 401, 403, 404 `EVENT_NOT_FOUND`, 409 `DUPLICATE_EVENT_CODE` |
| DELETE | `/api/events/:id` | admin | Delete an event (204) | 401, 403, 404, 409 `EVENT_HAS_BOOKINGS` |
| POST | `/api/events/:id/add-seats` | admin | Add `{ seats }` (whole number, at least 1) | 400, 401, 403, 404 |
| POST | `/api/events/:id/book` | user | Book `{ tickets }` (201) | 400 `INVALID_TICKET_COUNT`, 401, 404, 409 `INSUFFICIENT_SEATS`, 409 `EVENT_ALREADY_STARTED` |
| GET | `/api/bookings/me` | user | Your bookings, newest first, each with its event and a server-computed `cancellable` flag | 401 |
| POST | `/api/bookings/:id/cancel` | user | Cancel your booking | 401, 403 `NOT_BOOKING_OWNER`, 404 `BOOKING_NOT_FOUND`, 409 `BOOKING_ALREADY_CANCELLED`, 409 `CANCELLATION_WINDOW_CLOSED` |

Other codes: `INVALID_JSON` (400), `PAYLOAD_TOO_LARGE` (413), `NOT_FOUND` (404 for unknown routes), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `INTERNAL_ERROR` (500, details are logged, never sent).

**Event JSON:** `{ id, code, name, venue, category, startsAt, ticketPrice, seatsAvailable }`. `category` is one of `concert`, `conference`, `sports`, `theatre`. `startsAt` is an ISO-8601 instant.

## Business rules and where they are enforced

| Rule | Enforced in |
|---|---|
| Event code is unique (create and update) | Unique index in `eventModel.ts`, which is race-safe. The duplicate-key error (11000) is mapped to `DuplicateEventCodeError` (409) in `mongoEventRepository.ts`. |
| Tickets must be a whole number of at least 1 | `domain/ticketCount.ts`. Rejects strings, `NaN`, `Infinity`, `null` and fractions. The UI repeats the check (`events/ticketQuantity.ts`) for instant feedback. |
| Tickets must not exceed the seats available | `domain/ticketCount.ts` for an early answer, and the atomic `findOneAndUpdate({ seatsAvailable: { $gte: n } }, { $inc: -n })` in `reserveSeats`, which is what actually prevents overselling under concurrency. |
| Invalid requests leave seats unchanged | Validation runs before any write, and the reservation is conditional, so a failed request never decrements. If saving the booking fails after the reservation, `BookingService` gives the seats back. |
| Past events cannot be booked | `domain/eventTiming.ts` (`hasEventStarted`; the start instant itself counts as started), called by `BookingService.book`. The UI disables the button through `getAvailability`. |
| Price is fixed at booking time, in whole cents | `domain/pricing.ts` computes the total in cents. The unit price comes from the document returned by the same atomic decrement, and the total is stored on the booking, so later price changes do not alter it. |
| A booking stores user, event, tickets, total price, booking time and status | `bookingModel.ts`. Status is `confirmed` or `cancelled`. |
| Only the owner can cancel | `domain/cancellation.ts` (`assertCancellable`, checked first so strangers learn nothing). Admins who are not the owner are refused too. |
| Cancel only before the event starts | `domain/cancellation.ts`, using the same `hasEventStarted` as booking. |
| Never cancel twice, and return seats exactly once | `markCancelled` flips `confirmed` to `cancelled` with a conditional `findOneAndUpdate`. Only the request that wins the flip calls `releaseSeats`. |
| Cancelling returns the seats | `BookingService.cancel` calls the atomic `$inc` in `releaseSeats`. |
| Only admins manage events and seats | `authenticate` then `requireAdmin` middleware on each admin route. The role comes from the signed JWT. |
| Users can never make themselves admin | `AuthService.register` reads only email and password and always stores role `user`. Admins come from the seed script. |
| Emails are unique, ignoring case | `normalizeEmail` plus a unique index on the user collection. |
| Seats change only through add-seats and bookings | `PUT /api/events/:id` ignores `seatsAvailable`, so an edit form cannot overwrite seats that bookings took meanwhile. |
| An event with confirmed bookings cannot be deleted | `EventService.remove` checks `hasConfirmedForEvent` and throws `EventHasBookingsError`. |
| Login does not reveal which emails exist | `AuthService.login` throws one `InvalidCredentialsError` for both an unknown email and a wrong password. |

## Running locally

**Prerequisites:** Node 20 or newer, and either Docker or a local MongoDB.

### Option A: Docker Compose (API and database)

```bash
cp .env.example .env                # set JWT_SECRET (32+ characters) and SEED_ADMIN_PASSWORD
docker compose up --build -d
curl http://localhost:4000/api/health          # {"status":"ok"}
docker compose run --rm api node dist/seed/seed.js
```

Then start the frontend:

```bash
cd frontend
cp .env.example .env                # VITE_API_URL=http://localhost:4000/api
npm install
npm run dev                         # http://localhost:5173
```

### Option B: everything on your machine

```bash
# terminal 1: backend (needs MongoDB running on 127.0.0.1:27017)
cd backend
cp .env.example .env                # set JWT_SECRET and SEED_ADMIN_PASSWORD
npm install
npm run seed                        # creates the admin and 8 sample events
npm run dev                         # http://localhost:4000

# terminal 2: frontend
cd frontend
cp .env.example .env
npm install
npm run dev                         # http://localhost:5173
```

Sign in with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from your `.env` to get the admin controls, or register a normal account.

### Environment variables

| Variable | Where | Meaning | Default |
|---|---|---|---|
| `MONGODB_URI` | backend | MongoDB connection string | required |
| `JWT_SECRET` | backend | Signing secret, 32 or more random characters | required |
| `JWT_EXPIRES_IN` | backend | Token lifetime | `1d` |
| `PORT` | backend | Port to listen on | `4000` |
| `CORS_ORIGIN` | backend | The one allowed browser origin | `http://localhost:5173` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | seed script | First admin account | required for seeding |
| `VITE_API_URL` | frontend | API base URL including `/api`, no trailing slash | required |

A missing or invalid variable stops the server at startup with a message naming it, never echoing secret values.

### Useful scripts

| Folder | Command | What it does |
|---|---|---|
| backend | `npm run dev` / `build` / `start` | Run with reload, compile, run the compiled build |
| backend | `npm run seed` | Idempotent: safe to run repeatedly |
| both | `npm run typecheck` | Type-check without emitting |
| frontend | `npm run dev` / `build` / `preview` | Dev server, production build, preview the build |

## Testing and the TDD workflow

```bash
# backend: uses an in-memory MongoDB by default (first run downloads a mongod binary)
cd backend
npm test
npm run test:coverage

# backend against a real MongoDB instead; the database name must contain "test"
TEST_MONGO_URI=mongodb://127.0.0.1:27017/event-ticketing-test npm test

# frontend
cd frontend
npm test
npm run test:coverage
TZ=Asia/Kolkata npm test            # the date helpers must not depend on the time zone
```

Backend tests run serially (`--runInBand`) because the API tests share one database and empty it between tests with `deleteMany`, which keeps the unique indexes. The test context refuses to run against a database whose name does not contain `test`.

### What is tested

- **Backend unit:** every pure domain rule, the config loader, the auth and booking services against in-memory fakes, the seed.
- **Backend integration:** the whole Express app with Supertest against a real MongoDB, including 401, 403, 404, 409 paths and concurrency (10 parallel single-ticket bookings for 5 seats must produce exactly 5 successes and 0 seats left; simultaneous cancellations return seats once).
- **Frontend unit:** pure helpers (prices, dates, filters, availability), the API client with a mocked `fetch`, hooks.
- **Frontend UI:** the whole app rendered with a fake API and an in-memory session store, using accessible queries (roles and labels).

### How the work was done

Every feature was built in small, separate commits in this order:

1. **`test` (red):** write only failing tests, plus the minimum stubs they compile against. Confirm they fail for the right reason (for example `Not implemented`, not a typo or a setup error).
2. **`feat` (green):** write the minimum code that makes them pass. No new behaviour beyond the tests.
3. **`refactor`:** change structure only. The same tests must stay green.

Commits follow Conventional Commits (`test(bookings): ...`, `feat(bookings): ...`, `refactor: ...`), so the history shows the red then green rhythm. Code added after the fact for behaviour the red tests did not cover is marked as such in the commit message.

### Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

- **Backend job:** `npm ci`, typecheck, tests with coverage against a MongoDB service container, build.
- **Frontend job:** `npm ci`, typecheck, tests with coverage, a second run in the `Asia/Kolkata` time zone, build.

Coverage reports are uploaded as artifacts.

## Deploying for free

Services: **MongoDB Atlas** (database), **Render** (API), **Vercel** (frontend). Do the steps in this order.

1. **MongoDB Atlas (free M0 cluster)**
   - Create a database user.
   - Under **Network Access**, allow `0.0.0.0/0`. Render's free plan has no fixed outbound IP, so there is nothing narrower to allow.
   - Copy the connection string and add the database name, for example `mongodb+srv://USER:PASSWORD@cluster.mongodb.net/event-ticketing`. URL-encode special characters in the password.
2. **Render (API)**
   - **New, then Blueprint**, pointing at this repository (`render.yaml` is at the root).
   - Paste `MONGODB_URI` when asked. `JWT_SECRET` is generated for you.
   - Set `CORS_ORIGIN` to any placeholder for now (for example `https://example.com`).
   - After the first deploy, note the URL (for example `https://event-ticketing-api.onrender.com`) and check `/api/health`.
3. **Vercel (frontend)**
   - Import the repository and set **Root Directory** to `frontend`.
   - Add `VITE_API_URL=https://<your-service>.onrender.com/api` before the first build, because Vite bakes it in at build time.
   - Deploy and note the URL. `frontend/vercel.json` rewrites every path to `index.html`, so refreshing on `/bookings` works.
4. **Back on Render:** set `CORS_ORIGIN` to exactly the Vercel origin (no trailing slash, no path). Saving redeploys the API.
5. **Seed once from your machine** (the free plan has no shell). `JWT_SECRET` is required by the config loader but is not used by the seed, so any 32-character value works.

   ```bash
   cd backend
   MONGODB_URI="mongodb+srv://USER:PASSWORD@cluster.mongodb.net/event-ticketing" \
   JWT_SECRET="any-throwaway-value-of-at-least-32-chars" \
   SEED_ADMIN_EMAIL="you@example.com" \
   SEED_ADMIN_PASSWORD="a-real-password" \
   npm run seed
   ```

**Checking it works:** open the Vercel URL, sign in, open My bookings and refresh. There must be no CORS error in the browser console. If there is one, `CORS_ORIGIN` does not match the page's origin exactly.

## Design decisions and trade-offs

**Seat safety without transactions.** Seats are reserved with one conditional atomic update, so concurrent requests cannot oversell, and no replica set is needed. The cost: booking is two writes (reserve seats, save the booking). If saving fails, the service releases the seats. If the process dies between the two writes, those seats leak, and a reconciliation job or multi-document transactions would close that.

**Cancellation order.** The status flips first, and only the request that wins the flip returns the seats, so double cancellation cannot double-refund. If returning the seats fails after the flip, the booking stays cancelled and the request returns 500.

**Money in cents.** Totals are computed in whole cents on both server and client, so `0.1 x 3` is exactly `0.3`. Prices are limited to two decimals. The server's stored total is the truth, and the client's live total is only a preview.

**Ports and fakes.** Services depend on interfaces, so most logic is unit-tested without a database, and the API tests use the real one. The price is some boilerplate: a port, an adapter and a fake per dependency.

**Role from the JWT.** Admin checks read the signed token, with no database lookup per request. A demoted or deleted admin keeps access until the token expires (1 day by default).

**Token in `localStorage`.** Simple for a single-page app, but readable by any script on the page, so an XSS bug would expose it. An httpOnly cookie would be safer and would need backend and CORS changes. An expired token is only discovered on the next request, which then signs the user out.

**`cancellable` is computed on the server.** The UI never works it out from dates, so a wrong client clock cannot offer a cancellation the server will refuse.

**One CORS origin.** Simple and strict, but Vercel preview URLs are blocked. Supporting a list would be a small, tested change.

**Event codes are case-sensitive.** `evt-1` and `EVT-1` can coexist. A case-insensitive rule would need a collation index.

**Dates.** The API stores and returns UTC instants. The UI shows them in the browser's time zone, and the search's date range means whole days in the user's local time.

**Free-tier limits.** The Render API sleeps when idle, so the first request can be slow or briefly show "Could not reach the server". Seed data is created once and never refreshed, so its dates age.

**Known gaps I chose to leave out:**
- Login for an unknown email skips the bcrypt comparison, so it responds slightly faster than a wrong password (the response bodies are identical).
- An admin deleting an event in the same instant a booking is created can leave a confirmed booking with no event. The delete check and the delete are two operations.
- No rate limiting, email confirmation, password reset or payment.
- No linter or formatter. `typecheck` is the only static gate.
- Past confirmed bookings keep an event from ever being deleted.

## My AI usage

> **Fill this section in yourself, honestly.** It should describe what really happened, not what sounds good. Delete the prompts in italics once you have written your answers.

### Tools I used

`TODO` *Which AI tools (names and versions or models), and for which parts of the project?*

| Tool | Used for |
|---|---|
| `TODO` | `TODO` |
| `TODO` | `TODO` |

### How I used them

`TODO` *How did you work with them? For example: what you asked for, how you structured the prompts or rules you gave, how often you reviewed or changed the output, whether you ran everything before accepting it, what you did when something failed.*

### What I did myself

`TODO` *Which decisions, designs and pieces of work were yours? For example: the requirements and tech stack, the decisions you accepted or rejected, the code you wrote or rewrote by hand, the things you debugged, how you checked that the tests really failed for the right reason, deployment and account setup.*

### My reflection

`TODO` *What worked well, and what did not? Where was the AI wrong or too confident, and how did you notice? What would you do differently? What did you learn about the code, the testing approach or working with AI?*

### Verification

`TODO` *How do you know the code does what the README claims? For example: which commands you ran, the results you saw, which parts you have not verified.*
