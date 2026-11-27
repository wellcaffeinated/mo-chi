// One moment as markdown: the full export form (plan section 9) and the two-line list form
// (plan section 7). Pure functions; the export reuses renderMomentFull.
import type { MomentView } from '../model.ts'
import { type MoodFace, moodFace } from '../services/mood-face.ts'
import { yamlFlowList, yamlString } from './yaml.ts'

/** A photo as written in the front matter; import rebuilds the attachment row from it. */
export interface MomentPhoto {
  /** Path as written in the export, e.g. '../photos/a_x81kq2mz.jpg'. */
  file: string
  caption: string
  /** The original file name, kept so the attachment row comes back unchanged. */
  filename: string
  contentType: string
  /** Order within the moment. */
  position: number
  createdAt: string
}

export interface RenderFullOptions {
  /** Defaults to none: only the export has the photo files at hand. */
  photos?: MomentPhoto[]
}

export function renderMomentFull(moment: MomentView, options: RenderFullOptions = {}): string {
  const front = [
    `id: ${moment.id}`,
    `title: ${yamlString(moment.title)}`,
    `date: ${moment.occurredOn}`,
    `highlight: ${moment.highlight}`,
    `place: ${moment.place ? yamlString(moment.place.name) : 'null'}`,
    `people: ${yamlFlowList(names(moment.people))}`,
    `moods: ${yamlFlowList(names(moment.moods))}`,
    `tags: ${yamlFlowList(names(moment.tags))}`,
    ...photoLines(options.photos ?? []),
    `author: ${yamlString(moment.author)}`,
    `source: ${moment.source}`,
    `created: ${moment.createdAt}`,
    `updated: ${moment.updatedAt}`,
  ]
  return `---\n${front.join('\n')}\n---\n${moment.note}\n`
}

function photoLines(photos: MomentPhoto[]): string[] {
  if (photos.length === 0) return ['photos: []']
  return [
    'photos:',
    ...photos.flatMap((photo) => [
      `  - file: ${yamlString(photo.file)}`,
      `    caption: ${yamlString(photo.caption)}`,
      `    filename: ${yamlString(photo.filename)}`,
      `    content_type: ${yamlString(photo.contentType)}`,
      `    position: ${photo.position}`,
      `    created: ${photo.createdAt}`,
    ]),
  ]
}

const FACE_EMOJI = {
  1: '😣',
  2: '🙁',
  3: '😐',
  4: '🙂',
  5: '😄',
} as const satisfies Record<MoodFace, string>

/**
 * ```
 * - 2019-03-14 · **Met Maya at the climbing gym** (m_7f3k2a9q) · 🙂4 · ★
 *   Joe Rockheads · Maya, Jasper · excited, nervous · #climbing · 2 photos
 * ```
 * The second line is left out when the moment has nothing to show on it.
 */
export function renderMomentLine(moment: MomentView): string {
  const face = moodFace(moment.moods)
  const first = [
    moment.occurredOn,
    `**${moment.title}** (${moment.id})`,
    ...(face === null ? [] : [`${FACE_EMOJI[face]}${face}`]),
    ...(moment.highlight ? ['★'] : []),
  ]
  const second = [
    ...(moment.place ? [moment.place.name] : []),
    ...(moment.people.length ? [names(moment.people).join(', ')] : []),
    ...(moment.moods.length ? [names(moment.moods).join(', ')] : []),
    ...(moment.tags.length ? [moment.tags.map((tag) => `#${tag.name}`).join(' ')] : []),
    ...(moment.photos.length > 0 ? [photoCountText(moment.photos.length)] : []),
  ]
  const lines = [`- ${first.join(' · ')}`, ...(second.length ? [`  ${second.join(' · ')}`] : [])]
  return lines.join('\n')
}

function photoCountText(count: number): string {
  return count === 1 ? '1 photo' : `${count} photos`
}

function names(items: { name: string }[]): string[] {
  return items.map((item) => item.name)
}
