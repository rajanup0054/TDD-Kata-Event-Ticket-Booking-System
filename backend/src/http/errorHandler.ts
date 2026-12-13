import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { DomainError } from "../domain/errors";

export interface ErrorLogger {
  error(message: string, error: unknown): void;
}

interface HttpFailure {
  status: number;
  code: string;
  message: string;
}

const STATUS_BY_DOMAIN_CODE: ReadonlyMap<string, number> = new Map([
  ["INVALID_TICKET_COUNT", 400],
  ["UNAUTHORIZED", 401],
  ["INVALID_CREDENTIALS", 401],
  ["FORBIDDEN", 403],
  ["NOT_BOOKING_OWNER", 403],
  ["EVENT_NOT_FOUND", 404],
  ["BOOKING_NOT_FOUND", 404],
  ["EMAIL_ALREADY_REGISTERED", 409],
  ["DUPLICATE_EVENT_CODE", 409],
  ["INSUFFICIENT_SEATS", 409],
  ["EVENT_ALREADY_STARTED", 409],
  ["BOOKING_ALREADY_CANCELLED", 409],
  ["CANCELLATION_WINDOW_CLOSED", 409],
  ["EVENT_HAS_BOOKINGS", 409],
]);

const BODY_PARSER_FAILURES: ReadonlyMap<string, HttpFailure> = new Map([
  [
    "entity.parse.failed",
    { status: 400, code: "INVALID_JSON", message: "Request body is not valid JSON." },
  ],
  [
    "entity.too.large",
    { status: 413, code: "PAYLOAD_TOO_LARGE", message: "Request body is too large." },
  ],
]);

const UNEXPECTED_FAILURE: HttpFailure = {
  status: 500,
  code: "INTERNAL_ERROR",
  message: "Something went wrong.",
};

function validationFailure(error: ZodError): HttpFailure {
  const message = error.issues
    .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
    .join("; ");
  return { status: 400, code: "VALIDATION_ERROR", message };
}

function domainFailure(error: DomainError): HttpFailure | null {
  const status = STATUS_BY_DOMAIN_CODE.get(error.code);
  return status === undefined ? null : { status, code: error.code, message: error.message };
}

function bodyParserFailure(error: unknown): HttpFailure | null {
  if (typeof error !== "object" || error === null || !("type" in error)) {
    return null;
  }
  return typeof error.type === "string" ? (BODY_PARSER_FAILURES.get(error.type) ?? null) : null;
}

function toHttpFailure(error: unknown): HttpFailure | null {
  if (error instanceof ZodError) return validationFailure(error);
  if (error instanceof DomainError) return domainFailure(error);
  return bodyParserFailure(error);
}

export function createErrorHandler(logger: ErrorLogger): ErrorRequestHandler {
  // Express identifies error middleware by its four parameters.
  return (error, _req, res, _next) => {
    const failure = toHttpFailure(error);
    if (!failure) {
      // Details are logged, never sent: they may contain internals.
      logger.error("Unhandled error", error);
    }
    const { status, code, message } = failure ?? UNEXPECTED_FAILURE;
    res.status(status).json({ error: { code, message } });
  };
}