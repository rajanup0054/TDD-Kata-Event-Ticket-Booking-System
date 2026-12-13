import { ApiError } from "./apiError";
import { GENERIC_MESSAGE } from "./errorResponse";

// Only ApiError messages are written for users. Any other error may carry
// internals, so it is replaced by the fallback.
export function getErrorMessage(error: unknown, fallback: string = GENERIC_MESSAGE): string {
  return error instanceof ApiError ? error.message : fallback;
}