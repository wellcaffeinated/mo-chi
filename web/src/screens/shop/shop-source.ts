// Where the shop gets its moments. The shop only knows this interface; today it is filled from
// the demo life in memory, and the api-backed source that comes later is a second
// implementation of it (plan section 8), so nothing else in the shop changes.

import { draftToDemoMoment, type MochiDraft } from '../../components/add-mochi/mochi-draft.ts'
import { suggestionsFromMoments, valenceLookup } from '../../components/add-mochi/suggestions.ts'
import { DEMO_MOMENTS } from '../../lib/demo-life.ts'
import type { ShopMoment } from './shop-moment.ts'

export interface ShopSource {
  /** The moments the shop opens with. */
  moments: readonly ShopMoment[]
  /** Turns a handed-in slip into a moment of the shop. */
  add: (draft: MochiDraft) => ShopMoment
}

const ADDED_ID_PREFIX = 'added-'

/** A source on the demo life: nothing is saved anywhere, a slip just becomes a moment. */
export function createDemoSource(options: { moments?: readonly ShopMoment[] } = {}): ShopSource {
  const moments = options.moments ?? DEMO_MOMENTS
  const valenceOf = valenceLookup(suggestionsFromMoments(moments).moods)
  let addedCount = 0

  function add(draft: MochiDraft): ShopMoment {
    addedCount += 1
    // The slip's photo preview URLs are kept, so the details sheet shows the pictures.
    return draftToDemoMoment(draft, { id: `${ADDED_ID_PREFIX}${addedCount}`, valenceOf })
  }

  return { moments, add }
}
