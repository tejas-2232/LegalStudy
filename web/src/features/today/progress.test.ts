import { expect, test } from "vitest";
import { Rating } from "ts-fsrs";
import { studyProgress } from "./progress";

test("counts distinct recently reviewed cards and uses the deck schedule for due cards", () => {
  const now = new Date(2026, 7, 12, 12).getTime();
  const start = new Date(2026, 7, 6).getTime();
  const cards = ["new", "repeat", "boundary", "old", "future"].map((id) => ({
    id,
  }));
  const reviews = [
    { id: "first", cardId: "repeat", at: now - 600000, rating: Rating.Again },
    { id: "second", cardId: "repeat", at: now, rating: Rating.Easy },
    { id: "on-boundary", cardId: "boundary", at: start, rating: Rating.Good },
    { id: "too-old", cardId: "old", at: start - 1, rating: Rating.Good },
    { id: "future", cardId: "future", at: now + 1, rating: Rating.Good },
    { id: "orphan", cardId: "removed-card", at: now, rating: Rating.Good },
  ];

  expect(studyProgress(cards, reviews, now)).toEqual({ due: 3, reviewed: 2 });
});

test("the oldest review drops out at midnight as the seven-day window moves", () => {
  const cards = [{ id: "card" }];
  const reviews = [
    {
      id: "review",
      cardId: "card",
      at: new Date(2026, 7, 6, 12).getTime(),
      rating: Rating.Good,
    },
  ];

  expect(
    studyProgress(cards, reviews, new Date(2026, 7, 12, 23, 59).getTime()),
  ).toEqual({ due: 1, reviewed: 1 });
  expect(
    studyProgress(cards, reviews, new Date(2026, 7, 13).getTime()),
  ).toEqual({ due: 1, reviewed: 0 });
});
