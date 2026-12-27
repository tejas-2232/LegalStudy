import { useState } from "react";
import { exportBackup, inspectBackup, restoreBackup } from "../storage/backup";
import { message } from "../storage/library";

export function Backup() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [previous, setPrevious] = useState<File>();
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof inspectBackup>>>();
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  function download(changes: boolean) {
    void run(async () => {
      const { file, count } = await exportBackup(
        changes ? previous : undefined,
      );
      if (!count && changes) {
        setNotice("There are no new or changed items to back up.");
        return;
      }
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "Lawloop-" +
        (changes ? "changes-" : "full-") +
        new Date().toISOString().replace(/[:.]/g, "-") +
        ".lawloop";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setNotice(
        "Download requested. Verify the file is in Downloads and keep it private.",
      );
    });
  }

  return (
    <section aria-label="Backup and restore">
      <h3>Backup and restore</h3>
      <p>
        Save a private copy of this browser’s library, including PDFs, voice
        notes and flashcard reviews.
      </p>
      <button disabled={busy} onClick={() => download(false)}>
        Download full backup
      </button>
      <details>
        <summary>Back up changes</summary>
        <p>
          Choose your latest backup from this browser. Keep the full backup and
          all change files together.
        </p>
        <label>
          Previous backup{" "}
          <input
            type="file"
            accept=".lawloop"
            disabled={busy}
            onChange={(event) => setPrevious(event.target.files?.[0])}
          />
        </label>
        <button disabled={busy || !previous} onClick={() => download(true)}>
          Download changes
        </button>
      </details>
      <details>
        <summary>Restore backup</summary>
        <p>
          Start with the full backup, then add change files in order. Existing
          notes stay intact. A changed note is kept as a separate version.
        </p>
        <label>
          Backup to restore{" "}
          <input
            type="file"
            accept=".lawloop"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              setPreview(undefined);
              if (file)
                void run(async () => setPreview(await inspectBackup(file)));
            }}
          />
        </label>
        {preview && (
          <>
            <p role="status">
              {preview.header.kind === "full"
                ? "Full backup"
                : "Changes backup"}{" "}
              with{" "}
              {
                preview.records.filter((record) => record.entry.kind === "note")
                  .length
              }{" "}
              voice notes and{" "}
              {
                preview.records.filter(
                  (record) => record.entry.kind === "document",
                ).length
              }{" "}
              readings ({preview.records.length} total items).
            </p>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await restoreBackup(preview);
                  setPreview(undefined);
                  setNotice(
                    `Restored ${result.added} items, including ${result.copies} separate note versions. Skipped ${result.skipped} duplicates and kept ${result.conflicts} existing items that differed.`,
                  );
                })
              }
            >
              Confirm restore
            </button>{" "}
            <button disabled={busy} onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </>
        )}
      </details>
      {busy && <p role="status">Working on your backup…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
