// People, places, moods and tags as markdown: the list_names listing, one name's details,
// and the lines naming what a write created.
import type { CreatedNames, MomentWriteResult, NamedItem } from '../contracts.ts'
import type { Mood, Person, Place, Tag, WithCount } from '../model.ts'
import { renderMomentFull } from './moment.ts'

export interface NameLists {
  people?: WithCount<Person>[]
  places?: WithCount<Place>[]
  moods?: WithCount<Mood>[]
  tags?: WithCount<Tag>[]
}

export function renderNameList(lists: NameLists): string {
  const groups = [
    group('People', lists.people, personLine),
    group('Places', lists.places, placeLine),
    group('Moods', lists.moods, moodLine),
    group('Tags', lists.tags, tagLine),
  ].filter((text) => text !== '')
  return groups.length ? groups.join('\n\n') : 'Nothing named yet.'
}

function group<T>(heading: string, items: T[] | undefined, line: (item: T) => string): string {
  if (!items?.length) return ''
  return [`## ${heading}`, ...items.map(line)].join('\n')
}

function personLine(person: WithCount<Person>): string {
  return `- ${label(person)} (${countText(person.momentCount)})${describe(person.description)}`
}

function placeLine(place: WithCount<Place>): string {
  const at = coordinates(place)
  const location = at ? ` · ${at}` : ''
  return `- ${label(place)} (${countText(place.momentCount)})${describe(place.description)}${location}`
}

function moodLine(mood: WithCount<Mood>): string {
  return `- ${label(mood)} (${valenceText(mood)}, ${countText(mood.momentCount)})`
}

function tagLine(tag: WithCount<Tag>): string {
  return `- ${tag.emoji ? `${tag.emoji} ` : ''}#${tag.name} (${countText(tag.momentCount)})`
}

/** The moment in full, then a line naming what this write created. */
export function renderWriteResult(result: MomentWriteResult): string {
  const moment = renderMomentFull(result.moment)
  const created = renderCreated(result.created)
  return created ? `${moment}\n${created}` : moment
}

const CREATED_FIELDS = [
  'people',
  'places',
  'moods',
  'tags',
] as const satisfies (keyof CreatedNames)[]

function renderCreated(created: CreatedNames): string {
  const parts = CREATED_FIELDS.filter((field) => created[field].length > 0).map(
    (field) => `${field} ${created[field].map(quote).join(', ')}`,
  )
  if (parts.length === 0) return ''
  return `Created new ${parts.join('; ')}. If one is a misspelling of an existing name, fix it with update_name (merge_into).`
}

/** One name after update_name; `mergedFrom` is the name a merge removed. */
export function renderNameUpdate(named: NamedItem, mergedFrom?: string): string {
  const { kind, item } = named
  const merged = mergedFrom
    ? `Merged ${kind} "${mergedFrom}" into "${item.name}"; its moments now carry "${item.name}".\n\n`
    : ''
  return `${merged}${renderNamed(named)}`
}

/** One name with its details, as a heading line and detail lines. */
export function renderNamed(named: NamedItem): string {
  return [`**${namedLabel(named)}** (${named.kind})`, ...details(named)].join('\n')
}

export function namedLabel(named: NamedItem): string {
  if (named.kind !== 'tag') return label(named.item)
  return `${named.item.emoji ? `${named.item.emoji} ` : ''}#${named.item.name}`
}

function details(named: NamedItem): string[] {
  if (named.kind === 'person') return descriptionLines(named.item.description)
  if (named.kind === 'mood') return [`valence: ${valenceText(named.item)}`]
  if (named.kind === 'tag') return []
  const at = coordinates(named.item)
  return [...descriptionLines(named.item.description), ...(at ? [`location: ${at}`] : [])]
}

function descriptionLines(description: string): string[] {
  return description ? [`description: ${description}`] : []
}

function label(item: { name: string; emoji: string | null }): string {
  return item.emoji ? `${item.emoji} ${item.name}` : item.name
}

function describe(description: string): string {
  return description ? ` — ${description}` : ''
}

function coordinates(place: Place): string {
  return place.lat === null || place.lng === null ? '' : `${place.lat}, ${place.lng}`
}

function valenceText(mood: Mood): string {
  if (mood.valence === null) return 'no valence'
  return mood.valence > 0 ? `+${mood.valence}` : String(mood.valence)
}

function countText(count: number): string {
  return count === 1 ? '1 moment' : `${count} moments`
}

function quote(name: string): string {
  return `"${name}"`
}
