// Phase 1 only needs photo counts; Phase 2 adds the upload queries here.
const IDS_IN = 'IN (SELECT value FROM json_each(?))'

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
  }
}

export type AttachmentStore = ReturnType<typeof createAttachmentStore>
