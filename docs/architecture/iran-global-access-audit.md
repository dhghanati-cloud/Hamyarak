# Iran + Global Access Architecture Audit

Date: 2026-12-24
Status: Read-only audit findings; no production changes made.

## Product objective

Hamyarak is one independent international product with:
- A standalone website.
- An Eitaa mini-app entry point.
- Access for users in Iran without a VPN where network conditions permit, and access for users in Iran with a VPN and users outside Iran.
- One user identity and one coherent data set across entry points.

No provider or migration target is selected by this document.

## Current repository snapshot

- Repository: `dhghanati-cloud/Hamyarak`
- Default branch: `main`
- Current `index.html` blob: `c65bb281fe6ed1b71eab99b81ce1b755b1ade1ac`
- File size: 2,354 lines / 83,487 characters.
- Current deployment noted in project history: GitHub Pages at `https://dhghanati-cloud.github.io/Hamyarak/`.
- Branch `fix/cloud-sync-reliability` is 18 commits behind `main`, 0 ahead (checked 2026-12-24). It was not merged or deleted.

## Confirmed runtime dependencies

1. Supabase JS v2 is loaded from jsDelivr:
   `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`.
2. Supabase Production project `feksmzmnigtunrptcwqc` is hard-coded as the client endpoint.
3. Supabase Auth handles email/password sign-in, sign-up, session restore and sign-out.
4. Supabase PostgREST table `user_data` is used for user data read/upsert.
5. Supabase Storage bucket `profile-images` is used for avatar upload and signed URL retrieval (signed URLs are requested for 3,600 seconds).
6. The admin panel queries `admin_users` and calls Edge Function `hamyarak-admin` using fetch.
7. App state is stored in origin-scoped localStorage; an IndexedDB database named `hamyarak-local-quarantine` is used for quarantined local snapshots.
8. The app currently has no detected Eitaa SDK integration, Eitaa initData validation, web app manifest, or service worker in `index.html`.

## Important architecture constraints

- Moving only the static website to an Iranian host will not remove the dependency on Supabase Auth, PostgREST, Storage, the Edge Function, or jsDelivr.
- A second website hostname has a separate browser storage origin. Existing localStorage sessions do not automatically carry across the Iranian and international domains; users may need to authenticate separately unless a deliberate identity/session strategy is designed.
- The current app stores multiple collections together in one JSONB `user_data.data` document and upserts that whole document. Two regional writers or naive bidirectional replication could overwrite newer data. Do not introduce multi-writer replication without a conflict-safe data model and reconciliation design.
- Signed avatar URLs expire after one hour and are tied to the current Storage provider. An eventual storage migration needs stable object keys and a controlled URL/signing layer.
- Eitaa mini-app authentication must be verified server-side from official Eitaa launch data. Do not trust browser-provided identity fields or unsafe init data.
- The app currently uses email/password Supabase Auth. Eitaa identity must be deliberately linked to the canonical user account; do not silently create unrelated duplicate accounts.

## Recommended investigation and migration sequence

1. Test reachability from multiple Iranian ISPs without VPN, Iran with VPN, and at least one non-Iran location for: current GitHub Pages, jsDelivr, Supabase Auth, PostgREST, Storage, and Edge Functions. Distinguish DNS, TLS, HTTP, CORS, and API/auth failures.
2. Inventory all Supabase schema, RLS policies, triggers, functions, Storage policies, Auth settings, redirect URLs, email delivery, and current data sizes. Keep this read-only on Production.
3. Evaluate candidate Iranian and international hosting/database/object-storage providers for outbound reachability, inbound reachability, TLS/custom domains, PostgreSQL compatibility, S3 compatibility, backups, restore, support, SLA, data location, and total cost.
4. Select one canonical identity and data authority. Prefer a single-writer design if both user populations can reliably reach it. If that cannot be achieved, design a conflict-safe regional sync model before any dual-region writes.
5. Introduce a server-side API/auth boundary. Keep provider credentials server-side; never expose service-role keys or secrets in browser code.
6. Build a test environment and migration rehearsal with synthetic/test data only. Preserve existing Production and current GitHub/Supabase backups as rollback until all acceptance tests pass.
7. Add Eitaa SDK and server-side initData verification in a separate implementation phase; test Eitaa WebView and standalone browser independently.
8. Run acceptance tests: Iran/no VPN, Iran/VPN, outside Iran, Eitaa Android/Windows where supported, account linking, password recovery, profile image upload/display, sync, logout, and recovery from backup.

## Not yet established

- Which exact current dependency is blocked or degraded on the user's Iranian network.
- Whether any candidate Iranian provider is reliably reachable from outside Iran.
- Whether a single PostgreSQL endpoint can serve both regions acceptably.
- Final domain names, provider choices, cost, SLA, and data residency requirements.
- Exact Eitaa registration and production acceptance requirements for this app.

## Safety boundary

This document is an audit artifact only. No Production database, Storage bucket, Auth configuration, GitHub Pages deployment, secrets, or live user data were changed.
