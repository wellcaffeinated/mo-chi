<script lang="ts">
  // The falling weather outside (weather.ts): snow, a sunshower or leaves on a canvas behind
  // the shop wall, so it only shows through the windows. It is outside with the land, so a
  // scroll carries it past at the land's speed. Reduced motion turns it off.
  import { untrack } from 'svelte'
  import type { SeasonStep } from '../../lib/seasons.ts'
  import {
    arrivalsPerFrame,
    countInSeason,
    type Flake,
    fadeFlakeSelf,
    flakeCountAt,
    isGone,
    moveFlakeSelf,
    spawnFlake,
    type WeatherKind,
    weatherKindAt,
    weatherKindsOf,
  } from './weather.ts'

  interface Props {
    step: SeasonStep
    /** The track x at the left edge of the screen; a change in it carries the weather past. */
    offset: number
    /** How fast the weather passes when scrolling, as a share of the counter's speed. */
    speed: number
    /** How much weather, as a share of each kind's usual count. */
    amount?: number
    /** How fast it falls, as a share of its usual speed. */
    pace?: number
    reduceMotion?: boolean
  }

  let { step, offset, speed, amount = 1, pace = 1, reduceMotion = false }: Props = $props()

  const FRAME_MS = 1000 / 60
  const LONGEST_FRAME_MS = 48
  // Rain leans a little with the scroll, and settles back.
  const RAIN_LEAN = { perPx: 0.05, most: 0.5, settlePerFrame: 0.9 }

  let canvas: HTMLCanvasElement | undefined = $state()
  let width = $state(0)
  let height = $state(0)
  let flakes: Flake[] = []
  let pendingShift = 0
  let pendingArrivals = 0
  let started = false
  let lean = 0
  let colours = { snow: '#fff', snowEdge: '#889', rain: '#fff', leaves: ['#e0874f', '#c9794e', '#b8b763'] }
  let lastOffset = untrack(() => offset)

  // A scroll carries the weather past with the land.
  $effect(() => {
    const now = offset
    untrack(() => {
      const moved = now - lastOffset
      lastOffset = now
      pendingShift -= moved * speed
      lean = Math.max(-RAIN_LEAN.most, Math.min(RAIN_LEAN.most, lean - moved * RAIN_LEAN.perPx))
    })
  })

  function readColours(element: HTMLElement) {
    const style = getComputedStyle(element)
    const token = (name: string) => style.getPropertyValue(name).trim()
    colours = {
      snow: token('--weather-snow'),
      snowEdge: token('--weather-snow-edge'),
      rain: token('--weather-rain'),
      leaves: [token('--leaf-autumn'), token('--leaf-rust'), token('--leaf-turning')],
    }
  }

  $effect(() => {
    const element = canvas
    if (!element || reduceMotion || width === 0 || height === 0) return
    const context = element.getContext('2d')
    if (!context) return
    const ratio = window.devicePixelRatio || 1
    element.width = Math.round(width * ratio)
    element.height = Math.round(height * ratio)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    readColours(element)
    const area = { width, height }
    flakes = []
    started = false
    let last = performance.now()
    let frame = requestAnimationFrame(draw)

    function draw(time: number) {
      const frames = (Math.min(LONGEST_FRAME_MS, time - last) / FRAME_MS) * pace
      last = time
      const kinds = weatherKindsOf(step)
      refill(area, { frames, kinds })
      const shift = pendingShift
      pendingShift = 0
      flakes = flakes.filter((flake) => !isGone(flake, area) || replace(flake, { area, kinds }))
      context?.clearRect(0, 0, area.width, area.height)
      for (const flake of flakes) {
        moveFlakeSelf(flake, { frames, shift })
        fadeFlakeSelf(flake, { frames, kinds })
        if (context) paint(context, flake)
      }
      lean *= RAIN_LEAN.settlePerFrame
      frame = requestAnimationFrame(draw)
    }

    return () => {
      cancelAnimationFrame(frame)
      context.clearRect(0, 0, area.width, area.height)
    }
  })

  /** Tops the air up (or lets it thin out) toward the season's count. */
  function refill(
    area: { width: number; height: number },
    options: { frames: number; kinds: ReadonlySet<WeatherKind> },
  ) {
    const { frames, kinds } = options
    const target = flakeCountAt(step, { amount })
    if (target <= countInSeason(flakes, kinds)) {
      pendingArrivals = 0
      return
    }
    // When the page opens the weather is already falling: scattered through the window.
    if (!started) {
      started = true
      flakes = Array.from({ length: target }, () => weatherKindAt(step, Math.random))
        .filter((kind) => kind !== null)
        .map((kind) => spawnFlake(kind, { ...area, random: Math.random, anywhere: true }))
      return
    }
    // After that, new weather comes in at the top edge at once, in a steady stream.
    pendingArrivals += arrivalsPerFrame(step, { amount, height: area.height }) * frames
    while (pendingArrivals >= 1 && countInSeason(flakes, kinds) < target) {
      pendingArrivals -= 1
      const kind = weatherKindAt(step, Math.random)
      if (kind) flakes.push(spawnFlake(kind, { ...area, random: Math.random, anywhere: false }))
    }
  }

  /** A flake that left the window comes back from the top as the weather now, or not at all. */
  function replace(
    flake: Flake,
    options: { area: { width: number; height: number }; kinds: ReadonlySet<WeatherKind> },
  ): boolean {
    const { area, kinds } = options
    if (countInSeason(flakes, kinds) > flakeCountAt(step, { amount })) return false
    const kind: WeatherKind | null = weatherKindAt(step, Math.random)
    if (!kind) return false
    Object.assign(flake, spawnFlake(kind, { ...area, random: Math.random, anywhere: false }))
    return true
  }

  // hot path: every flake, every frame
  function paint(context: CanvasRenderingContext2D, flake: Flake) {
    context.globalAlpha = flake.opacity
    if (flake.kind === 'snow') {
      context.fillStyle = colours.snow
      context.beginPath()
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
      context.fill()
      context.strokeStyle = colours.snowEdge
      context.lineWidth = 0.6
      context.stroke()
      return
    }
    if (flake.kind === 'rain') {
      context.strokeStyle = colours.rain
      context.lineWidth = 0.7
      context.beginPath()
      context.moveTo(flake.x, flake.y)
      context.lineTo(flake.x - lean * flake.size, flake.y + flake.size)
      context.stroke()
      return
    }
    context.save()
    context.translate(flake.x, flake.y)
    context.rotate(flake.angle)
    // Turning over as it sways, so it seems to flip.
    context.scale(Math.max(0.25, Math.abs(Math.cos(flake.phase * 1.5))), 1)
    context.fillStyle = colours.leaves[flake.tint] ?? colours.leaves[0] ?? '#e0874f'
    context.beginPath()
    context.ellipse(0, 0, flake.size, flake.size * 0.5, 0, 0, Math.PI * 2)
    context.fill()
    context.restore()
  }
</script>

<canvas class="weather" bind:this={canvas} bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true"></canvas>

<style>
  .weather {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
