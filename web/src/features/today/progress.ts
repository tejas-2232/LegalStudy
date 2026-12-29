import { scheduleCards, type Review } from "../../storage/reviews";

export function studyProgress(
  cards: { id: string }[],
  reviews: Review[],
  now: number,
) {
  // Today and the six preceding local calendar days.
  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  const since = start.getTime();

  let due = 0;
  let reviewed = 0;
  for (const card of scheduleCards(cards, reviews)) {
    if (card.due <= now) due++;
    if (card.history.some((review) => review.at >= since && review.at <= now))
      reviewed++;
  }
  return { due, reviewed };
}
