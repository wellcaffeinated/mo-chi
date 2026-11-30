# mo-chi progress

Status board for [plan.md](plan.md). One line per task. Update it in the same commit as
the work. States: `todo`, `doing`, `done`, `blocked`. Evidence is the check that proved it.

## Done: schema rebuild (revised G1 schema)

On 2026-11-27 Jasper and the coordinator revised the data model before G1 (plan section 5,
commit 01a80f4). The code still runs the old schema (one `tags` table with a `kind`,
`mood` 1-5, `ends_on`). Jasper approved the new schema as gate G1 on 2026-11-27; section 5 is now frozen.

| Task | State | Commit | Evidence |
|---|---|---|---|
| R.1 Rewrite `migrations/0001_init.sql` to plan section 5 (no data to migrate yet) | done | (branch `refactor/schema`) | `pnpm db:migrate` on a fresh local D1 applied 0001_init.sql, 9 tables; store and tests still on the old schema until R.2 |
| R.2 Store + services: people, places, moods, tags; one optional place; no end date; mood face from average valence | done | b8d82c1 | 43 tests pass (`vitest run` on services moments, people, places, moods, tags, stories, mood-face, ids). Services: `people.ts`, `places.ts`, `moods.ts` over the shared `createNamedService` in `names.ts`; `tags.ts` keyed by text; `moments.ts` takes `place`, `people`, `moods`, `tags` plus `add`/`remove` lists and returns `created` per kind; `stories.ts` for any kind (often-with and places counted from the loaded moments; the store's `coOccurring` is gone). `contracts.ts` rewritten. `NAMED_KINDS` in `model.ts` so the worker loads; `api/parse.ts` query updated. Still failing, by task: R.4 (`mcp/`, `render/`), R.5 (`api/`, `web/`), R.6 (`export`, `import`, `archive-reader`), R.7 (`scripts/seed-demo.ts`) |
| R.3 Update the stale plan sections to match: 7, 8, 9, 13 | done | 3b182fc | `list_tags`/`update_tag` renamed `list_names`/`update_name`; one YAML file per kind in the export; API routes per kind |
| R.4 MCP tools and render | done | b93350c | 22 MCP tests, 85 render tests; `pnpm mcp list_names` and `find_moments` against the seeded preview read correctly |
| R.5 API and web screens | done | 4db0be4 | API: `/api/people`, `/api/places`, `/api/moods`, `/api/tags` (GET, PATCH by slug or tag text), stories at `/api/stories/:kind/:name`. Web: mood picker (chips plus a new-mood field, face preview), one place field, tags field, filters for all four kinds, story page for every kind at `/stories/:kind/:key`. svelte-check clean |
| R.6 Export/import and round-trip test | done | 53d6bf1 | round-trip test reproduces all 9 tables and every photo; import replaces a new database's starter moods |
| R.7 Demo fixture and `pnpm seed:demo` | done | 893a19e | `Seeded 190 moments, 25 people, 21 places, 10 moods, 15 tags, 210 photos.` (local D1 recreated, since 0001_init.sql changed) |
| R.8 `pnpm check`, `pnpm smoke`, a few screenshots | done | (this commit) | `pnpm check`: 291 tests pass; `pnpm smoke`: 5 steps pass, no console errors; screenshots of timeline, filters, new moment, detail, person and mood stories in `.screenshots/` (some emoji show as boxes: headless Chromium lacks those glyphs) |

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

The starter moods are inserted by `0001_init.sql` (commit e6b2122). A local database
created before that commit needs recreating: move `.wrangler/state/v3/d1` aside, then
`pnpm db:migrate && pnpm seed:demo`.

Merged into main on 2026-11-27 (991f96b). Next: Phase 4 (mochi theme and polish) or track D.

## Open questions for Jasper

1. ~~Create a private GitHub repo `wellcaffeinated/mo-chi` and push?~~ Done 2026-11-29: repo created by Jasper, remote `origin` on `main`, pushed and in sync.
2. Phase 4 look: **chosen on 2026-11-28: the mochi shop, sketch X, described in [design-brief.md](design-brief.md).** Jasper will fine-tune its elements before it is built. How we got there, sketch by sketch (all in `docs/sketches/`): (A Clear day, after MyLife; B Tsukimi; C Keepsake; then, after Jasper picked Keepsake as his favourite, three more in that spirit with a story page: D Postcards, E Sticker journal, F Card box; then G Rolodex, Jasper's idea: a drum of index cards whose divider tabs follow the group-by choice of time, tag, person or place; then H, the Rolodex as Jasper pictured it: a compact stack where the front card lifts up on its top edge to uncover the next, dividers with tabs live in the stack, and the open card or the group's story shows below; then I, after Jasper's notes: cards hinge at the bottom on the rod and swing up to face you, and the open card's details sit in a framed window in the Rolodex's base; then J: cards only rotate about the rod, the leaving card tips forward showing its back, and at edge-on a card back with the new card's details drops from the rod into the window by gravity, on its own clock; then K, paper on a string: slips knotted onto twine that bows as you scroll, slips swing and settle, details in a floating sheet at the bottom, group by time, tag, person or place, and a thin index rail on the right to skip through the groups; Jasper loves this one too; then, on Jasper's idea of theming the app on mochi themselves, three where each moment is a mochi coloured by the flavour of its first tag, with its face and shape showing the feeling: L Wagashi box, a lacquered box per group with a compartment per mochi, tap to lift one onto a dish; M Mochi jar, a jar per group on a shelf whose mochi pour into a big jar and pile up soft and squashed; N Dango counter, four dango to a skewer and a plate per group under a noren, the faces rolling round to look at you as a skewer passes the middle of the screen; Jasper loved the mochi style, the bounce and the playfulness, and that the jar feels like collecting, but missed any sense of time, so two more with shared soft-body physics: O Layered jar, one tall jar filled year on year with a paper disc between years, newest on top; P Skewer rack, one skewer per group of any length standing in a rack, a skewer for every year left to right, oldest mochi at the bottom; then, asked on 2026-11-28 for fresh ideas that show time passing, collecting moments and mochi, three new ones: Q Starch tray, a lacquer tray per year with a dimple per week, past weeks dusted with starch and this week glowing, so the same week lines up year after year and a quiet year is an empty dusted tray (after GitHub's contribution grid); R Spiral plate, a kinako spiral on a porcelain plate, a turn per year with January at the top, newest at the rim and older years shrinking toward the middle, turned like a dial to wind back, with "around this time in other years" (after the iPod click wheel); S Picture scroll, a horizontal painted scroll where the seasons turn as you walk back along a path, mochi sitting on the path on their day, weather per season and blank silk after today (after Alto's Odyssey and the emaki handscroll); Jasper loved S as a journey and liked Q's filtering, ruled out parallel paths for people (better for a social app) and suggested a long display case instead of the path, with shelves as tracks and filtering lifting mochi onto the top: T Display case (the scroll's landscape with a glass case through the years, shelves by feeling or by top tags, pills for a mood, person or tag lift matching mochi onto the case top, arrows step between them); Jasper is thinking separately about a collection view; then, on his notes on T: U Mochi shop, two views switched at the top. Journey: the case restyled in black lacquer and gold, flush with the bottom with the ruler in its base, background raised above it; mochi colour is now the feeling (first mood), so shelves group by tag, person or place and roll up the glass like a rotisserie (vertical swipe on the glass, the scene stays put); plaques set into the case's top lift mochi onto the counter and offer only feelings and the kinds the shelves are not using. Baskets: one woven basket per group (feeling, tag, person or place) on lacquer shelves, each with a price tag naming the group, mochi tumbling in with the jar's physics, and "See it on the journey" to jump back); then V Mochi shop, revised, on his notes on U: "group by" all, tags, people, places, where "all" lowers the case to its base and puts every mochi on the counter; highlight controls in two rows in the case's top (what to highlight by, then which one, never the shelves' own kind); highlighted mochi float above their own shelf instead of jumping to the counter; basket mochi sit on the rim so all are visible); Jasper was happy with V and asked for gentle touches suggesting the journey is seen from inside the shop: W Shop window (the baskets' paper wall frames the scenery as a window with a lacquer and gold frame, a lamp glow, an indigo noren that sways when you scroll, faint glass reflections, frost in the corners in winter, weather kept outside the glass, and the case standing inside in front of the wall); Jasper pointed out the window must move too (we are walking along inside the shop, not sitting on a train): X Shop windows, a row of windows in the shop wall, three to a year, sliding by with the counter in front of the slower landscape, a noren with the year in each year's first window, menus and edges on the shop wall).
3. Track D: hostname, `wrangler login`, Access apps (including the `/u/` bypass).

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
| G1 Jasper reviews schema after demo data and first screens | done: approved by Jasper 2026-11-27 | 01a80f4 | see "Next: schema rebuild" above |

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
| 4.1 Sketch variants (if Jasper wants them) | done | eda1d84 | Jasper chose sketch X, the mochi shop; [design-brief.md](design-brief.md) |
| 4.1b Component workbench: each element on its own with a debug view, [component-workbench.md](component-workbench.md) | done | f49e557 | 1 Mochi built and tuned with Jasper at `/workbench/mochi`; 4 Display case and shelves built and tuned with Jasper at `/workbench/display-case`; 3 Shop front and scenery built at `/workbench/shop-front` (117 web tests); 8 Basket built at `/workbench/basket`; 6 Plinth ruler built and tuned with Jasper at `/workbench/plinth-ruler`; basket tuned with Jasper; 9 Basket wall built and tuned with Jasper at `/workbench/basket-wall`; 5 Cornice highlight controls built and tuned with Jasper at `/workbench/cornice-highlight`; 10 Moment details sheet built at `/workbench/details-sheet` and 11 Add-a-mochi flow at `/workbench/add-mochi` (two Sonnet workers, reviewed and checked in a browser); 10 has Jasper's first feedback, 11 is tuned with him ("good for now", 2026-11-29; 510 tests); 2 Mochi pile built at `/workbench/mochi-pile` and used by the "all" mode counter on the display case and add-a-mochi benches (sketch X's buildCounter rules in `web/src/components/mochi-pile/pile-spots.ts`, with tests); Jasper called 2, 3 and 10 done (2026-11-29); 13 dropped and 12 moved to QA on the assembled app (Jasper, 2026-11-29); 7 Wall controls built at `/workbench/wall-controls` and photos added to the add-a-mochi slip (pick, shrink, remove, `save-mochi.ts` uploads after the moment is created; two Sonnet workers, reviewed and checked in a browser; 552 tests); 7 approved by Jasper ("good", 2026-11-29); every element built and tuned; the journey is assembled in 4.1c |
| 4.1c Assemble the shop: the journey and baskets views in the app at `/`, from the workbench components, on the demo life in memory first (Jasper, 2026-11-29: the frontend working before much of the backend) | done | c6634b7 | Built by two Sonnet workers on the foundation in `web/src/screens/shop/`: `shop.svelte` (wall controls, view and groupings in the URL, details sheet, slip, menu), `journey-view.svelte` (shop front, case sized from the screen by `journey-layout.ts`, highlight, ruler, pile, arrival, `goTo`), `baskets-view.svelte` (basket wall, arrival; `baskets/basket-groups.ts`), `shop-source.ts` (`ShopSource`, demo implementation). Checked in a browser at 390 x 844: opens on today, tap opens the sheet over the sky, "all" piles on the counter, adding a mochi drops it in on the journey and in the baskets, "See it on the journey" glides to 2012 and rolls to the shelf, menu. Fixed on merge: the app reloaded a screen on every query change, losing the shop's state. The old timeline is at `/timeline`. 582 tests. The api-backed `ShopSource` built by a worker: `createApiSource` (`shop-source.ts`) walks `findMoments` pages oldest first (the order the demo life was in), `add` runs `save-mochi` then fetches the moment back for its real photo URLs, and the shop at `/` opens on the API with an opening line, a try-again notice and hand-in notices (610 tests). Browser check passed on the local api: 190 moments load over two pages ("190 mochi in all"), a tap opens the sheet with the moment's real data (date, note, place, person, tags), "See it on the journey" glides to "Early summer, 2003", adding a mochi through the slip persists via the api (the right day, note and mood; the two test mochi then removed, back to 190), the "all" counter pile runs oldest first, a reload picks up new moments (192 before the cleanup), zero console errors. Note for future checks: the glide and the calendar need the tab visible (requestAnimationFrame) and trusted clicks |
| 4.1d Minimal pages to edit people, places, tags and moods at `/names/:kind` (rename, describe, emoji, a place's coordinates, a mood's valence, merge), and the old timeline, filters and people pages retired (Jasper, 2026-11-29: the journey is the timeline now) | done | (this commit) | Two Sonnet workers. `web/src/screens/names/` (`name-list.svelte`, `name-edit.svelte`, `name-kinds.ts`, `name-form.ts`, 23 tests); timeline, filters, people screens, tab bar and `lib/filters.ts` removed, links go to `/`. Checked in a browser against the local api: the menu reaches the lists, people/moods/places edit pages render, a throwaway tag renamed (URL follows) and merged after a plain confirmation (then removed; an empty `qa-tag-two` tag remains in the local database). `pnpm smoke` rewritten (add at `/moments/new`, its page, its person's story, delete) and passing; a new moment now goes to its own page after saving. 601 tests |
| 4.2 Design tokens | done | (this commit) | Three glm-5.3 Hermes workers plus coordinator fixes. The moment pages (a9d33c1), the story and names pages (16cbdc3) and the four shared components — top bar, chip, avatar, moment card (4eeed1b) — restyled onto the shop's token families (sign-paper/ivory papers, steel edges, ivory ink, case-trim pink, plaque/hand/Zen Maru fonts); the basket price tag's soft ink and the shop menu too (14ee69f); no shop token value changed, and the base palette block is annotated as the workbench's own until the benches migrate. Checked in a browser by computed-style scan (every element, six screens at 390px): only the invisible global defaults and the shop's own references remain. A dependency-free WCAG AA contrast audit (`scripts/colour.ts`, `contrast-pairs.ts`, `contrast-audit.ts`, `pnpm contrast:audit`, dac6e01) covers 35 text pairs; 13 fail AA, with proposals in [contrast-report.md](contrast-report.md) — applying them is Jasper's call. 630 tests green. |
| 4.3 Icon, empty/loading states, welcome card (mood SVGs already exist: `mochi-face.svelte`, component 1) | todo | | |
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
- 2026-11-28: Mochi shop chosen (sketch X, [design-brief.md](design-brief.md)). Started the
  component workbench ([component-workbench.md](component-workbench.md)): each element as a
  real Svelte component with a debug page at `/workbench`. Component 1, the mochi, built
  and tuned with Jasper over many rounds: feeling read from valence only (colour scale,
  face, squat, mixed-mood gradients and combined faces), seeded quirks, tinted shine, an
  idle motion and a tap motion per temperament, blinks and neighbour glances on their own
  clocks, idle triggers that combine. The design brief's "The mochi" section is current.
  Next: component 2, the display case and shelves.
- 2026-11-28: Display case and shelves on the workbench (`/workbench/display-case`): the
  shelf roll with snapping and flicks, gold year posts whose labels fade before the
  shelves' name tags (the collision noted in the design brief), the case lowering for "all",
  the pencil case past today, keyboard arrows on the glass, and only the mochi near the
  screen drawn. Waiting for Jasper's feedback.
- 2026-11-28: Jasper's notes on the case, over several rounds: the case itself
  (reflections, cornice pattern, shelf brackets) moves with time as you walk past it; the
  shelves stay level and go round a pulley to the back instead of tilting; a tapped mochi
  glows instead of wearing an outline; glances on the case look 2.5 times further and come
  about every 7 seconds; floating (highlighted) mochi do no idle motions; defaults of four
  shelves in view, 70 px high, 100 px back round the pulley, a year 1200 px wide; past
  today a curtain hangs inside the glass with "still to come" on a sign hung by a thread,
  and the shelves' name tags hang the same way (`components/hanging-sign.svelte`); the case
  is ivory with light steel fittings, candy pink cornice trim and a soft pink wave pattern
  (gold and baby blue trims tried first; the bench keeps lacquer and gold to compare);
  sign threads are a hay colour; the year ruler sits straight on the plinth with no box.
  Jasper: "good for now". Next: component 3, shop front and scenery.
- 2026-11-28: the -5 colour is a soft grey (#948f99) instead of charcoal, so very sad mochi
  keep the dark face (Jasper). Component 3 built at `/workbench/shop-front`: four windows
  a year (Jasper), mostly square with a 2 px radius, a thin dark wooden frame with two
  sliding panes and a transom bar (a sparse lattice is one switch away), the landscape
  behind at its own speeds, the year's noren swinging in the wind, frost in winter, and the
  case in front. Jasper's first notes: the windows are wide with only 10 px of wall
  between them; the ground and trees are a slower parallax layer (0.65 of the counter's
  speed), not with the windows; the noren no longer react to scrolling but swing in a
  gentle breeze every 9 seconds or so, as if a door opened. Then: 40 px of ground above
  the case; the windows end 20 px above the lowered counter in both modes; a river and a
  path in the foreground (0.8 and 0.95 of the counter's speed) for the lowered view;
  spring trees bud from late February to mid April; trees a little denser (every 44 px,
  15% gaps). Then a solid paper back to the case, darker buds, and an experiment at
  `/workbench/shop-front/scroll-seasons`: the whole scene follows the middle of the screen,
  each season holds one look and changes straight to the next (Jasper: no pink season, no
  in-between states; a few pink trees in spring are fine, as cherry blossoms on bare branches rather than a pink crown), every tree changing with the
  scene at once (no per-tree early or late start), the scenery catches up with the scroll over 0.5 s. (Promoted below.) Next: more tuning with
  Jasper, then the falling weather.
- 2026-11-28: the shelves' supports mark the start of every month (Jasper), so a year is
  now 1800 px wide (150 px a month, room for three mochi; the demo life has at most two in
  a month on a shelf) and the shop front has six windows a year, two months each, whose
  joins meet every other support.
  Then tiny month names along the counter's front edge, between the supports (Jasper).
- 2026-11-28: Jasper promoted the seasons-by-scroll experiment to the shop front: the whole
  scene shows one season at a time with a short crossfade between. The dated ground and
  trees, the gradual sky blend and the experiment page are gone.
- 2026-11-28: understated weather outside the windows (Jasper): light snow, a fine sunshower,
  soft summer sunbeams, a few leaves fluttering down; it follows the season, passes with the
  land when scrolling, and flakes of a past season fade out so none linger.
- 2026-11-28: component 8, the basket, at `/workbench/basket` (Jasper: the mochi don't fall
  in; they start in the basket and wiggle a little when scrolling). Mochi heaped on the rim
  in rows that taper to a mound, oldest at the bottom; a spring per mochi squashes and sways
  it when the scroll speed changes, capped so a fast flick still only wiggles a little. The
  price tag hangs on the basket's front so it stays on the shelf.
- 2026-11-29: components 10 and 11 built by two Sonnet workers in parallel, then reviewed and
  merged: the moment details sheet (`/workbench/details-sheet`) and the add-a-mochi flow
  (`/workbench/add-mochi`). Review fixes: the sheet ran down over the case's cornice (its
  bench now ends it 12 px above the case), the bench opened at today where the demo life has
  no mochi, picking a moment did not bring it on screen, and both modules had their own month
  and weekday names (now from `src/render/dates.ts`). Biome 2.6 lints HTML, so
  `docs/sketches/` is left out of `pnpm lint`.
- 2026-11-29: Jasper approved the wall controls (7): 4.1b is done. He created the private
  GitHub repo `wellcaffeinated/mo-chi` and pushed `main` (in sync with origin). Next:
  Jasper's feedback on the assembled shop (4.1c, the api-backed `ShopSource` now built,
  browser check pending); and track D (deployment) before the birthday, 2026-11-30.
- 2026-11-29: Jasper's feedback on 10 and 11. The details sheet hangs like the shelves' name
  tags: it falls onto its pin nearly flat and knocks against the wall, swings side to side
  when another mochi is tapped, and retracts straight up like a blind; its details scroll
  inside the steel edge. The add-a-mochi slip: form inputs on Ark UI (plan decision 13), a
  calendar for a day, a month or a year, names fields that list every known name and scroll,
  six mood chips with every chosen mood in an "All the feelings" field, a caption from burnt
  to fresh, and it closes only by Never mind, its × or Escape. Also: the wallpaper on the shop
  front and the case's back, a pale aqua curtain with a colour control, the noren in a softer
  case pink, "scared" (-5) as a starter mood (migration 0002), and the scenery no longer races
  through the seasons when a bench jumps years. Jasper: the add-a-mochi flow is "good for now".
- 2026-11-29: 4.1c done at c6634b7. The api-backed `ShopSource` (a hermes worker on glm-5.3,
  spec `.worktrees/specs/shop-api-source.md`, commit 13c2c33) merged after review: `pnpm check`
  green (610 tests) and the browser check on the local api passed — 190 moments over two pages,
  the sheet with real data, the see-it glide, an add that persists through the api, the "all"
  pile oldest first, zero console errors. Two lessons for browser checks: the case's glide and
  the calendar's day cells freeze when the tab is hidden (requestAnimationFrame stalls, so
  `Page.bringToFront` first) and the calendar needs trusted clicks (CDP input, not synthetic).
  Next: Jasper's feedback on the assembled shop, then 4.2, 4.3, 5.4 and track D.
- 2026-11-29: The details sheet's animations were missing in the built app (Jasper noticed
  the workbench had them and `/` did not): the CSS minifier rewrites the `--details-*-ms`
  tokens (`900ms` → `.9s`), and `parseFloat('.9s')` read the fall as 0.9ms, so the fall,
  bump and retract flashed by in under a millisecond. Dev (vite, unminified) kept `900ms`,
  which is why the workbench looked right. Fixed in `css-number.ts` (`tokenNumber` scales
  seconds up to milliseconds, 4 tests): all three animations verified in the browser on the
  built app at 8787 — the fall mid-flight (rotateX ≈ 77° at 250ms, at rest by 950ms), the
  bump a 560ms `animate` call on the hanger, the retract pulling down 9.85px before it
  goes. `pnpm check` green (614 tests).
- 2026-11-29: Jasper: the shop windows' bottoms end about 50px higher. `ABOVE_LOWERED_COUNTER`
  20 → 70 in `journey-layout.ts` (the app) and the three benches that duplicate it
  (wall-controls, add-mochi, shop-front's default), so the benches stay in parity. Verified
  on the built app at 8787, 390×844: the windows end at 706 = 844 − 52 − 16 − 70 (was 756),
  exactly 50px higher, same in shelved and lowered ("all") modes. Screenshot:
  /workspace/tmp/mo-chi-windows-50px-higher.png.
- 2026-11-30: after the first production deploy. The slip offers every mood, person, place
  and tag from the API, not only those on loaded moments (5a1183d). The details sheet and
  the slip share `--mochi-paper-width` (480px) (eaf1763). A mochi is edited from the
  details sheet's Edit button in the slip (Sonnet worker, merged 4a56b7a): saved photos can
  be taken off (new `DELETE /api/attachments/:id`, web only), and the slip can delete the
  mochi, which now deletes its R2 files too (695bbef). Evidence: `pnpm check` (662 tests),
  and a headless run on the local demo data that renamed a mochi, took its photo off
  (attachment 404) and deleted it (moment 404, shop 190 -> 189).
