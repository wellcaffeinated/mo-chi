// Reads an export's files into validated rows, touching no database. Everything that can be
// wrong with the archive is found here, before import writes anything.
import { InputError } from '../errors.ts'
import type { Moment, Tag, TagKind } from '../model.ts'
import {
  EXPORT_FORMAT_VERSION,
  parseMomentMarkdown,
  parseTagsFile,
  readFormatVersion,
} from '../render/index.ts'
import type { Attachment } from '../store/attachments.ts'

const TAGS_FILE = 'tags.yaml'
const README_FILE = 'README.md'
const MOMENTS_DIRECTORY = 'moments/'

export interface ImportedPhoto {
  attachment: Attachment
  bytes: Uint8Array
}

export interface ImportedMoment {
  moment: Moment
  tagIds: string[]
  photos: ImportedPhoto[]
}

export interface ArchiveContents {
  tags: Tag[]
  moments: ImportedMoment[]
}

export function readArchive(files: Map<string, Uint8Array>): ArchiveContents {
  const root = findRoot(files)
  const readme = readText(files, `${root}${README_FILE}`)
  const version = readFormatVersion(readme)
  if (version !== EXPORT_FORMAT_VERSION) {
    throw new InputError(
      `This export is format version ${version}; this app reads version ${EXPORT_FORMAT_VERSION}.`,
    )
  }
  const tags = inFile(`${root}${TAGS_FILE}`, () =>
    assertUniqueTags(parseTagsFile(readText(files, `${root}${TAGS_FILE}`))),
  )
  const tagIdsByName = new Map(tags.map((tag) => [tagKey(tag.kind, tag.name), tag.id] as const))
  const momentPaths = [...files.keys()]
    .filter((path) => path.startsWith(`${root}${MOMENTS_DIRECTORY}`) && path.endsWith('.md'))
    .sort()
  const moments = momentPaths.map((path) =>
    inFile(path, () => readMoment({ source: readText(files, path), tagIdsByName, files, root })),
  )
  assertUnique(
    moments.map((entry) => entry.moment.id),
    'moment id',
  )
  assertUnique(
    moments.flatMap((entry) => entry.photos.map((photo) => photo.attachment.id)),
    'photo id',
  )
  return { tags, moments }
}

/** The folder holding tags.yaml: the zip's top folder, or the zip itself if files sit loose. */
function findRoot(files: Map<string, Uint8Array>): string {
  const tagsPath = [...files.keys()].find((path) => /^([^/]+\/)?tags\.yaml$/.test(path))
  if (tagsPath === undefined) {
    throw new InputError('This zip is not a mo-chi export: it has no tags.yaml.')
  }
  return tagsPath.slice(0, tagsPath.length - TAGS_FILE.length)
}

function readText(files: Map<string, Uint8Array>, path: string): string {
  const bytes = files.get(path)
  if (!bytes) throw new InputError(`The zip is missing ${path}.`)
  try {
    // biome-ignore lint/style/useNamingConvention: ignoreBOM is the DOM option's own name
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    throw new InputError(`${path} is not valid UTF-8 text.`)
  }
}

function inFile<T>(path: string, read: () => T): T {
  try {
    return read()
  } catch (error) {
    if (error instanceof InputError) throw new InputError(`${path}: ${error.message}`)
    throw error
  }
}

function readMoment(options: {
  source: string
  tagIdsByName: Map<string, string>
  files: Map<string, Uint8Array>
  root: string
}): ImportedMoment {
  const parsed = parseMomentMarkdown(options.source)
  const tagIds = [
    ...resolveTags('person', parsed.people, options.tagIdsByName),
    ...resolveTags('place', parsed.places, options.tagIdsByName),
    ...resolveTags('theme', parsed.themes, options.tagIdsByName),
  ]
  const photos = parsed.photos.map((photo): ImportedPhoto => {
    const bytes = options.files.get(`${options.root}${photo.path}`)
    if (!bytes) throw new InputError(`it lists ${photo.path}, which is not in the zip.`)
    return {
      bytes,
      attachment: {
        id: photo.id,
        momentId: parsed.moment.id,
        kind: 'image',
        contentType: photo.contentType,
        sizeBytes: bytes.byteLength,
        filename: photo.filename,
        caption: photo.caption,
        position: photo.position,
        r2Key: `attachments/${photo.id}`,
        createdAt: photo.createdAt,
      },
    }
  })
  return { moment: parsed.moment, tagIds, photos }
}

function resolveTags(kind: TagKind, names: string[], tagIdsByName: Map<string, string>): string[] {
  return names.map((name) => {
    const id = tagIdsByName.get(tagKey(kind, name))
    if (!id) throw new InputError(`it names the ${kind} "${name}", which is not in tags.yaml.`)
    return id
  })
}

function tagKey(kind: TagKind, name: string): string {
  return `${kind}\u0000${name}`
}

function assertUniqueTags(tags: Tag[]): Tag[] {
  assertUnique(
    tags.map((tag) => tag.id),
    'tag id',
  )
  assertUnique(
    tags.map((tag) => `${tag.kind} "${tag.slug}"`),
    'tag',
  )
  assertUnique(
    tags.map((tag) => tagKey(tag.kind, tag.name)),
    'tag name',
  )
  return tags
}

function assertUnique(values: string[], label: string) {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value))
      throw new InputError(`The ${label} ${JSON.stringify(value)} appears twice.`)
    seen.add(value)
  }
}
