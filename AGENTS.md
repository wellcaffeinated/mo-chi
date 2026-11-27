# mo-chi: agent guide

Read `docs/plan.md` before changing anything, and `docs/progress.md` for where work stands
(its "Next" section and open questions come first). To run worker agents, follow
`docs/agents/workers.md`. It is the contract for the data model, the
MCP tools, the routes and the phase order. Work one phase at a time and check its
"Done when" before moving on.

## Rules

- The app is always **mo-chi**, with the dash, in prose, titles, code and identifiers.
  "mochi" without the dash only means the food: the pun where a moment is "a mochi"
  ("Add a mochi") and the mochi-shaped mood faces.
- Items marked **OPEN** in the plan: use the stated default and keep the choice easy to
  change. Items marked **[Jasper]** need his Cloudflare account or decision: stop and ask.
- The schema in `docs/plan.md` section 5 is frozen once gate G1 passes. Any change after
  that is a new migration plus a note in the plan.
- Never commit secrets, tokens or account ids that are secrets. Local values go in
  `.dev.vars` (ignored by git).
- Never delete moments, tags or photos in a deployed database without Jasper's OK. They are
  real memories.
- `docs/reference/mylife/` holds third-party screenshots for reference only. Do not copy
  them into the app.

## Code style

Jasper's code-style memories in Satchel apply (recall tag `code` with the file types
involved). `biome.json` enforces formatting: 2 spaces, single quotes, no semicolons.
In short:

- TypeScript, ESM, named exports, files in `kebab-case`.
- Factories and closures, not classes. Dependencies passed in as arguments.
- Thin handlers: extract input, call one service function, return the result.
- Only `src/store/` talks to D1.
- `satisfies` over `as`, no `any`, string-literal unions instead of `enum`.
- Tests next to the module they test (`moments.ts` -> `moments.test.ts`), no network.
