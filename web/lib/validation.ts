import { z } from "zod";

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
});

export const verifySchema = emailSchema.extend({
  code: z.string().regex(/^\d{5}$/, "Enter the 5-digit code"),
});

export type EmailInput = z.input<typeof emailSchema>;

/** Accepts 0803…, 803…, 234803… or +234803…; outputs +234XXXXXXXXXX. */
export const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-()]/g, ""))
    .refine((v) => /^(\+?234|0)?[789][01]\d{8}$/.test(v), "Enter a valid Nigerian phone number")
    .transform((v) => `+234${v.slice(-10)}`),
});

export type PhoneInput = z.input<typeof phoneSchema>;
