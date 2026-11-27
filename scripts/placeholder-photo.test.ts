import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { createPlaceholderPhoto } from './placeholder-photo.ts'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

describe('createPlaceholderPhoto', () => {
  it('makes a 640x480 PNG with a valid structure', () => {
    const png = Buffer.from(createPlaceholderPhoto({ seed: 1, caption: 'Garden' }))
    expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE)
    expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([640, 480])
    expect(png.subarray(-8, -4).toString('ascii')).toBe('IEND')
  })

  it('compresses to the expected number of raw bytes', () => {
    const png = Buffer.from(createPlaceholderPhoto({ seed: 1, caption: 'x', width: 8, height: 4 }))
    const dataLength = png.readUInt32BE(33)
    const raw = inflateSync(png.subarray(41, 41 + dataLength))
    expect(raw.length).toBe(4 * (1 + 8 * 3))
  })

  it('is deterministic', () => {
    const make = () => createPlaceholderPhoto({ seed: 7, caption: 'Porch swing' })
    expect(make()).toEqual(make())
  })

  it('changes with the caption and the seed', () => {
    const base = createPlaceholderPhoto({ seed: 1, caption: 'a' })
    expect(createPlaceholderPhoto({ seed: 1, caption: 'b' })).not.toEqual(base)
    expect(createPlaceholderPhoto({ seed: 2, caption: 'a' })).not.toEqual(base)
  })
})
