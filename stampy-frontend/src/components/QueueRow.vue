<script setup lang="ts">
// One row of the list of the staff queue on tablet and desktop (F13-2, D35 A, 50 §0.3). The row only selects: the
// actions (stepper, Conferma, Rifiuta) live in the detail of the selected request.
//   pending  -> code 17, customer name (or «Nome non indicato»), «da X · scade tra Y», chip «Nuova» (3 s) or «Premio»
//   undo     -> quiet `info` row «Confermo N prodotti · invio tra N s»
//   sending  -> «Invio…»
//   done / closed -> the same alert as the queue card (QueueOutcome), with «Chiudi {codice}»
// Selected = border 2 px `text` and a 4 px `action` bar on the left, `aria-current`.
import { computed } from 'vue'
import type { QueueItem } from '@/api/endpoints'
import { expiryText, type CardState } from '@/components/QueueCard.vue'
import QueueOutcome from '@/components/QueueOutcome.vue'
import AppChip from '@/components/ui/AppChip.vue'
import { sinceText } from '@/utils/format'

const props = defineProps<{ item: QueueItem; state: CardState; now: number; isNew?: boolean; selected?: boolean }>()
const emit = defineEmits<{ select: []; close: [] }>()

const code = computed(() => props.item.publicCode)
const codeParts = computed(() => (code.value.length === 8 ? [code.value.slice(0, 4), code.value.slice(4)] : [code.value]))
const full = computed(() => props.item.stampsCount >= props.item.stampsRequired)
const undoText = computed(() => {
  if (props.state.kind !== 'undo') return ''
  const s = Math.max(0, Math.ceil((props.state.deadline - props.now) / 1000))
  const what = props.state.action === 'confirm' ? `Confermo ${props.state.products} ${props.state.products === 1 ? 'prodotto' : 'prodotti'}` : 'Rifiuto la richiesta'
  return { what, when: `invio tra ${s} s` }
})
</script>

<template>
  <li :id="`row-${item.requestId}`" class="queue-row" :class="{ 'is-selected': selected }">
    <!-- An outcome or a closed request: the alert says everything, «Chiudi» is its only action. When the request is
         also in the detail (selected), only the detail announces it. -->
    <QueueOutcome v-if="state.kind === 'done' || state.kind === 'closed'" :item="item" :state="state" :announce="!selected" @close="emit('close')" />

    <button
      v-else
      type="button"
      class="queue-row-btn"
      :class="{ 'is-new': isNew && state.kind === 'pending', 'is-quiet': state.kind !== 'pending' }"
      :aria-current="selected ? 'true' : undefined"
      aria-controls="queue-detail"
      @click="emit('select')"
    >
      <span class="queue-row-top">
        <span class="queue-row-code" :aria-label="`Codice ${code}`"><span v-for="p in codeParts" :key="p">{{ p }}</span></span>
        <AppChip v-if="isNew && state.kind === 'pending'" variant="action">Nuova</AppChip>
        <AppChip v-else-if="full && state.kind === 'pending'" variant="prize" icon="gift-fill">Premio</AppChip>
      </span>
      <template v-if="state.kind === 'undo' && undoText">
        <span class="queue-row-meta"><b>{{ undoText.what }}</b> · {{ undoText.when }}</span>
      </template>
      <span v-else-if="state.kind === 'sending'" class="queue-row-meta"><b>Invio…</b></span>
      <template v-else>
        <span class="queue-row-name" :class="{ 'is-missing': !item.displayName }">{{ item.displayName ?? 'Nome non indicato' }}</span>
        <span class="queue-row-meta">da {{ sinceText(item.createdAt, now) }} · {{ expiryText(item.expiresAt, now) }}</span>
      </template>
    </button>
  </li>
</template>

<style scoped>
.queue-row {
  position: relative;
  list-style: none;
  overflow-anchor: none; /* the view keeps the watched row in place (useScrollAnchor), not the browser */
}
.queue-row-btn {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
  min-height: 5.5rem; /* 88 */
  padding: 0.75rem 0.875rem;
  text-align: left;
  color: var(--app-text);
  background: var(--app-surface);
  border: 1.5px solid var(--app-border);
  border-radius: 0.875rem;
  cursor: pointer;
}
/* Selected: border 2 px `text` (the extra half pixel as a shadow, so nothing inside moves) + 4 px `action` bar. */
.is-selected .queue-row-btn {
  border-color: var(--app-text);
  box-shadow: inset 0 0 0 0.5px var(--app-text);
}
.queue-row.is-selected::before {
  content: "";
  position: absolute;
  z-index: 1;
  left: 0;
  top: 0.875rem;
  bottom: 0.875rem;
  width: 4px;
  border-radius: 0 3px 3px 0;
  background: var(--app-action);
  pointer-events: none;
}
.queue-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.queue-row-code {
  font-family: "Unbounded", system-ui, sans-serif;
  font-size: 1.0625rem; /* 17 */
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.queue-row-code > span + span::before {
  content: "-";
  padding: 0 0.1em;
  color: var(--app-text-2);
}
.queue-row-name {
  display: block;
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.queue-row-name.is-missing {
  font-style: italic;
  font-weight: 600;
  color: var(--app-text-2);
}
.queue-row-meta {
  display: block;
  font-size: 0.8125rem;
  color: var(--app-text-2);
}
/* Waiting to be sent / sending: a quiet `info` row. */
.queue-row-btn.is-quiet {
  justify-content: center;
  min-height: 4rem;
  color: var(--app-info-tt);
  background: var(--app-info-tint);
  border-color: var(--app-info-tt);
}
.queue-row-btn.is-quiet .queue-row-meta {
  color: inherit;
}
/* A request that just arrived (D28): the same glow as the card, twice. */
.queue-row-btn.is-new {
  border-color: var(--app-action);
  animation: queue-row-glow 1.1s ease-out 2;
}
@keyframes queue-row-glow {
  0% { box-shadow: 0 0 0 0 transparent; }
  40% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--app-action) 55%, transparent); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@media (hover: hover) and (pointer: fine) {
  .queue-row-btn:hover {
    background: var(--app-surface-2);
  }
  .queue-row-btn.is-quiet:hover {
    background: var(--app-info-tint);
  }
}
@media (prefers-reduced-motion: reduce) {
  .queue-row-btn.is-new {
    animation: none;
    border-width: 3px;
  }
}
</style>
