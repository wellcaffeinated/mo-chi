// D1 row shapes and their mapping to domain types. Only store/ sees snake_case.
import type { Moment, MomentSource, Mood, Tag, TagKind } from '../model.ts'

export interface MomentRow {
  id: string
  title: string
  occurred_on: string
  ends_on: string | null
  note: string
  mood: number | null
  highlight: number
  author: string
  source: string
  created_at: string
  updated_at: string
}

export interface TagRow {
  id: string
  kind: string
  name: string
  slug: string
  description: string
  emoji: string | null
  lat: number | null
  lng: number | null
  created_at: string
}

export function momentFromRow(row: MomentRow): Moment {
  return {
    id: row.id,
    title: row.title,
    occurredOn: row.occurred_on,
    endsOn: row.ends_on,
    note: row.note,
    // The CHECK constraints in 0001_init.sql guarantee these ranges.
    mood: row.mood as Mood | null,
    highlight: row.highlight === 1,
    author: row.author,
    source: row.source as MomentSource,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function tagFromRow(row: TagRow): Tag {
  return {
    id: row.id,
    kind: row.kind as TagKind,
    name: row.name,
    slug: row.slug,
    description: row.description,
    emoji: row.emoji,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.created_at,
  }
}

/** Escapes LIKE wildcards so user text matches literally (used with ESCAPE '\'). */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}
