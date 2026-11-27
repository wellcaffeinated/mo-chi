// Reads an export's files into validated rows, touching no database. Everything that can be
// wrong with the archive is found here, before import writes anything.
import { InputError } from '../errors.ts'
import type { Moment, Mood, Person, Place, Tag } from '../model.ts'
import {
  EXPORT_FORMAT_VERSION,
  parseMomentMarkdown,
  parseMoodsFile,
  parsePeopleFile,
  parsePlacesFile,
  parseTagsFile,
  readFormatVersion,
} from '../render/index.ts'
import type { Attachment } from '../store/attachments.ts'
import { slugify } from './slug.ts'
import { normalizeTag } from './tags.ts'

const TAGS_FILE = 'tags.yaml'
const README_FILE = 'README.md'
const MOMENTS_DIRECTORY = 'moments/'

export interface ImportedPhoto {
  attachment: Attachment
  bytes: Uint8Array
}

export interface ImportedMoment {
  /** With placeId resolved from the place name. */
  moment: Moment
  personIds: string[]
  moodIds: string[]
  tags: string[]
  photos: ImportedPhoto[]
}

export interface ArchiveContents {
  people: Person[]
  places: Place[]
  moods: Mood[]
  tags: Tag[]
  moments: ImportedMoment[]
}

interface NameIndex {
  people: Map<string, string>
  places: Map<string, string>
  moods: Map<string, string>
  tags: Set<string>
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
  const read = <T>(file: string, parse: (source: string) => T): T =>
    inFile(`${root}${file}`, () => parse(readText(files, `${root}${file}`)))
  const people = read('people.yaml', parsePeopleFile)
  const places = read('places.yaml', parsePlacesFile)
  const moods = read('moods.yaml', parseMoodsFile)
  const tags = read(TAGS_FILE, parseTagsFile)
  assertUniqueNames({ people, places, moods, tags })
  const index: NameIndex = {
    people: slugIndex(people),
    places: slugIndex(places),
    moods: slugIndex(moods),
    tags: new Set(tags.map((tag) => tag.name)),
  }
  const momentPaths = [...files.keys()]
    .filter((path) => path.startsWith(`${root}${MOMENTS_DIRECTORY}`) && path.endsWith('.md'))
    .sort()
  const moments = momentPaths.map((path) =>
    inFile(path, () => readMoment({ source: readText(files, path), index, files, root })),
  )
  assertUnique(
    moments.map((entry) => entry.moment.id),
    'moment id',
  )
  assertUnique(
    moments.flatMap((entry) => entry.photos.map((photo) => photo.attachment.id)),
    'photo id',
  )
  return { people, places, moods, tags, moments }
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
  index: NameIndex
  files: Map<string, Uint8Array>
  root: string
}): ImportedMoment {
  const { index } = options
  const parsed = parseMomentMarkdown(options.source)
  const placeId = parsed.place === null ? null : resolve('place', parsed.place, index.places)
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
  return {
    moment: { ...parsed.moment, placeId },
    personIds: parsed.people.map((name) => resolve('person', name, index.people)),
    moodIds: parsed.moods.map((name) => resolve('mood', name, index.moods)),
    tags: parsed.tags.map((name) => resolveTag(name, index.tags)),
    photos,
  }
}

const FILE_FOR_KIND = {
  person: 'people.yaml',
  place: 'places.yaml',
  mood: 'moods.yaml',
} as const

function resolve(kind: keyof typeof FILE_FOR_KIND, name: string, ids: Map<string, string>) {
  const id = ids.get(slugify(name))
  if (!id) {
    throw new InputError(`it names the ${kind} "${name}", which is not in ${FILE_FOR_KIND[kind]}.`)
  }
  return id
}

function resolveTag(name: string, tags: Set<string>): string {
  const tag = normalizeTag(name)
  if (!tags.has(tag)) throw new InputError(`it names the tag "${name}", which is not in tags.yaml.`)
  return tag
}

function slugIndex(rows: { id: string; slug: string }[]): Map<string, string> {
  return new Map(rows.map((row) => [row.slug, row.id] as const))
}

function assertUniqueNames(names: Omit<ArchiveContents, 'moments'>) {
  for (const [label, rows] of [
    ['person', names.people],
    ['place', names.places],
    ['mood', names.moods],
  ] as const) {
    assertUnique(
      rows.map((row) => row.id),
      `${label} id`,
    )
    assertUnique(
      rows.map((row) => row.slug),
      `${label} slug`,
    )
  }
  assertUnique(
    names.tags.map((tag) => tag.name),
    'tag',
  )
}

function assertUnique(values: string[], label: string) {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value))
      throw new InputError(`The ${label} ${JSON.stringify(value)} appears twice.`)
    seen.add(value)
  }
}
