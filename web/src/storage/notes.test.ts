import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import {
  addMaterial,
  removeMaterial,
  saveSubject,
  removeSubject,
} from "./library";
import {
  saveDraft,
  saveNote,
  listNotes,
  getRecording,
  deleteNote,
  type Note,
} from "./notes";

test("removing a linked document and subject preserves audio, stale saves fail and deletion removes audio", async () => {
  const subjectId = await saveSubject("Family");
  const id = await addMaterial("Test", subjectId, "test");
  const note: Note = {
    id: crypto.randomUUID(),
    created: Date.now(),
    draft: true,
    title: "A",
    transcript: "",
    source: { id, title: "Test", at: 1, unit: "Paragraph" },
    subjectId,
    language: "mr-IN",
    revision: 1,
  };
  await expect(saveDraft(note, new Blob())).rejects.toThrow("No audio");
  expect(await listNotes()).toHaveLength(0);
  await saveDraft(note, new Blob(["voice"]));
  await saveNote({ ...note, transcript: "कायदा" });
  await expect(saveNote(note)).rejects.toThrow("changed");
  await removeMaterial(id);
  await removeSubject(subjectId);
  const [current] = await listNotes();
  expect(current.source).toBeUndefined();
  expect(current.subjectId).toBe("");
  expect(current.transcript).toBe("कायदा");
  expect((await getRecording(current.id))?.audio.size).toBe(5);
  await deleteNote(current);
  expect(await getRecording(current.id)).toBeUndefined();
  expect(await listNotes()).toHaveLength(0);
});
