import { onBeforeUpdate, onMounted, onUnmounted, onUpdated, type Ref } from 'vue'

/**
 * Keeps the item staff is looking at still on the screen when items above it change height (F29, replaces the
 * frozen height of D25): a card above expires and becomes a small alert, is closed, or a new one arrives on top.
 *
 * "Anchor" = the item under a finger that is pressing, else the item holding the keyboard / field focus (if on
 * screen), else the item nearest to the middle of the screen. Its `top` is measured before the component's DOM
 * update and again right after it (same task, before the browser paints), and the page is scrolled by the
 * difference: no animation, nothing visible moves. If the anchor itself changes height its `top` does not change,
 * so it transforms in place and the items below move; if it is removed there is nothing to keep.
 *
 * It works on the document scroll and only for updates rendered by the calling component (in the staff queue every
 * change of a card goes through the view: states, order, errors, clock). The browser's own scroll anchoring
 * (`overflow-anchor`) is turned off on the list so that one mechanism decides, the same on every browser.
 */
export function useScrollAnchor(container: Ref<HTMLElement | null>, itemSelector: string) {
  let pressed: HTMLElement | null = null
  let anchor: { el: HTMLElement; top: number } | null = null

  const items = () => Array.from(container.value?.querySelectorAll<HTMLElement>(itemSelector) ?? [])
  const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < window.innerHeight

  function pick(): HTMLElement | null {
    if (pressed?.isConnected) return pressed
    const focused = document.activeElement?.closest<HTMLElement>(itemSelector)
    if (focused && container.value?.contains(focused) && onScreen(focused.getBoundingClientRect())) return focused
    const middle = window.innerHeight / 2
    let best: HTMLElement | null = null
    let bestDistance = Infinity
    for (const el of items()) {
      const r = el.getBoundingClientRect()
      if (!onScreen(r)) continue
      const distance = r.top <= middle && r.bottom >= middle ? 0 : Math.min(Math.abs(r.top - middle), Math.abs(r.bottom - middle))
      if (distance < bestDistance) {
        best = el
        bestDistance = distance
      }
    }
    return best
  }

  onBeforeUpdate(() => {
    const el = pick()
    anchor = el ? { el, top: el.getBoundingClientRect().top } : null
  })

  onUpdated(() => {
    if (!anchor) return
    const { el, top } = anchor
    anchor = null
    if (!el.isConnected) return
    const delta = el.getBoundingClientRect().top - top
    if (Math.abs(delta) >= 0.5) window.scrollBy({ top: delta, behavior: 'instant' })
  })

  // A tap already started stays on its card: the pressed card wins over everything else until shortly after the finger
  // lifts, so the update caused by the tap itself (the `click` comes after `pointerup`) still keeps that card in place.
  // Mobile Safari does not focus a tapped button, so the focus alone would not say which card was touched.
  let release: ReturnType<typeof setTimeout> | undefined
  const down = (e: PointerEvent) => {
    clearTimeout(release)
    pressed = (e.target as Element | null)?.closest<HTMLElement>(itemSelector) ?? null
  }
  const up = () => {
    clearTimeout(release)
    release = setTimeout(() => (pressed = null), 500)
  }
  onMounted(() => {
    window.addEventListener('pointerdown', down, { capture: true, passive: true })
    window.addEventListener('pointerup', up, { capture: true, passive: true })
    window.addEventListener('pointercancel', up, { capture: true, passive: true })
  })
  onUnmounted(() => {
    clearTimeout(release)
    window.removeEventListener('pointerdown', down, { capture: true })
    window.removeEventListener('pointerup', up, { capture: true })
    window.removeEventListener('pointercancel', up, { capture: true })
  })
}
