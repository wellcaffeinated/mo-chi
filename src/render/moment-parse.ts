// The reverse of renderMomentFull: one moment's markdown file back into its fields.
import { z } from 'zod'
import { InputError } from '../errors.ts'
import { MOMENT_SOURCES, type Moment } from '../model.ts'
import { assertPartialDate } from '../services/dates.ts'
import { readYaml } from './yaml-read.ts'

const FRONT_MATTER_OPENING = '---\n'
// The writer quotes every multi-line value, so the first bare '---' line ends the front
// matter even when the note below contains more of them.
const FRONT_MATTER_CLOSING = '\n---\n'
const PHOTO_DIRECTORY_PREFIX = '../photos/'

const YEAR_DIGITS = 4

// A year-only date is written bare ('date: 2019'), which YAML reads as a number: '0999'
// comes back as 999, so pad it again.
const yearOrText = z
  .union([z.string(), z.number().int()])
  .transform((value) =>
    typeof value === 'number' ? String(value).padStart(YEAR_DIGITS, '0') : value,
  )

const photoSchema = z.object({
  file: z.string().min(1),
  caption: z.string(),
  filename: z.string(),
  // biome-ignore lint/style/useNamingConvention: front matter keys are snake_case in the export format
  content_type: z.string().min(1),
  position: z.number().int().min(0),
  created: z.string().min(1),
})

const frontMatterSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  date: yearOrText,
  highlight: z.boolean(),
  place: z.string().nullable(),
  people: z.array(z.string()),
  moods: z.array(z.string()),
  tags: z.array(z.string()),
  photos: z.array(photoSchema),
  author: z.string(),
  source: z.enum(MOMENT_SOURCES),
  created: z.string().min(1),
  updated: z.string().min(1),
})

export interface ParsedPhoto {
  id: string
  /** Where the bytes sit in the export, relative to its root: 'photos/a_x81kq2mz.jpg'. */
  path: string
  caption: string
  filename: string
  contentType: string
  position: number
  createdAt: string
}

export interface ParsedMoment {
  /** placeId is left null: the importer resolves `place` by name. */
  moment: Moment
  /** Names as written in the file. */
  place: string | null
  people: string[]
  moods: string[]
  tags: string[]
  photos: ParsedPhoto[]
}

export function parseMomentMarkdown(source: string): ParsedMoment {
  const { frontMatter, body } = splitFrontMatter(source)
  const data = readYaml(frontMatter, frontMatterSchema)
  return {
    moment: {
      id: data.id,
      title: data.title,
      occurredOn: assertPartialDate(data.date, 'date'),
      note: body,
      highlight: data.highlight,
      placeId: null,
      author: data.author,
      source: data.source,
      createdAt: data.created,
      updatedAt: data.updated,
    },
    place: data.place,
    people: data.people,
    moods: data.moods,
    tags: data.tags,
    photos: data.photos.map(toParsedPhoto),
  }
}

function splitFrontMatter(source: string): { frontMatter: string; body: string } {
  if (!source.startsWith(FRONT_MATTER_OPENING)) {
    throw new InputError('The file does not start with a "---" front matter line.')
  }
  const end = source.indexOf(FRONT_MATTER_CLOSING, FRONT_MATTER_OPENING.length - 1)
  if (end === -1) throw new InputError('The front matter is never closed with a "---" line.')
  const body = source.slice(end + FRONT_MATTER_CLOSING.length)
  // renderMomentFull ends the note with one newline of its own.
  return {
    frontMatter: source.slice(FRONT_MATTER_OPENING.length, end),
    body: body.endsWith('\n') ? body.slice(0, -1) : body,
  }
}

function toParsedPhoto(photo: z.output<typeof photoSchema>): ParsedPhoto {
  if (!photo.file.startsWith(PHOTO_DIRECTORY_PREFIX)) {
    throw new InputError(`photo file "${photo.file}" should start with ${PHOTO_DIRECTORY_PREFIX}`)
  }
  const name = photo.file.slice(PHOTO_DIRECTORY_PREFIX.length)
  const id = name.split('.')[0] ?? ''
  if (!id || name.includes('/')) throw new InputError(`photo file "${photo.file}" is not valid`)
  return {
    id,
    path: `photos/${name}`,
    caption: photo.caption,
    filename: photo.filename,
    contentType: photo.content_type,
    position: photo.position,
    createdAt: photo.created,
  }
}
