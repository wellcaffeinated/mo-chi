// Placeholder app icons: a soft round mochi with a map pin, drawn pixel by pixel.
// Phase 4 replaces the artwork; web/public/icon.svg is the vector version of the same idea.
// Run: node scripts/generate-icons.ts
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BYTES_PER_PIXEL, encodeRgbPng, FILTER_NONE } from './placeholder-photo.ts'

type Rgb = readonly [number, number, number]

// Same values as web/src/styles/tokens.css.
const SAKURA: Rgb = [0xf6, 0xc9, 0xd0]
const SAKURA_DEEP: Rgb = [0xc8, 0x5a, 0x6e]
const SURFACE: Rgb = [0xff, 0xff, 0xff]
const INK: Rgb = [0x3b, 0x2f, 0x2f]

const SHADOW_STRENGTH = 0.1
const EDGE_SOFTNESS_PX = 1.5

const PUBLIC_DIR = join(import.meta.dirname, '..', 'web', 'public')

const ICON_TARGETS = [
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
] as const

/** A filled circle or ellipse in the unit square (0 to 1), centre and radii as fractions. */
interface Blob {
  x: number
  y: number
  rx: number
  ry: number
  color: Rgb
  alpha?: number
}

// Mirrors icon.svg (512 units), so the PNG and the SVG look alike.
const SVG_SIZE = 512
const unit = (value: number) => value / SVG_SIZE
const BLOBS: Blob[] = [
  { x: unit(256), y: unit(330), rx: unit(170), ry: unit(126), color: INK, alpha: SHADOW_STRENGTH },
  { x: unit(256), y: unit(316), rx: unit(170), ry: unit(126), color: SURFACE },
  { x: unit(206), y: unit(326), rx: unit(13), ry: unit(13), color: INK },
  { x: unit(306), y: unit(326), rx: unit(13), ry: unit(13), color: INK },
  { x: unit(176), y: unit(358), rx: unit(20), ry: unit(20), color: SAKURA },
  { x: unit(336), y: unit(358), rx: unit(20), ry: unit(20), color: SAKURA },
  { x: unit(256), y: unit(114), rx: unit(54), ry: unit(54), color: SAKURA_DEEP },
  { x: unit(256), y: unit(114), rx: unit(20), ry: unit(20), color: SURFACE },
]

/** The pin's point: a triangle under the pin head. */
const PIN_TIP = { x: unit(256), y: unit(210), halfWidth: unit(48), top: unit(140) }

function coverage(distanceInPixels: number): number {
  return Math.min(1, Math.max(0, 0.5 - distanceInPixels / EDGE_SOFTNESS_PX))
}

function mix(below: Rgb, above: Rgb, amount: number): Rgb {
  const channel = (index: 0 | 1 | 2) =>
    Math.round(below[index] * (1 - amount) + above[index] * amount)
  return [channel(0), channel(1), channel(2)]
}

function blobCoverage(blob: Blob, x: number, y: number, size: number): number {
  const scaledX = (x - blob.x) / blob.rx
  const scaledY = (y - blob.y) / blob.ry
  // Distance from the ellipse edge, in pixels, approximated by the radial overshoot.
  const radial = Math.hypot(scaledX, scaledY)
  return coverage((radial - 1) * Math.min(blob.rx, blob.ry) * size)
}

function pinTipCoverage(x: number, y: number, size: number): number {
  if (y < PIN_TIP.top || y > PIN_TIP.y) return 0
  const progress = (PIN_TIP.y - y) / (PIN_TIP.y - PIN_TIP.top)
  const halfWidth = PIN_TIP.halfWidth * progress
  return coverage((Math.abs(x - PIN_TIP.x) - halfWidth) * size)
}

function pixelColor(x: number, y: number, size: number): Rgb {
  let color = SAKURA
  for (const blob of BLOBS) {
    color = mix(color, blob.color, blobCoverage(blob, x, y, size) * (blob.alpha ?? 1))
  }
  // The pin point sits under its head and over the mochi.
  return mix(color, SAKURA_DEEP, pinTipCoverage(x, y, size))
}

/** An icon as a PNG: `size` pixels square. */
export function createIconPng(size: number): Uint8Array {
  const rowBytes = 1 + size * BYTES_PER_PIXEL
  const scanlines = Buffer.alloc(rowBytes * size)
  for (const row of Array.from({ length: size }, (_, index) => index)) {
    const rowStart = row * rowBytes
    scanlines[rowStart] = FILTER_NONE
    for (const column of Array.from({ length: size }, (_, index) => index)) {
      const [red, green, blue] = pixelColor((column + 0.5) / size, (row + 0.5) / size, size)
      const offset = rowStart + 1 + column * BYTES_PER_PIXEL
      scanlines[offset] = red
      scanlines[offset + 1] = green
      scanlines[offset + 2] = blue
    }
  }
  return encodeRgbPng({ width: size, height: size, scanlines })
}

if (import.meta.main) {
  for (const { file, size } of ICON_TARGETS) {
    writeFileSync(join(PUBLIC_DIR, file), createIconPng(size))
  }
}
