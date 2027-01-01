# Repository Agent Instructions

## Project

- Phase: before service-in (as of 2027-01-01).
- Branch strategy: `main` (= deploy) plus task branches.
- 1Password Environment: none.
- Deploy: AWS Amplify Gen 3 app `riffdays`, AWS profile `default`, region `ap-northeast-1`. CLI `aws amplifygen3 deploy [--env production]`. Custom domain `riffdays.kumagaias.com`; DNS records live in `~/Work/kumagaias-com-infra` (additions only).
- Hosting is Amplify (not S3 + CloudFront) because the project is an entry for the AWS Amplify hackathon.
- Data: never commit `.secrets/`, `amplify.local.json`, real lyrics, personal data or `docs/hackathon/`.

## Approval levels

Push level: main -> allowed (owner, 2026-12-31)
Terraform apply level: shared DNS -> allowed for additions only; anything else ask each time
Amplify deploy level: preview and production -> allowed (owner, 2026-12-31)

## Working Agreement

- The GitHub repository is public (owner, 2027-01-01). Everything pushed is visible to anyone.
- Prefer free tiers; small Bedrock and database charges are acceptable.
- Every private table needs grants, RLS policies and negative permission tests.
- Schema changes are new files in `migrations/` once a migration has been deployed.
- AI output is a draft: never publish or save it automatically.
- Update Japanese and English together (`lib/i18n/dictionary.ts`).
- Keep files at 500 lines or fewer.

## Validation

- `make check`, `make test-rls` (local backend running), `node tests/e2e/flow.mjs`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
