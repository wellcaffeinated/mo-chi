CREATE TABLE places (
  id          TEXT PRIMARY KEY,                 -- 'l_' + 8 lowercase base32 chars
  name        TEXT NOT NULL,                    -- display name, e.g. 'Joe Rockheads'
  slug        TEXT NOT NULL UNIQUE,             -- lowercase, accents stripped, spaces to '-'
  description TEXT NOT NULL DEFAULT '',
  emoji       TEXT,
  lat         REAL CHECK (lat BETWEEN -90 AND 90),   -- optional, often added later
  lng         REAL CHECK (lng BETWEEN -180 AND 180),
  created_at  TEXT NOT NULL,                    -- ISO 8601 UTC
  CHECK ((lat IS NULL) = (lng IS NULL))
);

CREATE TABLE people (
  id          TEXT PRIMARY KEY,                 -- 'p_' + 8 chars
  name        TEXT NOT NULL,                    -- e.g. 'Maya Chen'
  slug        TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',         -- e.g. 'friend from the climbing gym'
  emoji       TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE moods (
  id          TEXT PRIMARY KEY,                 -- 'f_' + 8 chars (feeling)
  name        TEXT NOT NULL,                    -- e.g. 'excited'
  slug        TEXT NOT NULL UNIQUE,
  emoji       TEXT,
  valence     INTEGER CHECK (valence BETWEEN -5 AND 5),  -- -5 very negative .. +5 very
                                                -- positive; optional, may be set later
  created_at  TEXT NOT NULL
);

CREATE TABLE tags (
  name        TEXT PRIMARY KEY,                 -- normalized: trimmed, lowercase
  emoji       TEXT
);

CREATE TABLE moments (
  id          TEXT PRIMARY KEY,                 -- 'm_' + 8 chars
  title       TEXT NOT NULL,
  occurred_on TEXT NOT NULL,                    -- 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'
  note        TEXT NOT NULL DEFAULT '',         -- markdown
  highlight   INTEGER NOT NULL DEFAULT 0 CHECK (highlight IN (0, 1)),
  place_id    TEXT REFERENCES places (id) ON DELETE SET NULL,
  author      TEXT NOT NULL,                    -- email from the Access JWT
  source      TEXT NOT NULL CHECK (source IN ('web', 'mcp', 'import')),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX moments_by_date ON moments (occurred_on DESC);
CREATE INDEX moments_by_place ON moments (place_id);

CREATE TABLE moment_people (
  moment_id TEXT NOT NULL REFERENCES moments (id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  PRIMARY KEY (moment_id, person_id)
);
CREATE INDEX moment_people_by_person ON moment_people (person_id);

CREATE TABLE moment_moods (
  moment_id TEXT NOT NULL REFERENCES moments (id) ON DELETE CASCADE,
  mood_id   TEXT NOT NULL REFERENCES moods (id) ON DELETE CASCADE,
  PRIMARY KEY (moment_id, mood_id)
);
CREATE INDEX moment_moods_by_mood ON moment_moods (mood_id);

CREATE TABLE moment_tags (
  moment_id TEXT NOT NULL REFERENCES moments (id) ON DELETE CASCADE,
  tag       TEXT NOT NULL REFERENCES tags (name) ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY (moment_id, tag)
);
CREATE INDEX moment_tags_by_tag ON moment_tags (tag);

CREATE TABLE attachments (
  id                TEXT PRIMARY KEY,           -- 'a_' + 8 chars
  moment_id         TEXT NOT NULL REFERENCES moments (id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('image')),
  content_type      TEXT NOT NULL,
  size_bytes        INTEGER NOT NULL,
  filename          TEXT NOT NULL,              -- original name, for export
  caption           TEXT NOT NULL DEFAULT '',
  position          INTEGER NOT NULL DEFAULT 0, -- order within the moment
  r2_key            TEXT NOT NULL UNIQUE,       -- 'attachments/<id>'
  status            TEXT NOT NULL CHECK (status IN ('pending', 'ready')),
  upload_token_hash TEXT,                       -- SHA-256 hex; NULL once used
  upload_expires_at TEXT,
  created_at        TEXT NOT NULL
);
CREATE INDEX attachments_by_moment ON attachments (moment_id, position);

-- The starter moods (plan section 5). Fixed ids so every database has the same ones.
INSERT INTO moods (id, name, slug, emoji, valence, created_at) VALUES
  ('f_happyaaa', 'happy', 'happy', '😊', 4, '2026-11-27T00:00:00.000Z'),
  ('f_excitedx', 'excited', 'excited', '🤩', 4, '2026-11-27T00:00:00.000Z'),
  ('f_contenta', 'content', 'content', '😌', 2, '2026-11-27T00:00:00.000Z'),
  ('f_calmaaaa', 'calm', 'calm', '🙂', 1, '2026-11-27T00:00:00.000Z'),
  ('f_tiredaaa', 'tired', 'tired', '😴', -1, '2026-11-27T00:00:00.000Z'),
  ('f_anxiousa', 'anxious', 'anxious', '😟', -2, '2026-11-27T00:00:00.000Z'),
  ('f_sadaaaaa', 'sad', 'sad', '😢', -3, '2026-11-27T00:00:00.000Z');
