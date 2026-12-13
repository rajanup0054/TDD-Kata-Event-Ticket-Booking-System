import cors from "cors";
import express, { Express } from "express";
import helmet from "helmet";
import { Container } from "./compositionRoot";
import { createAuthenticate } from "./http/authMiddleware";
import { createErrorHandler, ErrorLogger } from "./http/errorHandler";
import { notFoundHandler } from "./http/notFoundHandler";
import { createAuthRouter } from "./http/routes/authRoutes";
import { createBookingRouter } from "./http/routes/bookingRoutes";
import { createEventRouter } from "./http/routes/eventRoutes";

export interface AppOptions {
  /** Allowed browser origin(s). When omitted, cross-origin requests get no CORS headers. */
  corsOrigin?: string | string[];
  logger?: ErrorLogger;
}

export function createApp(container: Container, options: AppOptions = {}): Express {
  const app = express();
  const authenticate = createAuthenticate(container.tokenVerifier);

  app.use(helmet());
  app.use(cors({ origin: options.corsOrigin ?? false }));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api/auth", createAuthRouter(container.authService));
  app.use(
    "/api/events",
    createEventRouter({
      events: container.eventService,
      bookings: container.bookingService,
      authenticate,
    }),
  );
  app.use("/api/bookings", createBookingRouter({ bookings: container.bookingService, authenticate }));

  app.use(notFoundHandler);
  app.use(createErrorHandler(options.logger ?? console));

  return app;
}