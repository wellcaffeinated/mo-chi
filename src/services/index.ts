import type { RuntimeDeps } from '../deps.ts'
import type { Store } from '../store/index.ts'
import { type AttachmentLimits, createAttachmentService } from './attachments.ts'
import { createExportService } from './export.ts'
import { createImportService } from './import.ts'
import { createMomentService } from './moments.ts'
import { createMoodService } from './moods.ts'
import { createPeopleService } from './people.ts'
import { createPlaceService } from './places.ts'
import { createStoryService } from './stories.ts'
import { createTagService } from './tags.ts'

/** Every service, wired over one store. Handlers (API, MCP) take this object. */
export function createServices(deps: {
  store: Store
  runtime: RuntimeDeps
  photos: R2Bucket
  limits: AttachmentLimits
}) {
  const names = {
    people: createPeopleService(deps),
    places: createPlaceService(deps),
    moods: createMoodService(deps),
    tags: createTagService(deps),
  }
  const moments = createMomentService({ ...deps, ...names })
  const attachments = createAttachmentService(deps)
  const stories = createStoryService({ ...names, moments })
  const exporter = createExportService(deps)
  const importer = createImportService(deps)
  return { ...names, moments, stories, attachments, exporter, importer }
}

export type Services = ReturnType<typeof createServices>
