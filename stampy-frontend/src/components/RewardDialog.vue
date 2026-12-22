<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const props = defineProps<{ reward: string; count: number; venueName?: string }>()
const emit = defineEmits<{ close: [] }>()

// F13-3 (owner, 2026-12-04): the prize said "premio" three times (chip, "PREMIO!", note). Now the title names the prize
// ("Hai sbloccato: Caffè gratis!", F31: no gender agreement with the prize name), the chip carries the venue and the note stays the only line that says "premio".
const title = computed(() => {
  const many = props.count > 1
  if (!props.reward) return many ? `${props.count} premi sbloccati!` : 'Premio sbloccato!'
  return many ? `Hai sbloccato: ${props.count} × ${props.reward}!` : `Hai sbloccato: ${props.reward}!`
})

// Native <dialog>: showModal() gives the focus trap, the inert background, Esc and focus return for free. It stays
// until the customer closes it (no backdrop click, no timeout). The prize is already redeemed in the backend when this
// opens (D12): the staff is told by their own screen, so there is no "show this screen" line (D12).
const dialog = ref<HTMLDialogElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)

// Confetti (D10, CSS only): 22 pieces, 1.2 s + a delay up to 300 ms = 1.5 s. Position in %, so any dialog width works.
const COLORS = ['#2b1408', '#f16417', '#ffffff', '#ffd84d']
const confetti = Array.from({ length: 22 }, (_, i) => ({
  left: `${4 + ((i * 37) % 92)}%`,
  top: `${6 + ((i * 53) % 70)}px`,
  color: COLORS[i % COLORS.length],
  delay: `${(i * 14) % 300}ms`,
}))

onMounted(() => {
  dialog.value?.showModal()
  button.value?.focus()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="reward-dialog"
    aria-labelledby="reward-title"
    aria-describedby="reward-text"
    @close="emit('close')"
  >
    <div class="reward-box">
      <div class="conf" aria-hidden="true">
        <i v-for="(c, i) in confetti" :key="i" :style="{ left: c.left, top: c.top, background: c.color, '--d': c.delay }" />
      </div>
      <p v-if="venueName" class="reward-chip"><AppIcon name="storefront" :size="18" /><span>{{ venueName }}</span></p>
      <h2 id="reward-title" class="reward-title">{{ title }}</h2>
      <p id="reward-text" class="reward-note">Lo staff lo sa già: ti consegna il premio.</p>
      <form method="dialog">
        <button ref="button" class="btn reward-close">Perfetto</button>
      </form>
    </div>
  </dialog>
</template>
