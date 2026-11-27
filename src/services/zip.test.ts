import { zipSync as fflateZip } from 'fflate'
import { describe, expect, it } from 'vitest'
import { InputError } from '../errors.ts'
import { createZipStream, readZip, type ZipEntry } from './zip.ts'

const LIMIT = { maxFileBytes: 1024 }

async function* entriesOf(entries: ZipEntry[]) {
  yield* entries
}

async function zipBytes(entries: ZipEntry[]): Promise<Uint8Array> {
  return new Uint8Array(await new Response(createZipStream(entriesOf(entries))).arrayBuffer())
}

describe('zip', () => {
  it('writes entries that read back byte for byte, with non-ASCII names', async () => {
    const binary = Uint8Array.from({ length: 300 }, (_, index) => index % 256)
    const bytes = await zipBytes([
      {
        path: 'root/moments/2019-東京.md',
        data: new TextEncoder().encode('hello'),
        compress: true,
      },
      { path: 'root/photos/a_1.jpg', data: binary, compress: false },
    ])
    const files = readZip(bytes, LIMIT)
    expect([...files.keys()]).toEqual(['root/moments/2019-東京.md', 'root/photos/a_1.jpg'])
    expect(new TextDecoder().decode(files.get('root/moments/2019-東京.md'))).toBe('hello')
    expect(files.get('root/photos/a_1.jpg')).toEqual(binary)
  })

  it('writes a valid empty zip', async () => {
    expect(readZip(await zipBytes([]), LIMIT).size).toBe(0)
  })

  it('refuses something that is not a zip', () => {
    expect(() => readZip(new TextEncoder().encode('not a zip'), LIMIT)).toThrow(InputError)
  })

  it('refuses a file over the size limit', async () => {
    const big = { path: 'big.bin', data: new Uint8Array(2048), compress: true }
    expect(() => readZip(zipBytesSync(big), LIMIT)).toThrow(/larger than the upload limit/)
  })
})

function zipBytesSync(entry: ZipEntry): Uint8Array {
  return fflateZip({ [entry.path]: entry.data })
}
