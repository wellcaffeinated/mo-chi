// The workbench pages: one per component in docs/component-workbench.md, added as they are built.
export interface Bench {
  path: string
  name: string
  summary: string
}

export const BENCHES: readonly Bench[] = [
  {
    path: '/workbench/mochi',
    name: 'Mochi',
    summary: 'Faces, colours, quirks, poses and every motion, tuned from valence.',
  },
  {
    path: '/workbench/display-case',
    name: 'Display case and shelves',
    summary:
      'The lacquer case, rolling shelves, year posts, lowering for "all", the curtain past today.',
  },
  {
    path: '/workbench/shop-front',
    name: 'Shop front and scenery',
    summary:
      'The wall with its row of windows, and the seasons outside moving at their own speeds.',
  },
  {
    path: '/workbench/shop-front/scroll-seasons',
    name: 'Seasons by scroll (experiment)',
    summary: 'The shop front with the whole scene outside following the middle of the screen.',
  },
]
