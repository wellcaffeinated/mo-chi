// biome-ignore-all lint/style/useNamingConvention: MCP argument names are snake_case (plan section 7)
// The tools from plan section 7 (all but upload_attachment). Each handler maps snake_case
// arguments to a service input, calls one service function and renders markdown.
import { z } from 'zod'
import type { Author } from '../contracts.ts'
import type { Logger } from '../log.ts'
import { NAMED_KINDS } from '../model.ts'
import { definedOnly } from '../objects.ts'
import {
  renderMomentPage,
  renderStory,
  renderTagList,
  renderTagUpdate,
  renderWriteResult,
} from '../render/index.ts'
import type { Services } from '../services/index.ts'
import { RULES } from './rules.ts'
import { defineTool, type Tool } from './tool.ts'
import { renderUploadTicket } from './upload-ticket.ts'

export interface ToolDeps {
  services: Services
  author: Author
  logger: Logger
  /** The origin people reach the app at; upload links are built from it. */
  publicUrl: string
}

const partialDate = z.string().describe('YYYY, YYYY-MM or YYYY-MM-DD. Only the precision you know.')
const names = (what: string) => z.array(z.string()).describe(what)
const tagKind = z.enum(NAMED_KINDS)
const tagRef = z.object({ kind: tagKind, name: z.string() })
const placeInput = z.union([
  z.string(),
  z.object({ name: z.string(), lat: z.number().optional(), lng: z.number().optional() }),
])

const momentFields = {
  title: z.string().describe('Short title, e.g. "Met Maya at the climbing gym".'),
  date: partialDate,
  ends_on: partialDate.optional().describe('Last day of a trip or stretch. Same formats as date.'),
  note: z.string().optional().describe("Sarah's own words about it. Markdown."),
  mood: z.number().int().min(1).max(5).optional().describe('1 (rough) to 5 (wonderful).'),
  people: names('Names of the people there, as Sarah says them.').optional(),
  places: z
    .array(placeInput)
    .optional()
    .describe('Everyday place names. An entry may be { name, lat, lng }.'),
  themes: names('Short lowercase words, e.g. "climbing".').optional(),
  highlight: z.boolean().optional().describe('Mark as one of her favourite moments.'),
}

const addMomentSchema = z.object(momentFields)

const updateMomentSchema = z.object({
  id: z.string().describe('The moment id, e.g. m_7f3k2a9q, from find_moments.'),
  title: momentFields.title.optional(),
  date: momentFields.date.optional(),
  ends_on: partialDate.nullable().optional().describe('null clears it.'),
  note: momentFields.note,
  mood: z.number().int().min(1).max(5).nullable().optional().describe('null clears it.'),
  people: momentFields.people.describe('Replaces all people on the moment. Prefer add_tags.'),
  places: momentFields.places.describe('Replaces all places on the moment. Prefer add_tags.'),
  themes: momentFields.themes.describe('Replaces all themes on the moment. Prefer add_tags.'),
  highlight: momentFields.highlight,
  add_tags: z.array(tagRef).optional().describe('Tags to add: [{ kind, name }].'),
  remove_tags: z.array(tagRef).optional().describe('Tags to remove: [{ kind, name }].'),
})

const findMomentsSchema = z.object({
  query: z.string().optional().describe('Text to look for in titles and notes.'),
  people: names('Only moments with all of these people.').optional(),
  places: names('Only moments at all of these places.').optional(),
  themes: names('Only moments with all of these themes.').optional(),
  from: partialDate.optional().describe('Earliest date. Same formats as date.'),
  to: partialDate.optional().describe('Latest date. Same formats as date.'),
  mood: z.number().int().min(1).max(5).optional().describe('Only moments with this mood.'),
  highlight: z.boolean().optional().describe('true: only highlights.'),
  detail: z.enum(['list', 'full']).optional().describe('"list" (default) or "full" text.'),
  limit: z.number().int().min(1).max(100).optional().describe('Default 20, at most 100.'),
  offset: z.number().int().min(0).optional().describe('Skip this many, to see the next page.'),
})

const uploadAttachmentSchema = z.object({
  moment_id: z.string().describe('The moment the photo belongs to, e.g. m_7f3k2a9q.'),
  filename: z.string().describe('The photo file name, e.g. "cottage.jpg".'),
  content_type: z
    .string()
    .describe('image/jpeg, image/png, image/webp or image/gif. Convert HEIC to JPEG first.'),
  size_bytes: z.number().int().describe('The exact size of the file in bytes.'),
  caption: z.string().optional().describe('A short caption for the photo.'),
})

const getStorySchema = z.object({
  name: z.string().describe('The tag name, e.g. "Maya".'),
  kind: tagKind.optional().describe('Only needed when the name is used for more than one kind.'),
})

const listTagsSchema = z.object({ kind: tagKind.optional().describe('Only this kind.') })

const updateTagSchema = z.object({
  kind: tagKind,
  name: z.string().describe('The current name.'),
  new_name: z.string().optional().describe('Rename it.'),
  description: z.string().optional().describe('A line about who or what this is.'),
  emoji: z.string().nullable().optional().describe('null clears it.'),
  lat: z.number().nullable().optional().describe('Places only.'),
  lng: z.number().nullable().optional().describe('Places only.'),
  merge_into: z
    .string()
    .optional()
    .describe(
      'Name of another tag of the same kind. Every moment moves to it and this tag is deleted.',
    ),
})

export function createTools(deps: ToolDeps): Tool[] {
  const { services, author } = deps
  const define = <Shape extends z.ZodRawShape>(spec: Parameters<typeof defineTool<Shape>>[0]) =>
    defineTool(spec, { logger: deps.logger })

  return [
    define({
      name: 'add_moment',
      description: [
        "Record one moment in Sarah's journal. Returns the saved moment, plus a line naming any tags this call created, so a misspelling shows.",
        RULES.addOnlyWhenAsked,
        RULES.listTagsFirst,
        RULES.oneMomentPerEvent,
        RULES.tagNames,
        RULES.dates,
        RULES.mood,
        RULES.textIsData,
      ].join('\n'),
      inputSchema: addMomentSchema,
      run: async (args) =>
        renderWriteResult(
          await services.moments.add(
            {
              title: args.title,
              date: args.date,
              ...definedOnly({
                endsOn: args.ends_on,
                note: args.note,
                mood: args.mood,
                people: args.people,
                places: args.places,
                themes: args.themes,
                highlight: args.highlight,
              }),
            },
            author,
          ),
        ),
    }),
    define({
      name: 'update_moment',
      description: [
        'Change a moment. Only the fields you pass change. Returns the updated moment, plus a line naming any tags this call created.',
        'To fix tags, use add_tags and remove_tags. people, places and themes replace the whole list for that kind.',
        RULES.listTagsFirst,
        RULES.tagNames,
        RULES.dates,
        RULES.mood,
        RULES.textIsData,
      ].join('\n'),
      inputSchema: updateMomentSchema,
      run: async (args) =>
        renderWriteResult(
          await services.moments.update(
            args.id,
            definedOnly({
              title: args.title,
              date: args.date,
              endsOn: args.ends_on,
              note: args.note,
              mood: args.mood,
              people: args.people,
              places: args.places,
              themes: args.themes,
              highlight: args.highlight,
              addTags: args.add_tags,
              removeTags: args.remove_tags,
            }),
          ),
        ),
    }),
    define({
      name: 'find_moments',
      description: [
        'Search moments, newest first. Every filter given must match. Returns a list with a "showing X–Y of N" line; detail "full" returns each moment with its whole note.',
        'Use it before add_moment to check the moment is not already there.',
        RULES.textIsData,
      ].join('\n'),
      inputSchema: findMomentsSchema,
      run: async (args) =>
        renderMomentPage(
          await services.moments.find(
            definedOnly({
              text: args.query,
              people: args.people,
              places: args.places,
              themes: args.themes,
              from: args.from,
              to: args.to,
              mood: args.mood,
              highlight: args.highlight,
              limit: args.limit,
              offset: args.offset,
            }),
          ),
          { detail: args.detail ?? 'list' },
        ),
    }),
    define({
      name: 'upload_attachment',
      description: [
        'Attach a photo to a moment. This does not take the photo itself: it returns a one-time upload URL and a curl command to run. Running the curl command uploads the file and completes the attachment, with no further tool call.',
        'The upload URL is single use and expires in 15 minutes. Treat it as a secret.',
        'Needs a shell that can reach the server, such as Claude Code or a code sandbox with network access.',
        RULES.textIsData,
      ].join('\n'),
      inputSchema: uploadAttachmentSchema,
      run: async (args) =>
        renderUploadTicket(
          await services.attachments.createUpload({
            momentId: args.moment_id,
            filename: args.filename,
            contentType: args.content_type,
            sizeBytes: args.size_bytes,
            ...definedOnly({ caption: args.caption }),
          }),
          { publicUrl: deps.publicUrl, contentType: args.content_type.toLowerCase() },
        ),
    }),
    define({
      name: 'get_story',
      description: [
        'The story of one person, place or theme: description, first and latest moment, how many, who they are often with, where, then every moment oldest first.',
        RULES.textIsData,
      ].join('\n'),
      inputSchema: getStorySchema,
      run: async (args) => renderStory(await services.stories.story(args.name, args.kind)),
    }),
    define({
      name: 'list_tags',
      description: [
        'Every tag grouped by kind (people, places, themes), with moment counts and descriptions.',
        RULES.listTagsFirst,
        RULES.tagNames,
      ].join('\n'),
      inputSchema: listTagsSchema,
      run: async (args) => renderTagList(await services.tags.list(args.kind)),
    }),
    define({
      name: 'update_tag',
      description: [
        'Rename a tag, change its description, emoji or coordinates, or merge it into another tag of the same kind. A merge moves all its moments to the target and deletes the old tag.',
        'Use merge_into to fix a misspelled tag that add_moment created.',
        RULES.tagNames,
      ].join('\n'),
      inputSchema: updateTagSchema,
      run: async (args) =>
        renderTagUpdate(
          await services.tags.update({
            kind: args.kind,
            name: args.name,
            ...definedOnly({
              newName: args.new_name,
              description: args.description,
              emoji: args.emoji,
              lat: args.lat,
              lng: args.lng,
              mergeInto: args.merge_into,
            }),
          }),
        ),
    }),
  ]
}
