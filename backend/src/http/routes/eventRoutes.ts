import { Router } from "express";
import { EventService } from "../../application/eventService";
import { TokenVerifier } from "../../application/ports/tokenVerifier";
import { createAuthenticate, requireAdmin } from "../authMiddleware";
import {
  addSeatsSchema,
  eventDetailsSchema,
  eventSchema,
  eventSearchSchema,
} from "../schemas/eventSchemas";

export interface EventRouterDependencies {
  events: EventService;
  tokenVerifier: TokenVerifier;
}

export function createEventRouter({ events, tokenVerifier }: EventRouterDependencies): Router {
  const router = Router();

  // Public reads. "/search" is declared before any "/:id" route so that
  // "search" is never captured as an event id.
  router.get("/", async (_req, res) => {
    res.json(await events.listUpcoming());
  });

  router.get("/search", async (req, res) => {
    res.json(await events.listUpcoming(eventSearchSchema.parse(req.query)));
  });

  // Everything below requires an admin: authenticate (401), authorise (403),
  // then each handler validates (400) and looks up (404), in that order.
  router.use(createAuthenticate(tokenVerifier), requireAdmin);

  router.post("/", async (req, res) => {
    res.status(201).json(await events.create(eventSchema.parse(req.body)));
  });

  router.put("/:id", async (req, res) => {
    res.json(await events.update(req.params.id, eventDetailsSchema.parse(req.body)));
  });

  router.delete("/:id", async (req, res) => {
    await events.remove(req.params.id);
    res.status(204).end();
  });

  router.post("/:id/add-seats", async (req, res) => {
    const { seats } = addSeatsSchema.parse(req.body);
    res.json(await events.addSeats(req.params.id, seats));
  });

  return router;
}