import type { RuntimeDeps } from '../deps.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type { Attachment } from '../store/attachments.ts'
import type { Store } from '../store/index.ts'

const MAX_CAPTION_LENGTH = 500
const BYTES_PER_MEGABYTE = 1024 * 1024
const MILLISECONDS_PER_SECOND = 1000
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * MILLISECONDS_PER_SECOND
const UPLOAD_TOKEN_BYTES = 32
const HEX_RADIX = 16
const STALE_PENDING_AGE_MS = MILLISECONDS_PER_DAY

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const HEIC_TYPES = ['image/heic', 'image/heif']

export interface AttachmentLimits {
  maxUploadBytes: number
  /** How long an upload token works after `createUpload` issued it. */
  uploadTokenTtlSeconds: number
}

export interface NewImageInput {
  momentId: string
  filename: string
  contentType: string
  sizeBytes: number
  body: ReadableStream | ArrayBuffer | ArrayBufferView
  caption?: string
}

export type NewUploadInput = Omit<NewImageInput, 'body'>

/** What `createUpload` hands back: the bearer token (shown once) and when it stops working. */
export interface UploadTicket {
  attachmentId: string
  token: string
  expiresAt: string
}

export interface UploadCompletion {
  token: string
  contentType: string
  sizeBytes: number
  body: ReadableStream | ArrayBuffer | ArrayBufferView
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

  /** Throws unless this photo may be attached to the moment: type, size, caption, moment. */
  async function assertCanAttach(input: NewUploadInput) {
    assertImageAllowed(input, limits)
    if ((input.caption ?? '').length > MAX_CAPTION_LENGTH) {
      throw new InputError(`Caption is over ${MAX_CAPTION_LENGTH} characters.`)
    }
    if (!(await store.moments.get(input.momentId))) {
      throw new NotFoundError(`No moment with id ${input.momentId}. Use find_moments to look.`)
    }
  }

  async function addImage(input: NewImageInput): Promise<Attachment> {
    const caption = input.caption ?? ''
    await assertCanAttach(input)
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

  /** Reserves a pending attachment and returns the one-time token that completes it. */
  async function createUpload(input: NewUploadInput): Promise<UploadTicket> {
    await assertCanAttach(input)
    const id = runtime.ids('a')
    const token = base64Url(runtime.randomBytes(UPLOAD_TOKEN_BYTES))
    const now = runtime.clock.now()
    const expiresAt = addMilliseconds(now, limits.uploadTokenTtlSeconds * MILLISECONDS_PER_SECOND)
    await store.attachments.insertPending({
      id,
      momentId: input.momentId,
      contentType: input.contentType.toLowerCase(),
      sizeBytes: input.sizeBytes,
      filename: input.filename,
      caption: input.caption ?? '',
      r2Key: `attachments/${id}`,
      createdAt: now,
      tokenHash: await sha256Hex(token),
      expiresAt,
    })
    return { attachmentId: id, token, expiresAt }
  }

  /** Stores the file for the pending attachment the token belongs to, then makes it ready. */
  async function completeUpload(input: UploadCompletion): Promise<Attachment> {
    const pending = await store.attachments.findPendingByTokenHash(
      await sha256Hex(input.token),
      runtime.clock.now(),
    )
    if (!pending) throw new NotFoundError('This upload link is unknown, expired or already used.')
    if (input.contentType.toLowerCase() !== pending.contentType) {
      throw new InputError(`Content-Type must be ${pending.contentType}, as declared.`)
    }
    if (input.sizeBytes !== pending.sizeBytes) {
      throw new InputError(`Content-Length must be ${pending.sizeBytes} bytes, as declared.`)
    }
    await photos.put(pending.r2Key, input.body, {
      httpMetadata: { contentType: pending.contentType },
    })
    if (!(await store.attachments.markReady(pending.id))) {
      throw new InputError('This upload link was already used.')
    }
    return await getOrThrow(pending.id)
  }

  /** Deletes pending attachments a day old or more, with any file they stored. Returns how many. */
  async function deleteStalePending(): Promise<number> {
    const cutoff = addMilliseconds(runtime.clock.now(), -STALE_PENDING_AGE_MS)
    const stale = await store.attachments.listPendingCreatedBefore(cutoff)
    for (const row of stale) {
      await photos.delete(row.r2Key)
      await store.attachments.deletePending(row.id)
    }
    return stale.length
  }

  /** Deletes one photo: its file first, so a failure leaves a row that still points somewhere. */
  async function remove(id: string): Promise<void> {
    const attachment = await getOrThrow(id)
    await photos.delete(attachment.r2Key)
    await store.attachments.deleteReady(id)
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
    createUpload,
    completeUpload,
    deleteStalePending,
    getFile,
    remove,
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

function addMilliseconds(isoTime: string, milliseconds: number): string {
  return new Date(Date.parse(isoTime) + milliseconds).toISOString()
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(HEX_RADIX).padStart(2, '0'),
  ).join('')
}
