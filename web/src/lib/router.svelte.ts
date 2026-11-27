// The URL is the single source of truth for which screen shows and for filters.
// Screens read it through `currentUrl()`; controls change it through `navigate()`.
import { createSubscriber } from 'svelte/reactivity'

// pushState and replaceState do not fire popstate, so navigate() announces itself.
const NAVIGATE_EVENT = 'mo-chi:navigate'

const subscribe = createSubscriber((update) => {
  window.addEventListener('popstate', update)
  window.addEventListener(NAVIGATE_EVENT, update)
  return () => {
    window.removeEventListener('popstate', update)
    window.removeEventListener(NAVIGATE_EVENT, update)
  }
})

export function currentUrl(): URL {
  subscribe()
  return new URL(window.location.href)
}

export function navigate(path: string, options: { replace?: boolean } = {}) {
  if (options.replace) {
    history.replaceState(null, '', path)
  } else {
    history.pushState(null, '', path)
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}

/** Routes same-origin link clicks through navigate() instead of a full page load. */
export function handleLinkClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const anchor = (event.target as Element | null)?.closest('a')
  if (!anchor || anchor.target || anchor.hasAttribute('download')) return
  const url = new URL(anchor.href)
  if (url.origin !== window.location.origin) return
  event.preventDefault()
  navigate(`${url.pathname}${url.search}${url.hash}`)
}
