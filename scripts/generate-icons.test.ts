import { describe, expect, it } from 'vitest'
import { createIconPng } from './generate-icons.ts'

describe('createIconPng', () => {
  it('makes a square PNG of the requested size', () => {
    const png = Buffer.from(createIconPng(64))
    expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([64, 64])
  })

  it('is deterministic', () => {
    expect(createIconPng(32)).toEqual(createIconPng(32))
  })
})
