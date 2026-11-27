// Tags are keyed by their normalized text, so links need no id lookup.
import type { Tag, WithCount } from '../model.ts'
import { bulkInsertStatements } from './bulk.ts'
import { type TagRow, tagFromRow } from './rows.ts'

// json_each keeps a list as one bound parameter, clear of D1's 100-parameter limit.
const IN_JSON = 'IN (SELECT value FROM json_each(?))'

export function createTagStore(db: D1Database) {
  return {
    async get(name: string): Promise<Tag | null> {
      const row = await db.prepare('SELECT * FROM tags WHERE name = ?').bind(name).first<TagRow>()
      return row ? tagFromRow(row) : null
    },

    async findByNames(names: string[]): Promise<Tag[]> {
      const { results } = await db
        .prepare(`SELECT * FROM tags WHERE name ${IN_JSON}`)
        .bind(JSON.stringify(names))
        .all<TagRow>()
      return results.map(tagFromRow)
    },

    /** Inserts unless the tag exists. */
    insertStatement(name: string): D1PreparedStatement {
      return db
        .prepare('INSERT INTO tags (name) VALUES (?) ON CONFLICT (name) DO NOTHING')
        .bind(name)
    },

    insertImportedStatements(tags: Tag[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table: 'tags',
        columns: ['name', 'emoji'],
        rows: tags.map((tag) => ({ name: tag.name, emoji: tag.emoji })),
      })
    },

    insertImportedLinkStatements(links: { momentId: string; tag: string }[]) {
      return bulkInsertStatements(db, {
        table: 'moment_tags',
        columns: ['moment_id', 'tag'],
        rows: links.map((link) => ({ moment_id: link.momentId, tag: link.tag })),
      })
    },

    async count(): Promise<number> {
      const row = await db.prepare('SELECT COUNT(*) AS total FROM tags').first<{ total: number }>()
      return row?.total ?? 0
    },

    async listAll(): Promise<Tag[]> {
      const { results } = await db.prepare('SELECT * FROM tags ORDER BY name').all<TagRow>()
      return results.map(tagFromRow)
    },

    async listWithCounts(): Promise<WithCount<Tag>[]> {
      const { results } = await db
        .prepare(
          `SELECT t.*, COUNT(mt.moment_id) AS moment_count
           FROM tags t LEFT JOIN moment_tags mt ON mt.tag = t.name
           GROUP BY t.name
           ORDER BY moment_count DESC, t.name`,
        )
        .all<TagRow & { moment_count: number }>()
      return results.map((row) => ({ ...tagFromRow(row), momentCount: row.moment_count }))
    },

    async listLinks(): Promise<{ momentId: string; tag: string }[]> {
      const { results } = await db
        .prepare('SELECT moment_id, tag FROM moment_tags ORDER BY moment_id, tag')
        .all<{ moment_id: string; tag: string }>()
      return results.map((row) => ({ momentId: row.moment_id, tag: row.tag }))
    },

    async forMoments(momentIds: string[]): Promise<Map<string, Tag[]>> {
      const { results } = await db
        .prepare(
          `SELECT mt.moment_id, t.* FROM moment_tags mt JOIN tags t ON t.name = mt.tag
           WHERE mt.moment_id ${IN_JSON}
           ORDER BY t.name`,
        )
        .bind(JSON.stringify(momentIds))
        .all<TagRow & { moment_id: string }>()
      const byMoment = new Map<string, Tag[]>()
      for (const row of results) {
        byMoment.set(row.moment_id, [...(byMoment.get(row.moment_id) ?? []), tagFromRow(row)])
      }
      return byMoment
    },

    linkStatement(options: { momentId: string; tag: string }): D1PreparedStatement {
      return db
        .prepare('INSERT OR IGNORE INTO moment_tags (moment_id, tag) VALUES (?, ?)')
        .bind(options.momentId, options.tag)
    },

    unlinkAllStatement(momentId: string): D1PreparedStatement {
      return db.prepare('DELETE FROM moment_tags WHERE moment_id = ?').bind(momentId)
    },

    unlinkStatement(options: { momentId: string; tag: string }): D1PreparedStatement {
      return db
        .prepare('DELETE FROM moment_tags WHERE moment_id = ? AND tag = ?')
        .bind(options.momentId, options.tag)
    },

    setEmojiStatement(options: { name: string; emoji: string | null }): D1PreparedStatement {
      return db
        .prepare('UPDATE tags SET emoji = ? WHERE name = ?')
        .bind(options.emoji, options.name)
    },

    /** Renames a tag that has no namesake yet; ON UPDATE CASCADE carries the links along. */
    renameStatement(options: { from: string; to: string }): D1PreparedStatement {
      return db.prepare('UPDATE tags SET name = ? WHERE name = ?').bind(options.to, options.from)
    },

    /** Moves every moment from one tag to another, then deletes the old tag. */
    mergeStatements(options: { from: string; into: string }): D1PreparedStatement[] {
      return [
        db
          .prepare(
            `INSERT OR IGNORE INTO moment_tags (moment_id, tag)
             SELECT moment_id, ? FROM moment_tags WHERE tag = ?`,
          )
          .bind(options.into, options.from),
        db.prepare('DELETE FROM tags WHERE name = ?').bind(options.from),
      ]
    },
  }
}

export type TagStore = ReturnType<typeof createTagStore>
