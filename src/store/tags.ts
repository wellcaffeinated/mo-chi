import type { CoTagCount } from '../contracts.ts'
import type { Tag, TagKind, TagWithCount } from '../model.ts'
import { bulkInsertStatements } from './bulk.ts'
import { type TagRow, tagFromRow } from './rows.ts'

export interface NewTagRow {
  id: string
  kind: TagKind
  name: string
  slug: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  createdAt: string
}

export type TagChanges = Partial<
  Pick<Tag, 'name' | 'slug' | 'description' | 'emoji' | 'lat' | 'lng'>
>

export interface MomentTagRow extends TagRow {
  moment_id: string
}

const TAG_CHANGE_COLUMNS = {
  name: 'name',
  slug: 'slug',
  description: 'description',
  emoji: 'emoji',
  lat: 'lat',
  lng: 'lng',
} satisfies Record<keyof TagChanges, string>

// json_each keeps a list of ids as one bound parameter, clear of D1's 100-parameter limit.
const IDS_IN = 'IN (SELECT value FROM json_each(?))'

export function createTagStore(db: D1Database) {
  return {
    async findBySlugs(kind: TagKind, slugs: string[]): Promise<Tag[]> {
      const { results } = await db
        .prepare(`SELECT * FROM tags WHERE kind = ? AND slug ${IDS_IN}`)
        .bind(kind, JSON.stringify(slugs))
        .all<TagRow>()
      return results.map(tagFromRow)
    },

    async get(id: string): Promise<Tag | null> {
      const row = await db.prepare('SELECT * FROM tags WHERE id = ?').bind(id).first<TagRow>()
      return row ? tagFromRow(row) : null
    },

    /** Inserts unless (kind, slug) exists; the first spelling stays the display name. */
    insertStatement(row: NewTagRow): D1PreparedStatement {
      return db
        .prepare(
          `INSERT INTO tags (id, kind, name, slug, description, emoji, lat, lng, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (kind, slug) DO NOTHING`,
        )
        .bind(
          row.id,
          row.kind,
          row.name,
          row.slug,
          row.description ?? '',
          row.emoji ?? null,
          row.lat ?? null,
          row.lng ?? null,
          row.createdAt,
        )
    },

    /** Inserts a tag exactly as exported, keeping its id and creation time. */
    /** Inserts tags exactly as exported, keeping ids and times. */
    insertImportedStatements(tags: Tag[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table: 'tags',
        columns: ['id', 'kind', 'name', 'slug', 'description', 'emoji', 'lat', 'lng', 'created_at'],
        rows: tags.map((tag) => ({
          id: tag.id,
          kind: tag.kind,
          name: tag.name,
          slug: tag.slug,
          description: tag.description,
          emoji: tag.emoji,
          lat: tag.lat,
          lng: tag.lng,
          created_at: tag.createdAt,
        })),
      })
    },

    insertImportedLinkStatements(links: { momentId: string; tagId: string }[]) {
      return bulkInsertStatements(db, {
        table: 'moment_tags',
        columns: ['moment_id', 'tag_id'],
        rows: links.map((link) => ({ moment_id: link.momentId, tag_id: link.tagId })),
      })
    },

    async listAll(): Promise<Tag[]> {
      const { results } = await db
        .prepare('SELECT * FROM tags ORDER BY kind, slug, id')
        .all<TagRow>()
      return results.map(tagFromRow)
    },

    async count(): Promise<number> {
      const row = await db.prepare('SELECT COUNT(*) AS total FROM tags').first<{ total: number }>()
      return row?.total ?? 0
    },

    /** Every moment-to-tag link. */
    async listLinks(): Promise<{ momentId: string; tagId: string }[]> {
      const { results } = await db
        .prepare('SELECT moment_id, tag_id FROM moment_tags ORDER BY moment_id, tag_id')
        .all<{ moment_id: string; tag_id: string }>()
      return results.map((row) => ({ momentId: row.moment_id, tagId: row.tag_id }))
    },

    updateStatement(id: string, changes: TagChanges): D1PreparedStatement {
      const entries = Object.entries(changes).filter(([, value]) => value !== undefined)
      const assignments = entries.map(([key]) => `${tagColumnFor(key)} = ?`)
      return db
        .prepare(`UPDATE tags SET ${assignments.join(', ')} WHERE id = ?`)
        .bind(...entries.map(([, value]) => value), id)
    },

    async listWithCounts(kind?: TagKind): Promise<TagWithCount[]> {
      const where = kind ? 'WHERE t.kind = ?' : ''
      const statement = db.prepare(
        `SELECT t.*, COUNT(mt.moment_id) AS moment_count
         FROM tags t LEFT JOIN moment_tags mt ON mt.tag_id = t.id
         ${where}
         GROUP BY t.id
         ORDER BY t.kind, moment_count DESC, t.name COLLATE NOCASE`,
      )
      const { results } = await (kind ? statement.bind(kind) : statement).all<
        TagRow & { moment_count: number }
      >()
      return results.map((row) => ({ ...tagFromRow(row), momentCount: row.moment_count }))
    },

    async tagsForMoments(momentIds: string[]): Promise<Map<string, Tag[]>> {
      const { results } = await db
        .prepare(
          `SELECT mt.moment_id, t.* FROM moment_tags mt JOIN tags t ON t.id = mt.tag_id
           WHERE mt.moment_id ${IDS_IN}
           ORDER BY t.name COLLATE NOCASE`,
        )
        .bind(JSON.stringify(momentIds))
        .all<MomentTagRow>()
      const byMoment = new Map<string, Tag[]>()
      for (const row of results) {
        byMoment.set(row.moment_id, [...(byMoment.get(row.moment_id) ?? []), tagFromRow(row)])
      }
      return byMoment
    },

    /** Links by (kind, slug) so it can run in the same batch that creates the tag. */
    linkBySlugStatement(options: { momentId: string; kind: TagKind; slug: string }) {
      return db
        .prepare(
          `INSERT OR IGNORE INTO moment_tags (moment_id, tag_id)
           SELECT ?, id FROM tags WHERE kind = ? AND slug = ?`,
        )
        .bind(options.momentId, options.kind, options.slug)
    },

    unlinkBySlugStatement(options: { momentId: string; kind: TagKind; slug: string }) {
      return db
        .prepare(
          `DELETE FROM moment_tags WHERE moment_id = ?
           AND tag_id IN (SELECT id FROM tags WHERE kind = ? AND slug = ?)`,
        )
        .bind(options.momentId, options.kind, options.slug)
    },

    linkStatement(momentId: string, tagId: string): D1PreparedStatement {
      return db
        .prepare('INSERT OR IGNORE INTO moment_tags (moment_id, tag_id) VALUES (?, ?)')
        .bind(momentId, tagId)
    },

    unlinkStatement(momentId: string, tagId: string): D1PreparedStatement {
      return db
        .prepare('DELETE FROM moment_tags WHERE moment_id = ? AND tag_id = ?')
        .bind(momentId, tagId)
    },

    unlinkKindStatement(momentId: string, kind: TagKind): D1PreparedStatement {
      return db
        .prepare(
          `DELETE FROM moment_tags WHERE moment_id = ?
           AND tag_id IN (SELECT id FROM tags WHERE kind = ?)`,
        )
        .bind(momentId, kind)
    },

    /** Statements that move every moment from one tag to another, then delete the old tag. */
    mergeStatements(fromId: string, intoId: string): D1PreparedStatement[] {
      return [
        db
          .prepare(
            `INSERT OR IGNORE INTO moment_tags (moment_id, tag_id)
             SELECT moment_id, ? FROM moment_tags WHERE tag_id = ?`,
          )
          .bind(intoId, fromId),
        db.prepare('DELETE FROM tags WHERE id = ?').bind(fromId),
      ]
    },

    /** Tags of `kind` that share moments with `tagId`, most shared first. */
    async coOccurring(options: {
      tagId: string
      kind: TagKind
      limit: number
    }): Promise<CoTagCount[]> {
      const { results } = await db
        .prepare(
          `SELECT t.*, COUNT(*) AS shared
           FROM moment_tags mine
           JOIN moment_tags other ON other.moment_id = mine.moment_id AND other.tag_id != mine.tag_id
           JOIN tags t ON t.id = other.tag_id
           WHERE mine.tag_id = ? AND t.kind = ?
           GROUP BY t.id
           ORDER BY shared DESC, t.name COLLATE NOCASE
           LIMIT ?`,
        )
        .bind(options.tagId, options.kind, options.limit)
        .all<TagRow & { shared: number }>()
      return results.map((row) => ({ tag: tagFromRow(row), count: row.shared }))
    },
  }
}

export type TagStore = ReturnType<typeof createTagStore>

function tagColumnFor(key: string): string {
  const column = TAG_CHANGE_COLUMNS[key as keyof TagChanges]
  if (!column) throw new Error(`Unknown tag field: "${key}"`)
  return column
}
