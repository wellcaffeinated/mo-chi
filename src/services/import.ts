// Import: an export zip back into an empty database and bucket, row for row (plan Phase 5).
import { InputError } from '../errors.ts'
import type { Store } from '../store/index.ts'
import { type ArchiveContents, readArchive } from './archive-reader.ts'
import type { AttachmentLimits } from './attachments.ts'
import { readZip } from './zip.ts'

export interface ImportSummary {
  moments: number
  people: number
  places: number
  moods: number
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
      people: contents.people.length,
      places: contents.places.length,
      moods: contents.moods.length,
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

/** Moods may be there: a new database starts with the starter moods, which import replaces. */
async function assertDatabaseIsEmpty(store: Store) {
  const [moments, people, places, tags] = await Promise.all([
    store.moments.count(),
    store.people.count(),
    store.places.count(),
    store.tags.count(),
  ])
  if (moments + people + places + tags === 0) return
  throw new InputError(
    `Import only works on an empty mo-chi, and this one already has ${moments} moments, ${people} people, ${places} places and ${tags} tags. Nothing was imported.`,
  )
}

function rowStatements(store: Store, contents: ArchiveContents): D1PreparedStatement[] {
  const { moments } = contents
  const personLinks = moments.flatMap(({ moment, personIds }) =>
    personIds.map((id) => ({ momentId: moment.id, id })),
  )
  const moodLinks = moments.flatMap(({ moment, moodIds }) =>
    moodIds.map((id) => ({ momentId: moment.id, id })),
  )
  const tagLinks = moments.flatMap(({ moment, tags }) =>
    tags.map((tag) => ({ momentId: moment.id, tag })),
  )
  const attachments = moments.flatMap((entry) => entry.photos.map((photo) => photo.attachment))
  return [
    store.moods.deleteAllStatement(),
    ...store.people.insertImportedStatements(contents.people),
    ...store.places.insertImportedStatements(contents.places),
    ...store.moods.insertImportedStatements(contents.moods),
    ...store.tags.insertImportedStatements(contents.tags),
    ...store.moments.insertImportedStatements(moments.map((entry) => entry.moment)),
    ...store.people.insertImportedLinkStatements(personLinks),
    ...store.moods.insertImportedLinkStatements(moodLinks),
    ...store.tags.insertImportedLinkStatements(tagLinks),
    ...store.attachments.insertImportedStatements(attachments),
  ]
}
