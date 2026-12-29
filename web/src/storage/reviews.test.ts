import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { Rating } from "ts-fsrs";
import { cards, subjects } from "../features/flashcards/deck";
import { exportBackup, inspectBackup, restoreBackup } from "./backup";
import { db } from "./library";
import { dueAt, recordReview } from "./reviews";

test("all sets contain complete cards with unique IDs across all five papers", () => {
  expect(new Set(cards.map((card) => card.id)).size).toBe(40);
  for (const subject of subjects) {
    expect(
      cards.filter((card) => card.subject === subject && card.set === 1),
    ).toHaveLength(3);
    expect(
      cards.filter((card) => card.subject === subject && card.set === 2),
    ).toHaveLength(2);
    expect(
      cards.filter((card) => card.subject === subject && card.set === 3),
    ).toHaveLength(3);
  }
  for (const card of cards) {
    expect(card.choices).toHaveLength(4);
    expect(new Set(card.choices.map((choice) => choice.text)).size).toBe(4);
    expect(card.choices.filter((choice) => choice.correct)).toHaveLength(1);
  }
  expect(
    cards.every((card) => card.question && card.answer && card.citation),
  ).toBe(true);
});

test("Set 3 maps each new question to a syllabus page and a checked source", () => {
  for (const card of cards.filter(({ set }) => set === 3)) {
    expect(card.id).toMatch(/^L10[1-5]-0[6-8]$/);
    expect(card.topic).toMatch(/p\. (35|36|37|38|39|40)$/);
    expect(card.sourceUrl).toMatch(
      /^https:\/\/(github\.com|cdn\.jsdelivr\.net)\//,
    );
    expect(card.citation).toMatch(/\b(?:s|Art)\. \d/);
  }
});

test("reviews schedule deterministically and restore without duplicating history", async () => {
  const id = "L104-01";
  const now = Date.UTC(2026, 9, 1, 9);
  const full = await exportBackup();
  const next = await recordReview(id, Rating.Good, 0, now);
  expect(next).toBeGreaterThan(now);
  await expect(recordReview(id, Rating.Easy, 0, now)).rejects.toThrow(
    "schedule changed",
  );
  const delta = await inspectBackup((await exportBackup(full.file)).file);
  expect(delta.records.map((record) => record.entry.kind)).toEqual(["review"]);
  await db.reviews.clear();
  expect(await restoreBackup(delta)).toMatchObject({ added: 1 });
  expect(await restoreBackup(delta)).toMatchObject({ skipped: 1 });
  expect(dueAt(await db.reviews.toArray())).toBe(next);
});
