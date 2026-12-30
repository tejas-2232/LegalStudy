import type { SupabaseClient } from "@supabase/supabase-js";
import { createContext, useContext, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { z } from "zod";
import { libraryEntry, type Entry } from "./recordSchema";
import type { RecordData } from "./backup";
import { searchContractAct } from "./contractSearch";

export const cloudEnabled =
  import.meta.env.VITE_LAWLOOP_CLOUD_LIBRARY === "true";
const bucket = "lawloop-library";
const recordSchema = z.object({
  entry: libraryEntry,
  path: z.string().nullable(),
});
type Stored = z.infer<typeof recordSchema>;
const remoteSchema = z.object({
  generation: z.number().int().positive(),
  sourceDevice: z.string().uuid().nullable(),
  verifiedAt: z.string().nullable(),
  records: z.array(recordSchema),
});
type Remote = z.infer<typeof remoteSchema>;
type Kind = Entry["kind"];
const recordKey = (kind: Kind, id: string) => kind + ":" + id;
const key = (entry: Entry) => recordKey(entry.kind, entry.row.id);

export class CloudError extends Error {}
const connectionError = () =>
  new CloudError(
    "Could not reach your online library. Check your connection and try again.",
  );
const changedError = () =>
  new CloudError(
    "Your library changed on another device. Reopen this item and try again.",
  );

function libraryRequestError(
  operation: "open" | "save",
  status: number,
  error: { code: string; message: string },
) {
  if (error.code === "40001") return changedError();
  if (status === 401 || error.message === "Account changed")
    return new CloudError("Sign in again to use your online library.");
  if (error.code === "PGRST202" || error.code === "42883")
    return new CloudError(
      "Online library setup is incomplete. Check that the Supabase migration was applied to this project.",
    );
  if (error.code === "22023" && error.message === "Study file is missing")
    return new CloudError(
      "The library could not find an uploaded file. Retry the transfer from this browser.",
    );
  if (!status || status === 502 || status === 503 || status === 504)
    return connectionError();
  const code = /^[A-Z0-9]{5,10}$/.test(error.code) ? error.code : status;
  return new CloudError(
    `Could not ${operation} your online library. Supabase error ${code}.`,
  );
}

export async function digestBytes(data: ArrayBuffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

export class CloudChanges {
  private readonly records: Map<string, Stored>;
  readonly changes = new Map<string, Stored>();
  readonly removals = new Map<string, { kind: Kind; id: string }>();

  constructor(records: Stored[]) {
    this.records = new Map(
      records.map((record) => [key(record.entry), record]),
    );
  }
  record(kind: Kind, id: string) {
    return this.records.get(recordKey(kind, id));
  }
  get<K extends Kind>(kind: K, id: string) {
    return this.record(kind, id)?.entry as
      Extract<Entry, { kind: K }> | undefined;
  }
  list<K extends Kind>(kind: K) {
    return Array.from(this.records.values(), ({ entry }) => entry).filter(
      (entry): entry is Extract<Entry, { kind: K }> => entry.kind === kind,
    );
  }
  put(entry: Entry, path = this.records.get(key(entry))?.path ?? null) {
    const record = { entry, path };
    const id = key(entry);
    this.records.set(id, record);
    this.changes.set(id, record);
    this.removals.delete(id);
  }
  remove(kind: Kind, id: string) {
    const record = recordKey(kind, id);
    if (!this.records.delete(record)) return;
    this.changes.delete(record);
    this.removals.set(record, { kind, id });
  }
}

export class CloudLibrary {
  private queue: Promise<unknown> = Promise.resolve();
  private pending?: Promise<Remote | null>;
  readonly drafts = new Map<string, { id: string; fields: string[] }>();

  constructor(
    private readonly client: SupabaseClient,
    readonly owner: string,
  ) {}

  searchContractAct(query: string, signal: AbortSignal) {
    return searchContractAct(this.client, query, signal);
  }

  read(): Promise<Remote | null> {
    if (this.pending) return this.pending;
    this.pending = this.fetchLibrary().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  private async fetchLibrary() {
    const { data, error, status } = await this.client.rpc(
      "lawloop_read_library",
      {
        expected_owner: this.owner,
      },
    );
    if (error) throw libraryRequestError("open", status, error);
    if (data === null) return null;
    const result = remoteSchema.safeParse(data);
    if (!result.success)
      throw new CloudError("Your online library could not be read.");
    return result.data;
  }

  async view() {
    const remote = await this.read();
    if (!remote) throw connectionError();
    return new CloudChanges(remote.records);
  }

  private async write(
    base: number,
    edits: CloudChanges,
    device: string | null = null,
  ) {
    const { error, status } = await this.client.rpc("lawloop_write_library", {
      expected_owner: this.owner,
      base_generation: base,
      changes: [...edits.changes.values()],
      removals: [...edits.removals.values()],
      migration_device: device,
    });
    if (error) {
      refreshCloud();
      throw libraryRequestError("save", status, error);
    }
    // Refresh queries after any read that started before this commit.
    await this.pending?.catch(() => {});
    refreshCloud();
  }

  edit<T>(apply: (edits: CloudChanges) => Promise<T> | T): Promise<T> {
    const result = this.queue.then(async () => {
      const before = await this.read();
      if (!before) throw connectionError();
      const edits = new CloudChanges(before.records);
      const value = await apply(edits);
      if (edits.changes.size || edits.removals.size) {
        await this.write(before.generation, edits);
        const removedPaths = before.records.flatMap(({ entry, path }) =>
          path && edits.record(entry.kind, entry.row.id)?.path !== path
            ? [path]
            : [],
        );
        if (removedPaths.length)
          await this.client.storage
            .from(bucket)
            .remove(removedPaths)
            .catch(() => {});
      }
      return value;
    });
    this.queue = result.catch(() => {});
    return result;
  }

  async download(path: string) {
    if (!path.startsWith(this.owner + "/")) throw connectionError();
    const { data, error } = await this.client.storage
      .from(bucket)
      .download(path, {}, { cache: "no-store" });
    if (error || !data)
      throw new CloudError(
        "Could not open this file. Check your connection and try again.",
      );
    return data;
  }

  private async checkFile(path: string) {
    const data = await this.download(path);
    if (
      (await digestBytes(await data.arrayBuffer())) !== path.split("/").at(-1)
    )
      throw new CloudError("A study file did not match the saved copy.");
  }

  async upload(entry: Entry, file: Blob, verify = false) {
    const hash = await digestBytes(await file.arrayBuffer());
    const path = [this.owner, entry.kind, entry.row.id, hash].join("/");
    const { error } = await this.client.storage
      .from(bucket)
      .upload(path, file, {
        upsert: false,
        cacheControl: "0",
        contentType: file.type || "application/octet-stream",
      });
    if (verify || error) {
      try {
        await this.checkFile(path);
      } catch {
        throw new CloudError(
          "Could not upload a study file. Check your connection and Supabase storage limits, then retry.",
        );
      }
    }
    return path;
  }

  async initialize(
    records: RecordData[],
    device: string | null,
    progress: (done: number) => void,
  ) {
    const edits = new CloudChanges([]);
    const current = await this.read();
    if (current && (!device || current.sourceDevice || current.records.length))
      throw new CloudError(
        "This account already has an online library. The browser copy is still available.",
      );
    if (records.length > 10000)
      throw new CloudError(
        "This library is too large for one transfer. Your browser copy has been kept.",
      );
    // Reuse the exact legacy IDs so anchors, note links and review history survive.
    for (const [index, { entry: original, blob }] of records.entries()) {
      const entry = libraryEntry.parse(original);
      let body = blob;
      if (entry.kind === "document" && entry.paragraphs) {
        body = textBody(entry.paragraphs);
        delete entry.paragraphs;
      }
      const path = body.size ? await this.upload(entry, body, true) : null;
      edits.put(entry, path);
      progress(index + 1);
    }
    await this.write(current?.generation ?? 0, edits, device);
  }

  async verify(
    device: string,
    progress: (done: number, total: number) => void,
  ) {
    const current = await this.read();
    if (!current?.sourceDevice || current.sourceDevice === device)
      throw new CloudError(
        "Open your library on a different browser to verify the transfer.",
      );
    const paths = current.records.flatMap(({ path }) => (path ? [path] : []));
    progress(0, paths.length);
    for (const [index, path] of paths.entries()) {
      await this.checkFile(path);
      progress(index + 1, paths.length);
    }
    const { error } = await this.client.rpc("lawloop_verify_library", {
      expected_owner: this.owner,
      expected_generation: current.generation,
      verifier: device,
    });
    if (error) throw changedError();
  }
}

export const textBody = (paragraphs: string[]) =>
  new Blob([JSON.stringify(paragraphs)], { type: "application/json" });

type StudyStorage = CloudLibrary | "browser";
let active: StudyStorage | undefined;

export const OnlineStudyContext = createContext(false);
export function useOnlineStudy() {
  return useContext(OnlineStudyContext);
}

export function attachStudyStorage(storage: StudyStorage) {
  active = storage;
  return () => {
    if (active === storage) active = undefined;
    if (storage !== "browser") storage.drafts.clear();
  };
}
export function onlineLibrary() {
  if (!cloudEnabled || active === "browser") return undefined;
  if (!active) throw connectionError();
  return active;
}

let version = 0;
const observers = new Set<() => void>();
export function refreshCloud() {
  version++;
  for (const observe of observers) observe();
}
function subscribe(observe: () => void) {
  observers.add(observe);
  return () => {
    observers.delete(observe);
  };
}
const getVersion = () => version;
export function useStudyQuery<T>(query: () => Promise<T>) {
  const revision = useSyncExternalStore(subscribe, getVersion);
  return useLiveQuery(query, [revision]);
}
