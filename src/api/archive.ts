import { json, type Route, route } from '../http.ts'
import type { ExportService } from '../services/export.ts'
import type { ImportService } from '../services/import.ts'

export function createArchiveRoutes(services: {
  exporter: ExportService
  importer: ImportService
}): Route[] {
  return [
    route('GET', '/api/export', async () => {
      const archive = await services.exporter.createArchive()
      return new Response(archive.body, {
        headers: {
          'content-type': 'application/zip',
          'content-disposition': `attachment; filename="${archive.filename}"`,
          'cache-control': 'no-store',
        },
      })
    }),
    route('POST', '/api/import', async (request) => {
      const bytes = new Uint8Array(await request.arrayBuffer())
      return json(await services.importer.importArchive(bytes), { status: 201 })
    }),
  ]
}
