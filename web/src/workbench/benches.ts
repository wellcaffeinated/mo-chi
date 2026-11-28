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
]
