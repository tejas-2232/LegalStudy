import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import {
  addMaterial,
  getBody,
  loadLibrary,
  move,
  remember,
  removeMaterial,
  removeSubject,
  saveSubject,
} from "./library";

test("subject names are unique and removing one retains material", async () => {
  const id = await saveSubject("  Family   Law ");
  await expect(saveSubject("family law")).rejects.toThrow("already exists");
  await saveSubject("Family Law I", id);
  const item = await addMaterial("Reading", id, "पहिला\n\nदुसरा");
  expect((await getBody(item))?.content).toEqual(["पहिला", "दुसरा"]);
  await removeSubject(id);
  expect((await loadLibrary()).materials[0].subjectId).toBe("");
  await expect(move(item, id)).rejects.toThrow("removed");
  await remember(item, 2);
  expect((await loadLibrary()).positions[0].at).toBe(2);
  await removeMaterial(item);
  await remember(item, 1);
  expect(await getBody(item)).toBeUndefined();
  expect((await loadLibrary()).positions).toHaveLength(0);
});
test("concurrent duplicates create one document", async () => {
  const results = await Promise.allSettled([
    addMaterial("One", "", "same"),
    addMaterial("Two", "", "same"),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect((await loadLibrary()).materials).toHaveLength(1);
});
test("empty inputs, invalid PDF and oversized imports fail before saving", async () => {
  await expect(addMaterial(" ", "", "test")).rejects.toThrow("title");
  await expect(addMaterial("Test", "", " ")).rejects.toThrow("text");
  await expect(
    addMaterial("Bad", "", new File(["wrong"], "bad.pdf")),
  ).rejects.toThrow("Invalid PDF");
  await expect(
    addMaterial(
      "Big",
      "",
      new File([new Uint8Array(21 * 1024 * 1024)], "big.pdf"),
    ),
  ).rejects.toThrow("20 MB");
});
