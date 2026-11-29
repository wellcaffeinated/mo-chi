import { describe, expect, it } from 'vitest'
import { fitWithin, isWithinUploadLimit, jpegFilename, MAX_PHOTO_BYTES } from './photo-resize.ts'

describe('fitWithin', () => {
  it('leaves small photos alone', () => {
    expect(fitWithin({ width: 800, height: 600 })).toEqual({ width: 800, height: 600 })
    expect(fitWithin({ width: 2560, height: 1000 })).toEqual({ width: 2560, height: 1000 })
  })

  it('scales landscape and portrait photos so the longest side is 2560', () => {
    expect(fitWithin({ width: 5120, height: 2880 })).toEqual({ width: 2560, height: 1440 })
    expect(fitWithin({ width: 3000, height: 4000 })).toEqual({ width: 1920, height: 2560 })
  })

  it('never produces a zero side', () => {
    expect(fitWithin({ width: 100000, height: 1 })).toEqual({ width: 2560, height: 1 })
  })
})

describe('jpegFilename', () => {
  it('swaps the extension', () => {
    expect(jpegFilename('IMG_001.HEIC')).toBe('IMG_001.jpg')
    expect(jpegFilename('trip.final.png')).toBe('trip.final.jpg')
    expect(jpegFilename('noext')).toBe('noext.jpg')
  })
})

describe('isWithinUploadLimit', () => {
  it('allows up to 20 MB and no more', () => {
    expect(isWithinUploadLimit({ size: MAX_PHOTO_BYTES })).toBe(true)
    expect(isWithinUploadLimit({ size: MAX_PHOTO_BYTES + 1 })).toBe(false)
  })
})
