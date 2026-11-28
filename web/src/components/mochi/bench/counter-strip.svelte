<script lang="ts" module>
  export type IdleTrigger = 'random' | 'passing-middle' | 'at-rest'
  /** Which triggers are on; any combination. */
  export type IdleTriggers = Record<IdleTrigger, boolean>
</script>

<script lang="ts">
  // A strip of mochi on a counter, scrolled sideways, to compare when idle motions fire.
  import type { FeltMood } from '../../../lib/feeling.ts'
  import type { IdleScheduler } from '../../../lib/idle-scheduler.ts'
  import { crossedLine, nearestTo } from '../../../lib/scroll-triggers.ts'
  import Mochi from '../mochi.svelte'
  import { type Direction, type MotionTuning, oppositeOf } from '../motions.ts'

  interface Props {
    moments: readonly { id: string; moods: FeltMood[] }[]
    triggers: IdleTriggers
    scheduler: IdleScheduler | null
    tuning: MotionTuning
    quirkAmount: number
    mixedSpread: number
    reduceMotion?: boolean
    blinkSeconds: number
    glanceSeconds: number
  }

  let {
    moments,
    triggers,
    scheduler,
    tuning,
    quirkAmount,
    mixedSpread,
    reduceMotion,
    blinkSeconds,
    glanceSeconds,
  }: Props = $props()

  const MOCHI_SIZE = 48
  const SPACING = 76
  const EDGE_GAP = 220
  const WAKE_AT_REST = 3
  // Scrolling has come to rest when no scroll event arrives for this long.
  const REST_AFTER_MS = 140

  const positions = $derived(moments.map((_moment, index) => EDGE_GAP + index * SPACING + SPACING / 2))
  const width = $derived(EDGE_GAP * 2 + moments.length * SPACING)
  const instances: ReturnType<typeof Mochi>[] = $state([])

  let lastMiddle: number | null = null
  let restTimer: ReturnType<typeof setTimeout> | undefined

  function middleOf(element: HTMLElement) {
    return element.scrollLeft + element.clientWidth / 2
  }

  // A neighbour glances back a moment after it is glanced at.
  const ACKNOWLEDGE_AFTER_MS = 450

  function acknowledgeLater(index: number, direction: Direction) {
    setTimeout(() => instances[index]?.acknowledge(direction), ACKNOWLEDGE_AFTER_MS)
  }

  function wake(indices: readonly number[]) {
    for (const index of indices) instances[index]?.playIdle()
  }

  function onscroll(event: Event & { currentTarget: HTMLElement }) {
    const middle = middleOf(event.currentTarget)
    if (triggers['passing-middle'] && lastMiddle !== null) {
      wake(crossedLine({ from: lastMiddle, to: middle, positions }))
    }
    lastMiddle = middle
    clearTimeout(restTimer)
    if (triggers['at-rest']) {
      restTimer = setTimeout(() => wake(nearestTo({ line: middle, positions, count: WAKE_AT_REST })), REST_AFTER_MS)
    }
  }
</script>

<div class="frame">
<div class="counter" {onscroll}>
  <div class="strip" style:width={`${width}px`}>
    {#each moments as moment, index (moment.id)}
      <div class="spot" style:left={`${positions[index]}px`}>
        <Mochi
          bind:this={instances[index]}
          moods={moment.moods}
          seed={moment.id}
          size={MOCHI_SIZE}
          {tuning}
          {quirkAmount}
          {mixedSpread}
          {reduceMotion}
          {blinkSeconds}
          {glanceSeconds}
          idle={triggers.random ? scheduler : null}
          onglance={(direction) => acknowledgeLater(index + direction, oppositeOf(direction))}
        />
      </div>
    {/each}
  </div>
</div>
<div class="middle" aria-hidden="true"></div>
</div>

<style>
  .counter {
    --counter-top: var(--color-kinako);
    --counter-front: color-mix(in oklch, var(--color-kinako), var(--color-ink) 25%);
    position: relative;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    border-radius: var(--radius-card);
    background: linear-gradient(to bottom, transparent 70%, var(--counter-top) 70%, var(--counter-top) 82%, var(--counter-front) 82%);
  }

  .strip {
    position: relative;
    height: 140px;
  }

  .spot {
    position: absolute;
    bottom: 32%;
    translate: -50% 0;
  }

  .frame {
    position: relative;
  }

  .middle {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    border-left: 1px dashed var(--color-ink-soft);
    opacity: 0.5;
    pointer-events: none;
  }
</style>
