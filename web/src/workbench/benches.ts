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
    path: '/workbench/mochi-pile',
    name: 'Mochi pile',
    summary:
      'The counter in "all" mode: moments close in time pile up, tuned from sketch X\'s rules.',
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
    path: '/workbench/basket',
    name: 'Basket',
    summary:
      'A woven basket with its price tag, mochi heaped on the rim, wiggling as the wall scrolls.',
  },
  {
    path: '/workbench/basket-wall',
    name: 'Basket wall',
    summary: 'Lacquer shelves of baskets, a basket per group, wiggling as the wall scrolls.',
  },
  {
    path: '/workbench/cornice-highlight',
    name: 'Cornice highlight controls',
    summary:
      "Highlight by mood, person, place or tag in the case's top: matches float, the rest dim.",
  },
  {
    path: '/workbench/plinth-ruler',
    name: 'Plinth ruler',
    summary:
      "The year ruler in the case's base: drag to jump through the years, ‹ › between highlighted mochi.",
  },
  {
    path: '/workbench/details-sheet',
    name: 'Moment details sheet',
    summary:
      'The paper sheet that opens when a mochi is tapped, from the case or the baskets, over the sky.',
  },
  {
    path: '/workbench/add-mochi',
    name: 'Add-a-mochi flow',
    summary:
      'The + button, the order slip that comes down from it, then the glide to the date and the drop into the case.',
  },
  {
    path: '/workbench/wall-controls',
    name: 'Wall controls',
    summary:
      'The app bar, the season line with how long ago it is, and group by, at the top of the shop wall.',
  },
]
