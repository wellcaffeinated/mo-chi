<script lang="ts">
  import type { FaceShape } from './face-shape.ts'

  // The face alone; the body is the mochi around it. `features` (everything on the face) and
  // `eyes` are bound so the mochi can nod and blink.
  let {
    shape,
    features = $bindable(),
    eyes = $bindable(),
  }: { shape: FaceShape; features?: SVGGElement; eyes?: SVGGElement } = $props()

  const EYE_RADIUS = 1.3
</script>

<svg class="face" viewBox="0 0 40 40" aria-hidden="true">
  <g class="features" bind:this={features}>
    {#if shape.blush.opacity > 0}
      <g opacity={shape.blush.opacity} fill="var(--mochi-blush)">
        <circle cx={shape.blush.leftX} cy={shape.blush.y} r={shape.blush.radius} />
        <circle cx={shape.blush.rightX} cy={shape.blush.y} r={shape.blush.radius} />
      </g>
    {/if}
    {#if shape.brows}
      <path class="line" d={shape.brows} />
    {/if}
    <g class="eyes" bind:this={eyes}>
      {#each [shape.eyes.leftX, shape.eyes.rightX] as x, side (side)}
        {@const y = shape.eyes.y}
        {#if shape.eyes.kind === 'dot'}
          <circle cx={x} cy={y} r={EYE_RADIUS} fill="var(--ink)" />
        {:else if shape.eyes.kind === 'happy-arc'}
          <path class="line" d={`M${x - 2} ${y} Q${x} ${y - 2.2} ${x + 2} ${y}`} />
        {:else if shape.eyes.kind === 'calm-arc'}
          <path class="line" d={`M${x - 2} ${y - 0.6} Q${x} ${y + 1.4} ${x + 2} ${y - 0.6}`} />
        {:else}
          {@const inward = side === 0 ? 1 : -1}
          <path class="line" d={`M${x - inward * 1.6} ${y - 0.9} L${x + inward * 1.4} ${y} L${x - inward * 1.6} ${y + 0.9}`} />
        {/if}
      {/each}
    </g>
    {#if shape.tear}
      {@const { x, y } = shape.tear}
      <path class="tear" d={`M${x} ${y} Q${x + 1.5} ${y + 2.4} ${x} ${y + 3} Q${x - 1.5} ${y + 2.4} ${x} ${y} Z`} />
    {/if}
    {#if shape.mouth.filled}
      <path d={shape.mouth.path} fill="var(--ink)" stroke="var(--ink)" stroke-width="1" stroke-linejoin="round" />
    {:else}
      <path class="line" d={shape.mouth.path} />
    {/if}
  </g>
</svg>

<style>
  .face {
    --ink: var(--mochi-face-ink, var(--mochi-ink));
    overflow: visible;
  }

  .line {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .features,
  .eyes {
    transform-box: fill-box;
    transform-origin: center;
  }

  .tear {
    fill: var(--mochi-tear);
  }
</style>
