import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import {
  attachStudyStorage,
  CloudLibrary,
  OnlineStudyContext,
  refreshCloud,
} from "../../storage/cloud";
import { AccountPage } from "./AccountWelcome";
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
  const [browserOnly, setBrowserOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (browserOnly) return;
    let mounted = true;
    void localSummary().then((setup) => {
      if (mounted) setLocal(setup);
    });
    library
      .read()
      .then((data) => {
        if (mounted) {
          setDevice(browserId());
          setRemote(data);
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
  }, [attempt, browserOnly, library]);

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

  const canUseBrowser =
    local && !local.unavailable && (!local.owner || local.owner === account);
  const migratable = canUseBrowser && local.count > 0;
  const googleAccount = (
    <section aria-label="Google account">
      <h3>Google account</h3>
      {controls}
    </section>
  );

  async function useBrowser() {
    if (busy || !canUseBrowser) return;
    setBusy(true);
    try {
      await linkLocalLibrary(account);
      setError("");
      setBrowserOnly(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  if (browserOnly) {
    return (
      <StudyWorkspace key="browser" storage="browser">
        {children(
          <>
            {googleAccount}
            <section aria-label="Library storage">
              <h3>Studying on this browser</h3>
              <p>New study items and edits stay in this browser.</p>
              <button
                onClick={() => {
                  setRemote(undefined);
                  setLocal(undefined);
                  setBrowserOnly(false);
                }}
              >
                Open online library setup
              </button>
            </section>
          </>,
        )}
      </StudyWorkspace>
    );
  }

  if (!remote || !device) {
    const pendingSetup = remote === null && device && local;
    return (
      <AccountPage
        title={
          pendingSetup
            ? "Set up your online library"
            : "Open your online library"
        }
        intro={
          pendingSetup ? (
            migratable ? (
              <>
                Upload {local.count} study items to {email}, or keep studying on
                this browser for now.
              </>
            ) : local.count ? (
              <>
                This browser’s library is linked to another account. You can
                start a new online library for {email}.
              </>
            ) : local.unavailable ? (
              <>
                This browser’s local library could not be read. Use your
                original browser to transfer any existing materials.
              </>
            ) : (
              <>
                Start a new library for {email}. If you study in another
                browser, transfer your library from there first.
              </>
            )
          ) : undefined
        }
        note="Your original browser copy stays in place after a transfer."
      >
        {error && <p role="alert">{error}</p>}
        {pendingSetup ? (
          <button
            className="primary"
            disabled={busy}
            onClick={() => void create(Boolean(migratable))}
          >
            {migratable ? "Upload my library" : "Start a new library"}
          </button>
        ) : error ? (
          <button
            className="primary"
            disabled={busy}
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
        {canUseBrowser && (local.count > 0 || pendingSetup || error) && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void useBrowser()}
          >
            Keep studying on this browser
          </button>
        )}
        {status && <p role="status">{status}</p>}
        {!busy && controls}
      </AccountPage>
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
    <StudyWorkspace key="online" storage={library}>
      {children(
        <>
          {googleAccount}
          {migration}
        </>,
      )}
    </StudyWorkspace>
  );
}

function StudyWorkspace({
  storage,
  children,
}: {
  storage: CloudLibrary | "browser";
  children: ReactNode;
}) {
  const [attached, setAttached] = useState(false);
  useEffect(() => {
    const detach = attachStudyStorage(storage);
    setAttached(true);
    return detach;
  }, [storage]);
  return attached ? (
    <OnlineStudyContext.Provider value={storage !== "browser"}>
      {children}
    </OnlineStudyContext.Provider>
  ) : (
    <main className="shell">
      <p role="status">Opening your library…</p>
    </main>
  );
}
