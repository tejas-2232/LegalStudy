import { onlineLibrary } from "./cloud";
import { z } from "zod";
import { db, LibraryError } from "./library";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const text = z.string().trim().min(1).max(500);
export const cardDraftSchema = z
  .object({
    question: text,
    answer: text,
    alternatives: z.tuple([text, text, text]),
    subject: text,
    excerpt: z.string().max(1500),
    source: z
      .object({
        id,
        title: text,
        at: z.number().int().positive(),
        unit: z.enum(["Page", "Paragraph"]),
      })
      .optional(),
    note: z.object({ id, title: text }).optional(),
  })
  .refine(
    ({ answer, alternatives }) =>
      new Set(
        [answer, ...alternatives].map((value) => value.toLocaleLowerCase("en")),
      ).size === 4,
    { message: "Use four different answer choices." },
  );

export const personalCardSchema = z.intersection(
  z.object({ id: z.string().regex(/^personal-[0-9a-f-]{36}$/) }),
  cardDraftSchema,
);

export type PersonalCard = z.infer<typeof personalCardSchema>;
export type CardDraft = z.infer<typeof cardDraftSchema>;

export async function savePersonalCard(draft: CardDraft, draftKey: string) {
  const result = personalCardSchema.safeParse({
    ...draft,
    id: "personal-" + crypto.randomUUID(),
  });
  if (!result.success) throw new LibraryError(result.error.issues[0].message);
  const cloud = onlineLibrary();
  if (cloud) {
    await cloud.edit((data) => data.put({ kind: "card", row: result.data }));
    cloud.drafts.delete(draftKey);
    return;
  }
  await db.transaction("rw", db.personalCards, db.cardDrafts, async () => {
    await db.personalCards.add(result.data);
    await db.cardDrafts.delete(draftKey);
  });
}

export function personalChoices(card: CardDraft) {
  const choices = [card.answer, ...card.alternatives].map((text, index) => ({
    text,
    correct: index === 0,
  }));
  const offset = card.question.length % choices.length;
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}

export async function getCardDraft(id: string) {
  const cloud = onlineLibrary();
  return cloud ? cloud.drafts.get(id) : db.cardDrafts.get(id);
}

export async function putCardDraft(id: string, fields: string[]) {
  const cloud = onlineLibrary();
  if (cloud) cloud.drafts.set(id, { id, fields });
  else await db.cardDrafts.put({ id, fields });
}

export async function loadFlashcardData() {
  const cloud = onlineLibrary();
  if (cloud) {
    const data = await cloud.view();
    return {
      reviews: data.list("review").map(({ row }) => row),
      personalCards: data.list("card").map(({ row }) => row),
      noteIds: data.list("note").map(({ row }) => row.id),
    };
  }
  const [reviews, personalCards, noteIds] = await Promise.all([
    db.reviews.toArray(),
    db.personalCards.toArray(),
    db.notes.toCollection().primaryKeys(),
  ]);
  return { reviews, personalCards, noteIds };
}
