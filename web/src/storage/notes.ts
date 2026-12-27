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

export const listNotes = () => db.notes.orderBy("created").reverse().toArray();
export const getRecording = (id: string) => db.recordings.get(id);

export async function saveDraft(note: Note, audio: Blob) {
  if (!audio.size)
    throw new LibraryError("No audio captured. Please record again.");
  return db.transaction(
    "rw",
    [db.notes, db.recordings, db.materials, db.subjects],
    async () => {
      const saved = { ...note };
      if (
        saved.source &&
        !guides.some((g) => g.id === saved.source?.id) &&
        !(await db.materials.get(saved.source.id))
      )
        saved.source = undefined;
      if (saved.subjectId && !(await db.subjects.get(saved.subjectId)))
        saved.subjectId = "";
      await db.recordings.add({ id: note.id, audio });
      await db.notes.add(saved);
      return saved;
    },
  );
}

async function checkRevision(note: Note) {
  if ((await db.notes.get(note.id))?.revision !== note.revision)
    throw new LibraryError(
      "This note changed in another window. Close and reopen it before editing.",
    );
}
export async function saveNote(note: Note) {
  return db.transaction("rw", db.notes, db.subjects, async () => {
    await checkRevision(note);
    if (note.subjectId && !(await db.subjects.get(note.subjectId)))
      throw new LibraryError("Subject removed. Choose another subject.");
    const saved = {
      ...note,
      title: note.title.trim() || "Voice note",
      draft: false,
      revision: note.revision + 1,
    };
    await db.notes.put(saved);
    return saved;
  });
}
export async function deleteNote(note: Note) {
  await db.transaction("rw", db.notes, db.recordings, async () => {
    await checkRevision(note);
    await db.notes.delete(note.id);
    await db.recordings.delete(note.id);
  });
}
