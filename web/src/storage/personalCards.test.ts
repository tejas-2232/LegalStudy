import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { db } from "./library";
import { exportBackup, inspectBackup, restoreBackup } from "./backup";
import {
  personalChoices,
  savePersonalCard,
  type CardDraft,
} from "./personalCards";

test("saved personal cards restore from a changes file without duplication", async () => {
  const full = await exportBackup();
  const draft: CardDraft = {
    question: "What did I read?",
    answer: "A qualified acceptance adds a condition.",
    alternatives: [
      "A promise is always registered.",
      "An offer cannot be withdrawn.",
      "Silence is always acceptance.",
    ],
    subject: "Contract",
    source: { id: "reading-id", title: "Contract Law", at: 18, unit: "Page" },
    excerpt: "My excerpt stays readable if the source is removed.",
  };
  await db.cardDrafts.add({ id: "source-draft", fields: ["My draft"] });
  await expect(
    savePersonalCard(
      {
        ...draft,
        alternatives: [
          draft.answer,
          ...draft.alternatives.slice(1),
        ] as CardDraft["alternatives"],
      },
      "source-draft",
    ),
  ).rejects.toThrow("four different");
  expect(await db.cardDrafts.count()).toBe(1);
  await savePersonalCard(draft, "source-draft");
  expect(await db.cardDrafts.count()).toBe(0);
  const [original] = await db.personalCards.toArray();
  const changes = await inspectBackup((await exportBackup(full.file)).file);
  expect(changes.records.map(({ entry }) => entry.kind)).toEqual(["card"]);
  await db.personalCards.clear();
  expect(await restoreBackup(changes)).toMatchObject({ added: 1 });
  expect(await restoreBackup(changes)).toMatchObject({ skipped: 1 });
  expect(await db.personalCards.toArray()).toEqual([original]);
  expect(personalChoices(original).filter((option) => option.correct)).toEqual([
    { text: draft.answer, correct: true },
  ]);
});
