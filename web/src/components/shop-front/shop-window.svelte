<script lang="ts" module>
  /** The strip across the top of a window: nothing, a plain bar, or a bar with a sparse lattice above it. */
  export type Transom = 'none' | 'bar' | 'lattice'

  export interface WindowLook {
    /** One fixed pane, or two sliding panes meeting at a double stile in the middle. */
    panes: 1 | 2
    transom: Transom
    /** Show the wall around the window (off shows only the frames). */
    wall: boolean
    frame: boolean
    reflections: boolean
  }
</script>

<script lang="ts">
  // One window in the shop wall, seen from inside (design brief, "Windows and the landscape"):
  // a thin wooden frame in a Japanese style, with the scenery showing through. It is mostly
  // glass, so the frame stays thin and any lattice is only in the transom at the top. Its
  // look comes from the `--window-*` tokens.
  import { untrack } from 'svelte'
  import { BREEZE_DURATION_MS, BREEZE_PANEL_DELAY_MS, type Breeze, breezeKeyframes } from './breeze.ts'

  interface Props {
    width: number
    height: number
    look: WindowLook
    /** The year on this window's noren, if it is the first window of its year. */
    norenYear?: number | null
    /** The latest breeze through the shop; the noren swings when a new one comes. */
    breeze?: Breeze | null
  }

  let { width, height, look, norenYear = null, breeze = null }: Props = $props()

  let norenElement: HTMLElement | undefined = $state()
  // A window that scrolls into view after a breeze doesn't replay it.
  let lastBreeze = untrack(() => breeze?.count ?? 0)

  $effect(() => {
    if (!breeze || !norenElement || breeze.count === lastBreeze) return
    lastBreeze = breeze.count
    const keyframes = breezeKeyframes(breeze.degrees)
    for (const [index, panel] of [...norenElement.children].entries()) {
      panel.animate(keyframes, { duration: BREEZE_DURATION_MS, delay: index * BREEZE_PANEL_DELAY_MS, easing: 'ease-in-out' })
    }
  })
</script>

<div class="window" style:width={`${width}px`} style:height={`${height}px`}>
  {#if look.wall}<div class="wall"></div>{/if}
  <div class="glass" data-reflections={look.reflections || undefined}></div>
  {#if look.frame}
    <div class="inside">
      {#if look.transom !== 'none'}
        <div class="transom" data-lattice={look.transom === 'lattice' || undefined}></div>
      {/if}
      {#if look.panes === 2}
        <div class="stile"></div>
      {/if}
    </div>
    <div class="frame"></div>
  {/if}
  {#if norenYear !== null}
    <div class="noren" bind:this={norenElement} aria-hidden="true">
      <span></span>
      <span class="year">{norenYear}</span>
      <span></span>
    </div>
  {/if}
</div>

<style>
  .window {
    --frame: var(--window-frame-width);
    --sill: var(--window-sill-width);
    --muntin: var(--window-muntin-width);
    --wood: var(--window-wood);
    --wood-light: var(--window-wood-light);
    position: absolute;
    border-radius: var(--window-radius);
    transition: height var(--case-move);
  }

  /* The wall around the window: wallpaper reaching well past the slot, which clips it, with
     the window cut out of it (a pixel inside the window's edge, under the frame, so the
     rounded corners leave no gaps). The parent says where the window is on the whole wall
     (--wall-at-x, --wall-at-y), so the wallpaper lines up with the rest of the wall. */
  .wall {
    --reach: 100vmax;
    --cut: calc(var(--reach) + 1px);
    position: absolute;
    inset: calc(-1 * var(--reach));
    background:
      var(--wallpaper-fibres) calc(var(--reach) - var(--wall-at-x, 0px)) calc(var(--reach) - var(--wall-at-y, 0px)) /
        var(--wallpaper-tile),
      var(--shop-wall);
    mask:
      linear-gradient(#000 0 0) exclude,
      linear-gradient(#000 0 0) var(--cut) var(--cut) / calc(100% - 2 * var(--cut)) calc(100% - 2 * var(--cut))
        no-repeat;
    pointer-events: none;
  }

  .glass {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    overflow: hidden;
    box-shadow: inset 0 8px 10px -8px var(--window-depth-shade);
  }

  /* Faint reflections on the glass, and frost in the corners in winter (--frost, 0 to 1). */
  .glass[data-reflections] {
    background: linear-gradient(
      115deg,
      transparent 34%,
      var(--window-shine) 34% 46%,
      transparent 46% 57%,
      var(--window-shine) 57% 60%,
      transparent 60%
    );
  }

  .glass::after {
    content: '';
    position: absolute;
    inset: 0;
    opacity: var(--frost, 0);
    background:
      radial-gradient(ellipse 42% 38% at 0 0, var(--window-frost), transparent),
      radial-gradient(ellipse 42% 38% at 100% 0, var(--window-frost), transparent),
      radial-gradient(ellipse 42% 38% at 0 100%, var(--window-frost), transparent),
      radial-gradient(ellipse 42% 38% at 100% 100%, var(--window-frost), transparent);
    transition: opacity 0.6s;
  }

  .frame {
    position: absolute;
    inset: 0;
    border: var(--frame) solid var(--wood);
    border-bottom-width: var(--sill);
    border-radius: inherit;
    box-shadow:
      inset 0 0 0 1px var(--window-inner-edge),
      0 1px 2px var(--window-frame-shadow);
    pointer-events: none;
  }

  .inside {
    position: absolute;
    inset: var(--frame) var(--frame) var(--sill);
  }

  /* The transom (ranma): a bar across the top of the window, with an optional sparse lattice above it. */
  .transom {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: var(--window-transom-height);
    border-bottom: var(--muntin) solid var(--wood);
  }

  .transom[data-lattice] {
    background: repeating-linear-gradient(
        90deg,
        transparent 0 calc(var(--window-lattice-gap) - var(--window-lattice-width)),
        var(--wood) 0 var(--window-lattice-gap)
      )
      50% 0;
  }

  /* Two sliding panes overlap in the middle, so their two stiles sit side by side. */
  .stile {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: calc(var(--muntin) * 2 + 1px);
    translate: -50% 0;
    background: linear-gradient(
      90deg,
      var(--wood) 0 var(--muntin),
      var(--wood-light) 0 calc(100% - var(--muntin)),
      var(--wood) 0
    );
  }

  /* The year's noren hangs inside, from the top of the frame. */
  .noren {
    position: absolute;
    top: var(--frame);
    left: 50%;
    width: var(--noren-width-share);
    translate: -50% 0;
    display: flex;
    gap: 3px;
  }

  .noren span {
    flex: 1;
    height: var(--noren-height);
    border-radius: 0 0 2px 2px;
    transform-origin: 50% 0;
    background: linear-gradient(var(--noren-dark) 0 4px, var(--noren) 4px);
    box-shadow: 0 3px 5px var(--window-frame-shadow);
  }

  .noren .year {
    display: grid;
    place-items: center;
    padding-top: 3px;
    font-family: var(--font-plaque);
    font-weight: 700;
    font-size: 11px;
    color: var(--noren-mark);
  }
</style>
