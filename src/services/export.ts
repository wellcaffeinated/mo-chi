// Export: the whole database as one zip of markdown, one YAML file per kind of name, and
// photos (plan section 9).
import type { RuntimeDeps } from '../deps.ts'
import { NotFoundError } from '../errors.ts'
import type { MomentView, Mood, Person, Place, Tag } from '../model.ts'
import {
  type MomentPhoto,
  renderExportReadme,
  renderMomentFull,
  renderMoodsFile,
  renderPeopleFile,
  renderPlacesFile,
  renderTagsFile,
} from '../render/index.ts'
import type { Attachment } from '../store/attachments.ts'
import type { Store } from '../store/index.ts'
import { slugify } from './slug.ts'
import { createZipStream, type ZipEntry } from './zip.ts'

const MAX_FILE_SLUG_LENGTH = 60
const EDGE_DASHES = /^-+|-+$/g
const DATE_LENGTH = 'YYYY-MM-DD'.length

const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
const FALLBACK_PHOTO_EXTENSION = 'bin'

export interface ExportArchive {
  /** e.g. 'mo-chi-export-2026-11-28.zip'; the zip's single top folder has the same name. */
  filename: string
  body: ReadableStream<Uint8Array>
}

export function createExportService(deps: {
  store: Store
  photos: R2Bucket
  runtime: RuntimeDeps
}) {
  const { store, photos, runtime } = deps

  async function createArchive(): Promise<ExportArchive> {
    const exportedOn = runtime.clock.now().slice(0, DATE_LENGTH)
    const folder = `mo-chi-export-${exportedOn}`
    const data = await loadAll(store)
    return {
      filename: `${folder}.zip`,
      body: createZipStream(archiveEntries({ folder, exportedOn, data, photos })),
    }
  }

  return { createArchive }
}

export type ExportService = ReturnType<typeof createExportService>

interface ExportData {
  people: Person[]
  places: Place[]
  moods: Mood[]
  tags: Tag[]
  moments: MomentView[]
  attachments: Attachment[]
}

async function loadAll(store: Store): Promise<ExportData> {
  const [people, places, moods, tags, moments, personLinks, moodLinks, tagLinks, attachments] =
    await Promise.all([
      store.people.listAll(),
      store.places.listAll(),
      store.moods.listAll(),
      store.tags.listAll(),
      store.moments.listAll(),
      store.people.listLinks(),
      store.moods.listLinks(),
      store.tags.listLinks(),
      store.attachments.listAllReady(),
    ])
  const peopleOf = linkedBy(personLinks, byId(people))
  const moodsOf = linkedBy(moodLinks, byId(moods))
  const tagsOf = linkedBy(
    tagLinks.map((link) => ({ momentId: link.momentId, id: link.tag })),
    new Map(tags.map((tag) => [tag.name, tag] as const)),
  )
  const placesById = byId(places)
  const views = moments.map(
    (moment): MomentView => ({
      ...moment,
      place: moment.placeId ? (placesById.get(moment.placeId) ?? null) : null,
      people: peopleOf(moment.id),
      moods: moodsOf(moment.id),
      tags: tagsOf(moment.id),
      photos: [],
    }),
  )
  return { people, places, moods, tags, moments: views, attachments }
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item] as const))
}

/** A lookup from moment id to its linked rows, sorted by name. */
function linkedBy<T extends { name: string }>(
  links: { momentId: string; id: string }[],
  rows: Map<string, T>,
): (momentId: string) => T[] {
  const grouped = new Map<string, T[]>()
  for (const link of links) {
    const row = rows.get(link.id)
    if (row) grouped.set(link.momentId, [...(grouped.get(link.momentId) ?? []), row])
  }
  return (momentId) => [...(grouped.get(momentId) ?? [])].sort(byName)
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name)
}

async function* archiveEntries(options: {
  folder: string
  exportedOn: string
  data: ExportData
  photos: R2Bucket
}): AsyncGenerator<ZipEntry> {
  const { folder, exportedOn, data } = options
  const encoder = new TextEncoder()
  const text = (path: string, content: string): ZipEntry => ({
    path: `${folder}/${path}`,
    data: encoder.encode(content),
    compress: true,
  })
  const readme = renderExportReadme({
    exportedOn,
    counts: {
      moments: data.moments.length,
      people: data.people.length,
      places: data.places.length,
      moods: data.moods.length,
      tags: data.tags.length,
      photos: data.attachments.length,
    },
  })
  yield text('README.md', readme)
  yield text('people.yaml', renderPeopleFile(data.people))
  yield text('places.yaml', renderPlacesFile(data.places))
  yield text('moods.yaml', renderMoodsFile(data.moods))
  yield text('tags.yaml', renderTagsFile(data.tags))
  const photosByMoment = groupByMoment(data.attachments)
  const usedPaths = new Set<string>()
  for (const moment of data.moments) {
    const momentPhotos = (photosByMoment.get(moment.id) ?? []).map(toMomentPhoto)
    const path = uniqueMomentPath(moment, usedPaths)
    usedPaths.add(path)
    yield text(path, renderMomentFull(moment, { photos: momentPhotos }))
  }
  for (const attachment of data.attachments) {
    yield {
      path: `${folder}/${photoPath(attachment)}`,
      data: await readPhoto(options.photos, attachment),
      compress: false,
    }
  }
}

function groupByMoment(attachments: Attachment[]): Map<string, Attachment[]> {
  const grouped = new Map<string, Attachment[]>()
  for (const attachment of attachments) {
    grouped.set(attachment.momentId, [...(grouped.get(attachment.momentId) ?? []), attachment])
  }
  return grouped
}

function toMomentPhoto(attachment: Attachment): MomentPhoto {
  return {
    file: `../${photoPath(attachment)}`,
    caption: attachment.caption,
    filename: attachment.filename,
    contentType: attachment.contentType,
    position: attachment.position,
    createdAt: attachment.createdAt,
  }
}

function photoPath(attachment: Attachment): string {
  const extension = PHOTO_EXTENSIONS[attachment.contentType] ?? FALLBACK_PHOTO_EXTENSION
  return `photos/${attachment.id}.${extension}`
}

async function readPhoto(photos: R2Bucket, attachment: Attachment): Promise<Uint8Array> {
  const object = await photos.get(attachment.r2Key)
  if (!object) {
    throw new NotFoundError(`The file for photo ${attachment.id} is missing from storage.`)
  }
  return new Uint8Array(await object.arrayBuffer())
}

/** 'moments/2019-03-14-met-maya-at-the-climbing-gym.md', with the id added if that is taken. */
function uniqueMomentPath(moment: MomentView, usedPaths: Set<string>): string {
  const slug = fileSlug(moment.title)
  const base = `moments/${moment.occurredOn}-${slug}`
  const plain = `${base}.md`
  return usedPaths.has(plain) ? `${base}-${moment.id}.md` : plain
}

function fileSlug(title: string): string {
  const letters = Array.from(slugify(title)).slice(0, MAX_FILE_SLUG_LENGTH).join('')
  return letters.replace(EDGE_DASHES, '') || 'moment'
}
