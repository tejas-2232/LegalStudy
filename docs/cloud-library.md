# Online library pilot

Lawloop can open a private Supabase library with the same Google account on a phone and laptop. Netlify selects the library mode at build time. Apply the database migrations before enabling online mode. Pilot with disposable data before transferring a real library.

## Set up Supabase and Netlify

1. Test Google sign-in in the current deployment. After returning to Lawloop, **Settings** should show the signed-in email. In the Supabase project selected by `VITE_SUPABASE_URL`, check **Authentication → Users** for that email. See the [sign-in guide](google-sign-in.md).
2. In Supabase **SQL Editor → New query**, run the two migrations in order. The first creates `lawloop_libraries`, `lawloop_records`, the private `lawloop-library` bucket and access rules. The second fixes the upload function for Supabase Storage. If you manage migrations with the Supabase CLI, apply them through that workflow. [Initial migration](../supabase/migrations/20261229000100_cloud_library.sql) · [Upload fix](../supabase/migrations/20261229000200_fix_library_upload.sql).
3. When deploying this version, set `VITE_LAWLOOP_CLOUD_LIBRARY=true` in the Netlify production build environment. Keep `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` pointed at the same Supabase project and trigger a fresh build. The browser needs the publishable key. Supabase manages its own authentication and database, and Netlify pulls the web code from GitHub.
4. Try the verification steps with a small synthetic PDF, a linked voice note and a reviewed card. Use a second Google account to confirm it opens its own workspace. Watch Storage usage and confirm the project's existing limits before inviting users.

## Fix an existing project that reports error 42702

If the initial migration is already applied, open a new query in Supabase SQL Editor and run only the upload fix. It replaces the database function and preserves the existing tables, files and access rules. Retry the upload from the original browser. A new Netlify deploy is not required for the SQL fix. [Upload fix](../supabase/migrations/20261229000200_fix_library_upload.sql).

## Check that production picked up the mode

In the latest Netlify production deploy log, look for `Lawloop library mode: online`. If the log says `browser`, check that `VITE_LAWLOOP_CLOUD_LIBRARY` has the exact value `true` and applies to production builds, then deploy again. After a successful online build, reload the site in the original browser. If the site still shows **Offline ready** or **Saved only in this browser**, accept the available app update or do a hard refresh. Keep the original browser profile and site data for the transfer.

## Transfer and verify

1. Use the original browser profile and Lawloop website address where the materials were saved. Close older Lawloop tabs and accept any app update. If both devices have independent local libraries, choose the source browser. Keep both local copies.
2. Open Lawloop, choose **Continue with Google**, then select **Upload my library**. The confirmation names the destination account. Allow the upload and file checks to complete. If the account already contains cloud study records, the browser copy is retained separately and the app avoids merging the two.
3. On the second device, open Lawloop and sign in with the **same Google account**. Resume the PDF at the saved page, play a voice note, follow its source link, and check that the personal deck shows the expected review history. Add or edit a disposable item on the second device and reload the first to see it.
4. In **Settings → Library transfer** on the second device, select **Verify transfer**. Lawloop retrieves every uploaded file and checks its digest against the stored reference. Verification is recorded for that browser only if the library version still matches. On the original browser, reload and check for **Verified on another browser**.
5. Keep the local copy and any existing exported backup through the pilot. This release has no local-data removal action. Cloud mode needs an internet connection and does not create a new offline study copy. Manual backup and offline controls are available in the existing local-mode build.

## Keep studying before a transfer

Use **Keep studying on this browser** during setup if you want to keep working without uploading. This opens the existing browser library for the signed-in account. Changes stay in that browser and manual backup is available in Settings. In the same visit, choose **Settings → Open online library setup** to return to the transfer. If the cloud library already has study records, Lawloop preserves the two copies without merging them.

If the transfer reports a Supabase error code, use that code to identify the failing request in Supabase logs. An empty online library alongside a failed transfer can mean that files reached Storage before their database records were committed. Keep the original browser copy, and retry after fixing the server error.

## Operational limits

- The upload is an explicit, one-time transfer into an empty account library. Independent browser libraries are preserved. Their contents are not automatically combined.
- Each edit uses a library generation check. If it has changed while an edit is in flight, the app asks the learner to reopen and retry. The app refreshes on focus, reload, and its own writes. Simultaneous editing is best avoided during the pilot.
- Supabase Storage holds PDF, text-body and audio files. The database holds titles, transcripts, subject and source links, cards, positions and review events. Saved recordings are uploaded. On-device speech processing is unchanged and live captions still require opt-in. Unsaved personal flashcard drafts in cloud mode only last in the current visit.
- A transient failure may leave unreferenced private files in Storage. Retrying the same transfer reuses matching immutable objects. Admin cleanup must use the Storage API and check `lawloop_records.object_path` before removal. The browser migration retains the original materials when a file exceeds the configured limits.
- Reverting the Netlify flag reopens the previous browser library. Cloud changes are still stored in Supabase and do not flow back to the local library. Do not use a rollback as a cloud backup or merge tool.

## Test the access rules locally

Run on a disposable PostgreSQL 17 database. The fixtures create minimal Supabase roles and Storage interfaces. These tests exercise actual PostgreSQL transactions and RLS. The browser test uses synthetic sessions and mocked Supabase HTTP responses for the user journey.

```sh
cat supabase/tests/local-schema.sql \
    supabase/migrations/20261229000100_cloud_library.sql \
    supabase/migrations/20261229000200_fix_library_upload.sql \
    supabase/tests/cloud-library.sql | psql "$LAWLOOP_TEST_DATABASE_URL" -v ON_ERROR_STOP=1
cd web
npx playwright test --config playwright.cloud.config.ts
```
