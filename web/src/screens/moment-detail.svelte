<script lang="ts">
  import { untrack } from 'svelte'
  import Avatar from '../components/avatar.svelte'
  import Chip from '../components/chip.svelte'
  import MoodMochi from '../components/mood-mochi.svelte'
  import { type MomentView, photoUrl } from '../lib/api.ts'
  import { displayDate, yearsAgo } from '../lib/moment-dates.ts'
  import { renderNote } from '../lib/render-note.ts'
  import { authorName } from '../lib/moment-facts.ts'
  import { faceLabel, moodFace } from '../lib/moods.ts'
  import { storyPath } from '../lib/name-lists.ts'
  import { navigate } from '../lib/router.svelte.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api, params }: ScreenProps = $props()

  let moment = $state<MomentView | null>(null)
  let error = $state<string | null>(null)
  let photoIndex = $state(0)
  let viewerEmail = $state<string | null>(null)

  $effect(() => {
    api.me().then((viewer) => {
      viewerEmail = viewer.email
    })
  })

  const face = $derived(moment ? moodFace(moment.moods) : null)
  const noteHtml = $derived(moment ? renderNote(moment.note) : '')

  async function load(id: string) {
    moment = null
    error = null
    photoIndex = 0
    try {
      const loaded = await api.getMoment(id)
      if (id === params.id) moment = loaded
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const id = params.id ?? ''
    untrack(() => load(id))
  })

  function goBack() {
    if (history.length > 1) {
      history.back()
      return
    }
    navigate('/')
  }

  function trackPhoto(event: Event) {
    const carousel = event.currentTarget as HTMLElement
    photoIndex = Math.round(carousel.scrollLeft / carousel.clientWidth)
  }
</script>

<div class="page">
  <header class="bar">
    <button class="round-button" onclick={goBack} aria-label="Back">←</button>
    {#if moment}
      <a class="edit" href="/moments/{moment.id}/edit">Edit</a>
    {/if}
  </header>

  <main>
    {#if error}
      <p class="status">Could not load this mochi: {error}</p>
    {:else if !moment}
      <p class="status">Loading…</p>
    {:else}
      {#if moment.photos.length}
        <div class="hero">
          <div class="carousel" onscroll={trackPhoto}>
            {#each moment.photos as photo (photo.id)}
              <img data-testid="moment-photo" src={photoUrl(photo.id)} alt={photo.caption} />
            {/each}
          </div>
          {#if moment.photos.length > 1}
            <div class="dots" aria-hidden="true">
              {#each moment.photos as photo, index (photo.id)}
                <span class="dot" class:active={index === photoIndex}></span>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      <div class="body">
        {#if moment.place}
          <a class="place" href={storyPath('place', moment.place.slug)}>📍 {moment.place.name}</a>
        {/if}
        <h1>{moment.title}</h1>
        {#if moment.tags.length}
          <div class="chips">
            {#each moment.tags as tag (tag.name)}
              <Chip href={storyPath('tag', tag.name)}>{#if tag.emoji}<span class="emoji">{tag.emoji}</span>{:else}#{/if}{tag.name}</Chip>
            {/each}
          </div>
        {/if}

        <section class="card info">
          <p class="date">{displayDate(moment.occurredOn)}</p>
          <p class="soft">{yearsAgo(moment.occurredOn, new Date())}</p>
        </section>

        {#if moment.people.length}
          <section class="people">
            {#each moment.people as person (person.id)}
              <a data-testid="moment-person" href={storyPath('person', person.slug)}>
                <Avatar named={person} size={44} />
                <span>{person.name}</span>
              </a>
            {/each}
          </section>
        {/if}

        {#if moment.note.trim()}
          <section class="note">{@html noteHtml}</section>
        {/if}

        <section class="mood">
          <MoodMochi {face} size={56} />
          {#if moment.moods.length}
            <div class="chips">
              {#each moment.moods as mood (mood.id)}
                <Chip href={storyPath('mood', mood.slug)}>{#if mood.emoji}<span class="emoji">{mood.emoji}</span>{' '}{/if}{mood.name}</Chip>
              {/each}
            </div>
          {:else}
            <span>{faceLabel(face)}</span>
          {/if}
        </section>

        {#if viewerEmail && moment.author !== viewerEmail}
          <p class="badge">from {authorName(moment.author)}</p>
        {/if}
      </div>
    {/if}
  </main>
</div>

<style>
  /* The details sheet's content as a full page of its own paper: sign paper and ivory ink,
     steel edges, the shop's type (a plaque title, a handwritten date, maru body). */
  .page {
    min-height: 100dvh;
    background: var(--sign-paper);
    color: var(--details-ink);
    font-family: var(--details-font-body);
  }
  .bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10;
    display: flex;
    justify-content: space-between;
    padding: calc(var(--space-3) + env(safe-area-inset-top)) var(--space-4) 0;
  }
  /* The wall controls' ivory discs, over the photo; the Edit one wears the case's pink edge,
     like the wall's add button. */
  .round-button,
  .edit {
    display: inline-grid;
    place-items: center;
    min-width: 40px;
    height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--radius-pill);
    background: var(--wall-button-bg);
    color: var(--wall-button-ink);
    box-shadow: var(--wall-button-shadow);
    text-decoration: none;
    font-family: var(--font-hand);
    font-size: 16px;
    font-weight: 400;
    cursor: pointer;
  }
  .edit {
    border-color: var(--wall-add-edge);
  }
  main {
    max-width: 640px;
    margin: 0 auto;
    padding-bottom: calc(var(--space-5) + env(safe-area-inset-bottom));
  }
  .status {
    padding: calc(var(--bar-height) + var(--space-5)) var(--space-4) 0;
    text-align: center;
    color: var(--details-ink-soft);
  }
  .hero {
    position: relative;
  }
  .carousel {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
  }
  .carousel::-webkit-scrollbar {
    display: none;
  }
  img {
    flex: none;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    scroll-snap-align: center;
    background: var(--ivory);
  }
  .dots {
    position: absolute;
    bottom: var(--space-3);
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    gap: var(--space-2);
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ivory-light);
    opacity: 0.6;
  }
  .dot.active {
    opacity: 1;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: calc(var(--bar-height) + var(--space-3) + env(safe-area-inset-top)) var(--space-4) 0;
  }
  .hero + .body {
    padding-top: var(--space-4);
  }
  .place {
    text-decoration: none;
  }
  .place,
  .soft {
    margin: 0;
    color: var(--details-ink-soft);
    font-size: 14px;
  }
  .place {
    font-family: var(--font-hand);
  }
  h1 {
    font-family: var(--details-font-title);
    font-size: 30px;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  /* A card like the sheet's chips: ivory paper with a steel edge. */
  .card {
    padding: var(--space-4);
    border-radius: var(--add-slip-radius);
    background: var(--details-chip-paper);
    box-shadow:
      inset 0 0 0 1px var(--details-edge),
      var(--shadow-soft);
  }
  .date {
    margin: 0 0 var(--space-1);
    font-family: var(--details-font-date);
    font-size: 15px;
    font-weight: 400;
  }
  .people {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
  }
  .people a {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    max-width: 72px;
    text-decoration: none;
    font-size: 12px;
    text-align: center;
  }
  .note {
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  .note :global(p) {
    margin: 0 0 var(--space-3);
  }
  .note :global(img) {
    max-width: 100%;
    height: auto;
    aspect-ratio: auto;
  }
  .mood {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    color: var(--details-ink-soft);
  }
  .badge {
    align-self: flex-start;
    margin: 0;
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--details-chip-paper);
    box-shadow: inset 0 0 0 1px var(--details-edge);
    font-family: var(--font-hand);
    font-size: 13px;
  }
</style>
