import { InputError } from '../errors.ts'
import { json, type Route, route } from '../http.ts'
import type { AttachmentService } from '../services/attachments.ts'
import { pathParam } from './parse.ts'

// Photo ids never change content, so the browser may keep them forever (plan section 6).
const IMMUTABLE_PRIVATE_CACHE = 'private, max-age=31536000, immutable'

export function createAttachmentRoutes(attachments: AttachmentService): Route[] {
  return [
    route('GET', '/api/attachments/:id', async (_request, context) => {
      const file = await attachments.getFile(pathParam(context, 'id'))
      return new Response(file.body, {
        headers: {
          'content-type': file.contentType,
          'cache-control': IMMUTABLE_PRIVATE_CACHE,
          'x-content-type-options': 'nosniff',
        },
      })
    }),
    route('DELETE', '/api/attachments/:id', async (_request, context) => {
      await attachments.remove(pathParam(context, 'id'))
      return new Response(null, { status: 204 })
    }),
    route('POST', '/api/moments/:id/attachments', async (request, context) => {
      const upload = uploadFromRequest(request)
      const attachment = await attachments.addImage({
        momentId: pathParam(context, 'id'),
        ...upload,
      })
      return json(attachment, { status: 201 })
    }),
  ]
}

/** The body is the image itself; filename and caption ride in the query string. */
function uploadFromRequest(request: Request) {
  const query = new URL(request.url).searchParams
  const sizeBytes = Number(request.headers.get('content-length'))
  if (!request.body || !Number.isInteger(sizeBytes) || sizeBytes <= 0) {
    throw new InputError('Send the image as the request body, with a Content-Length.')
  }
  return {
    body: request.body,
    sizeBytes,
    contentType: request.headers.get('content-type') ?? '',
    filename: query.get('filename') || 'photo.jpg',
    caption: query.get('caption') ?? undefined,
  }
}
