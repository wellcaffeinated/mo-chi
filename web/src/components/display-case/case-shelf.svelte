<script lang="ts" module>
  import type { FeltMood } from '../../lib/feeling.ts'
  import type { Spot } from './shelf-spots.ts'

  /** What a shelf needs to draw one mochi. */
  export interface CaseMochi {
    id: string
    moods: readonly FeltMood[]
    label?: string
  }

  export interface CaseShelfData {
    key: string
    label: string
    count: number
    isNone: boolean
    spots: readonly Spot<CaseMochi>[]
  }

  /** How each mochi on the case looks and moves, shared by every shelf. */
  export interface CaseMochiSettings {
    size: number
    reduceMotion?: boolean
    idle: IdleScheduler | null
    blinkSeconds?: number
    glanceSeconds?: number
    /** Motion sizes and speeds; small mochi on the case need bigger glances to be seen. */
    tuning?: MotionTuning
    /** Ids of the highlighted mochi, which float; the rest dim. null: nothing highlighted. */
    floating: ReadonlySet<string> | null
    selectedId: string | null
    onselect?: (id: string) => void
  }
</script>

<script lang="ts">
  // One glass shelf in the case: a metal-edged plate on metal brackets, a name tag that
  // stays at the left of the glass, and the shelf's mochi on a strip that moves with time.
  // The plate and brackets belong to the case, so they pass by with it too.
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
  import { crossedLine } from '../../lib/scroll-triggers.ts'
  import HangingSign from '../hanging-sign.svelte'
  import Mochi from '../mochi/mochi.svelte'
  import { type Direction, type MotionTuning, oppositeOf } from '../mochi/motions.ts'
  import { rippleDelay, spotsInView } from './shelf-spots.ts'

  interface Props {
    shelf: CaseShelfData
    /** The track x at the left edge of the glass. */
    offset: number
    viewWidth: number
    trackWidth: number
    mochi: CaseMochiSettings
    /** How far the name tag swings on its thread, in degrees. */
    tagSwing?: number
  }

  let { shelf, offset, viewWidth, trackWidth, mochi, tagSwing = 0 }: Props = $props()

  // Mochi this far off screen are drawn already, so they never pop in at the edge.
  const DRAW_MARGIN_PX = 160
  const ACKNOWLEDGE_AFTER_MS = 450

  // A highlight picked or let go ripples out from the middle of the screen over this long.
  const POSE_RIPPLE_MS = 320
  const shown = $derived(spotsInView(shelf.spots, { from: offset, to: offset + viewWidth, margin: DRAW_MARGIN_PX }))
  const instances: Record<string, ReturnType<typeof Mochi> | undefined> = $state({})

  function poseOf(id: string) {
    if (id === mochi.selectedId) return 'selected'
    if (mochi.floating === null) return 'resting'
    return mochi.floating.has(id) ? 'floating' : 'dimmed'
  }

  /** Plays the idle motion of every mochi the middle of the screen passed. */
  export function wakeCrossed(line: { from: number; to: number }) {
    const positions = shown.map((spot) => spot.x)
    for (const index of crossedLine({ ...line, positions })) {
      const id = shown[index]?.item.id
      if (id) instances[id]?.playIdle()
    }
  }

  // A neighbour on that side glances back a moment later.
  function acknowledgeLater(index: number, direction: Direction) {
    const neighbour = shown[index + direction]?.item.id
    if (!neighbour) return
    setTimeout(() => instances[neighbour]?.acknowledge(oppositeOf(direction)), ACKNOWLEDGE_AFTER_MS)
  }
</script>

<div class="shelf">
  <span class="plate"></span>
  <span class="brackets"></span>
  <div class="strip" style:width={`${trackWidth}px`}>
    {#each shown as spot, index (spot.item.id)}
      <div class="spot" style:left={`${spot.x}px`}>
        <Mochi
          bind:this={instances[spot.item.id]}
          moods={spot.item.moods}
          seed={spot.item.id}
          size={mochi.size}
          pose={poseOf(spot.item.id)}
          label={spot.item.label}
          reduceMotion={mochi.reduceMotion}
          idle={mochi.idle}
          blinkSeconds={mochi.blinkSeconds}
          glanceSeconds={mochi.glanceSeconds}
          tuning={mochi.tuning}
          onselect={() => mochi.onselect?.(spot.item.id)}
          onglance={(direction) => acknowledgeLater(index, direction)}
          poseDelayMs={rippleDelay(spot.x, { middle: offset + viewWidth / 2, reach: viewWidth / 2, mostMs: POSE_RIPPLE_MS })}
        />
      </div>
    {/each}
  </div>
  <div class="tag-hanger">
    <HangingSign swing={tagSwing}>
      <span class="tag" class:none={shelf.isNone} title={shelf.label}>
        <span class="name">{shelf.label}</span><small>{shelf.count}</small>
      </span>
    </HangingSign>
  </div>
</div>

<style>
  .shelf {
    --shelf-plate-height: 4px;
    --shelf-tag-max-width: 62%;
    --shelf-bracket-height: 7px;
    --shelf-bracket-width: 5px;
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    pointer-events: none;
  }

  .plate {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--shelf-plate-height);
    background: var(--glass-shelf);
    box-shadow:
      0 1px 0 var(--metal),
      0 4px 8px rgb(0 0 0 / 10%);
  }

  /* Little metal brackets under the plate, one at the start of every month, so the
     supports mark the months along the shelf (Jasper, 2026-11-28). */
  .brackets {
    position: absolute;
    left: 0;
    right: 0;
    bottom: calc(-1 * var(--shelf-bracket-height));
    height: var(--shelf-bracket-height);
    background:
      linear-gradient(
          90deg,
          var(--metal-light) 0,
          var(--metal-dark) var(--shelf-bracket-width),
          transparent var(--shelf-bracket-width)
        )
        calc(var(--case-months-start) - var(--case-offset) - var(--shelf-bracket-width) / 2) 0 /
        var(--case-month-width) 100% repeat-x;
  }

  .strip {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    translate: calc(-1 * var(--case-offset)) 0;
    will-change: translate;
  }

  .spot {
    position: absolute;
    bottom: var(--shelf-plate-height);
    translate: -50% 0;
    pointer-events: auto;
  }

  /* The name tag hangs by a thread from a pin at the top of the shelf; it stays at the
     left of the glass while the mochi pass behind it. */
  .tag-hanger {
    --hanging-sign-thread-height: 10px;
    --hanging-sign-knot-inset: 5px;
    --hanging-sign-pin-size: 5px;
    position: absolute;
    z-index: 4;
    left: 8px;
    top: 4px;
    max-width: var(--shelf-tag-max-width);
  }

  .tag {
    display: flex;
    align-items: baseline;
    gap: 4px;
    min-width: 0;
    padding: 2px 8px 2px;
    border: 1px solid var(--metal);
    border-radius: 3px;
    background: var(--case-body);
    color: var(--case-ink);
    box-shadow: 0 1px 3px rgb(40 40 50 / 18%);
    font-family: var(--font-plaque);
    font-size: 10.5px;
    white-space: nowrap;
  }

  .tag.none {
    font-style: italic;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    opacity: 0.65;
  }
</style>
