# riffdays

Your band's extra member. 社会人バンドのための、もうひとりのメンバー。

Scheduling, original songs, setlists with timing, a stage view, a tuner and metronome, and a public
band page, for amateur musicians who play in more than one band. Japanese and English.

Built on **AWS Amplify Gen 3**: Hosting (Next.js), managed PostgreSQL with row level security,
managed auth, the generated Data API, and the Amazon Bedrock integration.

Live: <https://riffdays.kumagaias.com> (try it without an account at `/demo`).

Developed with a coding agent using the Amplify agent skill
(`aws agent-toolkit add-skill --skill-name aws-amplify`) and `aws amplifygen3`.

## Run locally

Needs Node 26, pnpm 10, Docker (or Finch) and an AWS CLI that has `aws amplifygen3`.

```bash
pnpm install
aws amplifygen3 local run        # backend, migrations and the dev server
```

## Verify

```bash
make check                       # lint, types, unit tests with coverage, build
make test-rls                    # permission tests against the running local backend
node tests/e2e/flow.mjs          # browser walk-through (installed Chrome); BASE_URL to change target
```

## Layout

| Path | Contents |
|---|---|
| `app/`, `components/` | Screens and shared UI |
| `lib/domain/` | Pure logic: time, setlist timing, polls, chords, pitch, offline copies |
| `migrations/` | Schema, grants, RLS policies and the transactional functions |
| `tests/` | Unit, permission and browser tests |

## Deploy

```bash
aws amplifygen3 deploy                      # preview
aws amplifygen3 deploy --env production
```

AI drafting is off until a Bedrock integration sets `BEDROCK_MODEL_ID`; `AI_ENABLED=false` switches it
off again. Daily and monthly call limits live in the `ai_limits` table.

## Content policy

Only songs you wrote or co-wrote and may share. No cover songs, lyric collection or audio extraction.
Studios marked 架空 are fictional demo data.

MIT License.
