// One moment as markdown: the full export form (plan section 9) and the two-line list form
// (plan section 7). Pure functions; Phase 5 export reuses renderMomentFull.
import type { MomentView, Mood, Tag } from '../model.ts'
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
  /** Defaults to none: photo files are not stored until the upload phase. */
  photos?: MomentPhoto[]
}

export function renderMomentFull(moment: MomentView, options: RenderFullOptions = {}): string {
  const front = [
    `id: ${moment.id}`,
    `title: ${yamlString(moment.title)}`,
    `date: ${moment.occurredOn}`,
    ...(moment.endsOn === null ? [] : [`ends_on: ${moment.endsOn}`]),
    ...(moment.mood === null ? [] : [`mood: ${moment.mood}`]),
    `highlight: ${moment.highlight}`,
    `people: ${yamlFlowList(names(moment.people))}`,
    `places: ${yamlFlowList(names(moment.places))}`,
    `themes: ${yamlFlowList(names(moment.themes))}`,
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

const MOOD_FACES = {
  1: '😣',
  2: '🙁',
  3: '😐',
  4: '🙂',
  5: '😄',
} as const satisfies Record<Mood, string>

/**
 * ```
 * - 2019-03-14 · **Met Maya at the climbing gym** (m_7f3k2a9q) · 🙂4 · ★
 *   Maya, Jasper · Joe Rockheads · #climbing · 2 photos
 * ```
 * The second line is left out when the moment has nothing to show on it.
 */
export function renderMomentLine(moment: MomentView): string {
  const when =
    moment.endsOn === null ? moment.occurredOn : `${moment.occurredOn} → ${moment.endsOn}`
  const first = [
    when,
    `**${moment.title}** (${moment.id})`,
    ...(moment.mood === null ? [] : [`${MOOD_FACES[moment.mood]}${moment.mood}`]),
    ...(moment.highlight ? ['★'] : []),
  ]
  const second = [
    ...(moment.people.length ? [names(moment.people).join(', ')] : []),
    ...(moment.places.length ? [names(moment.places).join(', ')] : []),
    ...(moment.themes.length
      ? [
          names(moment.themes)
            .map((name) => `#${name}`)
            .join(' '),
        ]
      : []),
    ...(moment.photos.length > 0 ? [photoCountText(moment.photos.length)] : []),
  ]
  const lines = [`- ${first.join(' · ')}`, ...(second.length ? [`  ${second.join(' · ')}`] : [])]
  return lines.join('\n')
}

function photoCountText(count: number): string {
  return count === 1 ? '1 photo' : `${count} photos`
}

function names(tags: Tag[]): string[] {
  return tags.map((tag) => tag.name)
}
