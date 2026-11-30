// The text/background colour pairs the app draws, curated by reading the components (plan
// section 8's screens), for scripts/contrast-audit.ts. Each entry says where the pair lives
// and its WCAG text size class — 'large' only for >= 24px text or >= 18.66px bold — because
// AA is 4.5:1 for normal text and 3:1 for large.
//
// `text` and `background` are CSS colour expressions in the tokens' own terms (web/src/styles/
// tokens.css). Backgrounds that are themselves layered use over(foreground, background), this
// audit's own compositing operator: the segmented pill is ivory-light at 65% over the wall,
// and the case's month labels sit on their halo over the case's back. Text with alpha (soft
// inks) composites over the background the same way, as the browser draws it.
//
// Deliberately NOT audited: text over photos (the details sheet's photos), and the mood mochi
// faces — pictures, not token pairs.

import type { TextSize } from './colour.ts'

export interface ContrastPair {
  /** What the pair is, short enough for the audit's table. */
  pair: string
  /** Where the app draws it: file and selector (or element), repo-relative. */
  where: string
  /** The text colour, as a CSS colour expression over the tokens. */
  text: string
  /** The background the text sits on, resolved to an opaque colour. */
  background: string
  /** WCAG text size class: large is >= 24px, or >= 18.66px bold. */
  size: TextSize
  /** Anything the reader needs to judge the row: the font size, a gradient, an approximation. */
  note?: string
}

export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  // The journey screen's wall controls: no box of their own, they sit on the shop wall.
  {
    pair: 'Season line (readout title)',
    where: 'web/src/components/wall-controls/wall-controls.svelte (.title)',
    text: 'var(--wall-ink)',
    background: 'var(--shop-wall)',
    size: 'normal',
    note: '19px, weight 400',
  },
  {
    pair: 'How long ago (readout detail)',
    where: 'web/src/components/wall-controls/wall-controls.svelte (.detail)',
    text: 'var(--wall-ink-soft)',
    background: 'var(--shop-wall)',
    size: 'normal',
    note: '11.5px',
  },
  {
    pair: 'View choice on the pill',
    where: 'web/src/components/wall-controls/segmented-control.svelte (button)',
    text: 'var(--wall-seg-ink)',
    background: 'over(var(--wall-seg-bg), var(--shop-wall))',
    size: 'normal',
    note: '12.5px; the pill is ivory-light 65% over the wall',
  },
  {
    pair: 'Group-by choice on the pill',
    where: 'web/src/components/wall-controls/segmented-control.svelte (button, .grouping)',
    text: 'var(--wall-seg-ink)',
    background: 'over(var(--wall-seg-bg), var(--shop-wall))',
    size: 'normal',
    note: '11.5px; the same pill',
  },
  {
    pair: 'Chosen choice on the pill',
    where: 'web/src/components/wall-controls/segmented-control.svelte (button[aria-pressed=true])',
    text: 'var(--wall-seg-on-ink)',
    background: 'var(--wall-seg-on-bg)',
    size: 'normal',
    note: '12.5px view / 11.5px group; the chosen pill is opaque',
  },

  // The details sheet: everything on its paper.
  {
    pair: 'Details title',
    where: 'web/src/components/details-sheet/details-sheet.svelte (h2)',
    text: 'var(--details-ink)',
    background: 'var(--details-paper)',
    size: 'large',
    note: '19px bold, so large text',
  },
  {
    pair: 'Details date',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.date)',
    text: 'var(--details-ink-soft)',
    background: 'var(--details-paper)',
    size: 'normal',
    note: '14px',
  },
  {
    pair: 'Details body',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.sheet)',
    text: 'var(--details-ink)',
    background: 'var(--details-paper)',
    size: 'normal',
    note: '13px',
  },
  {
    pair: 'Details soft ink (ago, close glyph)',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.ago, .close)',
    text: 'var(--details-ink-soft)',
    background: 'var(--details-paper)',
    size: 'normal',
    note: '12px ago / 18px close',
  },
  {
    pair: 'Details photo captions',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.caption)',
    text: 'var(--details-ink-soft)',
    background: 'var(--details-paper)',
    size: 'normal',
    note: '10.5px',
  },
  {
    pair: 'Details chips',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.chips li)',
    text: 'var(--details-ink)',
    background: 'var(--details-chip-paper)',
    size: 'normal',
    note: '12px on the ivory chip',
  },
  {
    pair: 'Details accent (mood highlight)',
    where: 'web/src/components/details-sheet/details-sheet.svelte (.highlight)',
    text: 'var(--details-accent)',
    background: 'var(--details-paper)',
    size: 'normal',
    note: '0.8em of the 19px title, ~15px',
  },

  // The add-a-mochi slip: the paper form inside the ivory slip.
  {
    pair: 'Slip heading',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (h2)',
    text: 'var(--add-slip-ink)',
    background: 'var(--add-slip-paper)',
    size: 'large',
    note: '24px, so large text',
  },
  {
    pair: 'Slip field labels and hints',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (label, .hint)',
    text: 'var(--add-slip-label)',
    background: 'var(--add-slip-paper)',
    size: 'normal',
    note: '15px labels / 12px hints',
  },
  {
    pair: 'Slip ink (inputs, the note)',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (input, textarea, .words)',
    text: 'var(--add-slip-ink)',
    background: 'var(--add-slip-paper)',
    size: 'normal',
    note: '16px inputs / 20px note',
  },
  {
    pair: 'Slip placeholder',
    where: 'web/src/components/form/names-field.svelte (input::placeholder, on the slip)',
    text: 'color-mix(in srgb, var(--add-slip-label) 70%, transparent)',
    background: 'var(--add-slip-paper)',
    size: 'normal',
    note: '16px; the placeholder is soft ink at 0.7 opacity',
  },
  {
    pair: 'Slip chip, off',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (.chip)',
    text: 'var(--add-slip-ink)',
    background: 'var(--add-chip-bg)',
    size: 'normal',
    note: '14px',
  },
  {
    pair: 'Slip chip, on',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (.chip[aria-pressed=true])',
    text: 'var(--add-slip-ink)',
    background: 'var(--add-chip-on-bg)',
    size: 'normal',
    note: '14px on the sakura chip',
  },
  {
    pair: 'Slip "new name" chip',
    where: 'web/src/components/form/names-field.svelte (.new, on the slip)',
    text: 'var(--add-slip-ink)',
    background: 'var(--add-new-bg)',
    size: 'normal',
    note: '11px on the case-trim pink',
  },
  {
    pair: 'Slip submit button',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (.submit)',
    text: 'var(--add-submit-ink)',
    background: 'var(--add-submit-bg)',
    size: 'normal',
    note: '19px on the case-trim pink',
  },
  {
    pair: 'Slip error line',
    where: 'web/src/components/add-mochi/add-mochi-form.svelte (.problem)',
    text: 'var(--add-error)',
    background: 'var(--add-slip-paper)',
    size: 'normal',
    note: '14px',
  },

  // The baskets' price tags.
  {
    pair: 'Price tag label',
    where: 'web/src/components/basket/basket.svelte (.price-tag)',
    text: 'var(--color-ink)',
    background: 'var(--price-tag-paper)',
    size: 'normal',
    note: '12.5px; inherits --color-ink',
  },
  {
    pair: 'Price tag count',
    where: 'web/src/components/basket/basket.svelte (.price-tag small)',
    text: 'var(--color-ink-soft)',
    background: 'var(--price-tag-paper)',
    size: 'normal',
    note: '9.5px',
  },

  // The display case.
  {
    pair: 'Case month labels on their halo',
    where: 'web/src/components/display-case/display-case.svelte (.months span)',
    text: 'var(--case-month-label)',
    background: 'over(var(--case-month-label-halo), var(--case-back))',
    size: 'normal',
    note: '9px on the halo glow over the case back; the halo is a text-shadow, so this layering is an approximation',
  },
  {
    pair: 'Case shelf name tags',
    where: 'web/src/components/display-case/case-shelf.svelte (.tag)',
    text: 'var(--case-ink)',
    background: 'var(--case-body)',
    size: 'normal',
    note: '10.5px',
  },
  {
    pair: 'Case year posts',
    where: 'web/src/components/display-case/display-case.svelte (.post b)',
    text: 'var(--metal-dark)',
    background: 'var(--metal-light)',
    size: 'normal',
    note: '11px bold; the post is a metal-light to metal-dark gradient and the year sits at its top, on the light end (audited there; the darker bottom has nothing written on it)',
  },

  // The shop's notices: no card of their own, straight on the wallpaper.
  {
    pair: 'Shop notice line',
    where: 'web/src/screens/shop/shop.svelte (.notice-line, .opening)',
    text: 'var(--shop-notice-ink)',
    background: 'var(--shop-wall)',
    size: 'normal',
    note: '15px',
  },
  {
    pair: 'Shop notice button',
    where: 'web/src/screens/shop/shop.svelte (.notice-button)',
    text: 'var(--shop-notice-ink)',
    background: 'var(--shop-notice-button-bg)',
    size: 'normal',
    note: '15px',
  },

  // The shared form fields at their defaults (the moment-edit screen's white paper).
  {
    pair: 'Form label',
    where: 'web/src/components/form/names-field.svelte, calendar-field.svelte (labels)',
    text: 'var(--form-soft-ink)',
    background: 'var(--form-paper)',
    size: 'normal',
    note: '13px bold',
  },
  {
    pair: 'Form ink (inputs, calendar)',
    where: 'web/src/components/form/names-field.svelte, calendar-field.svelte (inputs)',
    text: 'var(--form-ink)',
    background: 'var(--form-paper)',
    size: 'normal',
    note: '16px inputs / 15px calendar days',
  },
  {
    pair: 'Form soft ink (calendar header)',
    where: 'web/src/components/form/calendar-field.svelte (th)',
    text: 'var(--form-soft-ink)',
    background: 'var(--form-paper)',
    size: 'normal',
    note: '13px',
  },
  {
    pair: 'Form placeholder (soft ink at 0.7)',
    where: 'web/src/components/form/names-field.svelte (input::placeholder)',
    text: 'color-mix(in srgb, var(--form-soft-ink) 70%, transparent)',
    background: 'var(--form-paper)',
    size: 'normal',
    note: '16px; the placeholder is soft ink at 0.7 opacity',
  },
  {
    pair: 'Form chip (names chips, calendar today)',
    where: 'web/src/components/form/names-field.svelte, calendar-field.svelte',
    text: 'var(--form-ink)',
    background: 'var(--form-chip-bg)',
    size: 'normal',
    note: '14-15px on the matcha chip',
  },
  {
    pair: 'Form chosen chip (calendar selected day)',
    where: 'web/src/components/form/calendar-field.svelte ([data-selected])',
    text: 'var(--form-ink)',
    background: 'var(--form-chosen-bg)',
    size: 'normal',
    note: '15px on the sakura chip',
  },

  // The hanging sign: text on its paper.
  {
    pair: 'Hanging sign text',
    where: 'web/src/components/display-case/display-case.svelte (.sign)',
    text: 'var(--ivory-ink)',
    background: 'var(--sign-paper)',
    size: 'normal',
    note: '16px',
  },
]
