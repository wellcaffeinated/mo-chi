// A store for an entity keyed by slug and linked to moments through its own link table.
// People and moods share this shape; places are a column on moments instead.
import { type BulkRow, bulkInsertStatements } from './bulk.ts'

export interface LinkedTable<Row extends { id: string; slug: string }, Item> {
  table: string
  linkTable: string
  /** The link table's column that points at this table, e.g. 'person_id'. */
  linkColumn: string
  /** Every column of `table`, in insert order. */
  columns: readonly (keyof Row & string)[]
  fromRow: (row: Row) => Item
  toRow: (item: Item) => Row & BulkRow
}

// json_each keeps a list as one bound parameter, clear of D1's 100-parameter limit.
const IN_JSON = 'IN (SELECT value FROM json_each(?))'

const FIXED_COLUMNS = new Set(['id', 'created_at'])

export function createLinkedStore<Row extends { id: string; slug: string }, Item>(
  db: D1Database,
  spec: LinkedTable<Row, Item>,
) {
  const { table, linkTable, linkColumn, columns, fromRow, toRow } = spec

  return {
    async findBySlugs(slugs: string[]): Promise<Item[]> {
      const { results } = await db
        .prepare(`SELECT * FROM ${table} WHERE slug ${IN_JSON}`)
        .bind(JSON.stringify(slugs))
        .all<Row>()
      return results.map(fromRow)
    },

    async get(id: string): Promise<Item | null> {
      const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<Row>()
      return row ? fromRow(row) : null
    },

    /** Inserts unless the slug exists; the first spelling stays the display name. */
    insertStatement(item: Item): D1PreparedStatement {
      const row = toRow(item)
      return db
        .prepare(
          `INSERT INTO ${table} (${columns.join(', ')})
           VALUES (${columns.map(() => '?').join(', ')})
           ON CONFLICT (slug) DO NOTHING`,
        )
        .bind(...columns.map((column) => row[column]))
    },

    /** Inserts rows exactly as exported, keeping ids and times. */
    insertImportedStatements(items: Item[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table,
        columns,
        rows: items.map(toRow),
      })
    },

    insertImportedLinkStatements(links: { momentId: string; id: string }[]) {
      return bulkInsertStatements(db, {
        table: linkTable,
        columns: ['moment_id', linkColumn],
        rows: links.map((link) => ({ moment_id: link.momentId, [linkColumn]: link.id })),
      })
    },

    async count(): Promise<number> {
      const row = await db
        .prepare(`SELECT COUNT(*) AS total FROM ${table}`)
        .first<{ total: number }>()
      return row?.total ?? 0
    },

    /** Removes every row; links go with them (ON DELETE CASCADE). */
    deleteAllStatement(): D1PreparedStatement {
      return db.prepare(`DELETE FROM ${table}`)
    },

    async listAll(): Promise<Item[]> {
      const { results } = await db.prepare(`SELECT * FROM ${table} ORDER BY slug, id`).all<Row>()
      return results.map(fromRow)
    },

    async listWithCounts(): Promise<(Item & { momentCount: number })[]> {
      const { results } = await db
        .prepare(
          `SELECT t.*, COUNT(l.moment_id) AS moment_count
           FROM ${table} t LEFT JOIN ${linkTable} l ON l.${linkColumn} = t.id
           GROUP BY t.id
           ORDER BY moment_count DESC, t.name COLLATE NOCASE`,
        )
        .all<Row & { moment_count: number }>()
      return results.map((row) => ({ ...fromRow(row), momentCount: row.moment_count }))
    },

    async listLinks(): Promise<{ momentId: string; id: string }[]> {
      const { results } = await db
        .prepare(
          `SELECT moment_id, ${linkColumn} AS id FROM ${linkTable} ORDER BY moment_id, ${linkColumn}`,
        )
        .all<{ moment_id: string; id: string }>()
      return results.map((row) => ({ momentId: row.moment_id, id: row.id }))
    },

    async forMoments(momentIds: string[]): Promise<Map<string, Item[]>> {
      const { results } = await db
        .prepare(
          `SELECT l.moment_id, t.* FROM ${linkTable} l JOIN ${table} t ON t.id = l.${linkColumn}
           WHERE l.moment_id ${IN_JSON}
           ORDER BY t.name COLLATE NOCASE`,
        )
        .bind(JSON.stringify(momentIds))
        .all<Row & { moment_id: string }>()
      const byMoment = new Map<string, Item[]>()
      for (const row of results) {
        byMoment.set(row.moment_id, [...(byMoment.get(row.moment_id) ?? []), fromRow(row)])
      }
      return byMoment
    },

    /** Links by slug so it can run in the same batch that creates the row. */
    linkBySlugStatement(options: { momentId: string; slug: string }): D1PreparedStatement {
      return db
        .prepare(
          `INSERT OR IGNORE INTO ${linkTable} (moment_id, ${linkColumn})
           SELECT ?, id FROM ${table} WHERE slug = ?`,
        )
        .bind(options.momentId, options.slug)
    },

    unlinkAllStatement(momentId: string): D1PreparedStatement {
      return db.prepare(`DELETE FROM ${linkTable} WHERE moment_id = ?`).bind(momentId)
    },

    unlinkBySlugStatement(options: { momentId: string; slug: string }): D1PreparedStatement {
      return db
        .prepare(
          `DELETE FROM ${linkTable}
           WHERE moment_id = ? AND ${linkColumn} = (SELECT id FROM ${table} WHERE slug = ?)`,
        )
        .bind(options.momentId, options.slug)
    },

    /** Writes every column but id and created_at from `item`. */
    updateStatement(item: Item): D1PreparedStatement {
      const row = toRow(item)
      const changed = columns.filter((column) => !FIXED_COLUMNS.has(column))
      return db
        .prepare(
          `UPDATE ${table} SET ${changed.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
        )
        .bind(...changed.map((column) => row[column]), row.id)
    },

    /** Moves every moment from one row to another, then deletes the old row. */
    mergeStatements(fromId: string, intoId: string): D1PreparedStatement[] {
      return [
        db
          .prepare(
            `INSERT OR IGNORE INTO ${linkTable} (moment_id, ${linkColumn})
             SELECT moment_id, ? FROM ${linkTable} WHERE ${linkColumn} = ?`,
          )
          .bind(intoId, fromId),
        db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(fromId),
      ]
    },
  }
}
