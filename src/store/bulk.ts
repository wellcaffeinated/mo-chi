// Bulk inserts for import: a chunk of rows travels as one JSON parameter and json_each
// unpacks it, so a whole archive is a handful of statements instead of one per row. That
// keeps an import well under the Workers limit on queries per request.
const BULK_CHUNK_ROWS = 100

export type BulkRow = Record<string, string | number | null>

export function bulkInsertStatements(
  db: D1Database,
  options: { table: string; columns: readonly string[]; rows: BulkRow[] },
): D1PreparedStatement[] {
  const { table, columns, rows } = options
  const selected = columns.map((column) => `json_extract(value, '$.${column}')`).join(', ')
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) SELECT ${selected} FROM json_each(?)`
  return chunk(rows, BULK_CHUNK_ROWS).map((part) => db.prepare(sql).bind(JSON.stringify(part)))
}

function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  )
}
