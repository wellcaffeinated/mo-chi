// Zip reading and writing over fflate. Writing streams one entry at a time, so an export
// never holds more than one photo in memory.
import { unzipSync, Zip, ZipDeflate, ZipPassThrough } from 'fflate'
import { InputError } from '../errors.ts'

const TEXT_COMPRESSION_LEVEL = 6

export interface ZipEntry {
  path: string
  data: Uint8Array
  /** Text compresses well; photos are already compressed, so they are stored as they are. */
  compress: boolean
}

export function createZipStream(entries: AsyncIterable<ZipEntry>): ReadableStream<Uint8Array> {
  const chunks = zipChunks(entries)
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await chunks.next()
      if (next.done) controller.close()
      else controller.enqueue(next.value)
    },
    async cancel() {
      await chunks.return(undefined)
    },
  })
}

async function* zipChunks(entries: AsyncIterable<ZipEntry>): AsyncGenerator<Uint8Array> {
  const pending: Uint8Array[] = []
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    pending.push(chunk)
  })
  for await (const entry of entries) {
    const file = entry.compress
      ? new ZipDeflate(entry.path, { level: TEXT_COMPRESSION_LEVEL })
      : new ZipPassThrough(entry.path)
    zip.add(file)
    file.push(entry.data, true)
    yield* pending.splice(0)
  }
  zip.end()
  yield* pending.splice(0)
}

/** Every file in the archive by path. Any single file over `maxFileBytes` is refused. */
export function readZip(
  bytes: Uint8Array,
  options: { maxFileBytes: number },
): Map<string, Uint8Array> {
  try {
    const files = unzipSync(bytes, {
      filter: (file) => {
        if (file.originalSize > options.maxFileBytes) {
          throw new InputError(`"${file.name}" in the zip is larger than the upload limit.`)
        }
        return !file.name.endsWith('/')
      },
    })
    return new Map(Object.entries(files))
  } catch (error) {
    if (error instanceof InputError) throw error
    throw new InputError('That file is not a readable zip archive.')
  }
}
