# Eitaa Mini App Integration

## Goal

Integrate the existing Hamyarak web app as an Eitaa mini app without creating a separate product, account system, or user-data store. The existing Supabase-backed Hamyarak accounts and data remain the system of record.

## Implemented in this branch

- Load the official Eitaa WebApp SDK directly from `https://developer.eitaa.com/eitaa-web-app.js` in the document head, before the Supabase client script.
- Initialize the SDK only when `window.Eitaa.WebApp` exists.
- Apply Hamyarak's brand header/background colors, request the expanded viewport, and signal readiness.
- Preserve normal-browser behavior when the Eitaa SDK is unavailable.
- Do not read, persist, or trust `initDataUnsafe` in the browser.

## Explicitly not implemented yet

- Eitaa identity authentication or account linking.
- Any use of Eitaa `initData` for authorization.
- Any Supabase schema, Auth, Edge Function, Storage, or production configuration changes.
- Any EitaaYar program/mini-app registration or production deployment.

The current app still uses its existing Supabase email/password sign-in and existing `user_data` synchronization. The Eitaa SDK bridge is only a client-shell integration, not proof of an authenticated Eitaa user.

## Security requirements for the next phase

1. Obtain the app credential/token from the Eitaa developer panel only after the program is created.
2. Keep that credential server-side as an Edge Function secret; never place it in HTML, JavaScript, Git history, or chat.
3. Send raw `window.Eitaa.WebApp.initData` to a server endpoint only when the user chooses the Eitaa sign-in/link flow.
4. Validate the Eitaa hash server-side using the official documented HMAC-SHA256 procedure and reject stale `auth_date` values.
5. Never authorize from `initDataUnsafe` or from client-supplied user IDs.
6. Design account linking so an existing Hamyarak account is linked to the verified Eitaa user ID without creating a second account or overwriting another user's data.
7. Keep production database/Auth changes out of this phase until the test implementation and account-linking behavior have been reviewed.

## Test and release gates

- Static checks: official SDK appears exactly once, is in the head, and precedes the Supabase client; bridge calls are guarded; no unsafe Eitaa identity fields or app token are embedded.
- Runtime test: open the preview build in Eitaa Android and Windows clients and confirm the SDK is present, ready/expand work, and existing web fallback remains usable.
- Registration: use a verified HTTPS URL with no redirect. GitHub Pages is listed by Eitaa's Quick Start as an acceptable host, but the exact project URL still needs an end-to-end check in Eitaa.
- Do not merge this branch or register the final program until the Eitaa WebView test and destination URL are confirmed.
