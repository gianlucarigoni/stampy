import { onBeforeUnmount, ref } from 'vue'

// Breakpoints of the custom rules, in em (50-responsive-spec §1): enlarged text moves the layout like zoom does.
// Same values as `$bp-tablet` / `$bp-desktop` in styles/stampy.scss.
export const TABLET_UP = '(min-width: 48em)'
export const DESKTOP_UP = '(min-width: 62em)'

/** Reactive `matchMedia`: true while the query matches, follows resizes and rotations. */
export function useMediaQuery(query: string) {
  const list = window.matchMedia(query)
  const matches = ref(list.matches)
  const onChange = (e: MediaQueryListEvent) => (matches.value = e.matches)
  list.addEventListener('change', onChange)
  onBeforeUnmount(() => list.removeEventListener('change', onChange))
  return matches
}
