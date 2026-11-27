// Phase 1 needs photo counts and the web upload path; Phase 2 adds the pending-token queries.
const IDS_IN = 'IN (SELECT value FROM json_each(?))'

/** A photo that has been stored in R2. The file itself lives at `r2Key`. */
export interface Attachment {
  id: string
  momentId: string
  kind: 'image'
  contentType: string
  sizeBytes: number
  filename: string
  caption: string
  position: number
  r2Key: string
  createdAt: string
}

export interface NewReadyAttachment {
  id: string
  momentId: string
  contentType: string
  sizeBytes: number
  filename: string
  caption: string
  r2Key: string
  createdAt: string
}

interface AttachmentRow {
  id: string
  moment_id: string
  kind: 'image'
  content_type: string
  size_bytes: number
  filename: string
  caption: string
  position: number
  r2_key: string
  created_at: string
}

function attachmentFromRow(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    momentId: row.moment_id,
    kind: row.kind,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    filename: row.filename,
    caption: row.caption,
    position: row.position,
    r2Key: row.r2_key,
    createdAt: row.created_at,
  }
}

export function createAttachmentStore(db: D1Database) {
  return {
    async readyCounts(momentIds: string[]): Promise<Map<string, number>> {
      const { results } = await db
        .prepare(
          `SELECT moment_id, COUNT(*) AS count FROM attachments
           WHERE status = 'ready' AND moment_id ${IDS_IN} GROUP BY moment_id`,
        )
        .bind(JSON.stringify(momentIds))
        .all<{ moment_id: string; count: number }>()
      return new Map(results.map((row) => [row.moment_id, row.count]))
    },

    /** Inserts a ready attachment after the moment's last one, in a single statement. */
    async insertReady(row: NewReadyAttachment): Promise<void> {
      await db
        .prepare(
          `INSERT INTO attachments
             (id, moment_id, kind, content_type, size_bytes, filename, caption,
              position, r2_key, status, created_at)
           VALUES (?, ?, 'image', ?, ?, ?, ?,
             (SELECT COALESCE(MAX(position) + 1, 0) FROM attachments WHERE moment_id = ?),
             ?, 'ready', ?)`,
        )
        .bind(
          row.id,
          row.momentId,
          row.contentType,
          row.sizeBytes,
          row.filename,
          row.caption,
          row.momentId,
          row.r2Key,
          row.createdAt,
        )
        .run()
    },

    async listReady(momentId: string): Promise<Attachment[]> {
      const { results } = await db
        .prepare(
          `SELECT * FROM attachments WHERE moment_id = ? AND status = 'ready'
           ORDER BY position, created_at`,
        )
        .bind(momentId)
        .all<AttachmentRow>()
      return results.map(attachmentFromRow)
    },

    async getReady(id: string): Promise<Attachment | null> {
      const row = await db
        .prepare(`SELECT * FROM attachments WHERE id = ? AND status = 'ready'`)
        .bind(id)
        .first<AttachmentRow>()
      return row ? attachmentFromRow(row) : null
    },
  }
}

export type AttachmentStore = ReturnType<typeof createAttachmentStore>
