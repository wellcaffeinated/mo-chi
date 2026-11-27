// The upload_attachment result: where to PUT the file and the exact command to do it.
import type { UploadTicket } from '../services/attachments.ts'
import { UPLOAD_PATH_PREFIX } from '../upload.ts'

export function renderUploadTicket(
  ticket: UploadTicket,
  options: { publicUrl: string; contentType: string },
): string {
  const uploadUrl = `${options.publicUrl}${UPLOAD_PATH_PREFIX}${ticket.token}`
  // The path is a placeholder on purpose: the real file name is not safe to paste into a shell.
  const curl = `curl -sS -X PUT -H 'Content-Type: ${options.contentType}' --data-binary '@/path/to/photo' '${uploadUrl}'`
  return [
    `Upload URL: ${uploadUrl}`,
    `Expires at: ${ticket.expiresAt} (single use, 15 minutes).`,
    'Run this in a shell, replacing /path/to/photo with the real file:',
    '```',
    curl,
    '```',
    'The upload completes the attachment. No further tool call is needed.',
  ].join('\n')
}
