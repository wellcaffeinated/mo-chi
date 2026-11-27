import type { Mood } from '../model.ts'
import { createLinkedStore } from './linked.ts'
import { type MoodRow, moodFromRow } from './rows.ts'

export function createMoodStore(db: D1Database) {
  return createLinkedStore(db, {
    table: 'moods',
    linkTable: 'moment_moods',
    linkColumn: 'mood_id',
    columns: ['id', 'name', 'slug', 'emoji', 'valence', 'created_at'],
    fromRow: moodFromRow,
    toRow: moodToRow,
  })
}

export type MoodStore = ReturnType<typeof createMoodStore>

function moodToRow(mood: Mood): MoodRow & { [column: string]: string | number | null } {
  return {
    id: mood.id,
    name: mood.name,
    slug: mood.slug,
    emoji: mood.emoji,
    valence: mood.valence,
    created_at: mood.createdAt,
  }
}
