// PUT /u/<token>: completes a pending attachment (plan section 6). Reached without an Access
// login, so the token in the path is the only credential.
import { InputError } from './errors.ts'
import { type PublicRoute, route, text } from './http.ts'
import type { AttachmentService } from './services/attachments.ts'

export const UPLOAD_PATH_PREFIX = '/u/'

export function createUploadRoutes(attachments: AttachmentService): PublicRoute[] {
  return [
    route('PUT', `${UPLOAD_PATH_PREFIX}:token`, async (request, { params }) => {
      const sizeBytes = Number(request.headers.get('content-length'))
      if (!request.body || !Number.isInteger(sizeBytes) || sizeBytes <= 0) {
        throw new InputError('Send the file as the request body, with a Content-Length.')
      }
      const attachment = await attachments.completeUpload({
        token: decodeURIComponent(params.token ?? ''),
        contentType: request.headers.get('content-type') ?? '',
        sizeBytes,
        body: request.body,
      })
      return text(`Uploaded ${attachment.filename} as ${attachment.id}.`, 201)
    }),
  ]
}
