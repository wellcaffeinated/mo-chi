// The shelves roll up the glass like a rotisserie (design brief, "Journey interactions"):
// they slide up, the top one folds back under the cornice while the next one unfolds up from
// the plinth. `roll` counts shelves: 0 shows the first shelf at the top, 1.5 is halfway
// between the second and third.

const DEGREES_PER_RADIAN = 180 / Math.PI

export interface CaseShape {
  /** How many whole shelves fit in the glass. */
  visibleShelves: number
  shelfHeight: number
}

export interface ShelfPose {
  /** Where the shelf's top edge sits in the glass, before it tilts. */
  y: number
  /** The edge it hinges on while folding. */
  hinge: 'top' | 'middle' | 'bottom'
  /** Tilt about that edge; negative folds the top back, positive leans the bottom out. */
  angle: number
}

/**
 * A shelf at `position` (its index minus the roll). Between 0 and visibleShelves - 1 it
 * lies flat. Leaving at the top or arriving at the bottom it folds, tilted so its
 * foreshortened height is exactly the room the flat shelves leave it (the cosine of the
 * tilt is its share of a shelf), so the glass is always full and nothing jumps.
 */
export function shelfPose(position: number, shape: CaseShape): ShelfPose {
  const lastFlat = shape.visibleShelves - 1
  if (position < 0) {
    return { y: 0, hinge: 'top', angle: -foldAngle(1 + position) }
  }
  if (position > lastFlat) {
    return {
      y: lastFlat * shape.shelfHeight,
      hinge: 'bottom',
      angle: foldAngle(shape.visibleShelves - position),
    }
  }
  return { y: position * shape.shelfHeight, hinge: 'middle', angle: 0 }
}

/** The tilt that shows `share` of a shelf's height. */
function foldAngle(share: number) {
  return Math.acos(clamp(share, 0, 1)) * DEGREES_PER_RADIAN
}

/** How much of a shelf's height shows in the glass at this pose. */
export function shownHeight(pose: ShelfPose, shape: CaseShape) {
  return shape.shelfHeight * Math.cos(pose.angle / DEGREES_PER_RADIAN)
}

/** True when any part of the shelf at `position` is in the glass. */
export function isInGlass(position: number, shape: CaseShape) {
  return position > -1 && position < shape.visibleShelves
}

/** The furthest the shelves roll: the last shelf at the bottom of the glass. */
export function maxRoll(shelfCount: number, shape: CaseShape) {
  return Math.max(0, shelfCount - shape.visibleShelves)
}

export interface RollSettings {
  /** How far past either end a drag may pull, in shelves, before it stops. */
  overscroll: number
  /** How many shelves a flick of one pixel per millisecond carries on. 0: no flicks. */
  flick: number
}

/** The roll while dragging: free inside the range, a little give past either end. */
export function dragRoll(
  roll: number,
  options: { shelfCount: number; shape: CaseShape; overscroll: number },
) {
  return clamp(
    roll,
    -options.overscroll,
    maxRoll(options.shelfCount, options.shape) + options.overscroll,
  )
}

/** Where the shelves come to rest after a drag: a whole shelf, carried on by a flick. */
export function snapTarget(options: {
  roll: number
  /** Shelves per millisecond, positive when rolling forward (dragging up). */
  speed: number
  flick: number
  shelfCount: number
  shape: CaseShape
}) {
  const carried = options.roll + options.speed * options.flick
  return clamp(Math.round(carried), 0, maxRoll(options.shelfCount, options.shape))
}

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value))
}
