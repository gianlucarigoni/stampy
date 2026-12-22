<script setup lang="ts">
// The alert of a request that left the queue, until «Chiudi» (D25, F29): the outcome of our own action (Confermata /
// Rifiutata) or the reason it left without us (Scaduta / Già gestita / Non più in coda). Shared by the queue card (phone,
// detail on tablet/desktop) and by the row of the list (tablet/desktop, F13-2), so both say exactly the same.
// Every «Chiudi» carries the code (F45): with several outcomes on screen a screen reader hears which one it closes.
import { computed } from 'vue'
import type { QueueItem } from '@/api/endpoints'
import CodeText from '@/components/CodeText.vue'
import type { CardState } from '@/components/QueueCard.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppChip from '@/components/ui/AppChip.vue'
import { formatTime } from '@/utils/format'

const props = withDefaults(defineProps<{ item: QueueItem; state: CardState; announce?: boolean }>(), { announce: true })
const emit = defineEmits<{ close: [] }>()

const code = computed(() => props.item.publicCode)
const closedText = computed(() => {
  if (props.state.kind !== 'closed') return null
  return {
    expired: { chip: 'Scaduta', text: 'Il cliente può rifare la richiesta.' },
    approved: { chip: 'Già gestita', text: "Un collega l'ha già confermata." },
    rejected: { chip: 'Già gestita', text: "Un collega l'ha già rifiutata." },
    handled: { chip: 'Già gestita', text: "Un collega l'ha già gestita." },
    gone: { chip: 'Non più in coda', text: 'La richiesta non è più disponibile.' },
  }[props.state.reason]
})
const doneAt = computed(() => (props.state.kind === 'done' ? formatTime(new Date(props.state.at).toISOString()) : ''))
const customer = computed(() => props.item.displayName)
</script>

<template>
  <!-- Quiet row: the outcome stays until "Chiudi". The reward name is in the confirm answer, not in the queue (D29). -->
  <template v-if="state.kind === 'done'">
    <AppAlert
      v-if="state.outcome.kind === 'approved'"
      type="success"
      :title="`Confermata ${doneAt}`"
      dismissible
      :dismiss-label="`Chiudi ${code}`"
      :announce="announce"
      class="mb-0"
      @dismiss="emit('close')"
    >
      <CodeText :code="code" class="queue-code-sm" />
      <template v-if="state.outcome.stampsAdded > 0"> · +{{ state.outcome.stampsAdded }} {{ state.outcome.stampsAdded === 1 ? 'timbro' : 'timbri' }}</template>
      <template v-else-if="state.outcome.rewards === 0"> · nessun timbro aggiunto</template>
      <p v-if="state.outcome.rewards > 0" class="mt-2 mb-0">
        <AppChip variant="prize" icon="gift-fill">{{ state.outcome.rewards === 1 ? 'Premio' : `${state.outcome.rewards} premi` }}</AppChip>
        <strong class="ms-2">Consegna: {{ state.outcome.reward }}</strong>
      </p>
      <p v-if="state.outcome.rewardReady" class="mt-2 mb-0 fw-bold">Card piena: premio alla prossima richiesta</p>
    </AppAlert>
    <AppAlert
      v-else
      type="warning"
      :title="`Rifiutata ${doneAt}`"
      dismissible
      :dismiss-label="`Chiudi ${code}`"
      :announce="announce"
      class="mb-0"
      @dismiss="emit('close')"
    >
      <CodeText :code="code" class="queue-code-sm" /> · nessun timbro
    </AppAlert>
  </template>

  <!-- Expired or handled elsewhere: a small amber alert, like the outcome rows, until "Chiudi" (F29). -->
  <AppAlert
    v-else-if="state.kind === 'closed' && closedText"
    type="warning"
    :title="closedText.chip"
    dismissible
    :dismiss-label="`Chiudi ${code}`"
    :announce="announce"
    class="mb-0"
    @dismiss="emit('close')"
  >
    <CodeText :code="code" class="queue-code-sm" /> · {{ formatTime(item.createdAt) }}<template v-if="customer"> · {{ customer }}</template>
    <p class="mt-1 mb-0">{{ closedText.text }}</p>
  </AppAlert>
</template>

<style scoped>
/* CodeText in the line of an alert: inline (the text read and copied stays whole), color of the alert, never split. */
.queue-code-sm {
  display: inline;
  color: inherit;
  white-space: nowrap;
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 700;
  font-size: 0.875rem;
  user-select: all;
}
</style>
