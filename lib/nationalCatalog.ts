import { z } from "zod";
import { tournaments } from "./data/mock/tournaments";
import { sponsors } from "./data/mock/sponsors";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const name = z.string().trim().min(1).max(150);
const description = z.string().max(3000).optional();
const website = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine((s) => {
    const u = new URL(s);
    return !u.username && !u.password;
  });
const image = z.union([
  z.string().regex(/^\/img\/sponsors\/[a-z0-9-]+\.png$/),
  website.refine((s) => new URL(s).hostname === "res.cloudinary.com"),
]);
const sponsor = z.object({
  id,
  name,
  description,
  logo: image,
  website,
  tier: z.enum(["gold", "silver", "bronze", "partner"]).optional(),
  logoClassName: z.string().optional(),
});
const tournament = z.object({
  id,
  name,
  description,
  date: z.iso.date(),
  club: name,
  location: name,
  genre: z.enum(["Open", "Women"]),
  status: z.enum(["upcoming", "in-progress", "completed"]),
  registrationOpen: z.boolean(),
  photos: z.array(image).max(5),
  categories: z
    .array(
      z.object({
        id: z.string(),
        tournamentId: id,
        category: z.enum(["Open", "1", "2", "3", "4", "5", "6"]),
      }),
    )
    .min(1)
    .max(7),
});
function unique(items: { id: string }[]) {
  return new Set(items.map((item) => item.id)).size === items.length;
}
export const catalogSchema = z.object({
  tournaments: z.array(tournament).max(200).refine(unique),
  sponsors: z.array(sponsor).max(100).refine(unique),
});
export type NationalCatalog = z.infer<typeof catalogSchema>;
export const originals = catalogSchema.parse({ tournaments, sponsors });
