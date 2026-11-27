# mo-chi progress

Status board for [plan.md](plan.md). One line per task. Update it in the same commit as
the work. States: `todo`, `doing`, `done`, `blocked`. Evidence is the check that proved it.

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
| G1 Jasper reviews schema after demo data and first screens | ready for Jasper | | schema unchanged from plan section 5; demo data and timeline exercise it |

## Phase 2: image upload

| Task | State | Commit | Evidence |
|---|---|---|---|
| 2.1 `upload_attachment` + `PUT /u/<token>` + tests | doing (Sonnet, `feat/upload`) | | |
| 2.3 Pending-upload cleanup cron | doing (Sonnet, `feat/upload`) | | |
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
| 3.6 Playwright smoke test | doing (Sonnet, `feat/smoke`) | | |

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
| 5.1 Export zip | doing (Sonnet, `feat/export`) | | |
| 5.2 Import | doing (Sonnet, `feat/export`) | | |
| 5.3 Round-trip test | doing (Sonnet, `feat/export`) | | |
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
