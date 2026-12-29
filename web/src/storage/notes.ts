import { onlineLibrary } from "./cloud";
import { db, LibraryError } from "./library";
import { guides } from "../features/library/guides";

export const languages = {
  "en-IN": "English",
  "hi-IN": "हिन्दी · Hindi",
  "mr-IN": "मराठी · Marathi",
};
export type Language = keyof typeof languages;
export interface Source {
  id: string;
  title: string;
  at: number;
  unit: "Page" | "Paragraph";
}
export interface Note {
  id: string;
  title: string;
  subjectId: string;
  source?: Source;
  created: number;
  revision: number;
  language: Language;
  transcript: string;
  english?: string;
  draft: boolean;
}
export interface Recording {
  id: string;
  audio: Blob;
}

export async function listNotes() {
  const cloud = onlineLibrary();
  if (!cloud) return db.notes.orderBy("created").reverse().toArray();
  return (await cloud.view())
    .list("note")
    .map(({ row }) => row)
    .sort((a, b) => b.created - a.created);
}
export async function getNote(id: string) {
  const cloud = onlineLibrary();
  return cloud ? (await cloud.view()).get("note", id)?.row : db.notes.get(id);
}
export async function getRecording(id: string): Promise<Recording | undefined> {
  const cloud = onlineLibrary();
  if (!cloud) return db.recordings.get(id);
  const path = (await cloud.view()).record("note", id)?.path;
  return path ? { id, audio: await cloud.download(path) } : undefined;
}

async function resolveLinks(
  note: Note,
  hasDocument: (id: string) => unknown,
  hasSubject: (id: string) => unknown,
) {
  const saved = { ...note };
  if (
    saved.source &&
    !guides.some((guide) => guide.id === saved.source?.id) &&
    !(await hasDocument(saved.source.id))
  )
    saved.source = undefined;
  if (saved.subjectId && !(await hasSubject(saved.subjectId)))
    saved.subjectId = "";
  return saved;
}

export async function saveDraft(note: Note, audio: Blob) {
  if (!audio.size)
    throw new LibraryError("No audio captured. Please record again.");
  const cloud = onlineLibrary();
  if (cloud)
    return cloud.edit(async (data) => {
      if (data.get("note", note.id))
        throw new LibraryError("This recording is already saved.");
      const row = await resolveLinks(
        note,
        (id) => data.get("document", id),
        (id) => data.get("subject", id),
      );
      const entry = { kind: "note" as const, row };
      data.put(entry, await cloud.upload(entry, audio));
      return row;
    });
  return db.transaction(
    "rw",
    [db.notes, db.recordings, db.materials, db.subjects],
    async () => {
      const saved = await resolveLinks(
        note,
        (id) => db.materials.get(id),
        (id) => db.subjects.get(id),
      );
      await db.recordings.add({ id: note.id, audio });
      await db.notes.add(saved);
      return saved;
    },
  );
}

function checkRevision(note: Note, current?: Note) {
  if (current?.revision !== note.revision)
    throw new LibraryError(
      "This note changed in another window. Close and reopen it before editing.",
    );
}
export async function saveNote(note: Note) {
  const saved = {
    ...note,
    title: note.title.trim() || "Voice note",
    draft: false,
    revision: note.revision + 1,
  };
  const cloud = onlineLibrary();
  if (cloud)
    return cloud.edit((data) => {
      checkRevision(note, data.get("note", note.id)?.row);
      if (note.subjectId && !data.get("subject", note.subjectId))
        throw new LibraryError("Subject removed. Choose another subject.");
      data.put({ kind: "note", row: saved });
      return saved;
    });
  return db.transaction("rw", db.notes, db.subjects, async () => {
    checkRevision(note, await db.notes.get(note.id));
    if (note.subjectId && !(await db.subjects.get(note.subjectId)))
      throw new LibraryError("Subject removed. Choose another subject.");
    await db.notes.put(saved);
    return saved;
  });
}
export async function deleteNote(note: Note) {
  const cloud = onlineLibrary();
  if (cloud)
    return cloud.edit((data) => {
      checkRevision(note, data.get("note", note.id)?.row);
      data.remove("note", note.id);
    });
  await db.transaction("rw", db.notes, db.recordings, async () => {
    checkRevision(note, await db.notes.get(note.id));
    await db.notes.delete(note.id);
    await db.recordings.delete(note.id);
  });
}
