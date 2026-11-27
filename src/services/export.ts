// Export: the whole database as one zip of markdown, tags.yaml and photos (plan section 9).
import type { RuntimeDeps } from '../deps.ts'
import { NotFoundError } from '../errors.ts'
import type { MomentView, Tag } from '../model.ts'
import {
  type MomentPhoto,
  renderExportReadme,
  renderMomentFull,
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
  tags: Tag[]
  moments: MomentView[]
  attachments: Attachment[]
}

async function loadAll(store: Store): Promise<ExportData> {
  const [tags, moments, links, attachments] = await Promise.all([
    store.tags.listAll(),
    store.moments.listAll(),
    store.tags.listLinks(),
    store.attachments.listAllReady(),
  ])
  const tagsById = new Map(tags.map((tag) => [tag.id, tag] as const))
  const linkedTags = new Map<string, Tag[]>()
  for (const link of links) {
    const tag = tagsById.get(link.tagId)
    if (tag) linkedTags.set(link.momentId, [...(linkedTags.get(link.momentId) ?? []), tag])
  }
  const views = moments.map((moment): MomentView => {
    const momentTags = [...(linkedTags.get(moment.id) ?? [])].sort(byName)
    return {
      ...moment,
      people: momentTags.filter((tag) => tag.kind === 'person'),
      places: momentTags.filter((tag) => tag.kind === 'place'),
      themes: momentTags.filter((tag) => tag.kind === 'theme'),
      photos: [],
    }
  })
  return { tags, moments: views, attachments }
}

function byName(a: Tag, b: Tag): number {
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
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
      tags: data.tags.length,
      photos: data.attachments.length,
    },
  })
  yield text('README.md', readme)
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
