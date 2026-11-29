-- A starter mood added after gate G1 (Jasper, 2026-11-29): scared, the most negative of the
-- set. A database that already has a "scared" keeps its own valence and emoji; only missing
-- ones are filled in.
INSERT INTO moods (id, name, slug, emoji, valence, created_at) VALUES
  ('f_scaredaa', 'scared', 'scared', '😨', -5, '2026-11-29T00:00:00.000Z')
  ON CONFLICT (slug) DO UPDATE SET
    valence = coalesce(moods.valence, excluded.valence),
    emoji = coalesce(moods.emoji, excluded.emoji);
