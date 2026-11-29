// Where everything of the journey view goes on the real screen, worked out from the screen's
// size rather than the benches' fixed 720 px. Pure, so it is tested without the browser.

/** The plinth the case stands on is flush with the bottom of the screen, px. */
export const PLINTH_HEIGHT = 52
export const SHELF_HEIGHT = 70
export const MOST_SHELVES = 4
/** The case never shows fewer shelves than this, however short the screen. */
export const FEWEST_SHELVES = 2
/** Sky wanted between the wall controls and the case, so the details sheet has room. */
export const MIN_SKY = 160
const WINDOWS_BELOW_CONTROLS = 6
const ABOVE_LOWERED_COUNTER = 20
const GROUND_SHOWING = 40
/** Today starts this far from the left of the screen, so the curtain shows beside it. */
export const TODAY_FROM_LEFT = 160

export interface JourneyLayout {
  visibleShelves: number
  shelfHeight: number
  /** From the top of the view, px: where the case starts with its shelves in the glass. */
  shelvedCaseTop: number
  /** Where it starts lowered for "all". */
  loweredCaseTop: number
  windows: { top: number; bottom: number }
  /** Where the ground meets the sky. */
  horizon: number
}

export function journeyLayout(options: {
  height: number
  /** What the wall controls cover at the top. */
  controlsHeight: number
  corniceHeight: number
  loweredCorniceHeight: number
}): JourneyLayout {
  const { height, controlsHeight, corniceHeight, loweredCorniceHeight } = options
  const shelvedTopFor = (shelves: number) =>
    height - PLINTH_HEIGHT - corniceHeight - shelves * SHELF_HEIGHT
  const shelfCounts = Array.from(
    { length: MOST_SHELVES - FEWEST_SHELVES + 1 },
    (_slot, index) => MOST_SHELVES - index,
  )
  const visibleShelves =
    shelfCounts.find((shelves) => shelvedTopFor(shelves) - controlsHeight >= MIN_SKY) ??
    FEWEST_SHELVES
  const shelvedCaseTop = shelvedTopFor(visibleShelves)
  const loweredCaseTop = height - PLINTH_HEIGHT - loweredCorniceHeight
  return {
    visibleShelves,
    shelfHeight: SHELF_HEIGHT,
    shelvedCaseTop,
    loweredCaseTop,
    windows: {
      top: controlsHeight + WINDOWS_BELOW_CONTROLS,
      bottom: loweredCaseTop - ABOVE_LOWERED_COUNTER,
    },
    horizon: shelvedCaseTop - GROUND_SHOWING,
  }
}

/** The offset that opens the journey on today, kept inside the track. */
export function openingOffset(options: { todayX: number; maxOffset: number }): number {
  return Math.min(options.maxOffset, Math.max(0, options.todayX - TODAY_FROM_LEFT))
}

/** The offset that puts a track position in the middle of the screen, kept inside the track. */
export function centringOffset(options: {
  x: number
  viewWidth: number
  maxOffset: number
}): number {
  return Math.min(options.maxOffset, Math.max(0, options.x - options.viewWidth / 2))
}
