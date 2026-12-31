# Architecture

- Browser → Amplify Data API as the signed-in user. Row level security is the authorization boundary.
- Multi-row changes (join, role change, poll confirmation, reorder, publish, AI quota) are Postgres
  functions that check the caller and run atomically.
- Public band pages read only `public_sites`, a snapshot built by `publish_band()` from allowlisted fields.
- The only server route is `/api/ai`: it calls Bedrock as the app role and the database as the user.
- Offline: a service worker caches static assets and `/offline`; set lists are saved on request,
  per account, for seven days, and erased on sign-out.

Requirements: [riffdays.md](riffdays.md).
