import type { SortOrder, YearCount } from '../contracts.ts'
import type { Moment, MomentSource, PartialDate } from '../model.ts'
import { bulkInsertStatements } from './bulk.ts'
import { likePattern, type MomentRow, momentFromRow } from './rows.ts'

export interface MomentFilter {
  text?: string
  /** Every one of these people must be on the moment. */
  personIds?: string[]
  placeId?: string
  /** Every one of these moods must be on the moment. */
  moodIds?: string[]
  /** Every one of these tags must be on the moment. */
  tags?: string[]
  from?: PartialDate
  /** Inclusive at its own precision: '2019' includes '2019-12-31'. */
  to?: PartialDate
  highlight?: boolean
}

export interface PageRequest {
  limit: number
  offset: number
}

export interface NewMomentRow {
  id: string
  title: string
  occurredOn: PartialDate
  note: string
  highlight: boolean
  placeId: string | null
  author: string
  source: MomentSource
  createdAt: string
}

export type MomentChanges = Partial<
  Pick<Moment, 'title' | 'occurredOn' | 'note' | 'highlight' | 'placeId'>
>

const CHANGE_COLUMNS = {
  title: 'title',
  occurredOn: 'occurred_on',
  note: 'note',
  highlight: 'highlight',
  placeId: 'place_id',
} satisfies Record<keyof MomentChanges, string>

const MOMENT_COLUMNS = [
  'id',
  'title',
  'occurred_on',
  'note',
  'highlight',
  'place_id',
  'author',
  'source',
  'created_at',
  'updated_at',
] as const

const ORDER_SQL: Record<SortOrder, string> = {
  newest: 'occurred_on DESC, created_at DESC',
  oldest: 'occurred_on ASC, created_at ASC',
}

export function createMomentStore(db: D1Database) {
  return {
    insertStatement(row: NewMomentRow): D1PreparedStatement {
      return db
        .prepare(
          `INSERT INTO moments (id, title, occurred_on, note, highlight, place_id, author,
             source, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          row.title,
          row.occurredOn,
          row.note,
          row.highlight ? 1 : 0,
          row.placeId,
          row.author,
          row.source,
          row.createdAt,
          row.createdAt,
        )
    },

    /** Inserts moments exactly as exported, keeping ids, authors and times. */
    insertImportedStatements(moments: Moment[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table: 'moments',
        columns: MOMENT_COLUMNS,
        rows: moments.map((moment) => ({
          id: moment.id,
          title: moment.title,
          occurred_on: moment.occurredOn,
          note: moment.note,
          highlight: moment.highlight ? 1 : 0,
          place_id: moment.placeId,
          author: moment.author,
          source: moment.source,
          created_at: moment.createdAt,
          updated_at: moment.updatedAt,
        })),
      })
    },

    /** Every moment, oldest first. */
    async listAll(): Promise<Moment[]> {
      const { results } = await db
        .prepare('SELECT * FROM moments ORDER BY occurred_on, created_at, id')
        .all<MomentRow>()
      return results.map(momentFromRow)
    },

    async count(): Promise<number> {
      const row = await db
        .prepare('SELECT COUNT(*) AS total FROM moments')
        .first<{ total: number }>()
      return row?.total ?? 0
    },

    updateStatement(id: string, changes: MomentChanges, updatedAt: string): D1PreparedStatement {
      const entries = Object.entries(changes).filter(([, value]) => value !== undefined)
      const assignments = entries.map(([key]) => `${columnFor(key)} = ?`)
      const values = entries.map(([, value]) =>
        typeof value === 'boolean' ? Number(value) : value,
      )
      return db
        .prepare(`UPDATE moments SET ${[...assignments, 'updated_at = ?'].join(', ')} WHERE id = ?`)
        .bind(...values, updatedAt, id)
    },

    /** Sets the place by slug, so it can run in the same batch that creates the place. */
    setPlaceBySlugStatement(options: { momentId: string; slug: string | null }) {
      return db
        .prepare(
          'UPDATE moments SET place_id = (SELECT id FROM places WHERE slug = ?) WHERE id = ?',
        )
        .bind(options.slug, options.momentId)
    },

    async get(id: string): Promise<Moment | null> {
      const row = await db.prepare('SELECT * FROM moments WHERE id = ?').bind(id).first<MomentRow>()
      return row ? momentFromRow(row) : null
    },

    async list(options: {
      filter: MomentFilter
      page: PageRequest
      order?: SortOrder
    }): Promise<{ moments: Moment[]; total: number }> {
      const { where, values } = whereClause(options.filter)
      const order = ORDER_SQL[options.order ?? 'newest']
      const [rows, count] = await Promise.all([
        db
          .prepare(`SELECT * FROM moments ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
          .bind(...values, options.page.limit, options.page.offset)
          .all<MomentRow>(),
        db
          .prepare(`SELECT COUNT(*) AS total FROM moments ${where}`)
          .bind(...values)
          .first<{ total: number }>(),
      ])
      return { moments: rows.results.map(momentFromRow), total: count?.total ?? 0 }
    },

    /** How many moments match per year, newest year first. */
    async countsByYear(filter: MomentFilter): Promise<YearCount[]> {
      const { where, values } = whereClause(filter)
      const { results } = await db
        .prepare(
          `SELECT substr(occurred_on, 1, 4) AS year, COUNT(*) AS count FROM moments ${where}
           GROUP BY year ORDER BY year DESC`,
        )
        .bind(...values)
        .all<YearCount>()
      return results
    },

    async remove(id: string): Promise<boolean> {
      const result = await db.prepare('DELETE FROM moments WHERE id = ?').bind(id).run()
      return result.meta.changes > 0
    },
  }
}

export type MomentStore = ReturnType<typeof createMomentStore>

function columnFor(key: string): string {
  const column = CHANGE_COLUMNS[key as keyof MomentChanges]
  if (!column) throw new Error(`Unknown moment field: "${key}"`)
  return column
}

function whereClause(filter: MomentFilter): { where: string; values: unknown[] } {
  const conditions: string[] = []
  const values: unknown[] = []
  if (filter.text) {
    conditions.push("(title LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\')")
    values.push(likePattern(filter.text), likePattern(filter.text))
  }
  for (const { table, column, value } of linkConditions(filter)) {
    conditions.push(
      `EXISTS (SELECT 1 FROM ${table} l WHERE l.moment_id = moments.id AND l.${column} = ?)`,
    )
    values.push(value)
  }
  if (filter.placeId) {
    conditions.push('place_id = ?')
    values.push(filter.placeId)
  }
  if (filter.from) {
    conditions.push('occurred_on >= ?')
    values.push(filter.from)
  }
  if (filter.to) {
    conditions.push('substr(occurred_on, 1, ?) <= ?')
    values.push(filter.to.length, filter.to)
  }
  if (filter.highlight !== undefined) {
    conditions.push('highlight = ?')
    values.push(filter.highlight ? 1 : 0)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  return { where, values }
}

function linkConditions(filter: MomentFilter) {
  return [
    ...(filter.personIds ?? []).map((value) => ({
      table: 'moment_people',
      column: 'person_id',
      value,
    })),
    ...(filter.moodIds ?? []).map((value) => ({ table: 'moment_moods', column: 'mood_id', value })),
    ...(filter.tags ?? []).map((value) => ({ table: 'moment_tags', column: 'tag', value })),
  ]
}
