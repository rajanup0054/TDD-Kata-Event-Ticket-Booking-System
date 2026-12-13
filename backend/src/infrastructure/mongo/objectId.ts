// Mongoose's isValidObjectId accepts any 12-character string, which would
// turn arbitrary text into a lookup, so the check is a strict 24-hex pattern.
const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export function isObjectId(id: string): boolean {
  return OBJECT_ID_PATTERN.test(id);
}