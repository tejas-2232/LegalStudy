import { z } from "zod";
import { guides } from "../features/library/guides";
import { personalCardSchema } from "./personalCards";
import { db, LibraryError } from "./library";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const assignment = z.union([id, z.literal("")]);
const integer = z.number().int().nonnegative().safe();
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const subject = z.object({ id, name: z.string(), key: z.string() });
const material = z.object({
  id,
  title: z.string(),
  subjectId: assignment,
  kind: z.enum(["PDF", "Text"]),
  count: integer.positive(),
  hash: digest,
  bytes: integer,
  created: integer,
});
const position = z.object({ id, at: integer.positive(), opened: integer });
const note = z.object({
  id,
  title: z.string(),
  subjectId: assignment,
  created: integer,
  revision: integer.positive(),
  language: z.enum(["en-IN", "hi-IN", "mr-IN"]),
  transcript: z.string(),
  english: z.string().optional(),
  draft: z.boolean(),
  source: z
    .object({
      id,
      title: z.string(),
      at: integer.positive(),
      unit: z.enum(["Page", "Paragraph"]),
    })
    .optional(),
});
const review = z.object({
  id,
  cardId: id,
  at: integer.max(8_640_000_000_000_000),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});
const entry = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("subject"), row: subject }),
  z.object({
    kind: z.literal("document"),
    row: material,
    paragraphs: z.array(z.string()).max(5000).optional(),
  }),
  z.object({ kind: z.literal("position"), row: position }),
  z.object({ kind: z.literal("note"), row: note }),
  z.object({ kind: z.literal("review"), row: review }),
  z.object({ kind: z.literal("card"), row: personalCardSchema }),
]);
type Entry = z.infer<typeof entry>;
const index = z.record(
  z
    .string()
    .regex(
      /^(subject|document|position|note|review|card):[a-zA-Z0-9_-]{1,100}$/,
    ),
  digest,
);
const manifest = z.object({
  version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  kind: z.enum(["full", "changes"]),
  inventory: index,
  previous: index.optional(),
  records: z
    .array(
      z.object({
        entry,
        size: integer,
        mime: z.string().max(200),
        hash: digest,
      }),
    )
    .max(20000),
});
type Manifest = z.infer<typeof manifest>;
type RecordData = { entry: Entry; blob: Blob };
const mb = 1024 * 1024;
const maxHeader = 16 * mb;
const maxArchive = 256 * mb;
const encoder = new TextEncoder();
const key = (entry: Entry) => entry.kind + ":" + entry.row.id;
function valid(
  condition: unknown,
  message = "This backup is damaged or uses an unsupported format.",
): asserts condition {
  if (!condition) throw new LibraryError(message);
}

async function hash(data: Uint8Array<ArrayBuffer> | ArrayBuffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
async function fingerprint(data: RecordData) {
  const { blob, entry } = data;
  const binary = blob.size ? await hash(await blob.arrayBuffer()) : "";
  return hash(
    encoder.encode(JSON.stringify([entrySchema(entry), blob.type, binary])),
  );
}
const entrySchema = (data: Entry) => entry.parse(data);

const tables = [
  db.subjects,
  db.materials,
  db.bodies,
  db.positions,
  db.notes,
  db.recordings,
  db.reviews,
  db.personalCards,
];
const empty = new Blob();
async function snapshot(): Promise<RecordData[]> {
  return db.transaction("r", tables, async () => {
    const [
      subjects,
      materials,
      bodies,
      positions,
      notes,
      recordings,
      reviews,
      cards,
    ] = await Promise.all([
      db.subjects.toArray(),
      db.materials.toArray(),
      db.bodies.toArray(),
      db.positions.toArray(),
      db.notes.toArray(),
      db.recordings.toArray(),
      db.reviews.toArray(),
      db.personalCards.toArray(),
    ]);
    const content = new Map(bodies.map((b) => [b.id, b.content]));
    const audio = new Map(recordings.map((r) => [r.id, r.audio]));
    return [
      ...subjects.map((row) => ({
        entry: { kind: "subject" as const, row },
        blob: empty,
      })),
      ...materials.map((row) => {
        const body = content.get(row.id);
        valid(body, "A document is missing its contents.");
        return Array.isArray(body)
          ? {
              entry: { kind: "document" as const, row, paragraphs: body },
              blob: empty,
            }
          : { entry: { kind: "document" as const, row }, blob: body };
      }),
      ...positions.map((row) => ({
        entry: { kind: "position" as const, row },
        blob: empty,
      })),
      ...cards.map((row) => ({
        entry: { kind: "card" as const, row },
        blob: empty,
      })),
      ...reviews.map((row) => ({
        entry: { kind: "review" as const, row },
        blob: empty,
      })),
      ...notes.map((row) => {
        const blob = audio.get(row.id);
        valid(blob?.size, "A voice note is missing its recording.");
        return { entry: { kind: "note" as const, row }, blob: blob! };
      }),
    ];
  });
}

export async function exportBackup(previousFile?: Blob) {
  const previous = previousFile
    ? (await inspectBackup(previousFile)).header.inventory
    : undefined;
  const records = await snapshot();
  const header: Manifest = {
    version: 3,
    kind: previous ? "changes" : "full",
    inventory: {},
    previous,
    records: [],
  };
  const parts: Blob[] = [];
  for (const data of records) {
    const hash = await fingerprint(data);
    const recordKey = key(data.entry);
    header.inventory[recordKey] = hash;
    if (previous?.[recordKey] === hash) continue;
    header.records.push({
      entry: data.entry,
      hash,
      size: data.blob.size,
      mime: data.blob.type,
    });
    parts.push(data.blob);
  }
  const metadata = encoder.encode(JSON.stringify(header));
  valid(
    records.length <= 20000 && metadata.length <= maxHeader,
    "This library exceeds the backup metadata limit.",
  );
  const prefix = new ArrayBuffer(4);
  new DataView(prefix).setUint32(0, metadata.length);
  const file = new Blob([prefix, metadata, ...parts], {
    type: "application/octet-stream",
  });
  valid(file.size <= maxArchive, "This backup exceeds 256 MB.");
  return { file, count: parts.length };
}

export async function inspectBackup(file: Blob) {
  valid(
    file.size >= 4 && file.size <= maxArchive,
    "Choose a Lawloop backup up to 256 MB.",
  );
  const length = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(
    0,
  );
  valid(length > 0 && length <= maxHeader && 4 + length <= file.size);
  let json: unknown;
  try {
    json = JSON.parse(await file.slice(4, 4 + length).text());
  } catch {
    valid(false);
  }
  const parsed = manifest.safeParse(json);
  valid(parsed.success);
  const header = parsed.data;
  valid((header.kind === "changes") === Boolean(header.previous));
  const seen = new Set<string>();
  let offset = 4 + length;
  const records = [];
  for (const record of header.records) {
    const { entry, size, mime, hash } = record;
    valid(header.version >= 2 || entry.kind !== "review");
    valid(header.version >= 3 || entry.kind !== "card");
    const recordKey = key(entry);
    valid(
      !seen.has(recordKey) &&
        header.inventory[recordKey] === hash &&
        offset + size <= file.size,
    );
    seen.add(recordKey);
    const blob = file.slice(offset, offset + size, mime);
    offset += size;
    if (entry.kind === "document") {
      if (entry.row.kind === "Text")
        valid(!size && entry.paragraphs?.length === entry.row.count);
      else
        valid(
          !entry.paragraphs &&
            size === entry.row.bytes &&
            size <= 20 * mb &&
            entry.row.count <= 300 &&
            (await blob.slice(0, 1024).text()).includes("%PDF-"),
        );
    } else if (entry.kind === "note") {
      valid(size && /^(audio|video)\/[a-z0-9.+-]+(?:;[^\r\n]*)?$/i.test(mime));
    } else valid(!size);
    valid((await fingerprint({ entry, blob })) === hash);
    records.push({ entry, blob, hash });
  }
  valid(
    offset === file.size &&
      Object.keys(header.inventory).every(
        (k) => seen.has(k) === (header.inventory[k] !== header.previous?.[k]),
      ),
  );
  valid(
    Object.keys(header.inventory).length <= 20000 &&
      Object.keys(header.previous ?? {}).length <= 20000,
  );
  return { header, records };
}

type Backup = Awaited<ReturnType<typeof inspectBackup>>;

export async function restoreBackup(backup: Backup) {
  const existing = await snapshot();
  const before = new Map(existing.map((data) => [key(data.entry), data]));
  const fingerprints = new Map<string, string>();
  for (const data of existing)
    fingerprints.set(key(data.entry), await fingerprint(data));
  return db.transaction("rw", tables, async () => {
    const now = await snapshot();
    // Refuse concurrent changes between comparison and the write transaction.
    valid(
      now.length === existing.length &&
        now.every(
          (data) =>
            JSON.stringify(data.entry) ===
            JSON.stringify(before.get(key(data.entry))?.entry),
        ),
      "The library changed. Try restoring again.",
    );
    if (backup.header.previous) {
      valid(
        Object.keys(backup.header.inventory).every(
          (k) =>
            backup.header.previous?.[k] !== backup.header.inventory[k] ||
            before.has(k),
        ),
        "Restore the full backup and any earlier change files first.",
      );
    }
    const result = { added: 0, skipped: 0, conflicts: 0, copies: 0 };
    const order = ["subject", "document", "position", "note", "card", "review"];
    const sorted = [...backup.records].sort(
      (a, b) => order.indexOf(a.entry.kind) - order.indexOf(b.entry.kind),
    );
    const target = (id: string) =>
      guides.some((g) => g.id === id) || db.materials.get(id);
    async function checkSubject(id: string) {
      valid(
        !id || (await db.subjects.get(id)),
        "A subject is missing. Restore the earlier backup first.",
      );
    }

    for (const { entry, blob, hash } of sorted) {
      const recordKey = key(entry);
      const existingHash = fingerprints.get(recordKey);
      if (existingHash === hash) {
        result.skipped++;
        continue;
      }
      if (existingHash && entry.kind !== "note") {
        result.conflicts++;
        continue;
      }
      switch (entry.kind) {
        case "card":
          await db.personalCards.add(entry.row);
          break;
        case "review":
          await db.reviews.add(entry.row);
          break;
        case "subject":
          if (await db.subjects.where("key").equals(entry.row.key).first()) {
            result.conflicts++;
            continue;
          }
          await db.subjects.add(entry.row);
          break;
        case "document":
          if (await db.materials.where("hash").equals(entry.row.hash).first()) {
            result.conflicts++;
            continue;
          }
          await checkSubject(entry.row.subjectId);
          await db.materials.add(entry.row);
          await db.bodies.add({
            id: entry.row.id,
            content: entry.paragraphs ?? blob,
          });
          break;
        case "position":
          valid(
            await target(entry.row.id),
            "A reading is missing. Restore the earlier backup first.",
          );
          await db.positions.add(entry.row);
          break;
        case "note": {
          const row = entry.row;
          const copyId = existingHash ? "backup-" + hash : row.id;
          if (existingHash && (await db.notes.get(copyId))) {
            result.skipped++;
            continue;
          }
          await checkSubject(row.subjectId);
          if (row.source)
            valid(
              await target(row.source.id),
              "A linked reading is missing. Restore the earlier backup first.",
            );
          await db.notes.add(
            existingHash
              ? { ...row, id: copyId, title: row.title + " (restored version)" }
              : row,
          );
          await db.recordings.add({ id: copyId, audio: blob });
          if (existingHash) result.copies++;
          break;
        }
      }
      result.added++;
    }
    return result;
  });
}
