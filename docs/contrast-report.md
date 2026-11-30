# Contrast report — WCAG AA audit of the app's text pairs

Run `pnpm contrast:audit` to reproduce everything below. It reads
`web/src/styles/tokens.css` as it stands (no values are hardcoded in the audit), resolves
every colour the sheet can write — `#hex`, `rgb()`/`rgba()`, `oklch()` literals and relative
`oklch(from ...)` colours with `calc()` channels, `var()` chains, and `color-mix(in srgb, ...)`
including composites with `transparent` — converts oklch to sRGB itself (pure TypeScript,
no dependencies), and checks each pair against WCAG 2.x AA: **4.5:1** for normal text,
**3:1** for large text (≥24px, or ≥18.66px bold).

The pairs live in `scripts/contrast-pairs.ts` (35 of them), each with where it is drawn and
its size class; the colour maths and parser live in `scripts/colour.ts`, tested in
`scripts/colour.test.ts`. Backgrounds that are themselves layered — the wall's segmented
pill, the case's month labels on their halo — use the audit's own `over(fore, back)`
compositing operator, and translucent text (the soft inks) is composited over its background
exactly as the browser paints it.

**No token or component was changed for this report.** The shop's values are Jasper-tuned;
every proposal below is a proposal only.

## Results — 13 of 35 pairs fail AA (audit exit 1)

| Pair | Where | Ratio | AA | Painted on background |
| --- | --- | ---: | :--- | --- |
| Season line (readout title) | wall-controls.svelte (.title) | 10.27 | pass (4.5) | #3b2f2f on #e3e7e1 |
| How long ago (readout detail) | wall-controls.svelte (.detail) | **4.11** | **FAIL (4.5)** | #7a6a66 on #e3e7e1 |
| View choice on the pill | segmented-control.svelte (button) | 6.80 | pass (4.5) | #60533f on #f5f5ed |
| Group-by choice on the pill | segmented-control.svelte (button, .grouping) | 6.80 | pass (4.5) | #60533f on #f5f5ed |
| Chosen choice on the pill | segmented-control.svelte (button[aria-pressed=true]) | 4.90 | pass (4.5) | #60533f on #f5c5d5 |
| Details title | details-sheet.svelte (h2) | 7.14 | pass (3, large) | #60533f on #fbfaf6 |
| Details date | details-sheet.svelte (.date) | **3.47** | **FAIL (4.5)** | #8e8576 on #fbfaf6 |
| Details body | details-sheet.svelte (.sheet) | 7.14 | pass (4.5) | #60533f on #fbfaf6 |
| Details soft ink (ago, close) | details-sheet.svelte (.ago, .close) | **3.47** | **FAIL (4.5)** | #8e8576 on #fbfaf6 |
| Details photo captions | details-sheet.svelte (.caption) | **3.47** | **FAIL (4.5)** | #8e8576 on #fbfaf6 |
| Details chips | details-sheet.svelte (.chips li) | 6.68 | pass (4.5) | #60533f on #f8f2e4 |
| Details accent (mood highlight) | details-sheet.svelte (.highlight) | **2.92** | **FAIL (4.5)** | #ec6599 on #fbfaf6 |
| Slip heading | add-mochi-form.svelte (h2) | 7.14 | pass (3, large) | #60533f on #fbfaf6 |
| Slip field labels and hints | add-mochi-form.svelte (label, .hint) | 4.93 | pass (4.5) | #7a6a66 on #fbfaf6 |
| Slip ink (inputs, the note) | add-mochi-form.svelte (input, textarea, .words) | 7.14 | pass (4.5) | #60533f on #fbfaf6 |
| Slip placeholder | names-field.svelte (input::placeholder, on the slip) | **2.78** | **FAIL (4.5)** | #a19591 on #fbfaf6 |
| Slip chip, off | add-mochi-form.svelte (.chip) | 7.28 | pass (4.5) | #60533f on #fffcf4 |
| Slip chip, on | add-mochi-form.svelte (.chip[aria-pressed=true]) | 5.04 | pass (4.5) | #60533f on #f6c9d0 |
| Slip "new name" chip | names-field.svelte (.new, on the slip) | **3.76** | **FAIL (4.5)** | #60533f on #ff99c0 |
| Slip submit button | add-mochi-form.svelte (.submit) | **3.76** | **FAIL (4.5)** | #60533f on #ff99c0 |
| Slip error line | add-mochi-form.svelte (.problem) | **3.91** | **FAIL (4.5)** | #c85a6e on #fbfaf6 |
| Price tag label | basket.svelte (.price-tag) | 12.31 | pass (4.5) | #3b2f2f on #fbfaf6 |
| Price tag count | basket.svelte (.price-tag small) | 4.93 | pass (4.5) | #7a6a66 on #fbfaf6 |
| Case month labels on their halo | display-case.svelte (.months span) | **3.86** | **FAIL (4.5)** | #867d6c on #fbf9f1 |
| Case shelf name tags | case-shelf.svelte (.tag) | 6.68 | pass (4.5) | #60533f on #f8f2e4 |
| Case year posts | display-case.svelte (.post b) | **3.21** | **FAIL (4.5)** | #7f8a96 on #f2f5f8 |
| Shop notice line | shop.svelte (.notice-line, .opening) | **4.11** | **FAIL (4.5)** | #7a6a66 on #e3e7e1 |
| Shop notice button | shop.svelte (.notice-button) | 5.15 | pass (4.5) | #7a6a66 on #ffffff |
| Form label | names-field.svelte, calendar-field.svelte (labels) | 5.15 | pass (4.5) | #7a6a66 on #ffffff |
| Form ink (inputs, calendar) | names-field.svelte, calendar-field.svelte (inputs) | 12.85 | pass (4.5) | #3b2f2f on #ffffff |
| Form soft ink (calendar header) | calendar-field.svelte (th) | 5.15 | pass (4.5) | #7a6a66 on #ffffff |
| Form placeholder (soft ink at 0.7) | names-field.svelte (input::placeholder) | **2.85** | **FAIL (4.5)** | #a29794 on #ffffff |
| Form chip (names chips, calendar today) | names-field.svelte, calendar-field.svelte | 9.43 | pass (4.5) | #3b2f2f on #cfe3c1 |
| Form chosen chip (calendar selected) | calendar-field.svelte ([data-selected]) | 8.68 | pass (4.5) | #3b2f2f on #f6c9d0 |
| Hanging sign text | display-case.svelte (.sign) | 7.14 | pass (4.5) | #60533f on #fbfaf6 |

The audit prints this table and exits non-zero while any pair fails, so it can gate later
work (`pnpm contrast:audit` in CI or a pre-merge check). Unreadable pairs would print as
ERROR rows instead; there are none.

## The 13 failures, grouped by cause, with proposals

Nine distinct causes. Proposal ratios are computed with the same maths as the audit (the
proposed value swapped in, everything else unchanged); each is the smallest change that
passes, in the palette's own terms — but the choice is Jasper's.

### 1. `--color-ink-soft` (#7a6a66) on the wallpaper (#e3e7e1) — 4.11

Affects the wall's "how long ago" line and the shop's notice lines (everything that sits
straight on the wallpaper in soft ink). The same ink passes on the whiter papers (4.93–5.15),
so it is the wallpaper's grey-green that tips it under.

**Proposal:** `--color-ink-soft: #6e605c` — 4.81:1 on the wallpaper. Darkening soft ink
only raises every other pair that uses it (all on lighter backgrounds), so nothing that
passes today would fail.

### 2. `--details-ink-soft` (ivory-ink at 70%) on the details paper — 3.47

The details sheet's date, ago line, close glyph and photo captions are the full ink thinned
to 70% over the paper, which paints as #8e8576.

**Proposal:** `--details-ink-soft: color-mix(in srgb, var(--ivory-ink) 85%, transparent)` —
4.91:1 painted. (80% reaches only 4.36; 85% is the first step that passes.)

### 3. `--details-accent` (#ec6599) on the details paper — 2.92

The pink mood highlight next to the title. The case's trim pink is tuned for decoration;
as text it is far under.

**Proposal:** `--details-accent: #bd3f70` — 4.89:1, the same hue family darkened. (A
lighter step, #c2467a, lands at 4.52 — a pass with almost no margin, so the darker value is
the safer proposal.)

### 4. The slip's placeholder (soft ink at 0.7 opacity) — 2.78

`names-field.svelte` paints `input::placeholder` in the form's soft ink at `opacity: 0.7`;
on the slip that composites to #a19591. This is a component rule, not a token.

**Proposal:** drop the `opacity: 0.7` on the placeholder (one line in
`components/form/names-field.svelte`) — 4.93:1 with today's soft ink, 5.76 if proposal 1 is
also taken. Placeholder contrast is a common AA finding; keeping the softer look would need
a dedicated darker placeholder token instead.

### 5. Text on the case-trim pink (#ff99c0): the submit button and the "new name" chip — 3.76

Both paint the ivory ink (#60533f) on `--case-trim`. The trim pink is light enough that the
app's brown ink cannot reach 4.5 on it.

**Proposal:** paint the text on the trim in `--noren-mark` (#554248, already in the sheet as
the noren's deep mark colour) — 4.69:1 — i.e. `--add-submit-ink: var(--noren-mark)` and the
same for the slip's `.new` chip (which inherits the form ink today). The alternative,
lightening `--case-trim`, would change the case's look everywhere the trim is used.

### 6. `--add-error` (#c85a6e, the sakura-deep) on the slip's paper — 3.91

**Proposal:** a dedicated `--add-error: #a94a5c` — 5.26:1. Changing `--color-sakura-deep`
itself instead would also darken the moment-edit save button's background (white on
sakura-deep, not audited here), so a dedicated error token is the contained change.

### 7. `--case-month-label` (case-ink at 75%) on its halo — 3.86

The month labels are the case's ink thinned to 75%, lit by their halo text-shadow over the
case back. (The halo layering is the audit's approximation of a blurred text-shadow; without
the halo, over the plain wallpaper, the label is 3.48 — the halo helps a little, and the
thinning is what fails it.)

**Proposal:** `--case-month-label: color-mix(in srgb, var(--case-ink) 85%, transparent)` —
4.87:1 painted over the halo.

### 8. The case's year posts (`--metal-dark` on the metal gradient) — 3.21

The post is a gradient from `--metal-light` (top) to `--metal-dark` (bottom); the year is
written at its top, on the light end, where the audit measures it. The steel grey is too
light to serve as text even on itself.

**Proposal:** paint the year in `var(--ivory-ink)` (a one-line component change in
`display-case.svelte`'s `.post b`) — 6.82:1 where the year actually sits. (The gradient's
dark end is 2.12 for the same ink, but nothing is written there.) Darkening `--steel-dark`
instead would reshape the case's whole metal trim.

### 9. The form placeholder (soft ink at 0.7 on white) — 2.85

Same rule as failure 4, on the default form paper (the moment-edit screen).

**Proposal:** the same one-line fix — drop `opacity: 0.7` on the placeholder — 5.15:1 at
today's soft ink. (Note the calendar's outside-range days use `opacity: 0.5` on the same
soft ink, ~2.2:1; they are disabled-looking by design, but the same rule is why they were
left out of the curated list rather than audited as a real pair.)

## What the audit deliberately does not cover

- Text over photos (the details sheet's photo captions sit on the paper, but the photos
  themselves are pictures).
- The wallpaper's fibre streaks (a decorative 45%-white gradient): the audit uses the flat
  wallpaper colour; the streaks move dark-on-light pairs by well under 0.1.
- The `.post b` white text-shadow (60% white, 1px): it helps, and the proposal passes
  without it.
- The mood mochi faces and drawn icons: not text.

## Reproducing

```sh
pnpm contrast:audit     # prints the table; exit 1 while any pair fails
pnpm check              # typecheck + lint + tests (colour.test.ts included)
```

The parser's tests quote the tricky lines from `tokens.css` verbatim (the multi-line
relative `--wall-seg-on-bg`, `color-mix` composites with `transparent` and `black`,
var-percentage mixes, rgb-with-alpha, shadow shorthands that must not parse), and the
contrast maths is pinned to known WCAG values (#767676/#777777/#888888/#999999 on white,
21:1 black/white, the 3.98:1 of 50% black over white).
