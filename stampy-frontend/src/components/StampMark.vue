<script setup lang="ts">
// One circle of the stamp card (21 §4.5). `filled`: orange disc, inner ring, black star (P1). `empty`: dashed ring.
// `next`: the first empty one, with an orange dotted ring (P4). `fresh`: filled + a ring that grows once (B18).
// Stamps sit only on `surface` (the card), never on `surface-2`. Colors come from the tokens, so both themes work.
import { ICONS } from '@/components/ui/icons'

defineProps<{ state: 'filled' | 'empty' | 'next'; index: number; fresh?: boolean; delay?: number }>()
// Same tilt for the same index at every render (deterministic, no random flicker): -5..5 degrees.
const TILTS = [-4, 3, -2, 5, -3, 2, -5, 4, -1, 3]
</script>

<template>
  <svg
    class="stamp-mark"
    :class="{ 'is-fresh': fresh }"
    :style="fresh ? { '--delay': `${delay ?? 0}ms` } : undefined"
    viewBox="-6 -6 76 76"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="state === 'filled'">
      <circle v-if="fresh" class="newring" cx="32" cy="32" r="33.5" fill="none" stroke="var(--app-stamp)" stroke-width="3" />
      <g :transform="`rotate(${TILTS[index % TILTS.length]} 32 32)`">
        <g class="stamp-body">
          <circle cx="32" cy="32" r="29" fill="var(--app-stamp)" />
          <circle cx="32" cy="32" r="23" fill="none" stroke="var(--app-stamp-ink)" stroke-opacity=".55" stroke-width="2" />
          <svg x="18" y="18" width="28" height="28" viewBox="0 0 256 256" fill="#000"><path :d="ICONS['star-fill'][0]" /></svg>
        </g>
      </g>
    </template>
    <circle v-else-if="state === 'next'" cx="32" cy="32" r="27" fill="none" stroke="var(--app-stamp)" stroke-width="3.5" stroke-dasharray="1 7" stroke-linecap="round" />
    <circle v-else cx="32" cy="32" r="27" fill="none" stroke="var(--app-field)" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round" />
  </svg>
</template>
