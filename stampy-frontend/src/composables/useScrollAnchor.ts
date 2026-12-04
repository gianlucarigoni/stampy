import { onBeforeUpdate, onMounted, onUnmounted, onUpdated, type Ref } from 'vue'

/**
 * Keeps the item staff is looking at still on the screen when items above it change height (F29, replaces the
 * frozen height of D25): a card above expires and becomes a small alert, is closed, or a new one arrives on top.
 *
 * "Anchor" = the item under a finger that is pressing, else the `preferred` item (tablet/desktop: the selected row of
 * the list, F39-1; a tap in the detail panel presses no row), else the item holding the keyboard / field focus, else
 * the item nearest to the middle of the screen; the last three only if on screen. Its `top` is measured before the
 * component's DOM update and again right after it (same task, before the browser paints), and the page is scrolled by
 * the difference: no animation, nothing visible moves. If the anchor itself changes height its `top` does not change,
 * so it transforms in place and the items below move; if it is removed there is nothing to keep.
 *
 * It works on the document scroll and only for updates rendered by the calling component (in the staff queue every
 * change of a card goes through the view: states, order, errors, clock). `container` and `itemSelector` are read at
 * every update, so the view can switch between the cards (phone) and the rows of the list (tablet/desktop). The
 * browser's own scroll anchoring (`overflow-anchor`) is turned off on the list so that one mechanism decides, the same
 * on every browser.
 */
export function useScrollAnchor(
  container: Readonly<Ref<HTMLElement | null>>,
  itemSelector: string | (() => string),
  preferred?: () => HTMLElement | null,
) {
  const selector = () => (typeof itemSelector === 'string' ? itemSelector : itemSelector())
  let pressed: HTMLElement | null = null
  let anchor: { el: HTMLElement; top: number } | null = null

  const items = () => Array.from(container.value?.querySelectorAll<HTMLElement>(selector()) ?? [])
  const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < window.innerHeight

  function pick(): HTMLElement | null {
    if (pressed?.isConnected && container.value?.contains(pressed)) return pressed
    const chosen = preferred?.()
    if (chosen && container.value?.contains(chosen) && onScreen(chosen.getBoundingClientRect())) return chosen
    const focused = document.activeElement?.closest<HTMLElement>(selector())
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
    pressed = (e.target as Element | null)?.closest<HTMLElement>(selector()) ?? null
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
