<script lang="ts">
  import type { MomentView } from '../lib/api.ts'
  import { photoUrl } from '../lib/api.ts'
  import Avatar from './avatar.svelte'
  import Chip from './chip.svelte'

  let { moment }: { moment: MomentView } = $props()

  const firstPhoto = $derived(moment.photos[0])
</script>

<a class="card" data-testid="moment-card" href="/moments/{moment.id}">
  <h3>{moment.title}{#if moment.highlight}<span class="star" aria-label="highlight"> ★</span>{/if}</h3>
  {#if moment.place}<p class="place">{moment.place.name}</p>{/if}
  {#if moment.people.length}
    <div class="people">
      {#each moment.people.slice(0, 5) as person (person.id)}
        <Avatar named={person} size={26} />
      {/each}
      <span class="names">{moment.people.map((person) => person.name).join(', ')}</span>
    </div>
  {/if}
  {#if firstPhoto}
    <img src={photoUrl(firstPhoto.id)} alt={firstPhoto.caption} loading="lazy" />
  {/if}
  {#if moment.tags.length}
    <div class="tags">
      {#each moment.tags as tag (tag.name)}
        <Chip>{#if tag.emoji}<span class="emoji">{tag.emoji}</span>{:else}#{/if}{tag.name}</Chip>
      {/each}
    </div>
  {/if}
</a>

<style>
  /* A card of ivory paper with a steel edge, like the other papers on the story page's wall. */
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-photo);
    background: var(--ivory);
    box-shadow:
      var(--shadow-soft),
      inset 0 0 0 1px var(--details-edge);
    color: var(--ivory-ink);
    text-decoration: none;
    min-width: 0;
  }
  h3 {
    font-family: var(--font-plaque);
    font-size: 17px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .star {
    color: var(--case-trim-dark);
  }
  .place {
    margin: 0;
    color: var(--details-ink-soft);
    font-family: var(--font-hand);
    font-size: 14px;
  }
  .people {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .people :global(.avatar + .avatar) {
    margin-left: -8px;
  }
  .names {
    margin-left: var(--space-2);
    color: var(--details-ink-soft);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: var(--radius-photo);
    background: var(--ivory-light);
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  :focus-visible {
    outline: 2px solid var(--case-trim-dark);
    outline-offset: 2px;
  }
</style>
