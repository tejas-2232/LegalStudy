import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, linkLocalLibrary } from "../../storage/library";
import { cloudEnabled } from "../../storage/cloud";
import { CloudAccount } from "./CloudAccount";
import { supabaseOrigin } from "./settings";

const origin = supabaseOrigin(import.meta.env.VITE_SUPABASE_URL);
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const client =
  origin && key
    ? createClient(origin, key, {
        auth: { flowType: "pkce", detectSessionInUrl: false },
      })
    : undefined;

async function completeSignIn() {
  if (!client) return;
  const url = new URL(location.href);
  const code = url.searchParams.get("code");
  const failed = url.searchParams.has("error");
  if (!code && !failed) return;
  for (const parameter of ["code", "error", "error_code", "error_description"])
    url.searchParams.delete(parameter);
  history.replaceState(history.state, "", url);
  if (failed || !code) throw new Error();
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw error;
}

export function AccountGate({
  children,
}: {
  children: (account: ReactNode) => ReactNode;
}) {
  const [session, setSession] = useState<Session | null | undefined>(
    client ? undefined : null,
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmAccount, setConfirmAccount] = useState<string>();
  const ownership = useLiveQuery(async () => {
    if (cloudEnabled) return {};
    try {
      return { owner: (await db.ownership.get("library"))?.account };
    } catch {
      return { unavailable: true };
    }
  }, []);

  useEffect(() => {
    if (!client) return;
    const auth = client.auth;
    let active = true;
    let initialized = false;
    const subscription = auth.onAuthStateChange((_event, next) => {
      if (active && initialized) setSession(next);
    }).data.subscription;
    void (async () => {
      try {
        await completeSignIn();
      } catch {
        if (active)
          setNotice("Google sign-in did not complete. Please try again.");
      }
      try {
        const { data } = await auth.getSession();
        initialized = true;
        if (active) setSession(data.session);
      } catch {
        initialized = true;
        if (active) setSession(null);
      }
    })();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const account = session ? origin + "|" + session.user.id : undefined;
  const locked = Boolean(ownership?.owner && ownership.owner !== account);
  async function signIn() {
    if (!client) return;
    setBusy(true);
    setNotice("");
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("./", location.href).href,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setNotice(
        "Could not start Google sign-in. Check your connection and try again.",
      );
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setNotice("");
    setConfirmAccount(undefined);
    try {
      const { error } = await client!.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setNotice("Could not sign out. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function link() {
    if (!account || account !== confirmAccount) return;
    setBusy(true);
    setNotice("");
    try {
      await linkLocalLibrary(account);
      setConfirmAccount(undefined);
    } catch {
      setNotice(
        "Could not link this library. It may already be linked in another tab.",
      );
    } finally {
      setBusy(false);
    }
  }

  if ((!cloudEnabled && !ownership) || session === undefined)
    return (
      <main className="shell">
        <p role="status">Opening your library…</p>
      </main>
    );
  const controls = (
    <>
      {notice && <p role="alert">{notice}</p>}
      {!client ? (
        <p>Google sign-in is unavailable on this deployment.</p>
      ) : session ? (
        <>
          <p>Signed in as {session.user.email ?? "your Google account"}.</p>
          <button disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </>
      ) : (
        <button className="primary" disabled={busy} onClick={signIn}>
          Continue with Google
        </button>
      )}
    </>
  );

  if (cloudEnabled) {
    if (!client || !session || !account) {
      return (
        <main className="shell">
          <section className="hero">
            <h1>Welcome to Lawloop</h1>
            <p>Open your study library on your phone or laptop with Google.</p>
            {controls}
          </section>
        </main>
      );
    }
    return (
      <CloudAccount
        key={account}
        client={client}
        user={session.user.id}
        account={account}
        email={session.user.email ?? "your Google account"}
        controls={controls}
      >
        {children}
      </CloudAccount>
    );
  }

  if (ownership?.unavailable)
    return (
      <main className="shell">
        <p role="alert">
          Browser storage is unavailable. Check your site data permissions and
          reload.
        </p>
      </main>
    );

  if (locked)
    return (
      <main className="shell">
        <h1>Local library locked</h1>
        <p>
          Sign in with the Google account linked to this browser’s library to
          reopen it.
        </p>
        {controls}
      </main>
    );

  return (
    <>
      {notice && (
        <p className="shell" role="alert">
          {notice}
        </p>
      )}
      {children(
        <section aria-label="Google account">
          <h3>Google account</h3>
          <p>
            PDFs and notes stay in this browser. Linking limits access through
            Lawloop to this Google account.
          </p>
          {controls}
          {account &&
            (ownership?.owner === account ? (
              <p role="status">Local library linked.</p>
            ) : confirmAccount === account ? (
              <>
                <p>
                  Link this browser’s existing library to{" "}
                  {session?.user.email ?? "this account"}?
                </p>
                <button className="primary" disabled={busy} onClick={link}>
                  Confirm link
                </button>{" "}
                <button
                  disabled={busy}
                  onClick={() => setConfirmAccount(undefined)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                onClick={() => setConfirmAccount(account)}
              >
                Link this local library
              </button>
            ))}
        </section>,
      )}
    </>
  );
}
