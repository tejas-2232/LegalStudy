import { z } from "zod";
import { personalCardSchema } from "./personalCards";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const assignment = z.union([id, z.literal("")]);
export const integer = z.number().int().nonnegative().safe();
export const digest = z.string().regex(/^[0-9a-f]{64}$/);
const subject = z.object({ id, name: z.string(), key: z.string() });
const material = z.object({
  id,
  title: z.string(),
  subjectId: assignment,
  kind: z.enum(["PDF", "Text"]),
  count: integer.positive(),
  hash: digest,
  bytes: integer,
  created: integer,
});
const position = z.object({ id, at: integer.positive(), opened: integer });
const note = z.object({
  id,
  title: z.string(),
  subjectId: assignment,
  created: integer,
  revision: integer.positive(),
  language: z.enum(["en-IN", "hi-IN", "mr-IN"]),
  transcript: z.string(),
  english: z.string().optional(),
  draft: z.boolean(),
  source: z
    .object({
      id,
      title: z.string(),
      at: integer.positive(),
      unit: z.enum(["Page", "Paragraph"]),
    })
    .optional(),
});
const review = z.object({
  id,
  cardId: id,
  at: integer.max(8_640_000_000_000_000),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});
export const libraryEntry = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("subject"), row: subject }),
  z.object({
    kind: z.literal("document"),
    row: material,
    paragraphs: z.array(z.string()).max(5000).optional(),
  }),
  z.object({ kind: z.literal("position"), row: position }),
  z.object({ kind: z.literal("note"), row: note }),
  z.object({ kind: z.literal("review"), row: review }),
  z.object({ kind: z.literal("card"), row: personalCardSchema }),
]);
export type Entry = z.infer<typeof libraryEntry>;
