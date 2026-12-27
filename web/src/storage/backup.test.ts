import "fake-indexeddb/auto";
import { beforeEach, expect, test } from "vitest";
import { exportBackup, inspectBackup, restoreBackup } from "./backup";
import { addMaterial, db, remember } from "./library";
import { saveDraft } from "./notes";

async function reset() {
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}
beforeEach(reset);

test("restores a full backup and two new notes without duplicating them", async () => {
  const reading = await addMaterial("Contracts", "", "First\nSecond");
  await remember(reading, 2);
  async function addNote(id: string) {
    await saveDraft(
      {
        id,
        title: id,
        subjectId: "",
        draft: true,
        created: Date.now(),
        revision: 1,
        language: "mr-IN",
        transcript: "कायदा",
        english: "Law",
        source: { id: reading, title: "Contracts", at: 2, unit: "Paragraph" },
      },
      new Blob(["example audio"], { type: "audio/webm" }),
    );
  }
  for (let i = 1; i <= 5; i++) await addNote("note-" + i);
  const full = await exportBackup();
  await addNote("note-6");
  await addNote("note-7");
  const delta = await inspectBackup((await exportBackup(full.file)).file);
  expect(delta.records.map((r) => r.entry.row.id)).toEqual([
    "note-6",
    "note-7",
  ]);
  await reset();
  await expect(restoreBackup(delta)).rejects.toThrow("earlier change files");
  expect(await db.notes.count()).toBe(0);
  await restoreBackup(await inspectBackup(full.file));
  expect(await restoreBackup(delta)).toMatchObject({ added: 2 });
  expect(await restoreBackup(delta)).toMatchObject({ added: 0, skipped: 2 });
  expect(await db.notes.count()).toBe(7);
  expect(await db.notes.get("note-7")).toMatchObject({
    english: "Law",
    source: { id: reading, at: 2 },
  });
  expect(await db.positions.get(reading)).toMatchObject({ at: 2 });
  expect(await (await db.recordings.get("note-7"))?.audio.text()).toBe(
    "example audio",
  );

  await db.notes.update("note-7", { english: "Edited elsewhere", revision: 2 });
  const edited = await inspectBackup((await exportBackup(full.file)).file);
  await db.notes.update("note-7", { english: "My local edit", revision: 2 });
  expect(await restoreBackup(edited)).toMatchObject({ copies: 1 });
  expect(await restoreBackup(edited)).toMatchObject({ added: 0 });
  expect(await db.notes.get("note-7")).toMatchObject({
    english: "My local edit",
  });
  expect(await db.notes.count()).toBe(8);
});

test("rejects a backup with trailing bytes before writing anything", async () => {
  const backup = await exportBackup();
  await expect(inspectBackup(new Blob([backup.file, "extra"]))).rejects.toThrow(
    "damaged",
  );
  expect(await db.notes.count()).toBe(0);
});
