// The arrival of a new mochi (design brief, "Journey interactions": "+ adds a mochi: the view
// glides to today and the new mochi drops into place"): the form closes, the case glides to
// the moment's date, its shelf rolls into view, the mochi drops in from above and lands with
// a squash, and ends selected. The plan is pure data; `runArrival` plays it through actions
// the caller supplies, so the order and the waits can be tested without a browser.
import { type Groupable, type GroupKind, groupKeysOf } from '../../lib/groups.ts'

export interface ArrivalTimes {
  /** How long the form takes to leave before anything moves. */
  formCloseMs: number
  /** The shortest glide worth making, and the longest (kept under about a second). */
  glideMinMs: number
  glideMaxMs: number
  /** A glide this far gets the longest time; shorter ones scale with distance. */
  glideFullAtPx: number
  /** A pause after the view settles, before the mochi falls. */
  dropDelayMs: number
  /** How far above its place the mochi starts, in pixels. */
  dropHeight: number
  /** 1 is the usual fall; 2 is twice as fast. */
  dropSpeed: number
}

export const DEFAULT_ARRIVAL_TIMES: ArrivalTimes = {
  formCloseMs: 260,
  glideMinMs: 350,
  glideMaxMs: 950,
  glideFullAtPx: 3600,
  dropDelayMs: 150,
  dropHeight: 260,
  dropSpeed: 1,
}

/** The fall takes this long from `REFERENCE_DROP_HEIGHT`; other heights scale with its root. */
const REFERENCE_FALL_MS = 520
const REFERENCE_DROP_HEIGHT = 260
/** The squash when it lands: the mochi's `land` motion is this long (motions.ts). */
export const LAND_MS = 450

/** How long a glide of `distance` pixels takes: more for further, never more than the longest. */
export function glideDuration(distance: number, times: ArrivalTimes): number {
  const far = Math.abs(distance)
  if (far < 1) return 0
  const share = Math.min(1, far / times.glideFullAtPx)
  return Math.round(times.glideMinMs + (times.glideMaxMs - times.glideMinMs) * share)
}

/** Time in the air: a higher fall is longer, like a real one (it grows with the square root). */
export function fallDuration(height: number, speed: number): number {
  if (height <= 0) return 0
  return Math.round((REFERENCE_FALL_MS * Math.sqrt(height / REFERENCE_DROP_HEIGHT)) / speed)
}

/**
 * Where the case should be when the mochi lands: with today at its usual place on the
 * screen if the mochi is in view there, else with the mochi in the middle.
 */
export function arrivalOffset(options: {
  momentX: number
  todayX: number
  todayFromLeft: number
  viewWidth: number
  maxOffset: number
  /** Kept clear of the screen's edges, so the mochi is not cut off. */
  edge?: number
}): number {
  const { momentX, todayX, todayFromLeft, viewWidth, maxOffset, edge = 40 } = options
  const clamp = (offset: number) => Math.min(maxOffset, Math.max(0, offset))
  const atToday = clamp(todayX - todayFromLeft)
  const shownAtToday = momentX >= atToday + edge && momentX <= atToday + viewWidth - edge
  return shownAtToday ? atToday : clamp(momentX - viewWidth / 2)
}

/** The first shelf (in the shelves' order) the moment sits on; -1 in "all" mode or not found. */
export function shelfIndexOf(
  grouping: GroupKind | 'all',
  shelfKeys: readonly string[],
  moment: Groupable,
): number {
  if (grouping === 'all') return -1
  const keys = groupKeysOf(grouping, moment)
  const wanted = new Set(keys.length > 0 ? keys : [''])
  return shelfKeys.findIndex((key) => wanted.has(key))
}

export interface ArrivalPlan {
  formCloseMs: number
  offsetTarget: number
  glideMs: number
  /** The shelf to roll into view, or null in "all" mode. */
  shelfIndex: number | null
  rollMs: number
  dropDelayMs: number
  /** False with reduced motion: the mochi just appears. */
  drops: boolean
  dropHeight: number
  fallMs: number
  landMs: number
}

export function planArrival(options: {
  momentX: number
  todayX: number
  todayFromLeft: number
  offset: number
  viewWidth: number
  maxOffset: number
  shelfIndex: number
  /** How long the case takes to roll a shelf into view. */
  rollMs: number
  times: ArrivalTimes
  reduceMotion: boolean
}): ArrivalPlan {
  const { times, reduceMotion } = options
  const offsetTarget = arrivalOffset(options)
  const shelfIndex = options.shelfIndex >= 0 ? options.shelfIndex : null
  if (reduceMotion) {
    return {
      formCloseMs: 0,
      offsetTarget,
      glideMs: 0,
      shelfIndex,
      rollMs: 0,
      dropDelayMs: 0,
      drops: false,
      dropHeight: 0,
      fallMs: 0,
      landMs: 0,
    }
  }
  return {
    formCloseMs: times.formCloseMs,
    offsetTarget,
    glideMs: glideDuration(offsetTarget - options.offset, times),
    shelfIndex,
    rollMs: options.rollMs,
    dropDelayMs: times.dropDelayMs,
    drops: true,
    dropHeight: times.dropHeight,
    fallMs: fallDuration(times.dropHeight, times.dropSpeed),
    landMs: LAND_MS,
  }
}

/** What the caller does for each step; the ones that take time resolve when they are over. */
export interface ArrivalActions {
  closeForm: () => void
  glideTo: (offset: number, durationMs: number) => void
  rollToShelf: (index: number) => void
  /** Drops the mochi in and resolves once it has landed. */
  drop: (fall: { height: number; fallMs: number; landMs: number }) => Promise<void>
  /** Reduced motion: the mochi is simply there. */
  appear: () => void
  select: () => void
}

export type ArrivalResult = 'done' | 'cancelled'

/**
 * Plays the plan: close the form, then glide and roll together, a short pause, the drop, and
 * last the selection. `wait` is a timer (so tests can fake it); once `isCancelled` says so,
 * nothing more happens.
 */
export async function runArrival(options: {
  plan: ArrivalPlan
  actions: ArrivalActions
  wait: (ms: number) => Promise<void>
  isCancelled: () => boolean
}): Promise<ArrivalResult> {
  const { plan, actions, wait, isCancelled } = options
  actions.closeForm()
  await wait(plan.formCloseMs)
  if (isCancelled()) return 'cancelled'

  actions.glideTo(plan.offsetTarget, plan.glideMs)
  if (plan.shelfIndex !== null) actions.rollToShelf(plan.shelfIndex)
  await wait(Math.max(plan.glideMs, plan.shelfIndex === null ? 0 : plan.rollMs))
  if (isCancelled()) return 'cancelled'

  await wait(plan.dropDelayMs)
  if (isCancelled()) return 'cancelled'

  if (plan.drops) {
    await actions.drop({ height: plan.dropHeight, fallMs: plan.fallMs, landMs: plan.landMs })
  } else {
    actions.appear()
  }
  if (isCancelled()) return 'cancelled'

  actions.select()
  return 'done'
}
