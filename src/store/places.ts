// Places are slug-keyed like people, but a moment points at one through moments.place_id.
import type { Place, WithCount } from '../model.ts'
import { bulkInsertStatements } from './bulk.ts'
import { type PlaceRow, placeFromRow } from './rows.ts'

const PLACE_COLUMNS = ['id', 'name', 'slug', 'description', 'emoji', 'lat', 'lng', 'created_at']

// json_each keeps a list as one bound parameter, clear of D1's 100-parameter limit.
const IN_JSON = 'IN (SELECT value FROM json_each(?))'

export function createPlaceStore(db: D1Database) {
  return {
    async findBySlugs(slugs: string[]): Promise<Place[]> {
      const { results } = await db
        .prepare(`SELECT * FROM places WHERE slug ${IN_JSON}`)
        .bind(JSON.stringify(slugs))
        .all<PlaceRow>()
      return results.map(placeFromRow)
    },

    async get(id: string): Promise<Place | null> {
      const row = await db.prepare('SELECT * FROM places WHERE id = ?').bind(id).first<PlaceRow>()
      return row ? placeFromRow(row) : null
    },

    async getMany(ids: string[]): Promise<Map<string, Place>> {
      const { results } = await db
        .prepare(`SELECT * FROM places WHERE id ${IN_JSON}`)
        .bind(JSON.stringify(ids))
        .all<PlaceRow>()
      return new Map(results.map((row) => [row.id, placeFromRow(row)]))
    },

    /** Inserts unless the slug exists; the first spelling stays the display name. */
    insertStatement(place: Place): D1PreparedStatement {
      const row = placeToRow(place)
      return db
        .prepare(
          `INSERT INTO places (${PLACE_COLUMNS.join(', ')})
           VALUES (${PLACE_COLUMNS.map(() => '?').join(', ')})
           ON CONFLICT (slug) DO NOTHING`,
        )
        .bind(...PLACE_COLUMNS.map((column) => row[column]))
    },

    /** Writes every column but id and created_at from `place`. */
    updateStatement(place: Place): D1PreparedStatement {
      const row = placeToRow(place)
      const changed = PLACE_COLUMNS.filter((column) => column !== 'id' && column !== 'created_at')
      return db
        .prepare(
          `UPDATE places SET ${changed.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
        )
        .bind(...changed.map((column) => row[column]), row.id)
    },

    /** Inserts places exactly as exported, keeping ids and times. */
    insertImportedStatements(places: Place[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table: 'places',
        columns: PLACE_COLUMNS,
        rows: places.map(placeToRow),
      })
    },

    async count(): Promise<number> {
      const row = await db
        .prepare('SELECT COUNT(*) AS total FROM places')
        .first<{ total: number }>()
      return row?.total ?? 0
    },

    async listAll(): Promise<Place[]> {
      const { results } = await db.prepare('SELECT * FROM places ORDER BY slug, id').all<PlaceRow>()
      return results.map(placeFromRow)
    },

    async listWithCounts(): Promise<WithCount<Place>[]> {
      const { results } = await db
        .prepare(
          `SELECT p.*, COUNT(m.id) AS moment_count
           FROM places p LEFT JOIN moments m ON m.place_id = p.id
           GROUP BY p.id
           ORDER BY moment_count DESC, p.name COLLATE NOCASE`,
        )
        .all<PlaceRow & { moment_count: number }>()
      return results.map((row) => ({ ...placeFromRow(row), momentCount: row.moment_count }))
    },

    /** Moves every moment from one place to another, then deletes the old place. */
    mergeStatements(fromId: string, intoId: string): D1PreparedStatement[] {
      return [
        db.prepare('UPDATE moments SET place_id = ? WHERE place_id = ?').bind(intoId, fromId),
        db.prepare('DELETE FROM places WHERE id = ?').bind(fromId),
      ]
    },
  }
}

export type PlaceStore = ReturnType<typeof createPlaceStore>

function placeToRow(place: Place): PlaceRow & { [column: string]: string | number | null } {
  return {
    id: place.id,
    name: place.name,
    slug: place.slug,
    description: place.description,
    emoji: place.emoji,
    lat: place.lat,
    lng: place.lng,
    created_at: place.createdAt,
  }
}
