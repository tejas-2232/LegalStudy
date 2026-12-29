# Set up Google sign-in

Use the actual production URL shown in Netlify. The example below assumes `https://lawloop.netlify.app`. This feature only needs Supabase Auth. No study tables or storage buckets are required.

## Google Cloud

1. In **Google Auth Platform**, configure Branding, Audience and Data Access for Lawloop. Use basic OpenID, email and profile scopes. For an External app in Testing, add the Google accounts that will try it, including your father's.
2. Create a **Web application** OAuth client. Under **Authorized redirect URIs**, paste the exact callback URL displayed on Supabase's Google provider settings. It normally has the form `https://PROJECT_REF.supabase.co/auth/v1/callback`. The callback goes to Supabase, while Supabase redirects the browser back to Lawloop.
3. Copy the OAuth client ID and secret into Supabase's Google provider settings. The Google client secret belongs in Supabase only.

## Supabase

1. Create or choose a project. In **Authentication → Sign In / Providers**, enable Google and save the OAuth client ID and secret.
2. In **Authentication → URL Configuration**, set **Site URL** to the Lawloop production URL. Add the exact app callback location `https://lawloop.netlify.app/` to **Redirect URLs**, replacing the hostname if needed. For a local test, add `http://localhost:3000/` if that is the port in use. Use explicit origins for any deploy previews you need.
3. Copy the project URL and the **publishable** key from Supabase. Keep service-role and secret keys out of the frontend.

## Netlify

Set these variables for the production build, then redeploy:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | HTTPS Supabase project origin |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |

The build adds only the configured Supabase origin to the browser connection policy. The publishable key is public by design. Without configuration, an unlinked browser can still use the local library.

## Verify with two accounts

1. Open the Lawloop home page and choose **Continue with Google**. After returning, open Settings and check the displayed account. Before linking, the library remains available as a guest.
2. On the browser with existing material, choose **Link this local library → Confirm link**. Play an existing recording and open its source. The link adds a local ownership record without rewriting the material.
3. Sign out and try a second account in the same browser. The app should show a locked library. Sign in with the linked account to reopen it. A separate browser profile has its own library.
4. Test offline reopen on the target browser. A linked workspace needs a usable cached session. If the session has expired or was cleared, connect to the internet and sign in again.

Linking applies within the app. Browser storage is still accessible to someone with access to the same unlocked browser profile or its developer tools. Use separate device profiles for separate people. In browser mode, study content stays on that device. To open the same PDF on a phone and laptop, enable the online library and transfer it from its source browser. [Online library setup](cloud-library.md).

## If the signed-in account is missing in Supabase

Check **Authentication → Users** in the Supabase project whose URL is set in Netlify. On successful sign-in, Supabase creates the user on the first completed login and reuses that user on later logins. Follow the project's **Authentication → Logs** if the browser returns without a signed-in email in Settings.

- Confirm the latest Netlify production build includes both `VITE_SUPABASE_*` variables. Updating environment variables requires a new deploy.
- Confirm the Google provider is enabled in that project. Match the callback URI in Google Cloud to the exact callback shown by Supabase and add the actual Lawloop URL to the Supabase redirect allowlist.
- If the Google OAuth app is in Testing, add the actual Google email as a test user. Note any error shown by Google or Lawloop when the sign-in returns.

A GitHub connection in Supabase is optional. Netlify already uses GitHub to build the app. Study tables are separate from authentication and are populated by the [online library setup](cloud-library.md).
