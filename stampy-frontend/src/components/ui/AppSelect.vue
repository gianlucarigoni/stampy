<script setup lang="ts">
// Custom select (F20): a full-width button that opens a listbox below it, in the style of VenueSwitcher/AppMenu.
// ARIA: button `aria-haspopup="listbox"` + `aria-expanded`; list `role="listbox"` with `role="option"` and
// `aria-selected` on the current one. Focus moves to the list while open (`aria-activedescendant`).
// Keys: Enter/Space/↓/↑ open; ↑ ↓ Home End move; a letter jumps to the next option starting with it; Enter/Space chooses;
// Esc closes and returns focus to the button; Tab closes; a tap outside closes.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import AppIcon from './AppIcon.vue'

export interface SelectOption {
  value: string
  label: string
}

const props = defineProps<{ options: SelectOption[]; label: string; id?: string }>()
const model = defineModel<string>({ default: '' })

const autoId = useId()
const buttonId = computed(() => props.id ?? `sel-${autoId}`)
const labelId = computed(() => `${buttonId.value}-label`)
const listId = computed(() => `${buttonId.value}-list`)
const optionId = (i: number) => `${listId.value}-${i}`

const open = ref(false)
const active = ref(0)
const root = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)
const listbox = ref<HTMLElement | null>(null)

const selectedIndex = computed(() => props.options.findIndex((o) => o.value === model.value))
const selectedLabel = computed(() => props.options[selectedIndex.value]?.label ?? '')

async function reveal() {
  await nextTick()
  listbox.value?.querySelector<HTMLElement>(`#${CSS.escape(optionId(active.value))}`)?.scrollIntoView({ block: 'nearest' })
}
async function openList() {
  if (open.value) return
  active.value = Math.max(selectedIndex.value, 0)
  open.value = true
  await nextTick()
  listbox.value?.focus()
  void reveal()
}
function close(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) button.value?.focus()
}
function choose(i: number) {
  const o = props.options[i]
  if (o) model.value = o.value
  close(true)
}
function move(i: number) {
  active.value = Math.min(Math.max(i, 0), props.options.length - 1)
  void reveal()
}

function onButtonKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    void openList()
  }
}

let typed = ''
let typedTimer: ReturnType<typeof setTimeout> | undefined
function typeahead(ch: string) {
  typed += ch.toLowerCase()
  clearTimeout(typedTimer)
  typedTimer = setTimeout(() => (typed = ''), 600)
  const n = props.options.length
  const repeated = [...typed].every((c) => c === typed[0]) // "ccc" cycles through the C's
  const needle = repeated ? typed[0]! : typed
  const from = repeated ? active.value + 1 : active.value
  for (let k = 0; k < n; k++) {
    const i = (from + k) % n
    if (props.options[i]!.label.toLowerCase().startsWith(needle)) return move(i)
  }
}

function onListKey(e: KeyboardEvent) {
  const n = props.options.length
  switch (e.key) {
    case 'ArrowDown': move(active.value + 1); break
    case 'ArrowUp': move(active.value - 1); break
    case 'Home': move(0); break
    case 'End': move(n - 1); break
    case 'Enter':
    case ' ':
      if (e.key === ' ' && typed) { typeahead(' '); break }
      choose(active.value)
      break
    case 'Escape':
      e.stopPropagation()
      close(true)
      break
    case 'Tab':
      if (e.shiftKey) { e.preventDefault(); close(true) } else { button.value?.focus(); close() } // then Tab moves on
      return
    default:
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(e.key)
      else return
  }
  e.preventDefault()
}

const onDocClick = (e: MouseEvent) => {
  if (open.value && !root.value?.contains(e.target as Node)) close()
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  clearTimeout(typedTimer)
})
</script>

<template>
  <div ref="root" class="app-select">
    <span :id="labelId" class="form-label">{{ label }}</span>
    <button
      :id="buttonId"
      ref="button"
      type="button"
      class="app-select-btn"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-labelledby="`${labelId} ${buttonId}`"
      @click="open ? close() : openList()"
      @keydown="onButtonKey"
    >
      <span class="app-select-value">{{ selectedLabel }}</span>
      <AppIcon :name="open ? 'caret-up' : 'caret-down'" :size="22" />
    </button>
    <ul
      v-show="open"
      :id="listId"
      ref="listbox"
      class="app-select-list"
      role="listbox"
      tabindex="-1"
      :aria-labelledby="labelId"
      :aria-activedescendant="open ? optionId(active) : undefined"
      @keydown="onListKey"
    >
      <li
        v-for="(o, i) in options"
        :id="optionId(i)"
        :key="o.value"
        role="option"
        class="app-select-option"
        :class="{ 'is-selected': i === selectedIndex, 'is-active': i === active }"
        :aria-selected="i === selectedIndex"
        @mousedown.prevent
        @click="choose(i)"
      >
        <span class="app-select-text">{{ o.label }}</span>
        <AppIcon v-if="i === selectedIndex" name="check" :size="22" />
      </li>
    </ul>
  </div>
</template>
