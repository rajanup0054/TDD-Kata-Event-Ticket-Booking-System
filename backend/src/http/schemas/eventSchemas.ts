import { z } from "zod";
import { EVENT_CATEGORIES } from "../../domain/event";

const MONEY_EPSILON = 1e-8;

// Compares against the nearest cent with a tolerance, because 19.99 * 100
// is 1998.9999999999998 in binary floating point.
function hasAtMostTwoDecimals(amount: number): boolean {
  const cents = amount * 100;
  return Math.abs(cents - Math.round(cents)) < MONEY_EPSILON;
}

const isoInstant = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const requiredText = (maxLength: number) => z.string().trim().min(1).max(maxLength);

export const eventSchema = z.object({
  code: requiredText(50),
  name: requiredText(200),
  venue: requiredText(200),
  category: z.enum(EVENT_CATEGORIES),
  startsAt: isoInstant,
  ticketPrice: z.number().finite().min(0).refine(hasAtMostTwoDecimals, {
    message: "Price must have at most two decimal places.",
  }),
  seatsAvailable: z.number().int().min(0),
});

// Zod strips unknown keys, so a seatsAvailable sent on update is ignored.
export const eventDetailsSchema = eventSchema.omit({ seatsAvailable: true });

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1),
});

// Query strings cannot omit a key without dropping the parameter, so a
// blank value is treated as "not provided".
const optionalQueryValue = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema.optional(),
  );

const searchText = z.string().trim().max(100);
const price = z.coerce.number().finite().min(0);

export const eventSearchSchema = z
  .object({
    name: optionalQueryValue(searchText),
    venue: optionalQueryValue(searchText),
    category: optionalQueryValue(z.enum(EVENT_CATEGORIES)),
    from: optionalQueryValue(isoInstant),
    to: optionalQueryValue(isoInstant),
    minPrice: optionalQueryValue(price),
    maxPrice: optionalQueryValue(price),
  })
  .refine(({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice, {
    message: "minPrice must not exceed maxPrice.",
    path: ["minPrice"],
  })
  .refine(({ from, to }) => from === undefined || to === undefined || from.getTime() <= to.getTime(), {
    message: "from must not be after to.",
    path: ["from"],
  });