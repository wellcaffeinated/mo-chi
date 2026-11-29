# mo-chi design brief: the mochi shop

The look and interaction design Jasper chose for mo-chi on 2026-11-28. The working
reference is the sketch [sketches/x-shop-windows.html](sketches/x-shop-windows.html): open it
in a browser, it is live. This brief explains what the sketch is trying to do, so the design
can be fine-tuned and built without losing the point. Where this brief and the sketch
disagree, this brief wins; where the brief is silent, the sketch shows the intent.

Jasper will fine-tune many elements. Treat the structure and the reasons below as settled
and the exact colours, sizes and ornaments as drafts.

## The idea in one paragraph

Each moment is a soft mochi with a face. Your mochi are kept in a long glass display case
in a sweet shop, and you walk along the counter through your life: left is the past, right
is today. The shop has windows, and through them you see the seasons turning outside,
year after year. Above the counter you can light up the mochi you care about (everything
with Sam, every sad day), and they float. A second view, the baskets, puts the same mochi
into one basket per group on the shop wall, so a collection ("all my sad mochi") can be
seen at once.

## Goals

The UI must get across three things at once. Every element should serve at least one.

1. **Time is passing.** The seasons outside, the years carved on the case and hung on the
   noren, quiet years that are just empty glass, and the unbuilt case past today.
2. **You are collecting moments.** Mochi kept in a case, gathered into baskets, counted on
   price tags.
3. **Mochi.** The moments are mochi, the setting is a wagashi (Japanese sweet) shop, and
   the pun "a mochi" for a moment carries through the copy.

Tone, from Jasper (2026-11-27): cute but introspective, with a touch of elegance. Every
style value is a CSS variable, so the look can be retuned without touching components.

## The world

You are inside the shop, walking along the counter. You are not looking out of one fixed
window, and you are not on a train: the windows are part of the shop wall and pass by with
the counter, and the landscape outside moves more slowly behind them, as distant things do.
Everything that is not a window (the top bar, the menus, the screen edges) is the shop's
wall.

There are two views of the same shop, switched at the top: **journey** and **baskets**.

## Journey view, top to bottom

1. **Shop wall with the controls.** App bar (menu, journey/baskets switch, add). Below it,
   the season and year in the middle of the screen ("Late autumn, 2026", "3 years ago")
   and the **group by** control: all, tags, people, places.
2. **Windows and the landscape.** A row of windows in the wall, six per year, each two
   months wide (Jasper, 2026-11-28; the sketch had three, then four), so every year starts
   with a window and the joins between windows meet every other shelf support. They are wide,
   with only a thin strip of wall between them, so as much scenery shows as possible, and
   barely rounded corners (Jasper, 2026-11-28). They end a little above the counter of the
   lowered case, so they are the same in both modes; with the shelves up the case hides
   their lower part (the case has a solid paper back, so nothing shows through the glass
   behind the shelves), and about 40 px of ground shows above it. The frames are thin dark wood with a Japanese feel:
   two sliding panes meeting at a thin double stile, and a transom bar across the top
   (optionally with a sparse lattice above it), so the frame hardly hides the scenery. The first window of each year has an indigo noren
   (shop-door curtain) with the year on it. Through the windows: sky, far mountains,
   hills, ground and trees, then nearer still a river and a path (which show mostly when
   the case is lowered for "all"), layered for parallax. The river takes a little of the
   sky's colour and freezes in winter; the path is sandy, under snow in winter. Trees are
   bare and snowy in winter; in spring they bud (little dark green buds on bare branches),
   and about one in five has pink cherry blossoms on its bare branches instead; in summer
   they are green; in autumn each has one of three autumn colours. Each window has faint reflections and
   frost in its corners in winter. The weather is outside, behind the glass, and always
   understated (Jasper, 2026-11-28): a light snowfall in winter, a fine sunshower in
   spring, soft sunbeams that slowly brighten and fade in summer, and a few leaves
   fluttering slowly down in autumn. It follows the season like the rest of the scene;
   flakes from a season that has passed fade out within a second, so none linger.
3. **Counter top.** Empty while the case has shelves. In "all" mode every mochi sits here.
4. **Cornice (the case's top rail).** Ivory with steel (was black lacquer with gold). It holds the highlight
   controls in two rows: what to highlight by (moods, people, places, tags), then which
   one ("sad", "Sam"), each with a count. In "all" mode there is no highlighting, so the
   cornice slims to a rail with no controls and the counter sits lower (Jasper, 2026-11-29).
5. **Glass case with shelves.** One shelf per group, four in view, 70 px high, a year 1800 px wide (Jasper, 2026-11-28; the sketch had three, 80 px and 900 px, then 1200 px). Year posts run
   through the case, and the small supports under each shelf mark the start of every
   month, so a month is the stretch between two supports (150 px, room for three mochi).
   Tiny month names ("Jan", "Feb") sit along the counter's front edge, each between its
   two supports, and move with the case (Jasper, 2026-11-28).
6. **Plinth (the base), flush with the bottom of the screen.** A ruler of all the years,
   drawn straight on the plinth with no border or box around it (Jasper, 2026-11-28; the
   sketch boxed it), with a frame showing the stretch on screen, and ‹ › buttons to step
   between highlighted mochi.

## Journey interactions

- **Swipe sideways anywhere: move through time**, with momentum. Everything that belongs
  to time moves 1:1: the case itself (its glass reflections, cornice pattern and shelf
  brackets, since you are walking past it) and its contents, the counter mochi, the windows and the noren.
  The land outside is further away, so it moves more slowly (parallax): the ground and
  trees at about two thirds of the speed (Jasper, 2026-11-28: they are outside, not on the
  windows' layer), the hills slower and the mountains slowest. Every layer shows the same
  date in the middle of the screen, and the whole scene outside shows that date's season
  (see "One season at a time").
- **Swipe up and down on the glass: roll the shelves.** Only the shelves move; the scene
  stays put. They roll on a pulley, like a paternoster: the top shelf goes round to the
  back of the case under the cornice while the next one comes round from the back above
  the plinth, and they snap to whole shelves. Shelves always stay level, never tilting,
  or the mochi would fall off (Jasper, 2026-11-28; the sketch's tilting fold is superseded).
- **Drag along the ruler** to jump through the years.
- **Group by** decides the shelves: one shelf per tag, person or place, biggest group
  first and the "none" group ("no tag", "just me", "no place") last. A moment sits on
  every shelf it belongs to. **All** lowers the case down onto its base, the shelves
  disappear and every mochi sits on the counter, piled where moments are close in time.
  Nothing is highlighted in "all" mode: the cornice slims to a rail without the highlight
  controls, so the counter and its piles sit lower (Jasper, 2026-11-29).
- **Highlight**: pick a kind, then a value. Matching mochi rise and float gently above
  their own shelf with a soft shadow below them, and the rest dim. Floating mochi hover
  calmly: no idle motions while they float (Jasper, 2026-11-28); a tap still plays its tap
  motion, and they still blink and glance. The ruler shows only
  the matches, and ‹ › walk to the next one, rolling its shelf into view. "None" lets
  them settle back down.
- **Tap a mochi** to open its details in a sheet over the sky.
- **+** adds a mochi: the view glides to today and the new mochi drops into place.

## Baskets view

The shop wall with ivory shelves edged in steel, like the display case (Jasper, 2026-11-28; the sketch's were lacquer). One woven basket per group, grouped by moods, tags,
people or places, two to a shelf, scrolled vertically. Each basket has a paper price tag
with the group's name and count ("sad, 2 mochi"), hung on the front of the basket. The
mochi are heaped on top of the basket's rim (never inside it, where they would be hidden),
oldest at the bottom, rounding off to a mound. They start in place, with no falling in, and
wiggle a little when the wall scrolls: a squash and a sway as the scrolling starts, stops
or bumps, more higher up the heap (Jasper, 2026-11-28; the sketch's tumble-in is gone). Tapping one opens its details with "See it
on the journey", which switches view, glides to its date and rolls its shelf into view.

## The mochi

- **Body:** a soft dome, flat underneath, with a shine and a shadow. No starch dusting (it
  was distracting). The shine is a very light colour of the mochi's own hue, never pure
  white, on every mochi including the dark ones.
- **Everything about the feeling comes from valence, never from a mood's name.** People
  make their own moods, so the app can't know what "wistful" looks like; it knows its
  valence (-5 to +5, plan section 5). Moods without a valence don't count.
- **Face and shape** come from the moods' average valence; heavier days are squatter.
  The plan buckets the average into five faces (used for the temperament bands below);
  the mochi draws its face from the value itself (mouth curve, eye shape, how far the eyes
  look down, blush, worried brows on heavy days) so every step looks a little different.
  A plain face when no mood has a valence. The face is always dark ink, so the -5 grey
  stays light enough for it to show.
- **Colour** comes from valence on one scale, blended smoothly between these stops:

  | Valence | -5 | | 0 | | +5 |
  |---|---|---|---|---|---|
  | Colour | soft grey | blue | white | light red | yellow |

  The in-between stops sit at about -2.5 and +2.5. Exact shades are drafts.
- **Mixed feelings show as a gradient.** A moment with several moods is coloured by a
  gradient through each mood's colour, in valence order. Moods close in valence give an
  almost solid mochi; a happy and sad moment shows both. Each mood gets its own band of
  colour with a short blend between bands, so far-apart moods don't average to mud. How
  mixed a moment is (the gap between its lowest and highest valence, 5 or more by default)
  picks a combined face, so a bittersweet moment doesn't look the same as a flat one: a
  happy tear (smile and a tear) when the average is 0 or above, a sad nod (calm closed eyes,
  a small accepting mouth, nodding) below 0.
- **Plan for mood colours the user picks.** A later enhancement may let someone choose a
  colour for a mood. Build colour as one lookup, a mood's own colour if it has one, else
  its valence colour, so that can be added without touching the mochi. A stored mood
  colour needs a new migration (section 5 is frozen).
- **Small quirks** seeded from the moment's id (eye spacing, blush, a slight tilt, the
  lopsided shoulders) so no two mochi are identical, and each always looks the same.
- **Temperament: the motions match the feeling.** Each valence band has its own idle
  motion (its valence animation) and its own response to a tap. Draft:

  | Feeling | Idle motion | When tapped |
  |---|---|---|
  | Very negative | A deep sigh: a bigger breath in and a long, slow exhale | Squishes down, shivers while squished, then comes back up |
  | A bit negative | A quick sigh: stretches up as it breathes in, then a short exhale back to its usual shape, a little disappointment | The same squish and shiver |
  | Neutral or plain | "Blink blink blink" | A simple squish |
  | A bit positive | A tiny, quick hop, a little bit of happiness (glances run on their own clock, below) | Eyes close in contentment (happy arcs) while the face lifts a little and the body does a small wobble |
  | Very positive | A leap that wiggles in the air, higher the happier: about 0.4 of its width at +3, 0.65 at +4, 0.9 at +5; a lower leap is over sooner (time in the air grows with the square root of the height) | The same face lift and wobble |

  Mixed moments (happy tear, sad nod) play their idle motion when tapped.

  The big leap belongs to the happiest mochi only, so it means something. Motions grow with
  the feeling: a little disappointment is a quick sigh, a heavy day a long one; a little
  happiness a tiny hop, a wonderful day a leap. A sad nod moves only the face, never the body.
- **Happy mochi acknowledge their neighbours.** A mildly happy mochi with open eyes
  sometimes glances to one side: only the face moves, sliding a little and tilting toward
  that side, pausing there for most of the motion (about 1.7 s of 2.6 s), then coming back.
  Glance left and glance right are separate motions. Like blinking, glances run on each
  mochi's own random clock, by default about every 6 seconds give or take half; on the
  shared idle clock they were far too rare. A happy, open-eyed neighbour on that side
  glances back a moment later; the answer never starts another glance, so it can't ripple
  down the case. On the case the mochi are small, so glances there look further (2.5 times)
  or they go unnoticed, and come about every 7 seconds (Jasper, 2026-11-28).
- **A tapped mochi glows** softly in warm light, rather than wearing an outline (Jasper,
  2026-11-28). Keyboard focus still shows an outline.
- **Open eyes blink.** Every mochi whose eyes are open dots (about -3 to +3, and the plain
  face) blinks once now and then, each on its own random clock, by default about every 5
  seconds give or take half. Arcs and squeezed eyes don't blink.
- **When idle motions fire is a setting, and the triggers combine.** Default: as each
  mochi passes the middle of the screen, and also at random moments now and then. The
  third trigger, a few near the middle when scrolling comes to rest, is off by default.
- **Other motions:** drop and squash when added, pop up when the case lowers, float when
  highlighted, land with a squash when let go, wiggle in the baskets when you scroll.
  Jasper loves the bounce and squash; keep it soft, never frantic.

## Decisions and their reasons

These came out of many rounds of feedback (sketches L to X in
[sketches/](sketches/)). Don't undo them without asking Jasper.

- **Highlighted mochi float on their own shelf; they do not move to the counter.**
  Lifting them onto the counter (sketches T to U) defeated the point of the shelves.
- **You can't highlight by the kind the shelves group by.** It would only repeat the
  shelves.
- **Feelings are colours, not shelves.**
- **Feelings are read from valence, not mood names,** because people make their own
  moods (2026-11-28). Colour by valence, a gradient for mixed moods.
- **Idle motions fire as mochi pass the middle and at random times, by default.** Sketch
  X's hop on passing the middle felt busy while every mochi did the same hop; with each
  mochi's own valence animation, Jasper wants it on, plus random times (2026-11-28). The
  triggers stay configurable.
- **Taps have their own motions for happy and sad mochi** (2026-11-28): a face lift and
  wobble with eyes closed in contentment for happy ones, a squish and shiver for sad ones,
  a simple squish for neutral ones.
- **No parallel paths, one per person.** That idea suits a social app; mo-chi is one
  person's memories.
- **The windows move with the counter** ("we aren't on a train"). A fixed window frame
  looked like riding past the scenery.
- **The case is ornate.** Plain wood looked corny. Lacquer and gold came next; on
  2026-11-28 Jasper asked for something brighter, so the case is now ivory with light
  steel fittings (edges, brackets, year posts, pins) and a soft pink wave pattern on the
  cornice, whose mouldings and fringe are candy pink (gold with a yellow pattern, then baby
  blue with a blue one, were tried first), open to fine-tuning. The workbench can still
  switch to lacquer and gold, or mix them. The glass effect is liked: keep it.
- **The case sits flush with the bottom and holds the ruler in its base,** to save screen
  space; the scenery sits above the case so the case never hides it.
- **Labels are plural:** tags, people, places, moods.
- **Collections live in the baskets view.** The journey is for time; the baskets are for
  "show me all of X".

## Subtleties that make it work

- **Honest time.** Time is never compressed: a quiet year is a full year of empty glass
  and turning seasons. That emptiness is part of the introspective tone.
- **Past today a curtain is drawn inside the glass,** from under the cornice to the plinth, indigo in soft folds,
  with "still to come" on a small paper sign hung on it by a hay-coloured thread, tied at the sign's
  top corners and hanging from one steel pin in the middle (Jasper, 2026-11-28; it replaced
  the sketch's pencil case on blank silk). Moving through time is wind: the curtain leans
  with it and settles, and the sign swings about its pin. Before the first year the case is
  simply empty: the sketch's fade from blank silk over it is gone (Jasper, 2026-11-28).
- **The shelves' name tags hang the same way** (Jasper, 2026-11-28): name tags on the same
  hay-coloured thread from a pin at the top of each shelf, swinging with the wind a little out of step
  with each other. Both use `web/src/components/hanging-sign.svelte`.
- **One season at a time** (Jasper, 2026-11-28, replacing "two kinds of seasonal colour",
  where the ground and trees kept their own dates and a scroll showed bands of seasons).
  The whole scene outside (sky, hills, ground, trees, river, path, frost, weather) shows
  the season at the middle of the screen. Each season holds one look for its whole length
  and then changes straight to the next over a short crossfade (about two weeks of
  scroll), with no in-between states: no pink stage between spring and summer, and every
  tree changes together, so trees in two seasons never stand side by side. The scenery's
  date follows the scroll about half a second behind, so a fast flick glides through the
  seasons instead of strobing. See `web/src/lib/seasons.ts` and
  `web/src/components/shop-front/tree-seasons.ts`.
- **The pulley is smooth.** A shelf rounding a pulley moves a quarter turn back into the
  case, rising (or falling) at first at the same speed as the flat shelves, so nothing
  jumps at the hand-over; it shades and fades as it goes back. See `shelfPose` in
  `web/src/components/display-case/shelf-roll.ts`.
- **Imprecise dates** ("2019", "March 2019") sit at mid-year or mid-month.
- **Gestures pick an axis** after a few pixels of movement, so a diagonal swipe does one
  thing, not both.
- **The weather passes with the land.** A scroll carries the falling weather past at the
  land's speed, and leans the rain a little.
- **A breeze now and then.** Every so often (about every 9 seconds), as if a door opened,
  a gentle breeze lifts the noren and they swing and settle, each panel a moment after the
  last. They don't react to scrolling (Jasper, 2026-11-28).
- **The world is mostly quiet.** The only motion you didn't cause is the weather, the
  noren in the breeze, the
  slow bob of highlighted mochi, open eyes blinking and the occasional idle motion of a
  mochi, spaced out at random so the case never all moves at once.

## Styling

- Every colour, size, radius, shadow and duration is a CSS variable on the sketch's root
  (`.sketch-x` and `.mochi-sketch`). Components expose their own variables that default
  to the shared tokens.
- Current palette: valence-coloured mochi, an ivory case with steel fittings,
  indigo noren, a pale paper wall, pastel seasons outside. All are drafts.
- Type: Yomogi (handwritten) for the season line and price tags, Shippori Mincho for the
  gold plaques, noren and year labels, Zen Maru Gothic for body text.
- Reduced motion turns off the falling weather (the sunbeams stay, still) and every mochi motion (idle and tap motions,
  blinks, glances, drops); highlighted mochi then sit raised without bobbing.

## Open questions and known gaps

For Jasper:

- The shop wall's colour.
- The exact shades on the valence colour scale, and how often idle motions, blinks and
  glances fire (tunable on the mochi workbench page).
- Whether there should be more combined faces than the happy tear and sad nod, and whether
  a valence gap of 5 is the right point for a moment to count as mixed.
- How this replaces the screens in plan section 8 (timeline, filters, person page): the
  journey and baskets cover the timeline and much of filtering and the story pages, but
  that has not been decided. The add form and the moment page are not designed in this
  style yet.

Known rough edges in the sketch:

- A year post's label collides with a shelf's name tag when both are at the left edge.
  (The app's case fades a post's label out as it nears the left edge.)
- Moments are sparse in time, so a screenful of shelves often holds only a few mochi.

For whoever builds it:

- Untested on a real phone. Touch feel, two-axis swiping, and the performance of CSS
  masks, 3D shelf transforms and very wide strips on iPhone Safari all need checking
  (plan Phase 4, step 4).
- The sketch renders whole years of DOM at once. The app should only render what is near
  the screen.
- Every mochi runs its own blink and glance timers. With hundreds of moments, pause them
  for mochi that are off screen (and the shared idle clock should only pick visible ones).
- Gestures need accessible alternatives. The ruler has the slider role but no keyboard
  support yet, the shelves need buttons or a keyboard path, and opening a mochi must work
  by keyboard.

## Where things are in the app

The mochi is built: `web/src/components/mochi/` (component, face, body shape, quirks and
every motion as data in `motions.ts`), with shared logic in `web/src/lib/` (`feeling.ts`,
`mood-colours.ts`, `idle-scheduler.ts`, `scroll-triggers.ts`, `seeded-random.ts`). Try it at
`/workbench/mochi`.

The shop front and scenery are built: `web/src/components/shop-front/` (the layers, a window,
the window slots, trees and ground), with the season colours in `web/src/lib/seasons.ts`.
Try it at `/workbench/shop-front`. Its colours are the `--shop-*`, `--window-*`, `--noren*`,
`--season-*`, `--leaf-*`, `--weather-*` and `--sunbeam*` tokens. The weather is
`shop-front/weather.ts` (what falls, how much, fading) and `weather-layer.svelte` (the canvas).

The display case and shelves are built: `web/src/components/display-case/` (the case, a
shelf, the pulley roll in `shelf-roll.ts`, mochi placement in `shelf-spots.ts`), with
`web/src/lib/groups.ts`, `time-track.ts` and `glide.ts`, and the hanging sign in
`web/src/components/hanging-sign.svelte`. Try it at `/workbench/display-case`. Its colours
are the `--case-*` and `--metal*` tokens in `web/src/styles/tokens.css`.

[component-workbench.md](component-workbench.md) lists what is built and what comes next.

## Where things are in the sketch

The sketch's mochi (`mochiHtml`, `FLAVOUR_FOR_MOOD`, `SQUAT_FOR_FEELING`) is superseded by
the app's: colour now comes from valence, not mood names. The sketch is one self-contained
HTML file; read it rather than copying it wholesale.
Useful parts: `createJourney` (time strips, shelves, highlight, gestures), `shelfPose` (the
rotisserie), `windowImages` and `sizeWindows` (the moving windows), `createBaskets` and
`createPile` (basket physics), `createWeather`, `sceneColoursAt` (superseded by the app's
one-season-at-a-time `lib/seasons.ts`) and `SEASON_KEYS`
(seasons), `mochiHtml`, `FLAVOUR_FOR_MOOD` and `SQUAT_FOR_FEELING` (the mochi). Earlier
sketches show the path here; [progress.md](progress.md) lists them.
