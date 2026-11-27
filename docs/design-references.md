# Design references

No UI is designed yet. Until there is a mo-chi design, use these references for layout and
interaction patterns. The plan's screen list is in [plan.md](plan.md) section 8.

## MyLife – Life Timeline

- App Store: <https://apps.apple.com/us/app/mylife-life-timeline/id6817804320>
- Website: <https://mylifeapp.app/>
- By Luca Efinger. iOS, iPadOS, macOS, watchOS. Closed source.

The closest existing app to mo-chi: moments, trips and chapters with photos, places and
people on one timeline. We have no access to its code, so the references are its six App
Store screenshots, saved in `reference/mylife/` (downloaded 2026-11-27).

The screenshots are © Luca Efinger and are kept here only as design reference. Do not copy
them, its icons or its artwork into the app. If this repository is ever made public, delete
`docs/reference/mylife/` first.

How to use them: borrow structure and interaction, not the look. MyLife is crisp, white and
black with bright category colours; mo-chi should be soft, pastel and round (plan section 8,
"Mochi theme").

### 1. Timeline — [01-timeline.jpg](reference/mylife/01-timeline.jpg)

![MyLife timeline](reference/mylife/01-timeline.jpg)

What it shows:

- Top bar: round filter button (left), segmented view switcher (centre), round black **+**
  (right). Below it a sticky year pill: "2026 AGE 30".
- Left date column: big bold day number, small uppercase month. Undated-style rows (just a
  day number, greyed) for small items like birthdays.
- A thin vertical line with a marker per entry: a dot for "Today", a person's avatar for a
  birthday, a coloured rounded-square icon for the category (running, plane).
- Minor entries are one line of grey text with a pill on the right ("In 4 days"). Major
  entries are white rounded cards: bold title, grey subtitle ("Tuesday · Berlin"), who it is
  shared with (avatar + name), a large rounded photo, `#hashtag` tags at the bottom.
- Floating "Today" pill and zoom buttons, bottom right. Bottom tab bar: Timeline, Map,
  People, Settings.

Use in mo-chi (Timeline screen):

- Take: date column, line with markers, cards with photo and chips, sticky year header,
  floating "Today" pill, filter button left and **+** right.
- Change: the marker is the mood mochi face (or a small mochi if no mood); avatars are
  initials or emoji; year header shows the count instead of age (unless open decision 8
  provides Sarah's birth date).
- Skip: the view switcher (we have one view), the zoom buttons, future events and
  countdowns.

### 2. Moment detail — [02-moment.jpg](reference/mylife/02-moment.jpg)

![MyLife moment detail](reference/mylife/02-moment.jpg)

What it shows:

- Back button (left), archive and edit buttons (right), all round and light.
- Large hero photo with rounded corners.
- Category line: coloured icon + "Travel" in colour + "· Period" in grey.
- Very large bold title. Tag chips in grey pills ("# By train", "# Europe").
- An info card with icon rows: date range in bold, duration ("3 weeks, 5 days"), "11 years
  ago", "You were 19".
- A map card with numbered pins showing the route.

Use in mo-chi (Moment detail screen):

- Take: hero photo, big title, chips, the info card with "N years ago" and duration.
- Change: the category line becomes the place; add the people row and the mood face;
  "You were 19" only if Sarah's birth date is provided.
- Later: the map card (map is on the Later list).

### 3. Today — [03-today.jpg](reference/mylife/03-today.jpg)

![MyLife today page](reference/mylife/03-today.jpg)

What it shows: a dashboard of cards. "Your life: 30 years old" with a progress bar to the
next birthday; "On this day: 8 years ago today, Surf course on Sylt" with a thumbnail; two
pink counter tiles ("212 days until Wedding", "9 years since Together with Mia"); "Up next"
with a birthday.

Use in mo-chi: not in this build. Later list items 1 ("On this day") and 6 (counters). The
"years since" tile is a lovely fit for a gift ("N years since we met") when there is time.

### 4. Decades — [04-decades.jpg](reference/mylife/04-decades.jpg)

![MyLife decades view](reference/mylife/04-decades.jpg)

What it shows: zoomed out to decades. Each decade has a header ("2010s AGE 14-23", "16
entries"), a grid of year tiles with tiny coloured lines (periods) and dots (moments),
a star on years with highlights, and the highlight titles listed under the grid.

Use in mo-chi: not in this build. Later list item 5 (year overview). Our `highlight` field
exists so this can be built without a migration.

### 5. Band — [05-band.jpg](reference/mylife/05-band.jpg)

![MyLife band view](reference/mylife/05-band.jpg)

What it shows: a horizontal timeline with one lane per category (Family, Love, Friends,
Pets, Home, Education, Work, Sports). Periods are coloured bars that fade out at the end
("Together with Mia", "Living in Hamburg", "Developer at Nordlicht"); single moments are
icons with labels; a dashed "Today" line. Search box at the top.

Use in mo-chi: not in this build. Later list item 4 (periods). An idea for later: lanes
per **person** instead of per category, which would show the stories of several people
side by side.

### 6. Map — [06-map.jpg](reference/mylife/06-map.jpg)

![MyLife map](reference/mylife/06-map.jpg)

What it shows: pins with category icons (planes, hearts), cluster counts on pins (9, 6),
edge labels pointing off-screen ("← New York", "Osaka +2 →"), and a bottom sheet "All
years, 20 places · 19 entries" with a year scrubber and a play button that animates
through the years.

Use in mo-chi: not in this build. Later list item 2. The places table already stores
`lat` and `lng`.

## Patterns worth keeping everywhere

- Round, light, floating controls; one strong primary button (**+**).
- Cards with generous padding and large radius; photos with rounded corners.
- Grey secondary text for metadata, bold black for titles.
- Relative time next to absolute dates ("11 years ago", "In 4 days").
- Bottom tab bar for the top-level sections.
