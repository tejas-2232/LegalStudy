import { onlineLibrary } from "./cloud";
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

export function scheduleCards<Card extends { id: string }>(
  cards: Card[],
  reviews: Review[],
) {
  const histories = new Map<string, Review[]>();
  for (const review of reviews) {
    const history = histories.get(review.cardId);
    if (history) history.push(review);
    else histories.set(review.cardId, [review]);
  }
  return cards.map((card) => {
    const history = histories.get(card.id) ?? [];
    return { card, history, due: dueAt(history) };
  });
}

export async function recordReview(
  cardId: string,
  rating: Grade,
  previousCount: number,
  at: number,
) {
  function next(history: Review[]) {
    if (history.length !== previousCount || dueAt(history) > at) {
      throw new LibraryError(
        "This card’s schedule changed. Open it again to continue.",
      );
    }
    const review = { id: crypto.randomUUID(), cardId, at, rating };
    return { review, due: dueAt([...history, review]) };
  }
  const cloud = onlineLibrary();
  if (cloud)
    return cloud.edit((data) => {
      const { review, due } = next(
        data
          .list("review")
          .map(({ row }) => row)
          .filter((row) => row.cardId === cardId),
      );
      data.put({ kind: "review", row: review });
      return due;
    });
  return db.transaction("rw", db.reviews, async () => {
    const history = await db.reviews.where("cardId").equals(cardId).toArray();
    const { review, due } = next(history);
    await db.reviews.add(review);
    return due;
  });
}
