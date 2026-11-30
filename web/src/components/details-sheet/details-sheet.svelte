<script lang="ts" module>
  /** How the sheet sits over the sky; the bench tunes these, the tokens give the defaults. */
  export interface SheetPlacement {
    top: number
    inset: number
    maxHeight: number
    radius: number
    threadHeight: number
  }

  /** How far the sign swings; the bench tunes these, the tokens give the defaults. */
  export interface SheetSwing {
    /** How far out from the wall its bottom is as it falls, in degrees. */
    fallTilt: number
    /** How far it swings side to side when another mochi is tapped, in degrees. */
    bumpSwing: number
  }
</script>

<script lang="ts">
  // The sheet that opens when a mochi is tapped (design brief, "Journey interactions"): the
  // moment's details on a big hanging sign, paper with a steel edge, pinned over the sky just
  // under the wall controls, never over the case. It falls onto its pin as it opens, is bumped
  // when another mochi is tapped and retracts like a blind when it closes (sign-swing.ts). It
  // is a dialog but not a modal one: the case behind stays usable, and tapping another mochi
  // swaps what the sheet shows.
  import { tick } from 'svelte'
  import { fade } from 'svelte/transition'
  import { readFeeling } from '../../lib/feeling.ts'
  import { moodColour } from '../../lib/mood-colours.ts'
  import { renderNote } from '../../lib/render-note.ts'
  import HangingSign from '../hanging-sign.svelte'
  import Mochi from '../mochi/mochi.svelte'
  import {
    agoLine,
    chipsOf,
    noteNeedsMore,
    photoSwatches,
    type SheetMoment,
    spokenDate,
  } from './details-lines.ts'
  import { tokenNumber } from './css-number.ts'
  import { bumpKeyframes, fallKeyframes, retractStyle } from './sign-swing.ts'

  interface Props {
    /** The moment to show; null while the sheet is closed. */
    moment: SheetMoment | null
    /** Opened from the baskets: offers "See it on the journey". */
    fromBaskets?: boolean
    onclose?: () => void
    onjourney?: (id: string) => void
    /** Asks to edit the shown mochi; the button is left out without it. */
    onedit?: (id: string) => void
    reduceMotion?: boolean
    /** "3 years ago" counts from here. */
    today?: Date
    /** Overrides the tokens' placement (the bench's sliders). */
    placement?: Partial<SheetPlacement>
    /** Overrides the tokens' swing (the bench's sliders). */
    swing?: Partial<SheetSwing>
  }

  let {
    moment,
    fromBaskets = false,
    onclose,
    onjourney,
    onedit,
    reduceMotion = false,
    today = new Date(),
    placement = {},
    swing = {},
  }: Props = $props()

  const MOCHI_SIZE = 52
  // Deep enough that a tall sheet lying nearly flat stays behind the viewer's eye.
  const FALL_PERSPECTIVE_PX = 1100
  const REDUCED_FADE_MS = 120
  const MORE_LABEL = { collapsed: 'more', expanded: 'less' } as const

  let sheet: HTMLElement | undefined = $state()
  // Focus goes to the part that scrolls, so the arrow keys scroll the details.
  let scroller: HTMLElement | undefined = $state()
  let hanger: HTMLElement | undefined = $state()
  let swinging: Animation | null = null
  let bumpDirection: 1 | -1 = 1
  let expanded = $state(false)
  let opener: Element | null = null

  const lines = $derived(
    moment
      ? {
          date: spokenDate(moment.date),
          ago: agoLine(moment.date, today),
          chips: chipsOf(moment),
          photos: photoSwatches(moment),
          needsMore: noteNeedsMore(moment.note),
          noteHtml: moment.note.trim() === '' ? '' : renderNote(moment.note),
          moods: moment.moods.map((mood) => ({ name: mood.name, colour: moodColour(mood) })),
          feeling: readFeeling(moment.moods),
        }
      : null,
  )
  const placementStyle = $derived(
    [
      placement.top === undefined ? '' : `--details-top: ${placement.top}px`,
      placement.inset === undefined ? '' : `--details-inset: ${placement.inset}px`,
      placement.maxHeight === undefined ? '' : `--details-max-height: ${placement.maxHeight}px`,
      placement.radius === undefined ? '' : `--details-radius: ${placement.radius}px`,
      placement.threadHeight === undefined ? '' : `--details-thread-height: ${placement.threadHeight}px`,
    ]
      .filter(Boolean)
      .join('; '),
  )

  // A different moment starts with its note clamped again.
  $effect(() => {
    void moment?.id
    expanded = false
  })

  // Focus moves into the sheet when it opens, and back to what opened it when it closes.
  let wasOpen = false
  $effect(() => {
    const isOpen = moment !== null
    if (isOpen === wasOpen) return
    wasOpen = isOpen
    if (isOpen) {
      opener = document.activeElement
      tick().then(() => scroller?.focus({ preventScroll: true }))
      return
    }
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    opener = null
  })

  // The sign falls onto its pin when it opens, and is bumped when another mochi is tapped
  // while it is open. A tap while it is still swinging from the fall or a bump is lost in it.
  let shownId: string | null = null
  $effect(() => {
    const id = moment?.id ?? null
    if (id !== null && !hanger) return
    const previousId = shownId
    shownId = id
    if (id === null || id === previousId || reduceMotion || !hanger) return
    if (previousId === null) {
      fall(hanger)
      return
    }
    if (swinging?.playState === 'running') return
    bump(hanger)
  })

  function fall(node: HTMLElement) {
    const keyframes = fallKeyframes({
      dropPx: cssNumber('--details-fall-drop', 36),
      tiltDegrees: swing.fallTilt ?? cssNumber('--details-fall-tilt', 80),
      perspectivePx: FALL_PERSPECTIVE_PX,
    })
    swinging = node.animate(keyframes, { duration: cssNumber('--details-fall-ms', 900) })
  }

  function bump(node: HTMLElement) {
    bumpDirection = bumpDirection === 1 ? -1 : 1
    const keyframes = bumpKeyframes({
      degrees: swing.bumpSwing ?? cssNumber('--details-bump-swing', 2.5),
      direction: bumpDirection,
    })
    swinging = node.animate(keyframes, {
      duration: cssNumber('--details-bump-ms', 560),
      easing: 'ease-in-out',
    })
  }

  // With full motion the sign's fall is its way in; with reduced motion it only fades.
  function appear(_node: Element) {
    if (!reduceMotion) return { duration: 0 }
    return { duration: REDUCED_FADE_MS, css: (progress: number) => `opacity: ${progress}` }
  }

  // Closing, the sign retracts straight up like a roller blind: pulled down a little, then
  // let go.
  function retract(_node: Element) {
    if (reduceMotion) {
      return { duration: REDUCED_FADE_MS, css: (progress: number) => `opacity: ${progress}` }
    }
    swinging?.cancel()
    const motion = {
      pullPx: cssNumber('--details-retract-pull', 10),
      risePx: cssNumber('--details-retract-rise', 120),
    }
    return {
      duration: cssNumber('--details-retract-ms', 420),
      css: (_shown: number, gone: number) => retractStyle(gone, motion),
    }
  }

  // Reads a token's number ("620ms" -> 620, "9deg" -> 9) as the sign has it. The parser
  // knows the minified build's units too (".62s" -> 620), or the fall would flash by.
  const cssNumber = (name: string, fallback: number) => {
    const node = hanger ?? sheet
    if (!node) return fallback
    return tokenNumber(getComputedStyle(node).getPropertyValue(name), fallback)
  }
  const fadeMs = () => cssNumber('--details-fade-ms', 180)

  function handleKeydown(event: KeyboardEvent) {
    if (moment === null || event.key !== 'Escape') return
    event.preventDefault()
    onclose?.()
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if moment && lines}
  <div class="hanger" bind:this={hanger} style={placementStyle} in:appear out:retract>
  <HangingSign>
  <div
    class="sheet"
    bind:this={sheet}
    role="dialog"
    aria-label={`Details: ${moment.title}`}
  >
    <div class="scroll" bind:this={scroller} tabindex="-1">
    <button class="close" type="button" aria-label="Close details" onclick={() => onclose?.()}>×</button>
    {#if onedit}
      <button class="edit" type="button" aria-label="Edit mochi" onclick={() => onedit?.(moment.id)}>Edit</button>
    {/if}
    {#key moment.id}
      <div class="content" in:fade={{ duration: reduceMotion ? REDUCED_FADE_MS : fadeMs() }}>
        <header>
          <div class="mochi" inert aria-hidden="true">
            <Mochi moods={moment.moods} seed={moment.id} size={MOCHI_SIZE} {reduceMotion} />
          </div>
          <div class="heading">
            <p class="date">
              {lines.date}{#if lines.ago}<span class="ago">{` · ${lines.ago}`}</span>{/if}
            </p>
            <h2>
              {moment.title}
              {#if moment.highlight}<span class="highlight" role="img" aria-label="highlighted">✿</span>{/if}
            </h2>
          </div>
        </header>

        {#if lines.moods.length > 0}
          <ul class="moods" aria-label="Moods">
            {#each lines.moods as mood (mood.name)}
              <li><span class="swatch" style:background={mood.colour}></span>{mood.name}</li>
            {/each}
          </ul>
        {/if}

        {#if lines.noteHtml}
          <div class="note" class:clamped={lines.needsMore && !expanded}>
            <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by renderNote -->
            {@html lines.noteHtml}
          </div>
          {#if lines.needsMore}
            <button class="more" type="button" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
              {expanded ? MORE_LABEL.expanded : MORE_LABEL.collapsed}
            </button>
          {/if}
        {/if}

        {#if lines.photos.length > 0}
          <ul class="photos" aria-label="Photos">
            {#each lines.photos as photo, index (index)}
              <li>
                {#if photo.url}
                  <img src={photo.url} alt={photo.caption} />
                {:else}
                  <span class="photo-swatch" style:--swatch-hue={photo.hue} role="img" aria-label={photo.caption || 'a photo'}></span>
                {/if}
                {#if photo.caption}<span class="caption">{photo.caption}</span>{/if}
              </li>
            {/each}
          </ul>
        {/if}

        {#if lines.chips.length > 0}
          <ul class="chips" aria-label="People, place and tags">
            {#each lines.chips as chip (`${chip.kind}:${chip.text}`)}
              <li class={chip.kind}>{chip.text}</li>
            {/each}
          </ul>
        {/if}

        {#if fromBaskets}
          <button class="journey" type="button" onclick={() => onjourney?.(moment.id)}>See it on the journey</button>
        {/if}
      </div>
    {/key}
    </div>
  </div>
  </HangingSign>
  </div>
{/if}

<style>
  /* The pin is at the top of the hanger; the sign hangs a thread's height below it. */
  .hanger {
    --hanging-sign-align: stretch;
    --hanging-sign-thread-height: var(--details-thread-height);
    --hanging-sign-knot-inset: var(--details-knot-inset);
    position: absolute;
    z-index: 21;
    top: var(--details-top);
    left: var(--details-inset);
    right: var(--details-inset);
    /* Wider screens centre it at its width (auto margins share what is left). */
    max-width: var(--details-width);
    margin-inline: auto;
    transform-origin: 50% 0;
  }

  /* The sheet is the frame: its steel edge stays put and the details scroll inside it, so
     they never run over the edge. */
  .sheet {
    --frame: 4px;
    flex: 1;
    display: flex;
    min-width: 0;
    max-height: var(--details-max-height);
    padding: var(--frame);
    overflow: hidden;
    background: var(--details-paper);
    color: var(--details-ink);
    font-family: var(--details-font-body);
    font-size: 13px;
    line-height: 1.45;
    border-radius: var(--details-radius);
    box-shadow:
      var(--details-shadow),
      inset 0 0 0 1px var(--details-edge),
      inset 0 0 0 3px var(--details-paper),
      inset 0 0 0 4px var(--details-edge-dark);
  }

  .scroll {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: calc(var(--space-3) - var(--frame)) calc(var(--space-4) - var(--frame))
      calc(var(--space-4) - var(--frame));
    border-radius: max(0px, calc(var(--details-radius) - var(--frame)));
  }

  .scroll:focus {
    outline: none;
  }

  .sheet:has(.scroll:focus-visible) {
    outline: 2px solid var(--details-accent);
    outline-offset: 2px;
  }

  .content {
    display: grid;
    gap: var(--space-3);
    min-width: 0;
  }

  .close {
    position: sticky;
    top: 0;
    float: right;
    z-index: 1;
    width: 28px;
    height: 28px;
    margin: -4px -8px 0 var(--space-2);
    border: none;
    border-radius: 50%;
    background: var(--details-paper);
    color: var(--details-ink-soft);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }

  /* Beside the close button, on the same sticky line, so it stays in reach as the details scroll. */
  .edit {
    position: sticky;
    top: 0;
    float: right;
    z-index: 1;
    height: 28px;
    margin: -4px 0 0;
    padding: 0 var(--space-3);
    border: 1px solid var(--details-edge-dark);
    border-radius: var(--radius-pill);
    background: var(--details-paper);
    color: var(--details-ink);
    font-size: 12px;
    cursor: pointer;
  }

  .close:focus-visible,
  .edit:focus-visible,
  .more:focus-visible,
  .journey:focus-visible {
    outline: 2px solid var(--details-accent);
  }

  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .mochi {
    flex: none;
    width: 52px;
    display: grid;
    place-items: center;
  }

  .heading {
    min-width: 0;
  }

  .date {
    margin: 0;
    font-family: var(--details-font-date);
    font-size: 14px;
    color: var(--details-ink-soft);
  }

  .ago {
    white-space: nowrap;
    font-size: 12px;
    opacity: 0.8;
  }

  h2 {
    margin: 2px 0 0;
    font-family: var(--details-font-title);
    font-weight: 700;
    font-size: 19px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .highlight {
    margin-left: 2px;
    color: var(--details-accent);
    font-size: 0.8em;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .moods {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
  }

  .moods li {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .swatch {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--details-edge-dark);
  }

  .note {
    overflow-wrap: anywhere;
  }

  .note :global(p) {
    margin: 0 0 var(--space-2);
  }

  .note :global(p:last-child) {
    margin-bottom: 0;
  }

  .note.clamped {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--details-note-lines);
    line-clamp: var(--details-note-lines);
    overflow: hidden;
  }

  .more,
  .journey {
    justify-self: start;
    border: 1px solid var(--details-edge-dark);
    border-radius: var(--radius-pill);
    background: none;
    color: var(--details-ink);
    cursor: pointer;
  }

  .more {
    margin-top: calc(-1 * var(--space-2));
    padding: 0 var(--space-3);
    font-size: 12px;
  }

  .journey {
    padding: var(--space-1) var(--space-3);
    font-size: 12px;
    background: var(--details-chip-paper);
  }

  .photos {
    display: flex;
    gap: var(--space-2);
    overflow-x: auto;
    padding-bottom: var(--space-1);
    scroll-snap-type: x proximity;
  }

  .photos li {
    flex: none;
    width: var(--details-photo-size);
    display: grid;
    gap: 2px;
    scroll-snap-align: start;
  }

  .photo-swatch,
  .photos img {
    display: block;
    width: var(--details-photo-size);
    height: var(--details-photo-size);
    object-fit: cover;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px var(--details-edge);
  }

  .photo-swatch {
    background: oklch(var(--details-photo-lightness) var(--details-photo-chroma) calc(var(--swatch-hue) * 1deg));
  }

  .caption {
    font-size: 10.5px;
    line-height: 1.2;
    color: var(--details-ink-soft);
    overflow-wrap: anywhere;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-2);
  }

  .chips li {
    padding: 1px 10px;
    border-radius: var(--radius-pill);
    background: var(--details-chip-paper);
    box-shadow: inset 0 0 0 1px var(--details-edge);
    font-size: 12px;
    overflow-wrap: anywhere;
  }
</style>
