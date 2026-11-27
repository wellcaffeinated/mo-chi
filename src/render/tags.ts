import { TAG_KINDS, type Tag, type TagKind, type TagWithCount } from '../model.ts'
import type { MomentWriteResult } from '../services/moments.ts'
import type { TagRef, TagUpdateResult } from '../services/tags.ts'
import { renderMomentFull } from './moment.ts'

const KIND_HEADINGS = {
  person: 'People',
  place: 'Places',
  theme: 'Themes',
} as const satisfies Record<TagKind, string>

export function renderTagList(tags: TagWithCount[]): string {
  if (tags.length === 0) return 'No tags yet.'
  return TAG_KINDS.map((kind) => renderTagGroup(kind, tags))
    .filter((group) => group !== '')
    .join('\n\n')
}

function renderTagGroup(kind: TagKind, tags: TagWithCount[]): string {
  const ofKind = tags.filter((tag) => tag.kind === kind)
  if (ofKind.length === 0) return ''
  return [`## ${KIND_HEADINGS[kind]}`, ...ofKind.map(renderTagListLine)].join('\n')
}

function renderTagListLine(tag: TagWithCount): string {
  const count = tag.momentCount === 1 ? '1 moment' : `${tag.momentCount} moments`
  const description = tag.description ? ` — ${tag.description}` : ''
  return `- ${tagLabel(tag)} (${count})${description}`
}

function tagLabel(tag: Tag): string {
  return tag.emoji ? `${tag.emoji} ${tag.name}` : tag.name
}

/** The moment in full, then a line naming any tags this write created. */
export function renderWriteResult(result: MomentWriteResult): string {
  const moment = renderMomentFull(result.moment)
  if (result.createdTags.length === 0) return moment
  return `${moment}\n${renderCreatedTags(result.createdTags)}`
}

function renderCreatedTags(created: TagRef[]): string {
  const list = created.map((ref) => `${ref.kind} "${ref.name}"`).join(', ')
  return `Created new tags: ${list}. If one is a misspelling of an existing tag, fix it with update_moment (remove_tags, add_tags) or update_tag (merge_into).`
}

export function renderTagUpdate(result: TagUpdateResult): string {
  const { tag, mergedFrom } = result
  const merged = mergedFrom
    ? `Merged ${tag.kind} "${mergedFrom}" into "${tag.name}"; its moments now carry "${tag.name}".\n\n`
    : ''
  return `${merged}${renderTag(tag)}`
}

function renderTag(tag: Tag): string {
  const place = tag.lat !== null && tag.lng !== null ? [`location: ${tag.lat}, ${tag.lng}`] : []
  return [
    `**${tagLabel(tag)}** (${tag.kind})`,
    ...(tag.description ? [`description: ${tag.description}`] : []),
    ...place,
  ].join('\n')
}
