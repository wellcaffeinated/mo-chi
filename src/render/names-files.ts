// people.yaml, places.yaml, moods.yaml and tags.yaml in the export: every row with everything
// needed to recreate it (plan section 9).
import { z } from 'zod'
import type { Mood, Person, Place, Tag } from '../model.ts'
import { yamlString } from './yaml.ts'
import { readYaml } from './yaml-read.ts'

type Field<T> = [key: string, value: (item: T) => string]

const nullableText = (value: string | null) => (value === null ? 'null' : yamlString(value))
const nullableNumber = (value: number | null) => (value === null ? 'null' : String(value))

const PERSON_FIELDS: Field<Person>[] = [
  ['id', (person) => person.id],
  ['name', (person) => yamlString(person.name)],
  ['slug', (person) => yamlString(person.slug)],
  ['description', (person) => yamlString(person.description)],
  ['emoji', (person) => nullableText(person.emoji)],
  ['created', (person) => person.createdAt],
]

const PLACE_FIELDS: Field<Place>[] = [
  ['id', (place) => place.id],
  ['name', (place) => yamlString(place.name)],
  ['slug', (place) => yamlString(place.slug)],
  ['description', (place) => yamlString(place.description)],
  ['emoji', (place) => nullableText(place.emoji)],
  ['lat', (place) => nullableNumber(place.lat)],
  ['lng', (place) => nullableNumber(place.lng)],
  ['created', (place) => place.createdAt],
]

const MOOD_FIELDS: Field<Mood>[] = [
  ['id', (mood) => mood.id],
  ['name', (mood) => yamlString(mood.name)],
  ['slug', (mood) => yamlString(mood.slug)],
  ['emoji', (mood) => nullableText(mood.emoji)],
  ['valence', (mood) => nullableNumber(mood.valence)],
  ['created', (mood) => mood.createdAt],
]

const TAG_FIELDS: Field<Tag>[] = [
  ['name', (tag) => yamlString(tag.name)],
  ['emoji', (tag) => nullableText(tag.emoji)],
]

function renderList<T>(key: string, items: T[], fields: Field<T>[]): string {
  if (items.length === 0) return `${key}: []\n`
  const entries = items.map((item) =>
    fields
      .map(([field, value], index) => `${index === 0 ? '  - ' : '    '}${field}: ${value(item)}`)
      .join('\n'),
  )
  return `${key}:\n${entries.join('\n')}\n`
}

export const renderPeopleFile = (people: Person[]) => renderList('people', people, PERSON_FIELDS)
export const renderPlacesFile = (places: Place[]) => renderList('places', places, PLACE_FIELDS)
export const renderMoodsFile = (moods: Mood[]) => renderList('moods', moods, MOOD_FIELDS)
export const renderTagsFile = (tags: Tag[]) => renderList('tags', tags, TAG_FIELDS)

const text = z.string().min(1)
const named = { id: text, name: text, slug: text, emoji: z.string().nullable(), created: text }

const peopleFileSchema = z.object({
  people: z.array(z.object({ ...named, description: z.string() })),
})
const placesFileSchema = z.object({
  places: z.array(
    z.object({
      ...named,
      description: z.string(),
      lat: z.number().min(-90).max(90).nullable(),
      lng: z.number().min(-180).max(180).nullable(),
    }),
  ),
})
const moodsFileSchema = z.object({
  moods: z.array(
    z.object({
      ...named,
      valence: z.literal([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]).nullable(),
    }),
  ),
})
const tagsFileSchema = z.object({
  tags: z.array(z.object({ name: text, emoji: z.string().nullable() })),
})

export function parsePeopleFile(source: string): Person[] {
  return readYaml(source, peopleFileSchema).people.map(({ created, ...person }) => ({
    ...person,
    createdAt: created,
  }))
}

export function parsePlacesFile(source: string): Place[] {
  return readYaml(source, placesFileSchema).places.map(({ created, ...place }) => ({
    ...place,
    createdAt: created,
  }))
}

export function parseMoodsFile(source: string): Mood[] {
  return readYaml(source, moodsFileSchema).moods.map(({ created, ...mood }) => ({
    ...mood,
    createdAt: created,
  }))
}

export function parseTagsFile(source: string): Tag[] {
  return readYaml(source, tagsFileSchema).tags
}
