<script lang="ts">
  // The shop's menu (☰): a small panel from the menu button with plain links to the other
  // screens. Escape or a tap outside closes it; the shop puts focus back on the button.
  import { tick } from 'svelte'

  interface Props {
    onclose: () => void
  }

  let { onclose }: Props = $props()

  const LINKS = [
    { href: '/names/people', label: 'People' },
    { href: '/names/places', label: 'Places' },
    { href: '/names/tags', label: 'Tags' },
    { href: '/names/moods', label: 'Moods' },
    { href: '/workbench', label: 'Workbench' },
  ] as const

  let panel: HTMLElement | undefined = $state()

  // Focus moves into the panel when it opens, so the keyboard can use it.
  $effect(() => {
    tick().then(() => panel?.querySelector('a')?.focus())
  })

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    onclose()
  }

  // The menu button toggles the menu itself, so a press on it is not "outside".
  function closeOnPressOutside(event: PointerEvent) {
    const target = event.target as Element | null
    if (target && panel?.contains(target)) return
    if (target?.closest('button[aria-label="Menu"]')) return
    onclose()
  }
</script>

<svelte:window onkeydown={closeOnEscape} onpointerdown={closeOnPressOutside} />

<nav class="shop-menu" aria-label="Menu" bind:this={panel}>
  {#each LINKS as link (link.href)}
    <a href={link.href} onclick={onclose}>{link.label}</a>
  {/each}
</nav>

<style>
  .shop-menu {
    position: absolute;
    z-index: 40;
    top: calc(
      var(--wall-pad-top) + var(--wall-button-size) + var(--space-1) + env(safe-area-inset-top, 0px)
    );
    left: calc(var(--space-3) + env(safe-area-inset-left, 0px));
    display: grid;
    min-width: 168px;
    padding: var(--space-2);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-card);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
  }

  a {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-pill);
    color: var(--color-ink);
    font-family: var(--font-body, inherit);
    text-decoration: none;
  }

  a:hover,
  a:focus-visible {
    background: var(--color-kinako);
  }
</style>
