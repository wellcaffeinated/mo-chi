<script lang="ts">
  // Five mochi from squished and sad (1) to round and beaming (5), plus a plain one for no mood.
  let { mood, size = 28 }: { mood: number | null; size?: number } = $props()

  const SHAPES = {
    0: { rx: 13, ry: 11, cy: 17, mouth: 'M12 19 Q16 20 20 19', tint: 'var(--color-surface)' },
    1: { rx: 15, ry: 8, cy: 20, mouth: 'M12 22 Q16 19 20 22', tint: '#e3e6ef' },
    2: { rx: 14, ry: 9.5, cy: 19, mouth: 'M12.5 21 Q16 19.5 19.5 21', tint: '#eef0f3' },
    3: { rx: 13, ry: 11, cy: 17, mouth: 'M12.5 19.5 L19.5 19.5', tint: 'var(--color-surface)' },
    4: { rx: 12.5, ry: 12, cy: 16.5, mouth: 'M12 18.5 Q16 22 20 18.5', tint: '#fff6f2' },
    5: { rx: 12, ry: 13, cy: 16, mouth: 'M11.5 18 Q16 24 20.5 18', tint: '#fff0ee' },
  } as const

  const LABELS = ['no mood', 'rough', 'low', 'okay', 'good', 'wonderful'] as const

  const shape = $derived(SHAPES[(mood ?? 0) as keyof typeof SHAPES] ?? SHAPES[0])
  const label = $derived(LABELS[mood ?? 0] ?? 'no mood')
</script>

<svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={`mood: ${label}`}>
  <ellipse cx="16" cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={shape.tint} stroke="var(--color-ink-soft)" stroke-width="1.2" />
  {#if mood}
    <circle cx="11" cy={shape.cy + 1.5} r="1.8" fill="var(--color-sakura)" />
    <circle cx="21" cy={shape.cy + 1.5} r="1.8" fill="var(--color-sakura)" />
  {/if}
  <circle cx="13" cy={shape.cy - 1.5} r="1.1" fill="var(--color-ink)" />
  <circle cx="19" cy={shape.cy - 1.5} r="1.1" fill="var(--color-ink)" />
  <path d={shape.mouth} fill="none" stroke="var(--color-ink)" stroke-width="1.2" stroke-linecap="round" />
</svg>
