// Ready photos (shown in the app) and pending ones (a token has been issued, the file has not
// arrived yet). Only the SHA-256 hash of an upload token is ever stored.
import type { PhotoSummary } from '../model.ts'

import { bulkInsertStatements } from './bulk.ts'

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

export interface NewPendingAttachment extends NewReadyAttachment {
  tokenHash: string
  expiresAt: string
}

/** Where a stale pending row's file would be, if the upload got that far. */
export interface StalePending {
  id: string
  r2Key: string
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
    /** Each moment's ready photos, in display order. */
    async readyForMoments(momentIds: string[]): Promise<Map<string, PhotoSummary[]>> {
      const { results } = await db
        .prepare(
          `SELECT moment_id, id, caption, content_type FROM attachments
           WHERE status = 'ready' AND moment_id ${IDS_IN}
           ORDER BY moment_id, position, created_at`,
        )
        .bind(JSON.stringify(momentIds))
        .all<{ moment_id: string; id: string; caption: string; content_type: string }>()
      const byMoment = new Map<string, PhotoSummary[]>()
      for (const row of results) {
        const photo = { id: row.id, caption: row.caption, contentType: row.content_type }
        byMoment.set(row.moment_id, [...(byMoment.get(row.moment_id) ?? []), photo])
      }
      return byMoment
    },

    /** Inserts a ready attachment after the moment's last one, in a single statement. */
    async insertReady(row: NewReadyAttachment): Promise<void> {
      await insertRow(db, { ...row, status: 'ready', tokenHash: null, expiresAt: null })
    },

    /** Inserts a pending attachment that the holder of the token's hash may complete. */
    async insertPending(row: NewPendingAttachment): Promise<void> {
      await insertRow(db, { ...row, status: 'pending' })
    },

    /** The pending attachment this token hash belongs to, if its expiry is after `now`. */
    async findPendingByTokenHash(tokenHash: string, now: string): Promise<Attachment | null> {
      const row = await db
        .prepare(
          `SELECT * FROM attachments
           WHERE status = 'pending' AND upload_token_hash = ? AND upload_expires_at > ?`,
        )
        .bind(tokenHash, now)
        .first<AttachmentRow>()
      return row ? attachmentFromRow(row) : null
    },

    /** Makes a pending attachment ready and burns its token. False if it was no longer pending. */
    async markReady(id: string): Promise<boolean> {
      const result = await db
        .prepare(
          `UPDATE attachments
           SET status = 'ready', upload_token_hash = NULL, upload_expires_at = NULL
           WHERE id = ? AND status = 'pending'`,
        )
        .bind(id)
        .run()
      return result.meta.changes > 0
    },

    async listPendingCreatedBefore(cutoff: string): Promise<StalePending[]> {
      const { results } = await db
        .prepare(`SELECT id, r2_key FROM attachments WHERE status = 'pending' AND created_at < ?`)
        .bind(cutoff)
        .all<{ id: string; r2_key: string }>()
      return results.map((row) => ({ id: row.id, r2Key: row.r2_key }))
    },

    async deletePending(id: string): Promise<void> {
      await db.prepare(`DELETE FROM attachments WHERE id = ? AND status = 'pending'`).bind(id).run()
    },

    /** Inserts a ready attachment exactly as exported, keeping its id, position and time. */
    insertImportedStatements(attachments: Attachment[]): D1PreparedStatement[] {
      return bulkInsertStatements(db, {
        table: 'attachments',
        columns: [
          'id',
          'moment_id',
          'kind',
          'content_type',
          'size_bytes',
          'filename',
          'caption',
          'position',
          'r2_key',
          'status',
          'created_at',
        ],
        rows: attachments.map((attachment) => ({
          id: attachment.id,
          moment_id: attachment.momentId,
          kind: attachment.kind,
          content_type: attachment.contentType,
          size_bytes: attachment.sizeBytes,
          filename: attachment.filename,
          caption: attachment.caption,
          position: attachment.position,
          r2_key: attachment.r2Key,
          status: 'ready',
          created_at: attachment.createdAt,
        })),
      })
    },

    /** Every ready attachment, grouped by moment in display order. */
    async listAllReady(): Promise<Attachment[]> {
      const { results } = await db
        .prepare(
          `SELECT * FROM attachments WHERE status = 'ready'
           ORDER BY moment_id, position, created_at, id`,
        )
        .all<AttachmentRow>()
      return results.map(attachmentFromRow)
    },

    /** Every file a moment's photos keep in R2, pending uploads too. */
    async r2KeysForMoment(momentId: string): Promise<string[]> {
      const { results } = await db
        .prepare('SELECT r2_key FROM attachments WHERE moment_id = ?')
        .bind(momentId)
        .all<{ r2_key: string }>()
      return results.map((row) => row.r2_key)
    },

    /** Deletes a ready photo's row. False if there was no ready photo with this id. */
    async deleteReady(id: string): Promise<boolean> {
      const result = await db
        .prepare(`DELETE FROM attachments WHERE id = ? AND status = 'ready'`)
        .bind(id)
        .run()
      return result.meta.changes > 0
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

interface InsertRow extends NewReadyAttachment {
  status: 'pending' | 'ready'
  tokenHash: string | null
  expiresAt: string | null
}

/** One statement, so the position (after the moment's last attachment) cannot race. */
async function insertRow(db: D1Database, row: InsertRow): Promise<void> {
  await db
    .prepare(
      `INSERT INTO attachments
         (id, moment_id, kind, content_type, size_bytes, filename, caption,
          position, r2_key, status, upload_token_hash, upload_expires_at, created_at)
       VALUES (?, ?, 'image', ?, ?, ?, ?,
         (SELECT COALESCE(MAX(position) + 1, 0) FROM attachments WHERE moment_id = ?),
         ?, ?, ?, ?, ?)`,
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
      row.status,
      row.tokenHash,
      row.expiresAt,
      row.createdAt,
    )
    .run()
}

export type AttachmentStore = ReturnType<typeof createAttachmentStore>
