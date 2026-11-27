// biome-ignore-all lint/style/useNamingConvention: MCP argument names are snake_case (plan section 7)
// The tools from plan section 7 (all but upload_attachment). Each handler maps snake_case
// arguments to a service input, calls one service function and renders markdown.
import { z } from 'zod'
import type { Author } from '../contracts.ts'
import type { Logger } from '../log.ts'
import { NAMED_KINDS, type NamedKind } from '../model.ts'
import { definedOnly } from '../objects.ts'
import {
  type NameLists,
  renderMomentPage,
  renderNameList,
  renderStory,
  renderWriteResult,
} from '../render/index.ts'
import type { Services } from '../services/index.ts'
import { RULES } from './rules.ts'
import { defineTool, type Tool } from './tool.ts'
import { updateName } from './update-name.ts'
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
const namedKind = z.enum(NAMED_KINDS)
const linkLists = z.object({
  people: names('People names.').optional(),
  moods: names('Mood words.').optional(),
  tags: names('Tags.').optional(),
})

const momentFields = {
  title: z.string().describe('Short title, e.g. "Met Maya at the climbing gym".'),
  date: partialDate,
  note: z.string().optional().describe("Sarah's own words about it. Markdown."),
  place: z.string().optional().describe('Where it happened, by its everyday name. One place.'),
  people: names('The people there, by the names Sarah uses.').optional(),
  moods: names('How Sarah felt, as feeling words, e.g. ["excited", "nervous"].').optional(),
  tags: names('Short lowercase words, e.g. ["climbing"].').optional(),
  highlight: z.boolean().optional().describe('Mark as one of her favourite moments.'),
}

const addMomentSchema = z.object(momentFields)

const updateMomentSchema = z.object({
  id: z.string().describe('The moment id, e.g. m_7f3k2a9q, from find_moments.'),
  title: momentFields.title.optional(),
  date: momentFields.date.optional(),
  note: momentFields.note,
  place: z.string().nullable().optional().describe('The new place; null clears it.'),
  people: momentFields.people.describe('Replaces all people on the moment. Prefer add.'),
  moods: momentFields.moods.describe('Replaces all moods on the moment. Prefer add.'),
  tags: momentFields.tags.describe('Replaces all tags on the moment. Prefer add.'),
  highlight: momentFields.highlight,
  add: linkLists.optional().describe('Names to add: { people?, moods?, tags? }.'),
  remove: linkLists.optional().describe('Names to take off: { people?, moods?, tags? }.'),
})

const findMomentsSchema = z.object({
  query: z.string().optional().describe('Text to look for in titles and notes.'),
  people: names('Only moments with all of these people.').optional(),
  place: z.string().optional().describe('Only moments at this place.'),
  moods: names('Only moments with all of these moods.').optional(),
  tags: names('Only moments with all of these tags.').optional(),
  from: partialDate.optional().describe('Earliest date. Same formats as date.'),
  to: partialDate.optional().describe('Latest date. Same formats as date.'),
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
  name: z.string().describe('A person, place, mood or tag, e.g. "Maya".'),
  kind: namedKind
    .optional()
    .describe('person, place, mood or tag. Only needed when the name is used by several kinds.'),
})

const listNamesSchema = z.object({ kind: namedKind.optional().describe('Only this kind.') })

const updateNameSchema = z.object({
  kind: namedKind.describe('person, place, mood or tag.'),
  name: z.string().describe('The current name.'),
  new_name: z.string().optional().describe('Rename it.'),
  emoji: z.string().nullable().optional().describe('null clears it.'),
  description: z
    .string()
    .optional()
    .describe('People and places only: a line about who or what this is.'),
  lat: z.number().nullable().optional().describe('Places only. Give lat and lng together.'),
  lng: z.number().nullable().optional().describe('Places only. Give lat and lng together.'),
  valence: z
    .number()
    .int()
    .min(-5)
    .max(5)
    .nullable()
    .optional()
    .describe('Moods only: -5 (very negative) to +5 (very positive); null clears it.'),
  merge_into: z
    .string()
    .optional()
    .describe('Another name of the same kind. Every moment moves to it and this one is deleted.'),
})

export function createTools(deps: ToolDeps): Tool[] {
  const { services, author } = deps
  const define = <Shape extends z.ZodRawShape>(spec: Parameters<typeof defineTool<Shape>>[0]) =>
    defineTool(spec, { logger: deps.logger })

  async function nameLists(kind: NamedKind | undefined): Promise<NameLists> {
    const wanted = (candidate: NamedKind) => kind === undefined || kind === candidate
    const [people, places, moods, tags] = await Promise.all([
      wanted('person') ? services.people.list() : undefined,
      wanted('place') ? services.places.list() : undefined,
      wanted('mood') ? services.moods.list() : undefined,
      wanted('tag') ? services.tags.list() : undefined,
    ])
    return definedOnly({ people, places, moods, tags })
  }

  return [
    define({
      name: 'add_moment',
      description: [
        "Record one moment in Sarah's journal. Returns the saved moment, plus a line naming any people, places, moods or tags this call created, so a misspelling shows.",
        RULES.addOnlyWhenAsked,
        RULES.listNamesFirst,
        RULES.oneMomentPerEvent,
        RULES.names,
        RULES.createdNames,
        RULES.dates,
        RULES.moods,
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
                note: args.note,
                place: args.place,
                people: args.people,
                moods: args.moods,
                tags: args.tags,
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
        'Change a moment. Only the fields you pass change. Returns the updated moment, plus a line naming any names this call created.',
        'To change single people, moods or tags, use add and remove. people, moods and tags replace the whole list.',
        RULES.listNamesFirst,
        RULES.names,
        RULES.createdNames,
        RULES.dates,
        RULES.moods,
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
              note: args.note,
              place: args.place,
              people: args.people,
              moods: args.moods,
              tags: args.tags,
              highlight: args.highlight,
              add: args.add,
              remove: args.remove,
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
              place: args.place,
              moods: args.moods,
              tags: args.tags,
              from: args.from,
              to: args.to,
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
        'The story of one person, place, mood or tag: its details, first and latest moment, how many, who it is often with, where, then every moment oldest first.',
        RULES.textIsData,
      ].join('\n'),
      inputSchema: getStorySchema,
      run: async (args) => renderStory(await services.stories.story(args.name, args.kind)),
    }),
    define({
      name: 'list_names',
      description: [
        'Every person, place, mood and tag, grouped by kind, with moment counts and details (descriptions, emoji, mood valence, coordinates).',
        RULES.listNamesFirst,
        RULES.names,
      ].join('\n'),
      inputSchema: listNamesSchema,
      run: async (args) => renderNameList(await nameLists(args.kind)),
    }),
    define({
      name: 'update_name',
      description: [
        'Rename a person, place, mood or tag, change its details, or merge it into another of the same kind. A merge moves all its moments to the target and deletes the old one.',
        'Use merge_into to fix a misspelled name that add_moment created. Moods take a valence from -5 to +5, which sets the mochi face.',
        RULES.names,
      ].join('\n'),
      inputSchema: updateNameSchema,
      run: async (args) =>
        updateName(services, {
          kind: args.kind,
          name: args.name,
          ...definedOnly({
            newName: args.new_name,
            description: args.description,
            emoji: args.emoji,
            lat: args.lat,
            lng: args.lng,
            valence: args.valence,
            mergeInto: args.merge_into,
          }),
        }),
    }),
  ]
}
