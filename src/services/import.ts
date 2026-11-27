// Import: an export zip back into an empty database and bucket, row for row (plan Phase 5).
import { InputError } from '../errors.ts'
import type { Store } from '../store/index.ts'
import { type ArchiveContents, readArchive } from './archive-reader.ts'
import type { AttachmentLimits } from './attachments.ts'
import { readZip } from './zip.ts'

export interface ImportSummary {
  moments: number
  tags: number
  photos: number
}

export function createImportService(deps: {
  store: Store
  photos: R2Bucket
  limits: AttachmentLimits
}) {
  const { store, photos, limits } = deps

  async function importArchive(bytes: Uint8Array): Promise<ImportSummary> {
    await assertDatabaseIsEmpty(store)
    const files = readZip(bytes, { maxFileBytes: limits.maxUploadBytes })
    const contents = readArchive(files)
    await writeAll(contents)
    return {
      moments: contents.moments.length,
      tags: contents.tags.length,
      photos: contents.moments.reduce((total, entry) => total + entry.photos.length, 0),
    }
  }

  /** Photos first, then every row in one batch; a failed batch removes the photos again. */
  async function writeAll(contents: ArchiveContents) {
    const uploaded: string[] = []
    try {
      for (const { attachment, bytes } of contents.moments.flatMap((entry) => entry.photos)) {
        await photos.put(attachment.r2Key, bytes, {
          httpMetadata: { contentType: attachment.contentType },
        })
        uploaded.push(attachment.r2Key)
      }
      await store.batch(rowStatements(store, contents))
    } catch (error) {
      await photos.delete(uploaded)
      throw error
    }
  }

  return { importArchive }
}

export type ImportService = ReturnType<typeof createImportService>

async function assertDatabaseIsEmpty(store: Store) {
  const [momentCount, tagCount] = await Promise.all([store.moments.count(), store.tags.count()])
  if (momentCount === 0 && tagCount === 0) return
  throw new InputError(
    `Import only works on an empty mo-chi, and this one already has ${momentCount} moments and ${tagCount} tags. Nothing was imported.`,
  )
}

function rowStatements(store: Store, contents: ArchiveContents): D1PreparedStatement[] {
  const links = contents.moments.flatMap((entry) =>
    entry.tagIds.map((tagId) => ({ momentId: entry.moment.id, tagId })),
  )
  const attachments = contents.moments.flatMap((entry) =>
    entry.photos.map((photo) => photo.attachment),
  )
  return [
    ...store.tags.insertImportedStatements(contents.tags),
    ...store.moments.insertImportedStatements(contents.moments.map((entry) => entry.moment)),
    ...store.tags.insertImportedLinkStatements(links),
    ...store.attachments.insertImportedStatements(attachments),
  ]
}
