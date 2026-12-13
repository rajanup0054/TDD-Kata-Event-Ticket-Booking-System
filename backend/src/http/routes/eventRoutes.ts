import { RequestHandler, Router } from "express";
import { BookingService } from "../../application/bookingService";
import { EventService } from "../../application/eventService";
import { authenticatedClaims, requireAdmin } from "../authMiddleware";
import {
  addSeatsSchema,
  eventDetailsSchema,
  eventSchema,
  eventSearchSchema,
} from "../schemas/eventSchemas";

export interface EventRouterDependencies {
  events: EventService;
  bookings: BookingService;
  authenticate: RequestHandler;
}

export function createEventRouter({ events, bookings, authenticate }: EventRouterDependencies): Router {
  const router = Router();

  // Public reads. "/search" is declared before any "/:id" route so that
  // "search" is never captured as an event id.
  router.get("/", async (_req, res) => {
    res.json(await events.listUpcoming());
  });

  router.get("/search", async (req, res) => {
    res.json(await events.listUpcoming(eventSearchSchema.parse(req.query)));
  });

  // Middleware is attached per route, so unknown URLs fall through to the
  // 404 handler instead of being answered with 401 or 403.

  // The ticket count is not parsed by Zod: the domain rule owns it, so every
  // bad count produces the same INVALID_TICKET_COUNT error.
  router.post("/:id/book", authenticate, async (req, res) => {
    const { userId } = authenticatedClaims(req);
    res.status(201).json(await bookings.book(userId, req.params.id, req.body?.tickets));
  });

  // Admin routes: authenticate (401), authorise (403), then each handler
  // validates (400) and looks up (404), in that order.
  router.post("/", authenticate, requireAdmin, async (req, res) => {
    res.status(201).json(await events.create(eventSchema.parse(req.body)));
  });

  router.put("/:id", authenticate, requireAdmin, async (req, res) => {
    res.json(await events.update(req.params.id, eventDetailsSchema.parse(req.body)));
  });

  router.delete("/:id", authenticate, requireAdmin, async (req, res) => {
    await events.remove(req.params.id);
    res.status(204).end();
  });

  router.post("/:id/add-seats", authenticate, requireAdmin, async (req, res) => {
    const { seats } = addSeatsSchema.parse(req.body);
    res.json(await events.addSeats(req.params.id, seats));
  });

  return router;
}