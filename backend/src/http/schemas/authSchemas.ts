import { z } from "zod";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt silently ignores bytes beyond 72

const email = z.string().email();

export const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH)
    .refine((password) => Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES, {
      message: `Password must be at most ${MAX_PASSWORD_BYTES} bytes.`,
    }),
});

// Login only requires a non-empty password: the strength policy belongs to
// registration, and repeating it here would reveal the policy to attackers.
export const loginSchema = z.object({
  email,
  password: z.string().min(1),
});