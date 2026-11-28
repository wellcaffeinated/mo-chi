// The shelves roll up the glass on a pulley, like a paternoster (design brief, "Journey
// interactions"): they slide up the front of the case, and at the top each one goes round
// the pulley to the back while the next one comes round the bottom pulley to the front. A
// shelf always stays level, so its mochi never slide off. `roll` counts shelves: 0 shows the
// first shelf at the top, 1.5 is halfway between the second and third.

export interface CaseShape {
  /** How many whole shelves fit in the glass. */
  visibleShelves: number
  shelfHeight: number
  /** How far back a shelf goes as it rounds a pulley, in pixels. */
  depth: number
}

export interface ShelfPose {
  /** Where the shelf's top edge sits in the glass, at the front. */
  y: number
  /** How far behind the front of the case, in pixels. */
  depth: number
  /** 1 at the front, fading to 0 as the shelf disappears round the back. */
  opacity: number
}

/**
 * A shelf at `position` (its index minus the roll). Between 0 and visibleShelves - 1 it is
 * at the front of the glass. Leaving at the top or arriving at the bottom it goes round a
 * pulley: a quarter turn that carries it back into the case and a little up (or down),
 * starting at the speed the flat shelves move, so nothing jumps at the hand-over.
 */
export function shelfPose(position: number, shape: CaseShape): ShelfPose {
  const lastFlat = shape.visibleShelves - 1
  if (position < 0) {
    return roundPulley({ from: 0, share: -position, direction: -1 }, shape)
  }
  if (position > lastFlat) {
    return roundPulley(
      { from: lastFlat * shape.shelfHeight, share: position - lastFlat, direction: 1 },
      shape,
    )
  }
  return { y: position * shape.shelfHeight, depth: 0, opacity: 1 }
}

// A quarter turn of the pulley, by the share of a shelf rolled past the end.
// The vertical travel is scaled by 2/π so it starts at one shelf height per shelf rolled.
function roundPulley(
  turn: { from: number; share: number; direction: 1 | -1 },
  shape: CaseShape,
): ShelfPose {
  const angle = (Math.min(1, Math.max(0, turn.share)) * Math.PI) / 2
  const rise = ((shape.shelfHeight * 2) / Math.PI) * Math.sin(angle)
  return {
    y: turn.from + turn.direction * rise,
    depth: shape.depth * (1 - Math.cos(angle)),
    opacity: Math.cos(angle),
  }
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
