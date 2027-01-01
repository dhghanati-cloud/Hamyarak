# Eitaa Mini App Integration

## Goal

Integrate the existing Hamyarak web app as an Eitaa mini app without creating a separate product, account system, or user-data store. The existing Supabase-backed Hamyarak accounts and data remain the system of record.

## Implemented in this branch

- Load the official Eitaa WebApp SDK directly from `https://developer.eitaa.com/eitaa-web-app.js` in the document head, before the Supabase client script.
- Initialize the SDK only when `window.Eitaa.WebApp` exists.
- Apply Hamyarak's brand header/background colors, request the expanded viewport, and signal readiness.
- Preserve normal-browser behavior when the Eitaa SDK is unavailable.
- Do not read, persist, or trust `initDataUnsafe` in the browser.
- Add a Supabase Edge Function source that validates raw `initData` server-side with the official HMAC-SHA256 procedure, an allow-listed CORS origin, request-size limits, and a one-hour freshness window.
- Add Node tests for the official Eitaa documentation signature vector, valid signatures, tampering, stale/future timestamps, and missing server token; all six tests pass.

## Client verification probe (test branch)

- When the official Eitaa WebApp SDK is available, the client reads only the documented raw `WebApp.initData` value and posts it to the test project's `eitaa-verify-init-data` Edge Function.
- The raw value is sent only in the HTTPS request body; it is not logged, persisted, or rendered. The client displays a short verification status and leaves email/password sign-in unchanged.
- This probe is deliberately pointed at the `Hamyarak-Restore-Test` project and must not be merged into production until a real Eitaa WebView run confirms the verifier response and the sandbox token's validity.

## Explicitly not implemented yet

- Supabase session issuance or Eitaa-to-Hamyarak account linking.
- Authorization to access or modify user data based on the verified Eitaa identity.
- Any Supabase schema, Auth, Edge Function, Storage, or production configuration changes.
- Any EitaaYar program/mini-app registration or production deployment.

The current app still uses its existing Supabase email/password sign-in and existing `user_data` synchronization. The new Edge Function is verification-only: it returns a small allow-listed Eitaa profile after checking the signature and timestamp, but it does not create a Supabase session, link an account, or authorize access to user data. The function has not been deployed to either Supabase project.

## Security requirements for the next phase

1. Obtain the app credential/token from the Eitaa developer panel only after the program is created.
2. Keep that credential server-side as an Edge Function secret; never place it in HTML, JavaScript, Git history, or chat.
3. Configure `EITAA_APP_TOKEN` and `HAMYARAK_ALLOWED_ORIGINS` as secrets in the Supabase test project before deploying the verifier.
4. Send raw `window.Eitaa.WebApp.initData` to the verifier only when the user chooses the Eitaa sign-in/link flow.
5. Validate the Eitaa hash server-side using the official documented HMAC-SHA256 procedure and reject stale `auth_date` values.
6. Never authorize from `initDataUnsafe` or from client-supplied user IDs.
7. Design account linking so an existing Hamyarak account is linked to the verified Eitaa user ID without creating a second account or overwriting another user's data.
8. Keep production database/Auth changes out of this phase until the test implementation and account-linking behavior have been reviewed.

## Test and release gates

- Static checks: official SDK appears exactly once, is in the head, and precedes the Supabase client; bridge calls are guarded; no unsafe Eitaa identity fields or app token are embedded.
- Runtime test: open the preview build in Eitaa Android and Windows clients and confirm the SDK is present, ready/expand work, and existing web fallback remains usable.
- Registration: use a verified HTTPS URL with no redirect. GitHub Pages is listed by Eitaa's Quick Start as an acceptable host, but the exact project URL still needs an end-to-end check in Eitaa.
- Do not merge this branch or register the final program until the Eitaa WebView test and destination URL are confirmed.
