import type { RuntimeDeps } from '../deps.ts'
import type { Store } from '../store/index.ts'
import { type AttachmentLimits, createAttachmentService } from './attachments.ts'
import { createMomentService } from './moments.ts'
import { createStoryService } from './stories.ts'
import { createTagService } from './tags.ts'

/** Every service, wired over one store. Handlers (API, MCP) take this object. */
export function createServices(deps: {
  store: Store
  runtime: RuntimeDeps
  photos: R2Bucket
  limits: AttachmentLimits
}) {
  const tags = createTagService(deps)
  const moments = createMomentService({ ...deps, tags })
  const attachments = createAttachmentService(deps)
  const stories = createStoryService({ store: deps.store, tags, moments })
  return { tags, moments, stories, attachments }
}

export type Services = ReturnType<typeof createServices>
