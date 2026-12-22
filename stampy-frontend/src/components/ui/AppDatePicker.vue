<script setup lang="ts">
// Date field with our own calendar (F13-4): the same on desktop, tablet and phone, and no typing, so no malformed date.
// The field is a button with the label inside («Dal 26/11/2026»); the calendar is a native modal <dialog> (focus trap,
// Esc and focus back to the field for free). Values are local calendar days as YYYY-MM-DD, like <input type="date">.
import { computed, nextTick, ref } from 'vue'
import AppButton from './AppButton.vue'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ label: string; id: string; min?: string; max?: string; invalid?: boolean; describedby?: string; group?: string }>()
const model = defineModel<string>({ default: '' })

const pad = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}
const longText = (v: string) => parse(v).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const shown = computed(() => (model.value ? parse(model.value).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''))

const WEEKDAYS = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']

const dialog = ref<HTMLDialogElement | null>(null)
const isOpen = ref(false)
const active = ref(key(new Date())) // the day that has the keyboard focus; its month is the one on screen
const today = ref(key(new Date()))

const outside = (v: string) => (!!props.min && v < props.min) || (!!props.max && v > props.max)
const clamp = (v: string) => (props.max && v > props.max ? props.max : props.min && v < props.min ? props.min : v)

const monthTitle = computed(() => parse(active.value).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }))
/** Weeks (Monday first) of the active month; `null` = a cell of another month. */
const weeks = computed(() => {
  const a = parse(active.value)
  const first = new Date(a.getFullYear(), a.getMonth(), 1)
  const days = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = Array.from({ length: (first.getDay() + 6) % 7 }, () => null)
  for (let d = 1; d <= days; d++) cells.push(key(new Date(a.getFullYear(), a.getMonth(), d)))
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
})
const prevOff = computed(() => !!props.min && active.value.slice(0, 7) <= props.min.slice(0, 7))
const nextOff = computed(() => !!props.max && active.value.slice(0, 7) >= props.max.slice(0, 7))

const focusActive = () => dialog.value?.querySelector<HTMLElement>(`[data-day="${active.value}"]`)?.focus()

async function open() {
  today.value = key(new Date())
  active.value = clamp(model.value || today.value)
  isOpen.value = true
  dialog.value?.showModal()
  await nextTick()
  focusActive()
}
const close = () => dialog.value?.close()
function choose(day: string) {
  if (outside(day)) return
  model.value = day
  close()
}
function clear() {
  model.value = ''
  close()
}

/** Same day of the month `n` months away (the last day if it is shorter), within the limits. */
function shiftMonth(n: number) {
  const a = parse(active.value)
  const last = new Date(a.getFullYear(), a.getMonth() + n + 1, 0).getDate()
  active.value = clamp(key(new Date(a.getFullYear(), a.getMonth() + n, Math.min(a.getDate(), last))))
}
async function onKey(e: KeyboardEvent) {
  const a = parse(active.value)
  const dow = (a.getDay() + 6) % 7
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -dow, End: 6 - dow }
  if (e.key in steps) active.value = clamp(key(new Date(a.getFullYear(), a.getMonth(), a.getDate() + steps[e.key]!)))
  else if (e.key === 'PageUp') shiftMonth(e.shiftKey ? -12 : -1)
  else if (e.key === 'PageDown') shiftMonth(e.shiftKey ? 12 : 1)
  else return
  e.preventDefault()
  await nextTick()
  focusActive()
}
</script>

<template>
  <div class="app-date">
    <button :id="id" type="button" class="app-date-btn" :class="{ 'is-invalid': invalid }" aria-haspopup="dialog" :aria-expanded="isOpen" :data-value="model" :aria-describedby="describedby" @click="open">
      <span class="app-date-label"><span v-if="group" class="visually-hidden">{{ group }}, </span>{{ label }}</span>
      <span class="app-date-value">{{ shown }}</span>
      <AppIcon name="calendar-blank" :size="20" class="app-date-icon" />
    </button>
    <dialog :id="`${id}-dialog`" ref="dialog" class="app-date-dialog" :aria-label="`Scegli la data: ${label}`" @close="isOpen = false" @click.self="close">
      <template v-if="isOpen">
        <div class="app-date-head">
          <button type="button" class="app-date-nav" aria-label="Mese precedente" :aria-disabled="prevOff" @click="prevOff || shiftMonth(-1)">
            <AppIcon name="caret-left" :size="20" />
          </button>
          <h2 class="app-date-month" aria-live="polite">{{ monthTitle }}</h2>
          <button type="button" class="app-date-nav" aria-label="Mese successivo" :aria-disabled="nextOff" @click="nextOff || shiftMonth(1)">
            <AppIcon name="caret-right" :size="20" />
          </button>
        </div>
        <table class="app-date-grid" role="grid" :aria-label="monthTitle" @keydown="onKey">
          <thead>
            <tr>
              <th v-for="d in WEEKDAYS" :key="d" scope="col" :abbr="d">{{ d[0]!.toUpperCase() }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(week, w) in weeks" :key="w">
              <td v-for="(day, i) in week" :key="day ?? `x${i}`" role="gridcell" :aria-selected="day ? day === model : undefined">
                <button
                  v-if="day"
                  type="button"
                  class="app-date-day"
                  :class="{ 'is-selected': day === model, 'is-today': day === today }"
                  :data-day="day"
                  :tabindex="day === active ? 0 : -1"
                  :aria-label="longText(day)"
                  :aria-current="day === today ? 'date' : undefined"
                  :aria-disabled="outside(day) || undefined"
                  @click="choose(day)"
                >{{ Number(day.slice(8)) }}</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="app-date-foot">
          <AppButton variant="link" :block="false" @click="clear">Cancella</AppButton>
          <AppButton variant="link" :block="false" @click="close">Chiudi</AppButton>
        </div>
      </template>
    </dialog>
  </div>
</template>
