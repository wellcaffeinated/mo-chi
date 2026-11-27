// tags.yaml in the export: every tag with everything needed to recreate its row.
import { z } from 'zod'
import { NAMED_KINDS, type Tag } from '../model.ts'
import { yamlString } from './yaml.ts'
import { readYaml } from './yaml-read.ts'

const tagSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(NAMED_KINDS),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string(),
  emoji: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  created: z.string().min(1),
})

const tagsFileSchema = z.object({ tags: z.array(tagSchema) })

export function renderTagsFile(tags: Tag[]): string {
  if (tags.length === 0) return 'tags: []\n'
  return `tags:\n${tags.map(renderTag).join('\n')}\n`
}

function renderTag(tag: Tag): string {
  return [
    `  - id: ${tag.id}`,
    `    kind: ${tag.kind}`,
    `    name: ${yamlString(tag.name)}`,
    `    slug: ${yamlString(tag.slug)}`,
    `    description: ${yamlString(tag.description)}`,
    `    emoji: ${tag.emoji === null ? 'null' : yamlString(tag.emoji)}`,
    `    lat: ${tag.lat ?? 'null'}`,
    `    lng: ${tag.lng ?? 'null'}`,
    `    created: ${tag.createdAt}`,
  ].join('\n')
}

export function parseTagsFile(source: string): Tag[] {
  const { tags } = readYaml(source, tagsFileSchema)
  return tags.map((tag) => ({
    id: tag.id,
    kind: tag.kind,
    name: tag.name,
    slug: tag.slug,
    description: tag.description,
    emoji: tag.emoji,
    lat: tag.lat,
    lng: tag.lng,
    createdAt: tag.created,
  }))
}
