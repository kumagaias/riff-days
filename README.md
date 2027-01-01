# riffdays

**Your band's extra member.** 社会人バンドのための、もうひとりのメンバー。

Amateur bands with day jobs lose their music time to scheduling. riffdays takes a band from "when can
everyone make it?" to the rehearsal, the show and the meal afterwards. Japanese and English.

Live: <https://riffdays.kumagaias.com> — try `/demo`, or make a poll at `/new` without an account.

## What it does

| | Without an account | Signed in, in a band |
|---|---|---|
| **Play** | Date poll with a separate organizer link and answer link, deadline, comments, studio and festival options with votes | Your own clashes (only you see them), song choices with "can play", lead and practice notes, uploaded or linked takes with time-stamped comments that become practice tasks, setlists with MC templates, countdown to the next show, `.ics` export |
| **Discover** | Festival search in JP, US, GB, DE, CA, AU and a studio list, each with its source and the date it was checked | Private "interested / want to go / attending", shared with a band only when you choose |
| **Gather** | — | Meeting place, attendance, self-reported tickets, lunch and after-show picks with votes |

riffdays does not show studio availability, sell tickets or collect restaurant data: it links to the
official page or a map search.

## Built on AWS Amplify Gen 3

Hosting (Next.js), managed PostgreSQL with row level security, managed auth, the generated Data API,
the S3 integration for recordings and the Amazon Bedrock integration for optional drafts.
Developed with a coding agent using the Amplify agent skill
(`aws agent-toolkit add-skill --skill-name aws-amplify`) and `aws amplifygen3`.

Lists can be sorted by distance: the position is used in the browser only, against approximate venue and station positions.

Account-free actions are limited per source address inside the database, using the address the
platform's edge sets; only a salted hash is kept, for a day.

Who can read what is decided in the database: every private table has row level security, and
account-free links reach only a few `SECURITY DEFINER` functions that check a hashed token.

## Run locally

Needs Node 26, pnpm 10, Docker (or Finch) and an AWS CLI that has `aws amplifygen3`.

```bash
pnpm install
aws amplifygen3 local run        # database, migrations, auth and the dev server
```

The local backend applies `migrations/`, including the catalog of studios and festivals.
Recording upload needs an S3 integration and is not available locally; AI drafting needs Bedrock.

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
| `lib/domain/` | Pure logic: time, setlist timing, polls, chords, pitch, offline copies, external links |
| `lib/i18n/` | Every string in both languages |
| `migrations/` | Schema, grants, RLS policies, functions and the curated catalog |
| `tests/` | Unit, permission and browser tests |
| `docs/` | Requirements and design notes |

## Deploy

```bash
aws amplifygen3 deploy                      # preview
aws amplifygen3 deploy --env production
```

Recordings need an S3 bucket per environment (`infra/`) connected through an Amplify S3 integration,
and `RECORDINGS_ORIGIN` for the content security policy. AI drafting is off until a Bedrock
integration sets `BEDROCK_MODEL_ID`; `AI_ENABLED=false` switches it off again.

## Content and data

Only songs you wrote or co-wrote and may share. Festival and studio facts were read on the linked
official pages; confirm the latest there. The two photos in `public/img/` are generated images.
Sample band and songs in the demo are fictional.

MIT License.
