CREATE TABLE moments (
  id          TEXT PRIMARY KEY,                 -- 'm_' + 8 lowercase base32 chars
  title       TEXT NOT NULL,
  occurred_on TEXT NOT NULL,                    -- 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'
  ends_on     TEXT,                             -- same format; for trips and other spans
  note        TEXT NOT NULL DEFAULT '',         -- markdown
  mood        INTEGER CHECK (mood BETWEEN 1 AND 5),
  highlight   INTEGER NOT NULL DEFAULT 0 CHECK (highlight IN (0, 1)),
  author      TEXT NOT NULL,                    -- email from the Access JWT
  source      TEXT NOT NULL CHECK (source IN ('web', 'mcp', 'import')),
  created_at  TEXT NOT NULL,                    -- ISO 8601 UTC
  updated_at  TEXT NOT NULL
);
CREATE INDEX moments_by_date ON moments (occurred_on DESC);

CREATE TABLE tags (
  id          TEXT PRIMARY KEY,                 -- 't_' + 8 chars
  kind        TEXT NOT NULL CHECK (kind IN ('person', 'place', 'theme')),
  name        TEXT NOT NULL,                    -- display name, e.g. 'Maya'
  slug        TEXT NOT NULL,                    -- lowercase, accents stripped, spaces to '-'
  description TEXT NOT NULL DEFAULT '',         -- e.g. 'friend from the climbing gym'
  emoji       TEXT,                             -- optional icon
  lat         REAL,                             -- places only, optional
  lng         REAL,
  created_at  TEXT NOT NULL,
  UNIQUE (kind, slug)
);

CREATE TABLE moment_tags (
  moment_id TEXT NOT NULL REFERENCES moments (id) ON DELETE CASCADE,
  tag_id    TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (moment_id, tag_id)
);
CREATE INDEX moment_tags_by_tag ON moment_tags (tag_id);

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
