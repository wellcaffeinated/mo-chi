import type { RuntimeDeps } from '../deps.ts'
import type { Store } from '../store/index.ts'
import { createMomentService } from './moments.ts'
import { createStoryService } from './stories.ts'
import { createTagService } from './tags.ts'

/** Every service, wired over one store. Handlers (API, MCP) take this object. */
export function createServices(deps: { store: Store; runtime: RuntimeDeps }) {
  const tags = createTagService(deps)
  const moments = createMomentService({ ...deps, tags })
  const stories = createStoryService({ store: deps.store, tags, moments })
  return { tags, moments, stories }
}

export type Services = ReturnType<typeof createServices>
