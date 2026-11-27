import type { RuntimeDeps } from '../deps.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type { Attachment } from '../store/attachments.ts'
import type { Store } from '../store/index.ts'

const MAX_CAPTION_LENGTH = 500
const BYTES_PER_MEGABYTE = 1024 * 1024

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const HEIC_TYPES = ['image/heic', 'image/heif']

export interface AttachmentLimits {
  maxUploadBytes: number
}

export interface NewImageInput {
  momentId: string
  filename: string
  contentType: string
  sizeBytes: number
  body: ReadableStream | ArrayBuffer | ArrayBufferView
  caption?: string
}

export interface AttachmentFile {
  body: ReadableStream
  contentType: string
}

export function createAttachmentService(deps: {
  store: Store
  photos: R2Bucket
  runtime: RuntimeDeps
  limits: AttachmentLimits
}) {
  const { store, photos, runtime, limits } = deps

  async function addImage(input: NewImageInput): Promise<Attachment> {
    const caption = input.caption ?? ''
    assertImageAllowed(input, limits)
    if (caption.length > MAX_CAPTION_LENGTH) {
      throw new InputError(`Caption is over ${MAX_CAPTION_LENGTH} characters.`)
    }
    if (!(await store.moments.get(input.momentId))) {
      throw new NotFoundError(`No moment with id ${input.momentId}. Use find_moments to look.`)
    }
    const id = runtime.ids('a')
    const r2Key = `attachments/${id}`
    await photos.put(r2Key, input.body, { httpMetadata: { contentType: input.contentType } })
    await store.attachments.insertReady({
      id,
      momentId: input.momentId,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      filename: input.filename,
      caption,
      r2Key,
      createdAt: runtime.clock.now(),
    })
    return await getOrThrow(id)
  }

  async function getOrThrow(id: string): Promise<Attachment> {
    const attachment = await store.attachments.getReady(id)
    if (!attachment) throw new NotFoundError(`No attachment with id ${id}.`)
    return attachment
  }

  async function getFile(id: string): Promise<AttachmentFile> {
    const attachment = await getOrThrow(id)
    const object = await photos.get(attachment.r2Key)
    if (!object) throw new NotFoundError(`The file for attachment ${id} is missing from storage.`)
    return { body: object.body, contentType: attachment.contentType }
  }

  return {
    addImage,
    getFile,
    listForMoment: (momentId: string): Promise<Attachment[]> =>
      store.attachments.listReady(momentId),
  }
}

export type AttachmentService = ReturnType<typeof createAttachmentService>

function assertImageAllowed(
  input: Pick<NewImageInput, 'contentType' | 'sizeBytes'>,
  limits: AttachmentLimits,
) {
  const contentType = input.contentType.toLowerCase()
  if (HEIC_TYPES.includes(contentType)) {
    throw new InputError(
      'HEIC photos are not supported. Convert the photo to JPEG and upload that instead.',
    )
  }
  if (!ALLOWED_IMAGE_TYPES.includes(contentType)) {
    throw new InputError(
      `Content type "${input.contentType}" is not supported. Use one of: ${ALLOWED_IMAGE_TYPES.join(', ')}.`,
    )
  }
  if (input.sizeBytes <= 0) throw new InputError('The photo is empty.')
  if (input.sizeBytes > limits.maxUploadBytes) {
    const limitMegabytes = Math.floor(limits.maxUploadBytes / BYTES_PER_MEGABYTE)
    throw new InputError(`The photo is over the ${limitMegabytes} MB limit. Resize it and retry.`)
  }
}
