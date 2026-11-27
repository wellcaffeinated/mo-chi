// JSON API for the web app (plan Phase 3, task 1). Thin handlers over services.
import type { Route } from '../http.ts'
import type { Services } from '../services/index.ts'
import { createArchiveRoutes } from './archive.ts'
import { createAttachmentRoutes } from './attachments.ts'
import { createMomentRoutes } from './moments.ts'
import { createStoryRoutes } from './stories.ts'
import { createTagRoutes } from './tags.ts'

export function createApiRoutes(services: Services): Route[] {
  return [
    ...createMomentRoutes(services.moments),
    ...createTagRoutes(services.tags),
    ...createStoryRoutes(services.stories),
    ...createAttachmentRoutes(services.attachments),
    ...createArchiveRoutes(services),
  ]
}
