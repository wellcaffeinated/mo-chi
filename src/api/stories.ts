import { json, type Route, route } from '../http.ts'
import type { StoryService } from '../services/stories.ts'
import { parseWith, pathParam, tagKindSchema } from './parse.ts'

export function createStoryRoutes(stories: StoryService): Route[] {
  return [
    route('GET', '/api/stories/:kind/:slug', async (_request, context) => {
      const kind = parseWith(tagKindSchema, context.params.kind)
      return json(await stories.story(pathParam(context, 'slug'), kind))
    }),
  ]
}
