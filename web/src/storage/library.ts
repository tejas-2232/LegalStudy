import Dexie, { type EntityTable } from "dexie";

export interface Subject {
  id: string;
  name: string;
  key: string;
}
export interface Material {
  id: string;
  title: string;
  subjectId: string;
  kind: "PDF" | "Text";
  count: number;
  hash: string;
  bytes: number;
  created: number;
}
export interface Position {
  id: string;
  at: number;
  opened: number;
}
type Body = { id: string; content: Blob | string[] };
export const db = new Dexie("LegalStudy") as Dexie & {
  ownership: EntityTable<{ id: "library"; account: string }, "id">;
  personalCards: EntityTable<import("./personalCards").PersonalCard, "id">;
  cardDrafts: EntityTable<{ id: string; fields: string[] }, "id">;
  reviews: EntityTable<import("./reviews").Review, "id">;
  notes: EntityTable<import("./notes").Note, "id">;
  recordings: EntityTable<import("./notes").Recording, "id">;
  subjects: EntityTable<Subject, "id">;
  materials: EntityTable<Material, "id">;
  bodies: EntityTable<Body, "id">;
  positions: EntityTable<Position, "id">;
};
db.version(1).stores({
  subjects: "id,&key",
  materials: "id,&hash,subjectId",
  bodies: "id",
  positions: "id,opened",
});

db.version(2).stores({
  notes: "id,created,subjectId,source.id",
  recordings: "id",
});

db.version(4).stores({ reviews: "id,cardId" });

db.version(5).stores({ personalCards: "id", cardDrafts: "id" });

db.version(6).stores({ ownership: "id" });

export async function linkLocalLibrary(account: string) {
  await db.transaction("rw", db.ownership, async () => {
    const current = await db.ownership.get("library");
    if (current?.account === account) return;
    if (current) throw new LibraryError("This library is already linked.");
    await db.ownership.add({ id: "library", account });
  });
}

export class LibraryError extends Error {}
export function message(err: unknown) {
  if (err instanceof LibraryError) return err.message;
  if (err instanceof Error && err.name === "QuotaExceededError")
    return "Storage is full. Free some space and try again.";
  return "Could not use browser storage. Check your site data permissions and free space.";
}

export async function loadLibrary() {
  return db.transaction(
    "r",
    db.subjects,
    db.materials,
    db.positions,
    async () => ({
      subjects: await db.subjects.orderBy("key").toArray(),
      materials: (await db.materials.toArray()).sort(
        (a, b) => b.created - a.created,
      ),
      positions: await db.positions.orderBy("opened").reverse().toArray(),
    }),
  );
}
export type Library = Awaited<ReturnType<typeof loadLibrary>>;

export async function saveSubject(
  input: string,
  id: string = crypto.randomUUID(),
) {
  const name = input.trim().replace(/\s+/g, " ");
  if (!name) throw new LibraryError("Enter a subject name.");
  try {
    await db.subjects.put({ id, name, key: name.normalize().toLowerCase() });
  } catch (e) {
    if (e instanceof Error && e.name === "ConstraintError")
      throw new LibraryError("This subject already exists.");
    throw e;
  }
  return id;
}
export async function removeSubject(id: string) {
  await db.transaction("rw", db.subjects, db.materials, db.notes, async () => {
    await db.notes
      .where("subjectId")
      .equals(id)
      .modify((note) => {
        note.subjectId = "";
        note.revision++;
      });
    await db.materials.where("subjectId").equals(id).modify({ subjectId: "" });
    await db.subjects.delete(id);
  });
}
async function checkSubject(id: string) {
  if (id && !(await db.subjects.get(id)))
    throw new LibraryError("Subject removed. Please select another subject.");
}
export async function move(id: string, subjectId: string) {
  await db.transaction("rw", db.subjects, db.materials, async () => {
    await checkSubject(subjectId);
    await db.materials.update(id, { subjectId });
  });
}

const MB = 1024 * 1024;
export async function addMaterial(
  title: string,
  subjectId: string,
  source: string | File,
) {
  if (!title.trim()) throw new LibraryError("Enter a title.");
  const text = typeof source === "string";
  const blob = text ? new Blob([source.trim()]) : source;
  if (!blob.size)
    throw new LibraryError("Add some text or choose a non-empty PDF.");
  if (blob.size > 20 * MB)
    throw new LibraryError("Choose a file smaller than 20 MB.");
  const data = await blob.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
  const content = text
    ? source
        .trim()
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    : blob;
  let count: number;
  if (Array.isArray(content)) {
    count = content.length;
    if (count > 5000)
      throw new LibraryError(
        "Split this text into readings of up to 5,000 paragraphs.",
      );
  } else {
    if (!new TextDecoder().decode(data.slice(0, 1024)).includes("%PDF-"))
      throw new LibraryError("Invalid PDF. Choose another file.");
    const { inspectPdf } = await import("../features/library/pdf");
    count = await inspectPdf(data);
  }
  const id = crypto.randomUUID();
  await db.transaction("rw", db.subjects, db.materials, db.bodies, async () => {
    await checkSubject(subjectId);
    const duplicate = await db.materials.where("hash").equals(hash).first();
    if (duplicate)
      throw new LibraryError(
        "Already in your library as “" + duplicate.title + "”.",
      );
    const used = (await db.materials.toArray()).reduce(
      (total, item) => total + item.bytes,
      0,
    );
    if (used + blob.size > 100 * MB)
      throw new LibraryError(
        "Library limit of 100 MB reached. Remove a document before trying again.",
      );
    await db.materials.add({
      id,
      title: title.trim(),
      subjectId,
      kind: text ? "Text" : "PDF",
      count,
      hash,
      bytes: blob.size,
      created: Date.now(),
    });
    await db.bodies.add({ id, content });
  });
  return id;
}
export const getBody = (id: string) => db.bodies.get(id);
export async function removeMaterial(id: string) {
  await db.transaction(
    "rw",
    db.materials,
    db.bodies,
    db.positions,
    db.notes,
    async () => {
      await db.notes
        .where("source.id")
        .equals(id)
        .modify((note) => {
          delete note.source;
          note.revision++;
        });
      await db.materials.delete(id);
      await db.bodies.delete(id);
      await db.positions.delete(id);
    },
  );
}
export async function remember(id: string, at: number, guide = false) {
  await db.transaction("rw", db.materials, db.positions, async () => {
    if (!guide && !(await db.materials.get(id))) return;
    await db.positions.put({ id, at, opened: Date.now() });
  });
}
