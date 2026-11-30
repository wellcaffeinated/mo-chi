// Tests for the colour maths and the CSS colour parser: the contrast ratios against known
// WCAG values, and the parser against the tricky lines that actually appear in
// web/src/styles/tokens.css (quoted below so a change there that breaks the parser shows up
// here first). Expected oklch values were computed with an independent implementation of the
// CSS Color 4 matrices, so they check ours rather than repeat them.
import { expect, test } from 'vitest'
import {
  aaThreshold,
  type Colour,
  compositeOver,
  contrastRatio,
  createTokenResolver,
  formatHex,
  parseColour,
  parseTokenSheet,
  passesAa,
  type VarResolver,
} from './colour.ts'

// The real lines from web/src/styles/tokens.css the parser has to handle, as a sheet.
const SHEET = parseTokenSheet(`
  /* mo-chi's palette: ... the rice white of a mochi, the pink of its filling, the
     matcha and kinako it comes with. (A real comment, quoted from the file.) */
  --color-rice: #fbf7f0;
  --color-surface: #ffffff;
  --color-ink: #3b2f2f;
  --color-ink-soft: #7a6a66;
  --wallpaper: #e3e7e1;
  --shop-wall: var(--wallpaper);
  --case-back: var(--wallpaper);
  --mochi-blush: rgb(236 116 140 / 55%);
  --case-month-label-halo: rgb(255 252 244 / 85%);
  --shadow-soft: 0 2px 10px rgb(59 47 47 / 8%);
  --wallpaper-fibres: linear-gradient(
    to top right,
    transparent calc(50% - 1.1px),
    rgb(255 255 255 / 45%) calc(50% + 1.1px)
  );
  --ivory-ink: oklch(45% 0.035 80);
  --case-trim: #ff99c0;
  --noren-softening: 0.5;
  --noren: oklch(from var(--case-trim) l calc(c * var(--noren-softening)) h);
  --noren-dark: color-mix(in srgb, var(--noren), black 15%);
  --noren-mark: color-mix(in srgb, var(--noren), black 62%);
  --case-ink: var(--ivory-ink);
  --case-month-label: color-mix(in srgb, var(--case-ink) 75%, transparent);
  --wall-seg-ink: var(--ivory-ink);
  --wall-seg-bg: color-mix(in srgb, var(--ivory-light) 65%, transparent);
  --ivory-light: #fffcf4;
  --curtain: #c7ebe8;
  --curtain-fold-shade: 24%;
  --curtain-dark: color-mix(in srgb, var(--curtain), black var(--curtain-fold-shade));
  --wall-seg-on-lightening: 0.07;
  --wall-seg-on-softening: 0.45;
  --wall-seg-on-bg: oklch(
    from var(--case-trim) calc(l + var(--wall-seg-on-lightening))
      calc(c * var(--wall-seg-on-softening)) h
  );
`)

const resolve: VarResolver = createTokenResolver(SHEET)

function parsed(value: string): Colour {
  const colour = parseColour(value, resolve)
  if (!colour) throw new Error(`did not parse as a colour: ${value}`)
  return colour
}

// -- Known contrast ratios (WCAG 2.x published values). --------------------------------------

test('black on white and white on black are 21:1', () => {
  expect(contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, { r: 1, g: 1, b: 1, a: 1 })).toBeCloseTo(21, 2)
  expect(contrastRatio({ r: 1, g: 1, b: 1, a: 1 }, { r: 0, g: 0, b: 0, a: 1 })).toBeCloseTo(21, 2)
})

test('#767676 on white passes AA for normal text, #777777 does not', () => {
  expect(contrastRatio(parsed('#767676'), parsed('#ffffff'))).toBeCloseTo(4.54, 2)
  expect(contrastRatio(parsed('#777777'), parsed('#ffffff'))).toBeCloseTo(4.48, 2)
})

test('large text has the 3:1 threshold: #999999 on white fails, #888888 passes', () => {
  expect(contrastRatio(parsed('#999999'), parsed('#ffffff'))).toBeCloseTo(2.85, 2)
  expect(contrastRatio(parsed('#888888'), parsed('#ffffff'))).toBeCloseTo(3.54, 2)
  expect(aaThreshold('large')).toBe(3)
  expect(aaThreshold('normal')).toBe(4.5)
  expect(passesAa(3.1, 'large')).toBe(true)
  expect(passesAa(3.1, 'normal')).toBe(false)
})

test('a translucent text colour composites over its background, as the browser paints it', () => {
  const halfBlack = parsed('rgb(0 0 0 / 50%)')
  const overWhite = compositeOver(halfBlack, { r: 1, g: 1, b: 1, a: 1 })
  expect(overWhite).toEqual({ r: 0.5, g: 0.5, b: 0.5, a: 1 })
  // 50% black over white is #808080; on white that is 3.98:1 (WCAG's worked example gives
  // #808080 vs #ffffff = 3.975).
  expect(contrastRatio(overWhite, { r: 1, g: 1, b: 1, a: 1 })).toBeCloseTo(3.98, 2)
})

// -- The parser against real tokens.css lines. ----------------------------------------------

test('hex literals and var() chains resolve', () => {
  expect(formatHex(parsed('var(--color-rice)'))).toBe('#fbf7f0')
  expect(formatHex(parsed('var(--shop-wall)'))).toBe('#e3e7e1')
  expect(parsed('var(--case-back)')).toEqual(parsed('var(--wallpaper)'))
})

test('rgb() with a percentage alpha parses', () => {
  expect(parsed('var(--mochi-blush)')).toEqual({
    r: 236 / 255,
    g: 116 / 255,
    b: 140 / 255,
    a: 0.55,
  })
  expect(parsed('var(--case-month-label-halo)')).toEqual({
    r: 1,
    g: 252 / 255,
    b: 244 / 255,
    a: 0.85,
  })
})

test('a literal oklch() converts to sRGB (independently computed)', () => {
  // oklch(45% 0.035 80) is the sheet's ivory ink, about #60533f.
  const ink = parsed('var(--ivory-ink)')
  expect(ink.r).toBeCloseTo(0.375, 3)
  expect(ink.g).toBeCloseTo(0.327, 3)
  expect(ink.b).toBeCloseTo(0.248, 3)
  expect(ink.a).toBe(1)
})

test('a relative oklch() with a calc() channel resolves its origin and var()', () => {
  // --noren: oklch(from var(--case-trim) l calc(c * var(--noren-softening)) h)
  const noren = parsed('var(--noren)')
  expect(noren.r).toBeCloseTo(0.8804, 3)
  expect(noren.g).toBeCloseTo(0.677, 3)
  expect(noren.b).toBeCloseTo(0.7475, 3)
})

test('a relative oklch() written across several lines parses', () => {
  // The sheet's --wall-seg-on-bg, a multi-line declaration: lighter and softer than the trim.
  const chosen = parsed('var(--wall-seg-on-bg)')
  expect(chosen.r).toBeCloseTo(0.9592, 3)
  expect(chosen.g).toBeCloseTo(0.7712, 3)
  expect(chosen.b).toBeCloseTo(0.8353, 3)
})

test('color-mix with transparent keeps the colour and lowers the alpha', () => {
  const label = parsed('var(--case-month-label)')
  const ink = parsed('var(--case-ink)')
  expect(label.r).toBeCloseTo(ink.r, 5)
  expect(label.g).toBeCloseTo(ink.g, 5)
  expect(label.b).toBeCloseTo(ink.b, 5)
  expect(label.a).toBeCloseTo(0.75, 5)
})

test('color-mix with black interpolates premultiplied sRGB', () => {
  const dark = parsed('var(--noren-dark)')
  const noren = parsed('var(--noren)')
  expect(dark.r).toBeCloseTo(noren.r * 0.85, 4)
  expect(dark.g).toBeCloseTo(noren.g * 0.85, 4)
  expect(dark.b).toBeCloseTo(noren.b * 0.85, 4)
  expect(dark.a).toBe(1)
})

test('color-mix percentages can come from var() tokens', () => {
  // --curtain-dark: color-mix(in srgb, var(--curtain), black var(--curtain-fold-shade))
  const dark = parsed('var(--curtain-dark)')
  const curtain = parsed('var(--curtain)')
  expect(dark.r).toBeCloseTo(curtain.r * 0.76, 4)
  expect(dark.a).toBe(1)
})

test('over() layers a translucent colour over an opaque one, as the pair list does', () => {
  // The wall's segmented pill: ivory-light at 65% over the wallpaper.
  const pill = parsed('over(var(--wall-seg-bg), var(--shop-wall))')
  expect(pill.a).toBe(1)
  expect(pill.r).toBeCloseTo(0.65 + 0.35 * (227 / 255), 4)
  expect(formatHex(pill)).toBe('#f5f5ed')
})

test('anything that is not a colour is undefined, not an error', () => {
  expect(parseColour('var(--shadow-soft)', resolve)).toBeUndefined()
  expect(parseColour('var(--wallpaper-fibres)', resolve)).toBeUndefined()
  expect(parseColour('19px', resolve)).toBeUndefined()
})

test('a var() cycle or a missing token is undefined, and never loops', () => {
  const cyclical = parseTokenSheet('--a: var(--b); --b: var(--a);')
  const cycleResolve = createTokenResolver(cyclical)
  expect(parseColour('var(--a)', cycleResolve)).toBeUndefined()
  expect(parseColour('var(--not-a-token)', resolve)).toBeUndefined()
})

test('the curated pair list resolves against the quoted sheet', async () => {
  // The audit reads the real tokens.css at run time and reports any pair it cannot resolve as
  // an ERROR row (and exits non-zero); here the pair list itself must at least be well-formed
  // and resolve its non-trivial expressions against the real lines quoted above.
  const { CONTRAST_PAIRS } = await import('./contrast-pairs.ts')
  expect(CONTRAST_PAIRS.length).toBeGreaterThan(30)
  for (const pair of CONTRAST_PAIRS) {
    expect(pair.pair.length, pair.pair).toBeGreaterThan(0)
    expect(pair.where.length, pair.pair).toBeGreaterThan(0)
    expect(['normal', 'large'], pair.pair).toContain(pair.size)
    // The wall's segmented pill pair is the pair list's layered case: it must resolve.
    if (pair.pair === 'View choice on the pill') {
      expect(parseColour(pair.text, resolve), pair.pair).toBeDefined()
      expect(parseColour(pair.background, resolve), pair.pair).toBeDefined()
    }
  }
})
