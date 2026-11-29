# mo-chi component workbench

Before the mochi shop ([design-brief.md](design-brief.md)) is built as a whole, each of its
elements is prototyped on its own, with a debug view, so Jasper can give feedback on how it
looks and behaves. Agreed with Jasper on 2026-11-28.

Each component gets a page with the component beside a control panel: sliders and toggles
for its settings, a picker for its states, and buttons that trigger each of its motions.
Every page has a reduced-motion switch.

The pages are real Svelte components in the app (Jasper, 2026-11-28), at `/workbench`
(`pnpm dev:web`, then open `/workbench`; no API needed). Layout:

- Each component has its own folder holding everything only it uses: `web/src/components/mochi/`
  has the component, its helper modules with their tests, and its bench page in `bench/`.
- Anything another component could use goes in a general place: logic in `web/src/lib/`
  (for the mochi: `feeling.ts`, `mood-colours.ts`, `seeded-random.ts`, `idle-scheduler.ts`,
  `scroll-triggers.ts`; for the case: `groups.ts`, `time-track.ts`, `glide.ts`; general
  components such as `web/src/components/hanging-sign.svelte`), the bench's
  own controls in `web/src/workbench/controls/`.
- A new bench page is added to `web/src/workbench/benches.ts` and to the routes in
  `web/src/lib/screens.ts`.
- Design values are CSS variables in `web/src/styles/tokens.css`. A bench's "copy changed
  settings" button copies the values changed on the page as JSON, for feedback.

## Components

| # | Component | What it covers | What the debug view controls |
|---|---|---|---|
| 1 | Mochi | Body, face, colour, squat, shine, shadow, temperament (design brief, "The mochi") | Valence slider (-5 to +5, and none), a list of moods with valences for mixed moments (gradient, combined faces), the colour scale stops, a seed for the quirks, size. States: resting, dimmed, floating, selected. Motions: each temperament's idle and tap motions, glances, blinks, drop, pop, land, jiggle, each with speed and amount. Idle triggers, in any combination: random, on passing the middle, on coming to rest; how often blinks and glances fire |
| 2 | Mochi pile | Mochi stacking where moments are close in time (the counter in "all" mode) | How many, how close in time, how high they pile |
| 3 | Shop front and scenery | Windows, noren, landscape and weather as one set of parallax layers: sky, mountains and hills (slowest); ground and trees (slower than the counter); the window wall with frames, frost, reflections and noren (with the counter); weather behind the glass; a breeze on the noren now and then | Scroll position slider and drag area, date slider for the seasons, speed per layer, how often and how hard the breeze blows, show or hide each layer |
| 4 | Display case and shelves | Glass case, shelves with name tags, the pulley roll, gold year posts, lowering onto the base for "all", the curtain past today | Number of shelves, roll position (stop a shelf halfway round the pulley), snap strength, long group names, the "none" group, all or grouped |
| 5 | Cornice highlight controls | The two rows (kind, then value) with counts; matching mochi float, the rest dim | Many or few values, long labels, the shelves' own kind left out, pick, change and clear |
| 6 | Plinth ruler | Year ruler straight on the plinth, no border or box, the frame for what is on screen, ‹ › buttons | Number of years, highlighted matches, keyboard use |
| 7 | Wall controls | App bar, season line ("Late autumn, 2026", "3 years ago"), group-by | Any date, how the wording changes while scrolling |
| 8 | Basket | One basket, price tag, mochi heaped on the rim | Number of mochi (0 to many), long group name, heap layout, wiggle values, "give it a shake" |
| 9 | Basket wall | Lacquer shelves of baskets, scrolled vertically | Wiggle while scrolling |
| 10 | Moment details sheet | The sheet over the sky, "See it on the journey" | Short and long notes, with and without photos, people and places |
| 11 | Add-a-mochi flow | The form, then the glide to today and the drop | Not designed in this style yet |
| 12 | Gesture handling | Picking an axis, momentum, snapping | Axis threshold, momentum, snap; to try on a real phone |
| 13 | Design tokens | Every CSS variable as a live control, on a few components | Where the wall colour and the mood colours get decided |

## Status

| # | Component | State | Notes |
|---|---|---|---|
| 1 | Mochi | built, tuned with Jasper 2026-11-28 | `/workbench/mochi`. Sections: the big mochi with a button per motion (plus "its idle motion" and "its tap motion"); "Across the scale" (-5 to +5 and none; clicking plays the valence animation); "Mixed moods"; "Happy neighbours" (glances and glances back); "On the counter" (a scrolling strip for the idle triggers). The behaviour itself is in the design brief, "The mochi" |
| 4 | Display case and shelves | built and tuned with Jasper 2026-11-28 ("good for now") | `/workbench/display-case`, filled with the demo life (`fixtures/demo-life.json`, with the starter moods' valences). `web/src/components/display-case/`: `display-case.svelte` (cornice, glass, plinth, year posts, the curtain past today with its hanging sign, the gestures), `case-shelf.svelte`, `shelf-roll.ts` (the pulley pose and snapping: shelves stay level and go round to the back), `shelf-spots.ts` (nudging and drawing only what is near the screen). Shared: `lib/groups.ts`, `lib/time-track.ts`, `lib/glide.ts`, `components/hanging-sign.svelte` (the curtain's sign and the shelves' name tags). The bench switches the case's finish (ivory and steel by default, or lacquer and gold) and tunes glances on the case. The cornice and plinth take snippets: components 5 and 6 sit in them; in "all" mode the counter is a plain row until component 2 |
| 3 | Shop front and scenery | built, tuning with Jasper 2026-11-28 | `/workbench/shop-front`, with the display case in front. `web/src/components/shop-front/`: `shop-front.svelte` (sky, far mountains, hills, ground and trees, river and path each at their own speed, the wall of windows, a breeze on the noren now and then, dragging on the scenery, the scenery's date catching up with the scroll), `shop-window.svelte` (one window: thin wooden frame, two sliding panes, a transom with an optional sparse lattice, reflections, frost, the year's noren), `shop-windows.ts` (the slots: six wide windows a year, two months each, with 10 px of wall between, only those near the screen drawn), `scenery.ts` (where trees stand, the slower layers lined up at the middle of the screen), `tree-seasons.ts` and `seasonal-tree.svelte` (a tree's look in each season: snowy, budding or cherry blossom, green, its own autumn colour), `breeze.ts` (the noren's swing). Shared: `lib/seasons.ts` (one season at a time, with a short crossfade between). `weather.ts` and `weather-layer.svelte` (understated weather on a canvas behind the wall, only where the windows are: light snow, a fine sunshower, a few fluttering leaves; summer has soft sunbeams instead). Each slot is a piece of wall whose window's huge box-shadow is the wall, clipped by the slot, so there are no masks |
| 8 | Basket | built and tuned with Jasper 2026-11-28 (heap: rim 140 px, mochi 30 px, gap 0.9, rows 0.67 higher, nudge 3.5 px; wiggle: damping 0.1, each mochi's spring up to 0.6 faster or slower and up to 24 frames late to feel a jolt) | `/workbench/basket`: one basket (and its neighbour, the next group) on a lacquer shelf in a phone-sized piece of wall that scrolls. `web/src/components/basket/`: `basket.svelte` (the weave, the rim, the price tag hung on the front, the mochi), `basket-heap.ts` (where each mochi sits: rows on the rim tapering to a mound, oldest at the bottom, seeded nudges), `basket-wiggle.ts` (a spring per mochi, squash and sway, more higher up the heap), `scroll-jolts.ts` (a change in the wall's scroll speed each frame becomes a jolt). No physics and nothing falls in: the mochi start in place (Jasper, 2026-11-28) |
| 6 | Plinth ruler | built and tuned with Jasper 2026-11-28 | `/workbench/plinth-ruler`, in the display case with the demo life. `web/src/components/plinth-ruler/`: `plinth-ruler.svelte` (an abstract counter top: a dot per mochi in its feeling's colour sitting on a line, with the years hanging below, labels drawn above the frame; the plinth is 52 px, the frame for what is on screen, dragging, the slider's keys: arrows a month, Page Up and Down a year, Home and End; while something is highlighted only the matches show, in their colours, and ‹ › step to the one before or after the middle), `ruler-scale.ts` (the years squeezed into the ruler's width, label spacing, the frame, the next match). The bench rolls the stepped-to mochi's shelf into view and can cut the demo life to fewer years or add empty years before it |
| 9 | Basket wall | built and tuned with Jasper 2026-11-28 | `/workbench/basket-wall`: every group of the demo life (by moods, tags, people or places) in a basket, two to a shelf, up a phone-sized wall that scrolls. The shelves are ivory with a steel edge, like the case (Jasper, 2026-11-28). `web/src/components/basket-wall/`: `basket-wall.svelte` (the scrolling wall, the shelves, jolting only the baskets on screen and giving only their mochi idle motions; nothing clips a shelf, so a jumping mochi stays in sight), `wall-shelves.ts` (a few baskets to a shelf). Grouping by mood is in `lib/groups.ts`. The bench can repeat the demo life's groups for a long wall |
| 5 | Cornice highlight controls | built and tuned with Jasper 2026-11-29 (no caption; 20 px plaques; kinds 1 px in from the first plaque; plaque words lifted 1.5 px; highlighting ripples out from the middle of the screen, the ruler's dots fade and its ‹ › grow in) | `/workbench/cornice-highlight`, in the display case with the demo life and the ruler. `web/src/components/cornice-highlight/`: `cornice-highlight.svelte` (two rows in the cornice: the kinds, then the values as plaques with counts and, for moods, a colour swatch; the values row scrolls sideways, by touch or wheel), `highlight.ts` (the kinds on offer, never the shelves' own; the values; the matches; letting go of a kind the shelves took over or a value that is gone). The display case and ruler benches now use these controls instead of their stand-ins |
| 10 | Moment details sheet | built 2026-11-29, waiting for Jasper's feedback | `/workbench/details-sheet`, over the shop front and the case (or the basket wall) with the demo life. `web/src/components/details-sheet/`: `details-sheet.svelte` (paper with a steel edge over the sky, never over the case: the mochi itself, the date in words with "2 years ago", the title, a ✿ for highlights, the moods with their colours, the note as Markdown clamped with "more", photos in a sideways strip, people, place and tags as chips, "See it on the journey" when opened from the baskets; a dialog that is not modal, so tapping another mochi swaps it; Escape closes and focus goes back to the mochi), `details-lines.ts` (the spoken date, "ago", chips, when a note needs "more"). The note renderer is shared with the moment page in `lib/render-note.ts`. The bench has presets for short, long and no notes, photos, many people, no place, highlights and imprecise dates, and sliders for the sheet's placement. Jasper's first feedback (2026-11-29): the sheet is a big hanging sign, hung by a thread from a pin like the shelves' name tags. Opening, it falls onto its pin and its bottom swings out from the wall and back once; tapping another mochi while it is open bumps it side to side about its pin (`sign-swing.ts`, keyframes for both; bench sliders for the thread and both swings, and buttons to replay them). Second feedback: it falls with its bottom out from the wall, and once it lands the bottom swings back and knocks against the wall (a small bounce, then rest); the side-to-side bump stays; closing retracts it straight up like a roller blind, pulled down a little and let go, with no turn. Trying it out |
| 11 | Add-a-mochi flow | built 2026-11-29, waiting for Jasper's feedback | `/workbench/add-mochi`, with the shop front, the case and the demo life. `web/src/components/add-mochi/`: `add-mochi-form.svelte` (a paper order slip that comes down from the + over the sky: what happened, when in words with today, yesterday, another day, a month or a year, feelings as chips with a live mochi preview, people, place, tags, note, a photo placeholder; Escape or "Never mind" asks first when something is written), `slip-names.svelte`, `mochi-draft.ts` (the slip to `NewMomentInput`, checks), `when-words.ts`, `suggestions.ts`, `arrival.ts` (the slip leaves, the case glides to the date and rolls the first shelf it belongs to into view, the mochi drops from above and lands with a squash, then it is selected; with reduced motion it just appears). The bench can group by all, tags, people or places, start years back, fill the slip from presets, tune every timing, and shows the last `NewMomentInput` |
| 2, 7, 12, 13 | the rest | todo | next: Jasper's feedback on 10 and 11 |

## Order

1. Mochi, with the design tokens beside it for the colours
2. Display case and shelves
3. Shop front and scenery
4. Basket, then the basket wall
5. Cornice highlight controls and plinth ruler
6. Moment details sheet and add-a-mochi flow
7. Gesture handling, then assembling the journey
