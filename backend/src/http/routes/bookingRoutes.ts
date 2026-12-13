import { RequestHandler, Router } from "express";
import { BookingService } from "../../application/bookingService";
import { authenticatedClaims } from "../authMiddleware";

export interface BookingRouterDependencies {
  bookings: BookingService;
  authenticate: RequestHandler;
}

export function createBookingRouter({ bookings, authenticate }: BookingRouterDependencies): Router {
  const router = Router();

  router.get("/me", authenticate, async (req, res) => {
    res.json(await bookings.listForUser(authenticatedClaims(req).userId));
  });

  router.post("/:id/cancel", authenticate, async (req, res) => {
    res.json(await bookings.cancel(authenticatedClaims(req).userId, req.params.id));
  });

  return router;
}