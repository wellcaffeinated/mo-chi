<script lang="ts">
  // A sign hung by a thread: one strand from each top corner up to a pin in the middle, so it
  // can swing about the pin. The parent styles the sign itself and says how far it swings.
  import type { Snippet } from 'svelte'

  let { swing = 0, children }: { swing?: number; children: Snippet } = $props()
</script>

<div class="hanging-sign" style:--swing={`${swing.toFixed(2)}deg`}>
  <div class="sign">{@render children()}</div>
  <svg class="thread" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
    <path d="M50 1 L0 24 M50 1 L100 24" />
  </svg>
  <span class="knot left"></span>
  <span class="knot right"></span>
  <span class="pin"></span>
</div>

<style>
  /* Set these on a parent to retune the hanging; the defaults live here. A sign that should
     fill the width it is given sets --hanging-sign-align: stretch. */
  .hanging-sign {
    --thread-height: var(--hanging-sign-thread-height, 22px);
    --knot-inset: var(--hanging-sign-knot-inset, 6px);
    --thread: var(--hanging-sign-thread, var(--sign-thread));
    --thread-width: var(--hanging-sign-thread-width, 1.5);
    --pin-size: var(--hanging-sign-pin-size, 7px);
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: var(--hanging-sign-align, center);
    max-width: 100%;
    transform-origin: 50% 0;
    rotate: var(--swing);
  }

  /* A sign wider than the room it has shrinks; the parent's content decides how to cut. */
  .sign {
    display: flex;
    min-width: 0;
    max-width: 100%;
    margin-top: var(--thread-height);
  }

  /* The threads end at the knots, a little way into the sign from its top corners. */
  .thread {
    position: absolute;
    top: 0;
    left: var(--knot-inset);
    width: calc(100% - 2 * var(--knot-inset));
    height: calc(var(--thread-height) + var(--knot-inset));
    overflow: visible;
  }

  .thread path {
    fill: none;
    stroke: var(--thread);
    stroke-width: var(--thread-width);
    vector-effect: non-scaling-stroke;
  }

  .knot {
    position: absolute;
    top: calc(var(--thread-height) + var(--knot-inset) - 1.5px);
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: var(--thread);
  }

  .knot.left {
    left: calc(var(--knot-inset) - 1.5px);
  }

  .knot.right {
    right: calc(var(--knot-inset) - 1.5px);
  }

  .pin {
    position: absolute;
    top: calc(var(--pin-size) / -2);
    left: 50%;
    width: var(--pin-size);
    height: var(--pin-size);
    translate: -50% 0;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, var(--metal-light), var(--metal) 55%, var(--metal-dark));
    box-shadow: 0 1px 2px rgb(0 0 0 / 40%);
  }
</style>
