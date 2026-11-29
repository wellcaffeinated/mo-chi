// A moment as the shop shows it: what the details sheet needs, which is also enough to group it
// (lib/groups.ts) and to draw its mochi. The demo life (lib/demo-life.ts) and a mochi added from
// the slip (mochi-draft.ts, draftToDemoMoment) both have this shape; the api's moments will be
// turned into it when the shop is connected to the server.
import type { SheetMoment } from '../../components/details-sheet/details-lines.ts'

export type ShopMoment = SheetMoment
