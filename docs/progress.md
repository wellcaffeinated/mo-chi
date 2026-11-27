# mo-chi progress

Status board for [plan.md](plan.md). One line per task. Update it in the same commit as
the work. States: `todo`, `doing`, `done`, `blocked`. Evidence is the check that proved it.

## Next: schema rebuild (revised G1 schema)

On 2026-11-27 Jasper and the coordinator revised the data model before G1 (plan section 5,
commit 01a80f4). The code still runs the old schema (one `tags` table with a `kind`,
`mood` 1-5, `ends_on`). Waiting on Jasper's approval of the new schema as gate G1, then:

| Task | State | Commit | Evidence |
|---|---|---|---|
| R.1 Rewrite `migrations/0001_init.sql` to plan section 5 (no data to migrate yet) | done | (branch `refactor/schema`) | `pnpm db:migrate` on a fresh local D1 applied 0001_init.sql, 9 tables; store and tests still on the old schema until R.2 |
| R.2 Store + services: people, places, moods, tags; one optional place; no end date; mood face from average valence | doing (coordinator) | | done: `src/model.ts`, `src/store/rows.ts`, `src/store/linked.ts` (generic store for people and moods: slug-keyed table plus link table; typechecks). also `store/people.ts`, `store/moods.ts`, `store/places.ts`, `store/tags.ts` (keyed by name). `store/index.ts` wired. `store/moments.ts` (place_id; filters personIds, placeId, moodIds, tags). All of `src/store/` typechecks. `services/mood-face.ts` + test (logic checked in node; vitest cannot load the worker on this branch until services compile). `coOccurring` re-added on the linked store (people with people). `services/names.ts` (`ensureNames`: shared create-on-first-use for people, places, moods). Next: update `src/contracts.ts` (people/place/moods/tags inputs, `created` per kind), then services (`services/tags.ts` splits into people, places, moods, tags services; `services/moments.ts` creates new names and reports them; `stories.ts`), then fix every compile error (`pnpm typecheck`), then tests, `store/moments.ts` (place_id, no ends_on/mood), then services, then tests |
| R.3 Update the stale plan sections to match: 7 (MCP args `place`, `people`, `moods`, `tags`), 8 (screens), 9 (export: `people.yaml`, `places.yaml`, `moods.yaml`, `tags.yaml` with emoji), 13 | todo | | |
| R.4 MCP tools and render (Sonnet) | todo | | |
| R.5 API and web screens: "themes" become "tags" everywhere, mood picker with multiple moods (Sonnet) | todo | | |
| R.6 Export/import and round-trip test (Sonnet) | todo | | |
| R.7 Demo fixture: one place per moment, moods instead of mood numbers, no `ends_on` (Haiku), then `pnpm seed:demo` | todo | | |
| R.8 `pnpm check`, `pnpm smoke`, a few screenshots | todo | | |

Decisions from that conversation, for whoever picks this up:

- A moment is a single moment: one date, at most one place, any number of people, moods
  and tags. Trips and spans become chapters later, a separate feature.
- People, places and moods are created automatically from a new name and reported as new;
  details (coordinates, valence, emoji, description) are added later. Only places have
  coordinates; moments have none.
- Tags are keyed by their normalized text and may have an emoji. "Themes" is renamed to
  "tags" everywhere (MCP, API, web, export).
- Moods have a valence from -5 to +5 (optional); the starter set is in plan section 5.
- Separate link tables stay for people, moods and tags (Jasper asked why; the reasons are
  in the section 5 notes).
- The app is always "mo-chi" with the dash; "mochi" is only the food pun (AGENTS.md).

## Open questions for Jasper

1. Approve the revised schema as gate G1?
2. Create a private GitHub repo `wellcaffeinated/mo-chi` and push? (No remote yet.)
3. Phase 4 look: 2-3 sketch variants first, or go straight to the default pastel theme?
4. Track D: hostname, `wrangler login`, Access apps (including the `/u/` bypass).

How to run workers, merge their branches and avoid this machine's process limits:
[agents/workers.md](agents/workers.md).

## Phase 0: local foundations

| Task | State | Commit | Evidence |
|---|---|---|---|
| 0.1 Scaffold, `pnpm check` | done | c18262d | `pnpm check`: 12 tests pass |
| 0.2 Migration 0001, applied locally | done | c18262d | `pnpm db:migrate` applied 0001_init.sql |
| 0.3 `auth.ts` + tests, dev auth path | done | c18262d | 8 auth tests (valid, missing, aud, iss, expired, no email, dev, prod refusal) |
| 0.4 `worker.ts`, `app.ts`, `/healthz` | done | c18262d | `pnpm dev`: `/healthz` gives `{"ok":true,"email":"dev@example.com"}`, unknown route 404 |

## Track D: deployment [Jasper]

| Task | State | Commit | Evidence |
|---|---|---|---|
| D.1 HOST, login, D1 and R2 created | blocked: Jasper | | |
| D.2 Deploy + Access app + Managed OAuth | blocked: D.1 | | |
| D.3 Access spike (browser + MCP on one app) | blocked: D.2 | | |
| D.4 `/u/` Bypass app | blocked: D.2 | | |

## Phase 1: data layer and MCP

| Task | State | Commit | Evidence |
|---|---|---|---|
| 1.1 `store/` moments, tags | done | c90ae24 | store tests via services; attachments store: Sonnet worker `feat/seed` |
| 1.2 `services/` moments, tags, stories | done | c90ae24 | 27 service tests against local D1 |
| 1.3 `render/` | done | bd8c048 | render tests; export-format front matter |
| 1.4 `mcp/` tools (no upload) | done | 58900bc | `pnpm mcp --list`; find/story/list_tags/bad add against demo data read correctly |
| 1.5 Tests | done | 58900bc | 114 tests: services, render, every tool, MCP initialize + tools/list |
| 1.6 Demo fixture `fixtures/demo-life.json` | done | 0a0d262 | 190 moments, 61 tags, 150 notes; validator prints ok |
| 1.6 `pnpm seed:demo` + attachment service | done | 05b5dc4 | `Seeded 190 moments, 61 tags, 210 photos.`, same ids on rerun |
| 1.7 `pnpm mcp` inspection | done | bd8c048 | `pnpm mcp --list`, `pnpm mcp <tool> '<json>'` |
| 1.8 Connect Claude Code to deployed MCP | blocked: track D | | |

## Gate G1: schema review [Jasper]

| Task | State | Commit | Evidence |
|---|---|---|---|
| G1 Jasper reviews schema after demo data and first screens | revised, awaiting approval | 01a80f4 | see "Next: schema rebuild" above |

## Phase 2: image upload

| Task | State | Commit | Evidence |
|---|---|---|---|
| 2.1 `upload_attachment` + `PUT /u/<token>` + tests | done | a9cb578 | tests for expiry, reuse, type, length, size, unknown token, success, `/u/*` without identity; live `pnpm mcp upload_attachment` + curl PUT 201, replay 404 |
| 2.3 Pending-upload cleanup cron | done | a9cb578 | daily `0 3 * * *`; cleanup test |
| 2.4 End-to-end upload from Claude Code / claude.ai | blocked: track D | | |

## Phase 3: web app core

| Task | State | Commit | Evidence |
|---|---|---|---|
| 3.1 `api/` incl. photo serve/upload | done | 5d7e49c | 30 API route tests |
| 3.2 `web/` scaffold, router, API client | done | 05b5dc4 | `pnpm build:web`; svelte-check in `pnpm typecheck` |
| 3.3a Timeline (screen 1) | done | 7c95cde | screenshot at 390 px: year header with count, date column, mood marker, cards with photo and chips |
| 3.3b Add/edit + filter sheet (screens 2, 3) | done | 647f83b | screenshots of `/moments/new` and `/filters`; form mapping POST returned 201 |
| 3.3c Detail, tag story, people (screens 4-6) | done | d92348c | screenshots of a 10-photo moment and a person story; "from" badge only for others' moments (`/api/me`) |
| 3.4 Photo picker with resize | done | 647f83b | resize maths unit-tested; real-phone HEIC check waits for 4.4 |
| 3.5 Manifest and icons (placeholder art) | done | 4c0e8f1 | manifest in `web/dist`, linked from index.html |
| 3.6 Playwright smoke test | done | 802ee52 | `pnpm smoke`: 5 steps pass, no console errors (found and fixed a router bug) |

## Phase 4: mochi theme and polish

| Task | State | Commit | Evidence |
|---|---|---|---|
| 4.1 Sketch variants (if Jasper wants them) | todo | | |
| 4.2 Design tokens | todo | | |
| 4.3 Mood SVGs, icon, empty/loading states, welcome card | todo | | |
| 4.4 iPhone Safari check | blocked: track D | | |

## Phase 5: export and import

| Task | State | Commit | Evidence |
|---|---|---|---|
| 5.1 Export zip | done | d18146f | demo export: 402 files, 2.6 MB |
| 5.2 Import | done | 0c59c3d | refuses a non-empty database; bulk JSON inserts (a few statements per import) |
| 5.3 Round-trip test | done | d18146f | every row of all four tables and every photo hash equal after export, reset, import |
| 5.4 Download button | todo | | |

## Log

- 2026-11-27: plan updated for local-first work, decision 11 (moments recorded on
  purpose), orchestration and model choice (section 14). Demo fixture handed to a Haiku
  worker.
- 2026-11-27: Phase 0 done locally. Test package switched to `@cloudflare/vitest-plugin`
  (the old pool package is deprecated). Wrangler pinned to 4.166.0, a week old, to stay
  clear of same-day releases.
- 2026-11-27: Phase 1 core (store, services) done by the coordinator. Three Sonnet
  workers started in `.worktrees/{mcp,seed,api}`.
- 2026-11-27: Phase 1 done locally (all three workers merged). Shared request/response
  types moved to `src/contracts.ts` so the web app can import them without server types.
  `MomentView.photoCount` replaced by `photos` (ordered summaries). Next: web screens.
- 2026-11-27: Timeline screen and the screenshot loop (`pnpm preview` + `pnpm screenshot`)
  done. Remaining screens handed to two Sonnet workers.
- 2026-11-27: Screens 2-6, photo resize and manifest merged and checked with four
  screenshots. Phase 2 upload, the smoke test and Phase 5 export/import handed to three
  Sonnet workers.
- 2026-11-27: Phase 2 (local part), the smoke test and Phase 5 tasks 1-3 merged. The smoke
  test found that the app shell handed a new route's params to the outgoing screen; fixed in
  `web/src/app.svelte`. Import switched to bulk JSON inserts to stay under the Workers
  per-request query limit. Next: Phase 4 theme (waiting on Jasper: sketches or default),
  5.4 download button.
- 2026-11-27: Schema revised with Jasper before G1 (plan section 5); rebuild tasks R.1-R.8
  added. Worker playbook saved to `docs/agents/workers.md`.
- 2026-11-27: Jasper said to go ahead with the schema rebuild. R.1 done on branch
  `refactor/schema`; the build and tests break there until R.2 lands. Merge to main after R.8.
