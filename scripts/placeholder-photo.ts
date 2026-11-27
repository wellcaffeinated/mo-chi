// A small deterministic PNG for the demo seed: a soft two-colour gradient, no text.
import { crc32, deflateSync } from 'node:zlib'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const COLOR_TYPE_RGB = 2
const BIT_DEPTH = 8
export const BYTES_PER_PIXEL = 3
export const FILTER_NONE = 0
const DEFAULT_WIDTH = 640
const DEFAULT_HEIGHT = 480
const HUE_DEGREES = 360
const HUE_SPREAD_DEGREES = 50
const RGB_MAX = 255

export interface PlaceholderPhotoOptions {
  /** Picks the gradient angle; the same seed always gives the same picture. */
  seed: number
  /** Colours are derived from this text (the photo caption, or the moment title). */
  caption: string
  width?: number
  height?: number
}

type Rgb = readonly [number, number, number]

export function createPlaceholderPhoto(options: PlaceholderPhotoOptions): Uint8Array {
  const width = options.width ?? DEFAULT_WIDTH
  const height = options.height ?? DEFAULT_HEIGHT
  const [from, to] = colorPair(options.caption)
  const angle = (hashText(`${options.seed}`) % HUE_DEGREES) * (Math.PI / 180)
  const pixels = gradientPixels({ width, height, from, to, angle })
  return encodeRgbPng({ width, height, scanlines: pixels })
}

export interface RgbPngInput {
  width: number
  height: number
  /** Raw RGB rows, each starting with a PNG filter byte (0 for none). */
  scanlines: Buffer
}

export function encodeRgbPng(input: RgbPngInput): Uint8Array {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(input.width, 0)
  header.writeUInt32BE(input.height, 4)
  header.writeUInt8(BIT_DEPTH, 8)
  header.writeUInt8(COLOR_TYPE_RGB, 9)
  return new Uint8Array(
    Buffer.concat([
      PNG_SIGNATURE,
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(input.scanlines)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}

/** Two hues near each other, so the gradient stays soft. */
function colorPair(caption: string): [Rgb, Rgb] {
  const hue = hashText(caption) % HUE_DEGREES
  return [hslToRgb(hue, 0.55, 0.78), hslToRgb((hue + HUE_SPREAD_DEGREES) % HUE_DEGREES, 0.5, 0.62)]
}

function gradientPixels(options: {
  width: number
  height: number
  from: Rgb
  to: Rgb
  angle: number
}): Buffer {
  const { width, height, from, to, angle } = options
  const rowBytes = 1 + width * BYTES_PER_PIXEL
  const pixels = Buffer.alloc(rowBytes * height)
  const directionX = Math.cos(angle)
  const directionY = Math.sin(angle)
  const span = Math.abs(directionX) * width + Math.abs(directionY) * height
  for (const row of range(height)) {
    const rowStart = row * rowBytes
    pixels[rowStart] = FILTER_NONE
    for (const column of range(width)) {
      const along = (column - width / 2) * directionX + (row - height / 2) * directionY
      const mix = along / span + 0.5
      const offset = rowStart + 1 + column * BYTES_PER_PIXEL
      pixels[offset] = lerp(from[0], to[0], mix)
      pixels[offset + 1] = lerp(from[1], to[1], mix)
      pixels[offset + 2] = lerp(from[2], to[2], mix)
    }
  }
  return pixels
}

function chunk(type: string, data: Buffer): Buffer {
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(typeAndData), 0)
  return Buffer.concat([length, typeAndData, checksum])
}

function lerp(start: number, end: number, mix: number): number {
  return Math.round(start + (end - start) * mix)
}

/** FNV-1a: a small stable hash, so a caption always maps to the same colours. */
function hashText(text: string): number {
  const FnvOffset = 0x811c9dc5
  const FnvPrime = 0x01000193
  let hash = FnvOffset
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), FnvPrime) >>> 0
  }
  return hash
}

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const amount = saturation * Math.min(lightness, 1 - lightness)
  const channel = (offset: number) => {
    const sector = (offset + hue / 30) % 12
    return Math.round(
      RGB_MAX * (lightness - amount * Math.max(-1, Math.min(sector - 3, 9 - sector, 1))),
    )
  }
  return [channel(0), channel(8), channel(4)]
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index)
}
