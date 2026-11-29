# Running worker agents on mo-chi

How the coordinator session hands tasks to worker agents (plan section 14). Workers are
Orca workers; the commands below assume the agent container.

## Starting a worker

1. Write a self-contained spec: the target, the files the worker may edit, the details,
   and a **task check** (commands whose output proves it is done). End it with the shared
   rules below (and the web block for web tasks).
2. Create its worktree under `.worktrees/` from `main`:
   `git worktree add .worktrees/<name> -b feat/<name> main`
3. Wait until Orca lists it (`$ORCA_CLI_COMMAND worktree list --json`), then start:
   `$ORCA_CLI_COMMAND orchestration worker-start --environment local --spec-file <spec>
   --task-title "mo-chi <name>" --worktree path:/workspace/repos/mo-chi/.worktrees/<name>
   --agent claude --model <model> --json`
   Models: `claude-haiku-5-5` for bulk plausible content, `claude-sonnet-5-5` for
   well-specified code against an existing pattern; the coordinator (Opus) does
   foundations, wording, design and review.
4. A new worker may stop at "Allow external CLAUDE.md file imports?" (for
   `/workspace/AGENTS.md`). Answer the default "No" with
   `$ORCA_CLI_COMMAND terminal send --terminal <handle> --text "" --enter`.
5. End the turn; Orca wakes the coordinator with the worker's report.

## Merging

- Read the report, skim the diff, `git merge --no-ff feat/<name>`, run `pnpm install` if
  dependencies changed, then `pnpm check` and judge it by its **exit code**.
- Typical conflicts: `package.json` (keep both sides' scripts and deps, then
  `pnpm install` to regenerate the lockfile), `docs/progress.md` (keep main's and update
  rows yourself), and test helper signatures changed by a parallel branch.
- Remove the worktree and branch afterwards; update `docs/progress.md` with commit and
  evidence.

## Machine limits (agent container)

- Each Orca session's processes live in a systemd scope capped at 300 processes plus
  threads. Leftover dev servers use it up, and then Chromium or workerd fail with
  "pthread_create: Resource temporarily unavailable" or "Workers runtime crashed".
- Stop a `wrangler dev` / `pnpm preview` by killing its whole process tree from the
  wrangler or pnpm parent, never the `workerd` PID on the port: wrangler restarts it.
- One headless browser at a time. Workers other than a browser-test task must not run one.
- `pnpm preview` and `pnpm smoke` need `.dev.vars` (copy `.dev.vars.example`) in a fresh
  worktree, or every API call is 401.

## Shared rules (append to every spec)

## Rules for every mo-chi worker

- Work only in your worktree (given above) on its branch. Commit there as you go with
  Conventional Commits (`feat(mcp): ...`, `test(api): ...`). Do not merge, rebase or touch
  `main`; the coordinator merges.
- First run `pnpm install` in the worktree. Node and pnpm come from mise.
- Read `AGENTS.md` and `docs/plan.md` (the contract; sections named in your task). Follow
  the code style in AGENTS.md exactly: TypeScript ESM, named exports, kebab-case files,
  factories and closures (no classes except error types), dependencies passed in as
  arguments, thin handlers, only `src/store/` writes SQL, `satisfies` over `as`, no `any`,
  no `console` outside `src/log.ts`, no `++`, `for...of` not C-style loops, guard clauses,
  options objects beyond 3 positional args and for any boolean flag. Tests sit next to the
  module (`foo.ts` -> `foo.test.ts`) and need no network. Biome formats: run `pnpm format`.
- Study the existing pattern before writing: `src/app.ts`, `src/store/*.ts`,
  `src/services/*.ts` and their tests, `test/services.ts`. Reuse `InputError` /
  `NotFoundError` from `src/errors.ts`, `definedOnly` from `src/objects.ts`.
- Do not change files outside your area (listed in your task) except where your task says
  so. If you think a change elsewhere is needed, make the smallest one and say so in your
  report.
- Never add a dependency without checking it is widely used and maintained; pin versions
  at least a week old (`npm view <pkg> time`). Say in the report what you added and why.
- Do not run Playwright or any browser.
- Done means `pnpm check` passes in your worktree plus the task's own checks. A non-zero
  exit from `pnpm check` means the task is not done. Report: what you built, the final
  `pnpm check` summary line, your task's check output, your branch's last commit hash, and
  anything you were unsure of.

## Web block (append to web specs)

## Web app context

- The web app is a Svelte 5 single-page app in `web/` (runes: `$props`, `$state`,
  `$derived`, `$effect`, snippets; no SvelteKit). Read these first and copy their patterns:
  `web/src/screens/story.svelte` (data loading, `untrack` in the load effect, layout),
  `web/src/screens/shop/` (the home screen, built from the workbench components),
  `web/src/components/*.svelte`, `web/src/lib/api.ts` (typed client; types come from
  `src/contracts.ts` and `src/model.ts`), `web/src/lib/router.svelte.ts` (`currentUrl()`,
  `navigate()`; same-origin `<a href>` links already route without reload),
  `web/src/lib/moment-dates.ts`, `web/src/styles/tokens.css`.
- The URL is the single source of truth for navigation and the shop's view and groupings. Use CSS variables from
  `tokens.css` only (no new colours); mobile-first, 390 px wide phone first, safe-area
  insets as the timeline does. The mochi theme comes later (Phase 4): keep styling simple
  and token-based, but laid out properly.
- Put pure logic in `web/src/lib/*.ts` with a `*.test.ts` next to it (vitest runs them).
  `.svelte` files are type-checked by svelte-check in `pnpm typecheck` (Biome skips them).
  Svelte files are kebab-case. Components go in `web/src/components/`.
- To try the app: `pnpm db:migrate && pnpm seed:demo` (fills local data: fictional Robin's
  life), then `pnpm preview` serves the built app and API on port 8787 (check the port is
  free first; use `--port` and another number if not). You may `curl` the API. Do NOT run a
  browser or take screenshots: the coordinator does visual checks.
- Plan section 8 describes each screen; docs/design-references.md has layout notes.
