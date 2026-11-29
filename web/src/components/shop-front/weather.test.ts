import { describe, expect, it } from 'vitest'
import { createSeededRandom } from '../../lib/seeded-random.ts'
import {
  arrivalsPerFrame,
  countInSeason,
  fadeFlakeSelf,
  flakeCountAt,
  isGone,
  moveFlakeSelf,
  spawnFlake,
  sunbeamShare,
  WEATHER_KINDS,
  weatherKindAt,
  weatherKindsOf,
} from './weather.ts'

const WINTER = { from: 'winter', to: 'winter', amount: 0 } as const
const SUMMER = { from: 'summer', to: 'summer', amount: 0 } as const

describe('weatherKindAt', () => {
  it('snows in winter, rains in spring, has leaves in autumn and nothing falling in summer', () => {
    const random = createSeededRandom(1)
    expect(weatherKindAt(WINTER, random)).toBe('snow')
    expect(weatherKindAt({ from: 'spring', to: 'spring', amount: 0 }, random)).toBe('rain')
    expect(weatherKindAt({ from: 'autumn', to: 'autumn', amount: 0 }, random)).toBe('leaf')
    expect(weatherKindAt(SUMMER, random)).toBeNull()
  })

  it('brings in the next season’s weather more often as the change goes on', () => {
    const random = createSeededRandom(2)
    const kinds = Array.from({ length: 1000 }, () =>
      weatherKindAt({ from: 'autumn', to: 'winter', amount: 0.25 }, random),
    )
    const snow = kinds.filter((kind) => kind === 'snow').length
    expect(snow).toBeGreaterThan(200)
    expect(snow).toBeLessThan(300)
  })
})

describe('flakeCountAt', () => {
  it('has a season’s count, none in summer, and blends during a change', () => {
    expect(flakeCountAt(WINTER, { amount: 1 })).toBe(WEATHER_KINDS.snow.count)
    expect(flakeCountAt(SUMMER, { amount: 1 })).toBe(0)
    expect(flakeCountAt({ from: 'winter', to: 'spring', amount: 0.5 }, { amount: 1 })).toBe(
      Math.round((WEATHER_KINDS.snow.count + WEATHER_KINDS.rain.count) / 2),
    )
  })
})

describe('sunbeamShare', () => {
  it('is full in summer and fades in and out with it', () => {
    expect(sunbeamShare(SUMMER)).toBe(1)
    expect(sunbeamShare({ from: 'spring', to: 'summer', amount: 0.25 })).toBe(0.25)
    expect(sunbeamShare(WINTER)).toBe(0)
  })
})

describe('flakes', () => {
  it('fall slowly when they are snow and drift with a scroll', () => {
    const random = createSeededRandom(3)
    const flake = spawnFlake('snow', { width: 300, height: 200, random, anywhere: true })
    const { x, y } = flake
    moveFlakeSelf(flake, { frames: 1, shift: -5 })
    expect(flake.y - y).toBeLessThanOrEqual(WEATHER_KINDS.snow.fall[1])
    expect(flake.x - x).toBeLessThan(-4)
  })

  it('are gone once below the window', () => {
    const random = createSeededRandom(4)
    const flake = spawnFlake('rain', { width: 300, height: 200, random, anywhere: false })
    expect(isGone(flake, { width: 300, height: 200 })).toBe(false)
    flake.y = 260
    expect(isGone(flake, { width: 300, height: 200 })).toBe(true)
  })
})

describe('fading', () => {
  it('fades out a flake whose season has gone, so none linger into the next', () => {
    const random = createSeededRandom(5)
    const flake = spawnFlake('snow', { width: 300, height: 200, random, anywhere: false })
    const spring = weatherKindsOf({ from: 'spring', to: 'spring', amount: 0 })
    for (const _frame of Array.from({ length: 60 })) {
      fadeFlakeSelf(flake, { frames: 1, kinds: spring })
    }
    expect(flake.opacity).toBe(0)
    expect(isGone(flake, { width: 300, height: 200 })).toBe(true)
  })

  it('fades in a flake scattered through the window when the weather starts', () => {
    const random = createSeededRandom(6)
    const flake = spawnFlake('leaf', { width: 300, height: 200, random, anywhere: true })
    expect(flake.opacity).toBeLessThan(0.1)
    expect(isGone(flake, { width: 300, height: 200 })).toBe(false)
    fadeFlakeSelf(flake, {
      frames: 10,
      kinds: weatherKindsOf({ from: 'autumn', to: 'autumn', amount: 0 }),
    })
    expect(flake.opacity).toBeGreaterThan(0.1)
  })

  it('keeps both kinds during a change of season', () => {
    expect([...weatherKindsOf({ from: 'autumn', to: 'winter', amount: 0.5 })]).toEqual([
      'leaf',
      'snow',
    ])
  })
})

describe('arrivalsPerFrame', () => {
  it('fills the air in about the time one flake takes to fall through the window', () => {
    const height = 400
    const rate = arrivalsPerFrame(
      { from: 'spring', to: 'spring', amount: 0 },
      { amount: 1, height },
    )
    const meanFall = (WEATHER_KINDS.rain.fall[0] + WEATHER_KINDS.rain.fall[1]) / 2
    expect(rate * (height / meanFall)).toBeCloseTo(WEATHER_KINDS.rain.count)
  })

  it('brings nothing in summer', () => {
    expect(arrivalsPerFrame(SUMMER, { amount: 1, height: 400 })).toBe(0)
  })
})

describe('arrivals', () => {
  it('start right at the top edge of the window', () => {
    const flake = spawnFlake('snow', {
      width: 300,
      height: 200,
      random: createSeededRandom(7),
      anywhere: false,
    })
    expect(flake.y).toBeLessThanOrEqual(0)
    expect(flake.y).toBeGreaterThanOrEqual(-WEATHER_KINDS.snow.size[1])
  })
})

describe('countInSeason', () => {
  it('leaves out flakes fading after their season, so new weather is not held back', () => {
    const spawn = (kind: 'snow' | 'rain') =>
      spawnFlake(kind, { width: 300, height: 200, random: createSeededRandom(3), anywhere: false })
    const flakes = [spawn('snow'), spawn('snow'), spawn('rain')]
    expect(countInSeason(flakes, new Set(['rain']))).toBe(1)
  })
})
