// D1 row shapes and their mapping to domain types. Only store/ sees snake_case.
import type { Moment, MomentSource, Mood, Person, Place, Tag, Valence } from '../model.ts'

export interface MomentRow {
  id: string
  title: string
  occurred_on: string
  note: string
  highlight: number
  place_id: string | null
  author: string
  source: string
  created_at: string
  updated_at: string
}

export interface PlaceRow {
  id: string
  name: string
  slug: string
  description: string
  emoji: string | null
  lat: number | null
  lng: number | null
  created_at: string
}

export interface PersonRow {
  id: string
  name: string
  slug: string
  description: string
  emoji: string | null
  created_at: string
}

export interface MoodRow {
  id: string
  name: string
  slug: string
  emoji: string | null
  valence: number | null
  created_at: string
}

export interface TagRow {
  name: string
  emoji: string | null
}

export function momentFromRow(row: MomentRow): Moment {
  return {
    id: row.id,
    title: row.title,
    occurredOn: row.occurred_on,
    note: row.note,
    highlight: row.highlight === 1,
    placeId: row.place_id,
    author: row.author,
    // The CHECK constraint in 0001_init.sql guarantees the source values.
    source: row.source as MomentSource,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function placeFromRow(row: PlaceRow): Place {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    emoji: row.emoji,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.created_at,
  }
}

export function personFromRow(row: PersonRow): Person {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    emoji: row.emoji,
    createdAt: row.created_at,
  }
}

export function moodFromRow(row: MoodRow): Mood {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    emoji: row.emoji,
    // The CHECK constraint in 0001_init.sql keeps valence within -5..5.
    valence: row.valence as Valence | null,
    createdAt: row.created_at,
  }
}

export function tagFromRow(row: TagRow): Tag {
  return { name: row.name, emoji: row.emoji }
}

/** Escapes LIKE wildcards so user text matches literally (used with ESCAPE '\'). */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}
