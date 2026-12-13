const DUPLICATE_KEY_ERROR_CODE = 11000;

// Structural check instead of `instanceof MongoServerError`, which would
// couple this file to the driver's class hierarchy and its version.
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === DUPLICATE_KEY_ERROR_CODE
  );
}