// Photos are shrunk in the browser before upload: phone originals are huge, and re-encoding
// as JPEG also converts HEIC where the browser can decode it (Safari).
export const MAX_PHOTO_SIDE = 2560
export const PHOTO_JPEG_QUALITY = 0.85

// The server refuses more than this (MAX_UPLOAD_BYTES in wrangler.jsonc), so a photo that is
// still bigger after shrinking is turned down on the slip, not after the mochi is saved.
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024

export interface Size {
  width: number
  height: number
}

/** The size to draw at: the source scaled down so its longest side is at most `maxSide`. */
export function fitWithin(source: Size, maxSide: number = MAX_PHOTO_SIDE): Size {
  const longest = Math.max(source.width, source.height)
  if (longest <= maxSide) return source
  const scale = maxSide / longest
  return {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale)),
  }
}

export function isWithinUploadLimit(blob: Pick<Blob, 'size'>): boolean {
  return blob.size <= MAX_PHOTO_BYTES
}

export function jpegFilename(original: string): string {
  const base = original.replace(/\.[^./]+$/, '') || 'photo'
  return `${base}.jpg`
}

async function encodeJpeg(bitmap: ImageBitmap, size: Size): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(size.width, size.height)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height)
    return canvas.convertToBlob({ type: 'image/jpeg', quality: PHOTO_JPEG_QUALITY })
  }
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the photo.'))),
      'image/jpeg',
      PHOTO_JPEG_QUALITY,
    )
  })
}

export async function resizePhoto(file: File): Promise<{ blob: Blob; filename: string }> {
  const bitmap = await createImageBitmap(file)
  try {
    const blob = await encodeJpeg(bitmap, fitWithin(bitmap))
    return { blob, filename: jpegFilename(file.name) }
  } finally {
    bitmap.close()
  }
}
