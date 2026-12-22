<script setup lang="ts">
// Stamp card (21 §4.5, D16): number, "su N", what is missing, the grid of stamps. Always the same for everyone: the
// venue's branding lives only in the Profile cards. The venue name shows only if the backend sent it (B31).
// B18: with `fresh` the last `newCount` stamps are drawn as "new" (filled one after the other, a ring grows once).
// The rule that splits stamps and rewards is NOT here: the numbers arrive from the backend.
import { computed } from 'vue'
import AppChip from '@/components/ui/AppChip.vue'
import StampMark from './StampMark.vue'

const props = defineProps<{
  count: number
  required: number
  venueName?: string
  /** How many of the last filled stamps are new (from `stampsAdded`). Only drawn as new with `fresh`. */
  newCount?: number
  fresh?: boolean
}>()

// Past 20 slots the circles stop being readable: the number and "ne mancano N" stay (21 §4.5).
const MAX_SLOTS = 20
const showGrid = computed(() => props.required > 0 && props.required <= MAX_SLOTS)
const full = computed(() => props.required > 0 && props.count >= props.required)
const missing = computed(() => Math.max(0, props.required - props.count))
// Balanced rows of at most 5 (10 -> 5+5, 8 -> 4+4): never a lone circle on the last row.
const cols = computed(() => Math.ceil(props.required / Math.ceil(props.required / 5)))
const firstNew = computed(() => (props.fresh ? props.count - Math.min(props.newCount ?? 0, props.count) : props.count))

type Slot = { n: number; state: 'filled' | 'empty' | 'next'; fresh: boolean; delay: number }
const slots = computed<Slot[]>(() =>
  Array.from({ length: props.required }, (_, i) => {
    const n = i + 1
    if (n <= props.count) {
      const isFresh = props.fresh === true && n > firstNew.value
      // One after the other, 110 ms apart; capped so a big request does not take seconds.
      return { n, state: 'filled', fresh: isFresh, delay: isFresh ? Math.min(n - firstNew.value - 1, 9) * 110 : 0 }
    }
    return { n, state: n === props.count + 1 ? 'next' : 'empty', fresh: false, delay: 0 }
  }),
)
const label = computed(() => `${props.count} ${props.count === 1 ? 'timbro' : 'timbri'} su ${props.required}`)
</script>

<template>
  <section class="card card-body stamp-card" :aria-label="venueName ? `Card di ${venueName}` : 'La tua card'">
    <p v-if="venueName" class="stamp-card-venue">{{ venueName }}</p>
    <div class="stamp-card-head">
      <div>
        <p class="t-big">{{ count }}<span> su {{ required }}</span></p>
        <p class="stamp-card-missing">{{ full ? 'card piena' : missing === 1 ? 'ne manca 1' : `ne mancano ${missing}` }}</p>
      </div>
      <AppChip v-if="full" variant="prize" icon="gift-fill">Premio al prossimo timbro</AppChip>
    </div>
    <div v-if="showGrid" class="stamp-grid" :style="{ '--cols': cols }" role="img" :aria-label="label">
      <StampMark v-for="s in slots" :key="s.n" :state="s.state" :index="s.n - 1" :fresh="s.fresh" :delay="s.delay" />
    </div>
    <slot />
  </section>
</template>
