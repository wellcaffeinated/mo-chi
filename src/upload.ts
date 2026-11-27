// PUT /u/<token>: completes a pending attachment (plan section 6). Reached without an Access
// login, so the token in the path is the only credential.
import { type PublicRoute, route, text } from './http.ts'
import type { AttachmentService } from './services/attachments.ts'

export const UPLOAD_PATH_PREFIX = '/u/'

export function createUploadRoutes(attachments: AttachmentService): PublicRoute[] {
  return [
    route('PUT', `${UPLOAD_PATH_PREFIX}:token`, async (request, { params }) => {
      // A missing Content-Length is NaN, which the service reports as a length mismatch,
      // after it has checked the token: a stranger probing /u/ only ever sees 404.
      const attachment = await attachments.completeUpload({
        token: decodeURIComponent(params.token ?? ''),
        contentType: request.headers.get('content-type') ?? '',
        sizeBytes: Number(request.headers.get('content-length')),
        body: request.body ?? new Uint8Array(),
      })
      return text(`Uploaded ${attachment.filename} as ${attachment.id}.`, 201)
    }),
  ]
}
