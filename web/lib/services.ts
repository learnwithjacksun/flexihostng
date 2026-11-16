import { z } from "zod";

export const categories = [
  { id: "all", label: "All services" },
  { id: "accounts", label: "Social media accounts" },
  { id: "smm", label: "Social media boosting" },
  { id: "numbers", label: "Virtual numbers" },
] as const;

export const serviceSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(["smm", "numbers", "accounts"]),
  available: z.number().int().nonnegative(),
  description: z.string(),
  image: z.string(),
});

export type Service = z.infer<typeof serviceSchema>;

export const services: Service[] = z.array(serviceSchema).parse([
  {
    id: "social-accounts",
    title: "Social Media Accounts",
    category: "accounts",
    available: 48,
    description: "Verified Instagram, TikTok, X & more",
    image: "/services/accounts.jpg",
  },
  {
    id: "social-boosting",
    title: "Social Media Boosting",
    category: "smm",
    available: 300,
    description: "Followers, likes & views, delivered fast",
    image: "/services/boosting.jpg",
  },
  {
    id: "virtual-numbers",
    title: "Virtual Numbers",
    category: "numbers",
    available: 120,
    description: "SMS & OTP numbers for verification",
    image: "/services/numbers.jpg",
  },
]);
