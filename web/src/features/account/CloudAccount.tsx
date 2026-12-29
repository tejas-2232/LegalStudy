import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { attachCloud, CloudLibrary, refreshCloud } from "../../storage/cloud";
import { snapshot, type RecordData } from "../../storage/backup";
import { db, linkLocalLibrary, message } from "../../storage/library";

const deviceKey = "lawloop-cloud-browser";
function browserId() {
  const existing = localStorage.getItem(deviceKey);
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(deviceKey, id);
  return id;
}

type Remote = NonNullable<Awaited<ReturnType<CloudLibrary["read"]>>>;
type Setup = {
  count: number;
  owner?: string;
  unavailable?: boolean;
};

async function localSummary(): Promise<Setup> {
  try {
    const tables = [
      db.subjects,
      db.materials,
      db.positions,
      db.notes,
      db.personalCards,
      db.reviews,
    ];
    return await db.transaction("r", [db.ownership, ...tables], async () => {
      const owner = (await db.ownership.get("library"))?.account;
      const counts = await Promise.all(tables.map((table) => table.count()));
      return { owner, count: counts.reduce((a, b) => a + b, 0) };
    });
  } catch {
    return { count: 0, unavailable: true };
  }
}

export function CloudAccount({
  client,
  user,
  account,
  email,
  controls,
  children,
}: {
  client: SupabaseClient;
  user: string;
  account: string;
  email: string;
  controls: ReactNode;
  children: (settings: ReactNode) => ReactNode;
}) {
  const [library] = useState(() => new CloudLibrary(client, user));
  const [remote, setRemote] = useState<Remote | null>();
  const [local, setLocal] = useState<Setup>();
  const [device, setDevice] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    library
      .read()
      .then(async (data) => {
        const setup = data?.sourceDevice ? undefined : await localSummary();
        if (mounted) {
          setDevice(browserId());
          setRemote(data);
          setLocal(setup);
        }
      })
      .catch((err) => {
        if (mounted) setError(message(err));
      });
    const refresh = () => {
      refreshCloud();
      void library
        .read()
        .then((data) => {
          if (mounted && data) setRemote(data);
        })
        .catch(() => {});
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [attempt, library]);

  async function create(importLocal: boolean) {
    if (busy || !device || !local) return;
    setBusy(true);
    setError("");
    setStatus(
      importLocal ? "Preparing your library…" : "Creating your library…",
    );
    try {
      let records: RecordData[] = [];
      if (importLocal) {
        await linkLocalLibrary(account);
        records = await snapshot();
      }
      await library.initialize(records, importLocal ? device : null, (done) =>
        setStatus(
          "Transferred " + done + " of " + records.length + " study items.",
        ),
      );
      setRemote(await library.read());
    } catch (err) {
      // A completed write may have reached Supabase even if the browser lost its response.
      const current = await library.read().catch(() => null);
      if (current) setRemote(current);
      setError(message(err));
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  async function verify() {
    if (busy || !device) return;
    setBusy(true);
    setError("");
    try {
      await library.verify(device, (done, total) =>
        setStatus("Checked " + done + " of " + total + " study files."),
      );
      setRemote(await library.read());
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  const migratable =
    !!local?.count && (!local.owner || local.owner === account);
  if (!remote || !device) {
    return (
      <main className="shell">
        <section className="hero">
          <h1>
            {remote === null
              ? "Set up your online library"
              : "Open your online library"}
          </h1>
          {error && <p role="alert">{error}</p>}
          {remote === null && local ? (
            <>
              {migratable ? (
                <p>
                  Upload {local.count} study items from this browser to {email}.
                  Keep this browser’s copy while you check your library on
                  another device.
                </p>
              ) : local.count ? (
                <p>
                  This browser’s library is linked to another account. You can
                  start a new online library for {email}.
                </p>
              ) : local.unavailable ? (
                <p>
                  This browser’s local library could not be read. Use your
                  original browser to transfer an existing library.
                </p>
              ) : (
                <p>
                  Start a new library for {email}. If you already study in
                  another browser, set up your online library there first.
                </p>
              )}
              <button
                className="primary"
                disabled={busy}
                onClick={() => void create(migratable)}
              >
                {migratable ? "Upload my library" : "Start a new library"}
              </button>
            </>
          ) : error ? (
            <button
              className="primary"
              onClick={() => {
                setError("");
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          ) : (
            <p role="status">Opening your library…</p>
          )}
          {status && <p role="status">{status}</p>}
          {!busy && controls}
        </section>
      </main>
    );
  }

  const migration = (remote.sourceDevice || migratable || error) && (
    <section aria-label="Library transfer">
      <h3>Library transfer</h3>
      {!remote.sourceDevice ? (
        remote.records.length ? (
          <p>
            This account already has study items online. This browser’s older
            library has been kept as a separate copy.
          </p>
        ) : migratable ? (
          <>
            <p>
              Upload {local?.count} study items from this browser to {email}.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void create(true)}
            >
              Upload my library
            </button>
          </>
        ) : null
      ) : remote.verifiedAt ? (
        <p>
          Verified on another browser. The original browser copy has been kept.
        </p>
      ) : remote.sourceDevice === device ? (
        <p>
          Sign in with {email} on your other device. Open a reading, a note, and
          your flashcards, then choose Verify transfer in Settings.
        </p>
      ) : (
        <>
          <p>
            Open a reading, a note, and your flashcards to confirm they look
            right. Verify transfer checks that the uploaded files can be
            retrieved.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => void verify()}
          >
            Verify transfer
          </button>
        </>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
  return (
    <OnlineStudy library={library}>
      {children(
        <>
          <section aria-label="Google account">
            <h3>Google account</h3>
            {controls}
          </section>
          {migration}
        </>,
      )}
    </OnlineStudy>
  );
}

function OnlineStudy({
  library,
  children,
}: {
  library: CloudLibrary;
  children: ReactNode;
}) {
  const [attached, setAttached] = useState(false);
  useEffect(() => {
    const detach = attachCloud(library);
    setAttached(true);
    return detach;
  }, [library]);
  return attached ? (
    children
  ) : (
    <main className="shell">
      <p role="status">Opening your library…</p>
    </main>
  );
}
