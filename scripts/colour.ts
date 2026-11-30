// Pure colour maths and a CSS colour parser for mo-chi's design tokens (plan section 8):
// the kinds of colour value web/src/styles/tokens.css actually writes — #hex, rgb()/rgba(),
// oklch(), var() chains, color-mix(in srgb, ...) including composites with transparent, and
// relative oklch(from ...) colours with calc() channels — converted to sRGB here (the oklch
// maths is implemented below, no library), plus WCAG 2.x contrast ratios. No file access, no
// dependencies; scripts/contrast-audit.ts feeds it the token sheet.
//
// The audit's pair list (scripts/contrast-pairs.ts) also uses one operator of our own:
// over(foreground, background), alpha compositing one colour over another, for backgrounds
// that are themselves layered (a translucent pill on the wall, a label's halo on the case).

/** sRGB, channels 0-1 as drawn (gamma-encoded), alpha 0-1. */
export interface Colour {
  r: number
  g: number
  b: number
  a: number
}

/** Reads a custom property's raw value by its name without the leading `--`. */
export type VarResolver = (name: string) => string | undefined

/** WCAG 2.x text size classes: large is >= 24px, or >= 18.66px bold. */
export type TextSize = 'normal' | 'large'

export const AA_NORMAL_THRESHOLD = 4.5
export const AA_LARGE_THRESHOLD = 3

export function aaThreshold(size: TextSize): number {
  return size === 'large' ? AA_LARGE_THRESHOLD : AA_NORMAL_THRESHOLD
}

export function passesAa(ratio: number, size: TextSize): boolean {
  return ratio >= aaThreshold(size)
}

// -- The sheet: custom-property declarations in a CSS file, comments stripped. ------------

export type TokenSheet = ReadonlyMap<string, string>

export function parseTokenSheet(css: string): TokenSheet {
  const sheet = new Map<string, string>()
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const declaration = /--([a-zA-Z0-9-]+)\s*:\s*([^;{}]+)/g
  for (const match of withoutComments.matchAll(declaration)) {
    const name = match[1]
    const value = match[2]
    if (name !== undefined && value !== undefined) sheet.set(name, value.trim())
  }
  return sheet
}

export function createTokenResolver(sheet: TokenSheet): VarResolver {
  return (name) => sheet.get(name)
}

// -- Parsing a colour expression. -----------------------------------------------------------

/**
 * Parses a CSS colour expression. Returns undefined for anything that is not a colour
 * (sizes, fonts, shadows, gradients) or that cannot be resolved — never throws, so a bad
 * token shows up as a missing pair in the audit rather than a crash.
 */
export function parseColour(value: string, resolve: VarResolver): Colour | undefined {
  return parseValue(normalize(value), resolve, new Set())
}

/** over(a, b): colour a painted over opaque colour b (source-over compositing). */
export function compositeOver(fore: Colour, back: Colour): Colour {
  const a = fore.a + back.a * (1 - fore.a)
  const mix = (f: number, b: number) => f * fore.a + b * back.a * (1 - fore.a)
  return {
    r: a === 0 ? 0 : mix(fore.r, back.r) / a,
    g: a === 0 ? 0 : mix(fore.g, back.g) / a,
    b: a === 0 ? 0 : mix(fore.b, back.b) / a,
    a,
  }
}

// -- WCAG contrast. --------------------------------------------------------------------------

/** WCAG 2.x relative luminance of a colour; its alpha is ignored. */
export function relativeLuminance(colour: Colour): number {
  const linear = (channel: number) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  return 0.2126 * linear(colour.r) + 0.7152 * linear(colour.g) + 0.0722 * linear(colour.b)
}

export function contrastRatio(one: Colour, other: Colour): number {
  const l1 = relativeLuminance(one)
  const l2 = relativeLuminance(other)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function formatHex(colour: Colour): string {
  const channel = (value: number) =>
    Math.round(Math.min(Math.max(value, 0), 1) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${channel(colour.r)}${channel(colour.g)}${channel(colour.b)}`
}

// -- The parser itself. All helpers below are file-private. ---------------------------------

function normalize(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function parseValue(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const direct = parseDirect(src, resolve, seen)
  if (direct) return direct
  if (src.startsWith('var(')) return parseVar(src, resolve, seen)
  return undefined
}

/** Colours that stand on their own, without var() at the top. */
function parseDirect(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  if (src === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  if (src === 'black') return { r: 0, g: 0, b: 0, a: 1 }
  if (src === 'white') return { r: 1, g: 1, b: 1, a: 1 }
  if (src.startsWith('#')) return parseHex(src)
  const fn = matchFunction(src, 'rgb') ?? matchFunction(src, 'rgba')
  if (fn) return parseRgb(fn)
  if (matchFunction(src, 'oklch')) return parseOklch(src, resolve, seen)
  if (matchFunction(src, 'color-mix')) return parseColorMix(src, resolve, seen)
  if (matchFunction(src, 'over')) return parseOver(src, resolve, seen)
  return undefined
}

function parseVar(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const inner = src.slice('var('.length, -1)
  const comma = splitTopLevel(inner, ',')[0]
  const name = (comma ?? inner).trim()
  if (!name.startsWith('--') || seen.has(name)) return undefined
  const nextSeen = new Set(seen)
  nextSeen.add(name)
  const value = resolve(name.slice(2))
  if (value !== undefined) {
    const parsed = parseValue(normalize(value), resolve, nextSeen)
    if (parsed) return parsed
  }
  const fallback = splitTopLevel(inner, ',')[1]
  return fallback ? parseValue(fallback.trim(), resolve, nextSeen) : undefined
}

function parseHex(src: string): Colour | undefined {
  const digits = src.slice(1)
  if (![3, 4, 6, 8].includes(digits.length) || !/^[0-9a-fA-F]+$/.test(digits)) return undefined
  const pairAt = (index: number) => parseInt(digits.slice(index * 2, index * 2 + 2), 16) / 255
  if (digits.length === 6 || digits.length === 8) {
    return { r: pairAt(0), g: pairAt(1), b: pairAt(2), a: digits.length === 8 ? pairAt(3) : 1 }
  }
  const digitAt = (index: number) => parseInt(digits[index] ?? '', 16) / 15
  return { r: digitAt(0), g: digitAt(1), b: digitAt(2), a: digits.length === 4 ? digitAt(3) : 1 }
}

function parseRgb(inner: string): Colour | undefined {
  const [body, alphaPart] = splitTopLevel(inner, '/')
  if (body === undefined) return undefined
  const commaParts = splitTopLevel(body, ',')
  const parts = (commaParts.length > 1 ? commaParts : splitTopLevel(body, ' '))
    .map((part) => part.trim())
    .filter((part) => part !== '')
  if (parts.length !== 3) return undefined
  const channels: number[] = []
  for (const part of parts) {
    const channel = parseChannel(part.trim(), 255)
    if (channel === undefined) return undefined
    channels.push(channel)
  }
  const alpha = alphaPart === undefined ? 1 : parseAlpha(alphaPart.trim())
  if (alpha === undefined) return undefined
  const [r, g, b] = channels
  if (r === undefined || g === undefined || b === undefined) return undefined
  return { r, g, b, a: alpha }
}

// -- oklch, literal and relative. -----------------------------------------------------------

/**
 * oklch(L C H / alpha), and the relative form oklch(from <colour> <L> <C> <H> / <alpha>)
 * where each channel is a number, a percentage, the keywords l/c/h (the origin colour's
 * channels) or a calc() over those — the forms tokens.css writes.
 */
function parseOklch(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const inner = matchFunction(src, 'oklch')
  if (!inner) return undefined
  const afterFrom = inner.startsWith('from ') ? inner.slice('from '.length) : undefined
  const origin = afterFrom === undefined ? undefined : parseOriginColour(afterFrom, resolve, seen)
  if (afterFrom !== undefined && !origin) return undefined
  const base = origin ? srgbToOklch(origin) : { l: 0, c: 0, h: 0, a: 1 }
  const channels = afterFrom === undefined ? inner : afterFrom.slice(originEnd(afterFrom))
  return oklchFromChannels(normalize(channels), base, resolve, seen)
}

/** The origin colour of a relative oklch: the first token of the rest, as a colour. */
function parseOriginColour(
  rest: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const end = originEnd(rest)
  return parseValue(rest.slice(0, end).trim(), resolve, seen)
}

/** Where the origin colour ends: the first top-level whitespace (var(...) may contain spaces). */
function originEnd(rest: string): number {
  let depth = 0
  for (const [index, char] of [...rest].entries()) {
    if (char === '(') depth += 1
    else if (char === ')') depth -= 1
    else if (depth === 0 && /\s/.test(char)) return index
  }
  return rest.length
}

/** The oklch coordinates of a colour: L and C in CSS's own units (L 0-1), H in degrees. */
export interface OklchChannels {
  l: number
  c: number
  h: number
  a: number
}

function oklchFromChannels(
  src: string,
  base: OklchChannels,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const [channelPart, alphaPart] = splitTopLevel(src, '/')
  const keywords: Record<string, Scalar> = {
    l: { value: base.l, unit: 'none' },
    c: { value: base.c, unit: 'none' },
    h: { value: base.h, unit: 'deg' },
  }
  const parts = splitTopLevel(channelPart ?? '', ' ')
    .map((part) => part.trim())
    .filter((part) => part !== '')
  if (parts.length !== 3) return undefined
  const [lightness, chroma, hue] = parts.map((part) =>
    evaluateScalar(part.trim(), keywords, resolve, seen),
  )
  if (!lightness || !chroma || !hue) return undefined
  const l = lightness.unit === '%' ? lightness.value / 100 : lightness.value
  const c = chroma.unit === '%' ? (chroma.value / 100) * 0.4 : chroma.value
  // A hue is degrees whether or not the unit is spelled out; a percentage is never a hue.
  const h = hue.unit === '%' ? NaN : hue.value
  const a = alphaPart === undefined ? 1 : parseAlpha(alphaPart.trim())
  if (Number.isNaN(h)) return undefined
  if (a === undefined) return undefined
  return oklchToSrgb(l, c, h, a)
}

/** L and C in CSS's own units (L 0-1, C 0-0.4ish), H in degrees. */
export function oklchToSrgb(l: number, c: number, hDegrees: number, a: number): Colour {
  const hue = (hDegrees * Math.PI) / 180
  const aLab = c * Math.cos(hue)
  const bLab = c * Math.sin(hue)
  const l_ = l + 0.3963377774 * aLab + 0.2158037573 * bLab
  const m_ = l - 0.1055613458 * aLab - 0.0638541728 * bLab
  const s_ = l - 0.0894841775 * aLab - 1.291485548 * bLab
  const lCubic = l_ ** 3
  const mCubic = m_ ** 3
  const sCubic = s_ ** 3
  const r = 4.0767416621 * lCubic - 3.3077115913 * mCubic + 0.2309699292 * sCubic
  const g = -1.2684380046 * lCubic + 2.6097574011 * mCubic - 0.3413193965 * sCubic
  const b = -0.0041960863 * lCubic - 0.7034186147 * mCubic + 1.707614701 * sCubic
  const encode = (channel: number) => {
    const clamped = Math.min(Math.max(channel, 0), 1)
    return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055
  }
  return { r: encode(r), g: encode(g), b: encode(b), a }
}

/** The oklch coordinates of an sRGB colour, for relative colours' l/c/h channels. */
export function srgbToOklch(colour: Colour): OklchChannels {
  const decode = (channel: number) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  const r = decode(colour.r)
  const g = decode(colour.g)
  const b = decode(colour.b)
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)
  const lightness = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  const hue = (Math.atan2(bLab, a) * 180) / Math.PI
  return { l: lightness, c: Math.hypot(a, bLab), h: hue, a: colour.a }
}

// -- color-mix(in srgb, ...). ---------------------------------------------------------------

/**
 * color-mix(in srgb, <colour> [<percentage>]?, <colour> [<percentage>]?). Percentages may be
 * literals, var() references to percentage tokens, or calc() over those; a missing percentage
 * is 1 minus the other (the sheet always mixes to a whole). Mixing interpolates premultiplied
 * sRGB, so mixing with transparent keeps the colour and lowers the alpha.
 */
function parseColorMix(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const inner = matchFunction(src, 'color-mix')
  if (!inner) return undefined
  const comma = inner.indexOf(',')
  if (!inner.startsWith('in srgb') || comma < 0) return undefined
  const parts = splitTopLevel(inner.slice(comma + 1), ',')
  if (parts.length !== 2) return undefined
  const one = parseMixPart(parts[0] ?? '', resolve, seen)
  const other = parseMixPart(parts[1] ?? '', resolve, seen)
  if (!one || !other) return undefined
  const p1 = one.percentage ?? (other.percentage === undefined ? 0.5 : 1 - other.percentage)
  const p2 = other.percentage ?? (one.percentage === undefined ? 0.5 : 1 - one.percentage)
  if (p1 + p2 <= 0) return undefined
  const w1 = p1 / (p1 + p2)
  const w2 = p2 / (p1 + p2)
  const mixed = (channel: (colour: Colour) => number) => {
    const numerator =
      w1 * channel(one.colour) * one.colour.a + w2 * channel(other.colour) * other.colour.a
    const denominator = w1 * one.colour.a + w2 * other.colour.a
    return denominator === 0 ? 0 : numerator / denominator
  }
  return {
    r: mixed((colour) => colour.r),
    g: mixed((colour) => colour.g),
    b: mixed((colour) => colour.b),
    a: w1 * one.colour.a + w2 * other.colour.a,
  }
}

interface MixPart {
  colour: Colour
  percentage?: number
}

function parseMixPart(
  part: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): MixPart | undefined {
  const words = splitTopLevel(part, ' ')
    .map((word) => word.trim())
    .filter((word) => word !== '')
  let percentage: number | undefined
  let colourWords = words
  const last = words.at(-1)
  if (last !== undefined && words.length > 1 && looksLikePercentage(last)) {
    const scalar = evaluateScalar(last, {}, resolve, seen)
    if (scalar && scalar.unit === '%') {
      percentage = scalar.value / 100
      colourWords = words.slice(0, -1)
    }
  }
  const colour = parseValue(colourWords.join(' ').trim(), resolve, seen)
  if (!colour) return undefined
  return { colour, percentage }
}

function looksLikePercentage(word: string): boolean {
  return /^-?[\d.]+%$/.test(word) || word.startsWith('var(') || word.startsWith('calc(')
}

// -- over(a, b): the audit's own layering operator, used by the pair list. ------------------

function parseOver(
  src: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Colour | undefined {
  const inner = matchFunction(src, 'over')
  if (!inner) return undefined
  const parts = splitTopLevel(inner, ',')
  if (parts.length !== 2) return undefined
  const fore = parseValue((parts[0] ?? '').trim(), resolve, seen)
  const back = parseValue((parts[1] ?? '').trim(), resolve, seen)
  if (!fore || !back) return undefined
  return compositeOver(fore, back)
}

// -- Small parsing helpers. ------------------------------------------------------------------

/** The inside of `name(...)`, or undefined if src is not that function call. */
function matchFunction(src: string, name: string): string | undefined {
  if (!src.startsWith(`${name}(`) || !src.endsWith(')')) return undefined
  return src.slice(name.length + 1, -1).trim()
}

/** Splits on a one-character separator at paren depth 0, keeping whitespace as written. */
function splitTopLevel(src: string, separator: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const char of src) {
    if (char === '(') depth += 1
    else if (char === ')') depth -= 1
    if (depth === 0 && char === separator) {
      parts.push(current)
      current = ''
    } else {
      current += char
    }
  }
  parts.push(current)
  return parts
}

/** A number 0-1 or a percentage, as an alpha value. */
function parseAlpha(part: string): number | undefined {
  const scalar = parseScalarAtom(part)
  if (scalar) return scalar.unit === '%' ? scalar.value / 100 : scalar.value
  return undefined
}

/** A colour channel: 0-255, or a percentage of 255. */
function parseChannel(part: string, max: number): number | undefined {
  const scalar = parseScalarAtom(part)
  if (!scalar) return undefined
  const value = scalar.unit === '%' ? (scalar.value / 100) * max : scalar.value
  return Math.min(Math.max(value / max, 0), 1)
}

// -- calc() and bare scalars: numbers, percentages, degrees, keywords, var() references. ----

interface Scalar {
  value: number
  unit: 'none' | '%' | 'deg'
}

/**
 * Evaluates one channel or percentage expression: a bare number/percentage, a keyword from
 * `keywords` (l, c, h), a var() reference, or a calc() over + - * / of those.
 */
function evaluateScalar(
  src: string,
  keywords: Record<string, Scalar>,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Scalar | undefined {
  const calc = matchFunction(src, 'calc')
  const body = calc ?? src
  const words = tokenize(body)
  if (words.length === 0) return undefined
  const parser = createScalarParser(words, keywords, resolve, seen)
  const result = parser.parseExpression()
  if (result === undefined || !parser.atEnd()) return undefined
  return result
}

type Token =
  | { kind: 'number'; value: number; unit: Scalar['unit'] }
  | { kind: 'name'; name: string }
  | { kind: 'op'; op: string }

function tokenize(src: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  while (index < src.length) {
    const char = src[index]
    if (char === undefined || /\s/.test(char)) {
      index += 1
      continue
    }
    if (/[0-9.]/.test(char)) {
      const number = /^[\d.]+(?:e-?\d+)?/.exec(src.slice(index))
      const text = number?.[0] ?? ''
      index += text.length
      const unitMatch = /^(%|deg)/.exec(src.slice(index))
      const unitText = unitMatch?.[0] ?? ''
      index += unitText.length
      const value = Number.parseFloat(text)
      if (Number.isNaN(value)) return []
      const unit: Scalar['unit'] = unitText === '%' ? '%' : unitText === 'deg' ? 'deg' : 'none'
      tokens.push({ kind: 'number', value, unit })
      continue
    }
    if (/[a-zA-Z]/.test(char)) {
      const name = /^[a-zA-Z]+/.exec(src.slice(index))
      const text = name?.[0] ?? ''
      index += text.length
      if (text === 'var') {
        const call = /^\([^)]*\)/.exec(src.slice(index))
        const inner = call?.[0] ?? ''
        index += inner.length
        tokens.push({ kind: 'name', name: `var${inner}` })
      } else {
        tokens.push({ kind: 'name', name: text })
      }
      continue
    }
    if ('+-*/()'.includes(char)) {
      tokens.push({ kind: 'op', op: char })
      index += 1
      continue
    }
    return []
  }
  return tokens
}

/** A tiny recursive-descent parser over the tokens above; factories, not a class. */
function createScalarParser(
  tokens: readonly Token[],
  keywords: Record<string, Scalar>,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
) {
  let position = 0
  const peek = () => tokens[position]
  const atEnd = () => position >= tokens.length

  function nextOperator(op: string): boolean {
    const token = peek()
    if (token === undefined || token.kind !== 'op' || token.op !== op) return false
    position += 1
    return true
  }

  function parseExpression(): Scalar | undefined {
    let left: Scalar | undefined = parseTerm()
    if (left === undefined) return undefined
    while (true) {
      const token = peek()
      if (token === undefined || token.kind !== 'op' || (token.op !== '+' && token.op !== '-'))
        break
      const op = token.op
      position += 1
      const right = parseTerm()
      if (right === undefined) return undefined
      if (left.unit !== right.unit) return undefined
      left = {
        value: op === '+' ? left.value + right.value : left.value - right.value,
        unit: left.unit,
      }
    }
    return left
  }

  function parseTerm(): Scalar | undefined {
    let left: Scalar | undefined = parseFactor()
    if (left === undefined) return undefined
    while (true) {
      const token = peek()
      if (token === undefined || token.kind !== 'op' || (token.op !== '*' && token.op !== '/'))
        break
      const op = token.op
      position += 1
      const right = parseFactor()
      if (right === undefined) return undefined
      if (op === '*') {
        left = {
          value: left.value * right.value,
          unit: left.unit === 'none' ? right.unit : left.unit,
        }
      } else {
        if (right.value === 0) return undefined
        left = {
          value: left.value / right.value,
          unit: left.unit === 'none' ? right.unit : left.unit,
        }
      }
    }
    return left
  }

  function parseFactor(): Scalar | undefined {
    const token = peek()
    if (token === undefined) return undefined
    if (token.kind === 'op' && token.op === '-') {
      position += 1
      const operand = parseFactor()
      return operand === undefined ? undefined : { value: -operand.value, unit: operand.unit }
    }
    if (token.kind === 'op' && token.op === '(') {
      position += 1
      const inner = parseExpression()
      if (inner === undefined || !nextOperator(')')) return undefined
      return inner
    }
    if (token.kind === 'number') {
      position += 1
      return { value: token.value, unit: token.unit }
    }
    if (token.kind === 'name') {
      position += 1
      if (token.name === 'none') return { value: 0, unit: 'none' }
      if (token.name.startsWith('var(')) {
        return resolveVarScalar(token.name, resolve, seen)
      }
      return keywords[token.name]
    }
    return undefined
  }

  return { parseExpression, atEnd }
}

/** var(--x) inside a calc or a percentage slot: the token's value, as a scalar. */
function resolveVarScalar(
  call: string,
  resolve: VarResolver,
  seen: ReadonlySet<string>,
): Scalar | undefined {
  const inner = call.slice('var('.length, -1)
  const name = splitTopLevel(inner, ',')[0]?.trim() ?? ''
  if (!name.startsWith('--') || seen.has(name)) return undefined
  const value = resolve(name.slice(2))
  if (value === undefined) return undefined
  const nextSeen = new Set(seen)
  nextSeen.add(name)
  if (parseValue(normalize(value), resolve, nextSeen)) {
    // A var() that names a colour cannot stand in a scalar slot.
    return undefined
  }
  return parseScalarAtom(normalize(value))
}

/** A lone number, percentage or degree, with no operators. */
function parseScalarAtom(src: string): Scalar | undefined {
  const match = /^(-?[\d.]+(?:e-?\d+)?)(%|deg)?$/.exec(src)
  if (!match) return undefined
  const value = Number.parseFloat(match[1] ?? '')
  if (Number.isNaN(value)) return undefined
  const unitText = match[2] ?? ''
  const unit: Scalar['unit'] = unitText === '%' ? '%' : unitText === 'deg' ? 'deg' : 'none'
  return { value, unit }
}
