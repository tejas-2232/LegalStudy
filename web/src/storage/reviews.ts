import { createEmptyCard, fsrs, Rating, type Grade } from "ts-fsrs";
import { db, LibraryError } from "./library";

export interface Review {
  id: string;
  cardId: string;
  at: number;
  rating: Grade;
}

export const ratings = [
  { value: Rating.Again, label: "Again", meaning: "I forgot" },
  { value: Rating.Hard, label: "Hard", meaning: "I barely remembered" },
  { value: Rating.Good, label: "Good", meaning: "I remembered" },
  { value: Rating.Easy, label: "Easy", meaning: "I knew it easily" },
] as const;

const scheduler = fsrs({ enable_fuzz: false });

export function dueAt(history: Review[]): number {
  if (!history.length) return 0;
  const ordered = [...history].sort(
    (a, b) => a.at - b.at || a.id.localeCompare(b.id, "en"),
  );
  let card = createEmptyCard(new Date(ordered[0].at));
  for (const review of ordered) {
    card = scheduler.next(card, new Date(review.at), review.rating).card;
  }
  return card.due.getTime();
}

export async function recordReview(
  cardId: string,
  rating: Grade,
  previousCount: number,
  at: number,
) {
  return db.transaction("rw", db.reviews, async () => {
    const history = await db.reviews.where("cardId").equals(cardId).toArray();
    if (history.length !== previousCount || dueAt(history) > at) {
      throw new LibraryError(
        "This card’s schedule changed. Open it again to continue.",
      );
    }
    const review = { id: crypto.randomUUID(), cardId, at, rating };
    const nextDue = dueAt([...history, review]);
    await db.reviews.add(review);
    return nextDue;
  });
}
