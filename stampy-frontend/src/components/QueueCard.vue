<script lang="ts">
// Shared types and limits of the queue card (exports cannot live in <script setup>).
export type ClosedReason = 'expired' | 'approved' | 'rejected' | 'handled' | 'gone'
export type Outcome =
  | { kind: 'approved'; stampsAdded: number; rewards: number; reward: string; rewardReady: boolean }
  | { kind: 'rejected' }
export type CardState =
  | { kind: 'pending' }
  | { kind: 'undo'; action: 'confirm' | 'reject'; products: number; deadline: number }
  | { kind: 'sending'; action: 'confirm' | 'reject' }
  | { kind: 'done'; at: number; outcome: Outcome }
  | { kind: 'closed'; reason: ClosedReason }

export const MIN_PRODUCTS = 1
export const MAX_PRODUCTS = 50 // same limit as the confirm DTO
export const HIGH_PRODUCTS = 5 // above this a warning line appears (21 §4.11, threshold to validate with staff)
export const UNDO_MS = 4000

/** «scade tra 3 min» / «scade tra 40 s» / «scade ora», from the device clock (display only: the server decides). */
export function expiryText(expiresAt: string, now: number) {
  const left = Math.ceil((new Date(expiresAt).getTime() - now) / 1000)
  if (left <= 0) return 'scade ora'
  return left < 60 ? `scade tra ${left} s` : `scade tra ${Math.ceil(left / 60)} min`
}
</script>

<script setup lang="ts">
// One row of the staff queue (21 §4.11, F11). The same card shows every state of a request, in place:
//   pending  -> code, customer, stepper, Conferma / Rifiuta
//   undo     -> "Annulla" for 4 s: the API call has NOT been made yet (D27: UI only, no backend undo)
//   sending  -> the call is in flight
//   done     -> quiet row with the outcome (never disappears by itself, "Chiudi")
//   closed   -> "Scaduta" / "Già gestita": a small amber alert that stays until "Chiudi" (D25, F29; the view keeps
//               the card staff is looking at still on screen, useScrollAnchor)
// done and closed are QueueOutcome, the same alert the row of the list shows on tablet/desktop.
// `detail` (tablet/desktop, F13-2, D35 A): the same card as the detail of the selected request, bigger (code 36,
// stepper 56, Conferma 64, Rifiuta 48; 50 §0.3), actions on the right when the detail is at least 600 px wide (F39-7).
// The quantity lives here: it survives the 3 s polling because the component is never re-created for the same request
// (the view keeps one card per request, also on tablet/desktop where only the selected one is shown).
import { computed, ref } from 'vue'
import type { QueueItem } from '@/api/endpoints'
import QueueOutcome from '@/components/QueueOutcome.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppChip from '@/components/ui/AppChip.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppIconButton from '@/components/ui/AppIconButton.vue'
import { sinceText } from '@/utils/format'

const props = defineProps<{
  item: QueueItem
  state: CardState
  now: number
  isNew?: boolean
  /** Error of the last action on this card (shown under the buttons, only when there is one). */
  error?: string
  /** Shown as the detail of the selected request (tablet/desktop). */
  detail?: boolean
}>()
const emit = defineEmits<{ confirm: [products: number]; reject: []; undo: []; close: [] }>()

// --- quantity -------------------------------------------------------------------------------------------------------
// `products` is the last valid quantity; `draft` is the raw text while staff types (the input shows the draft, so a
// re-render can never overwrite it).
const products = ref(MIN_PRODUCTS)
const draft = ref<string | null>(null)
const touched = ref(false) // the invalid message shows after a tap on Conferma or on leaving the field, not while typing
const input = ref<HTMLInputElement | null>(null)

/** Whole number in 1..50, otherwise null. The backend validates again. */
function parse(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null
  const n = Number(raw)
  return n >= MIN_PRODUCTS && n <= MAX_PRODUCTS ? n : null
}
const quantity = computed(() => (draft.value === null ? products.value : parse(draft.value)))
const inputText = computed(() => draft.value ?? String(products.value))

const quantityProblem = computed(() => {
  if (quantity.value !== null || draft.value === null) return ''
  const raw = draft.value.trim()
  if (/^\d+$/.test(raw)) return Number(raw) < MIN_PRODUCTS ? `Minimo ${MIN_PRODUCTS}.` : `Massimo ${MAX_PRODUCTS}.`
  return `Inserisci un numero intero da ${MIN_PRODUCTS} a ${MAX_PRODUCTS}.`
})

function step(delta: number) {
  products.value = Math.min(MAX_PRODUCTS, Math.max(MIN_PRODUCTS, (quantity.value ?? products.value) + delta))
  draft.value = null
}
function type(el: HTMLInputElement) {
  draft.value = el.value
  const ok = parse(el.value)
  if (ok !== null) {
    products.value = ok
    touched.value = false // valid again: the message goes away
  }
}
function leaveField() {
  touched.value = true
  if (draft.value !== null && parse(draft.value) !== null) draft.value = null // "07" -> 7
}
function tapConfirm() {
  const n = quantity.value
  if (n === null) {
    // Conferma is never disabled (D26): the tap sends nothing and puts the focus on the field that says why.
    touched.value = true
    input.value?.focus()
    return
  }
  emit('confirm', n)
}

// --- display --------------------------------------------------------------------------------------------------------
const code = computed(() => props.item.publicCode)
const codeParts = computed(() => (code.value.length === 8 ? [code.value.slice(0, 4), code.value.slice(4)] : [code.value]))
const full = computed(() => props.item.stampsCount >= props.item.stampsRequired)
const leftSeconds = computed(() => Math.ceil((new Date(props.item.expiresAt).getTime() - props.now) / 1000))
const expiry = computed(() => expiryText(props.item.expiresAt, props.now))
// Shown under the buttons only when needed (no reserved row): it never moves Conferma / Rifiuta.
const message = computed(() => {
  if (props.error) return { kind: 'error' as const, text: props.error }
  if (touched.value && quantityProblem.value) return { kind: 'problem' as const, text: quantityProblem.value }
  const n = quantity.value
  if (n !== null && n > HIGH_PRODUCTS) return { kind: 'high' as const, text: `Stai confermando ${n} prodotti.` }
  return null
})

const undoSeconds = computed(() => (props.state.kind === 'undo' ? Math.max(0, Math.ceil((props.state.deadline - props.now) / 1000)) : 0))

const customer = computed(() => props.item.displayName)
const productsLabel = (n: number) => `${n} ${n === 1 ? 'prodotto' : 'prodotti'}`

defineExpose({ focusQuantity: () => input.value?.focus() })
</script>

<template>
  <article
    :id="`card-${item.requestId}`"
    class="queue-card card"
    :class="{ 'is-new': isNew && state.kind === 'pending', 'is-detail': detail, 'is-pending': state.kind === 'pending' }"
  >
    <QueueOutcome v-if="state.kind === 'done'" :item="item" :state="state" @close="emit('close')" />

    <!-- Waiting to be sent: Annulla cancels the call that has not left yet. -->
    <template v-else-if="state.kind === 'undo'">
      <AppAlert type="info" :title="state.action === 'confirm' ? `Confermo ${productsLabel(state.products)}` : 'Rifiuto la richiesta'" class="mb-3" :announce="false">
        <span class="queue-code-sm">{{ code }}</span> · invio tra {{ undoSeconds }} s
        <span class="undo-bar" aria-hidden="true"><span class="undo-bar-fill" /></span>
      </AppAlert>
      <p class="visually-hidden" role="status">{{ state.action === 'confirm' ? 'Conferma' : 'Rifiuto' }} di {{ code }}: puoi annullare per {{ undoSeconds }} secondi.</p>
      <AppButton compact variant="secondary" :aria-label="`Annulla ${state.action === 'confirm' ? 'la conferma' : 'il rifiuto'} di ${code}`" @click="emit('undo')">
        Annulla ({{ undoSeconds }} s)
      </AppButton>
    </template>

    <template v-else-if="state.kind === 'sending'">
      <div class="queue-meta"><span class="queue-code">{{ code }}</span></div>
      <p class="queue-sending mb-0" role="status"><span class="spin" aria-hidden="true" /> Invio…</p>
    </template>

    <QueueOutcome v-else-if="state.kind === 'closed'" :item="item" :state="state" @close="emit('close')" />

    <template v-else>
      <!-- Two groups only for the detail (columns from 600 px, F39-7); on the phone they are `display: contents`. -->
      <div class="queue-info">
        <div class="queue-meta">
          <AppChip v-if="isNew" variant="action">Nuova</AppChip>
          <span class="queue-time">da {{ sinceText(item.createdAt, now) }}</span>
          <AppChip v-if="leftSeconds <= 60" variant="warn" icon="clock">{{ expiry }}</AppChip>
          <span v-else class="queue-time ms-auto">{{ expiry }}</span>
        </div>

        <p class="queue-code-row mb-0"><span class="queue-code" :aria-label="`Codice ${code}`"><span v-for="p in codeParts" :key="p">{{ p }}</span></span></p>
        <p class="queue-name mb-0" :class="{ 'is-missing': !customer }">{{ customer ?? 'Nome non indicato' }}</p>

        <div class="queue-chips">
          <template v-if="full">
            <AppChip variant="prize" icon="gift-fill">Premio</AppChip>
            <strong>Consegna: premio</strong>
          </template>
          <AppChip v-if="item.promotionChanged" variant="neutral" icon="arrow-clockwise">Nuova promozione: la card riparte da zero</AppChip>
        </div>
        <p class="mb-0 text-body-secondary">{{ item.stampsCount }} / {{ item.stampsRequired }} timbri<template v-if="full"> · card piena</template></p>

        <div class="stepper" role="group" :aria-label="`Prodotti consumati per ${code}`">
          <AppIconButton icon="minus" :label="`Un prodotto in meno per ${code}`" :limited="(quantity ?? MAX_PRODUCTS) <= MIN_PRODUCTS" @click="step(-1)" />
          <input
              :id="`qty-${item.requestId}`"
              ref="input"
              class="form-control quantity-input"
              :class="{ 'is-invalid': touched && !!quantityProblem }"
              type="number"
              inputmode="numeric"
              :min="MIN_PRODUCTS"
              :max="MAX_PRODUCTS"
              step="1"
              :aria-label="`Numero di prodotti consumati per ${code}`"
              :aria-invalid="touched && !!quantityProblem"
              :aria-describedby="message?.kind === 'problem' ? `qty-msg-${item.requestId}` : undefined"
              :value="inputText"
              @input="type($event.target as HTMLInputElement)"
              @change="leaveField"
              @blur="leaveField"
          />
          <AppIconButton icon="plus" :label="`Un prodotto in più per ${code}`" :limited="(quantity ?? MIN_PRODUCTS) >= MAX_PRODUCTS" @click="step(1)" />
          <span class="quantity-label text-body-secondary" aria-hidden="true">prodotti consumati</span>
        </div>
      </div>

      <div class="queue-act">
        <div class="queue-actions">
          <AppButton compact icon="check" :aria-label="`Conferma ${code}`" @click="tapConfirm">Conferma</AppButton>
          <AppButton compact variant="danger-outline" :aria-label="`Rifiuta ${code}`" @click="emit('reject')">Rifiuta</AppButton>
        </div>

        <!-- Only when needed, below the buttons: invalid quantity and action error are announced, the high-quantity warning is not. -->
        <p v-if="message" :id="`qty-msg-${item.requestId}`" class="queue-msg" :class="`is-${message.kind}`" :role="message.kind === 'high' ? undefined : 'alert'">
          <AppIcon v-if="message.kind === 'error' || message.kind === 'problem'" name="warning-circle-fill" :size="18" />
          <AppIcon v-else name="warning-fill" :size="18" />
          <span>{{ message.text }}</span>
        </p>
      </div>
    </template>
  </article>
</template>

<style scoped>
.queue-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem;
  overflow-anchor: none; /* the view keeps the watched card in place (useScrollAnchor), not the browser */
}
.queue-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2rem;
  font-size: 0.8125rem;
}
.queue-time {
  color: var(--app-text-2);
  font-size: 0.8125rem;
}
.queue-code-row {
  line-height: 1.1;
}
/* The code is what staff compares with the customer's phone: big, Unbounded, one tap selects it all (copy has no dash). */
.queue-code {
  font-family: "Unbounded", system-ui, sans-serif;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
  user-select: all;
}
.queue-code > span + span::before {
  content: "-";
  padding: 0 0.1em;
  color: var(--app-text-2);
}
.queue-code-sm {
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 700;
  font-size: 0.875rem;
  user-select: all;
}
.queue-name {
  font-weight: 700;
  overflow-wrap: anywhere;
}
.queue-name.is-missing {
  font-weight: 500;
  color: var(--app-text-2);
}
.queue-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.queue-chips:empty {
  display: none;
}
.stepper {
  display: grid;
  grid-template-columns: 2.75rem 1fr 2.75rem;
  align-items: center;
  column-gap: 0.5rem;
  row-gap: 0.125rem;
}
/* Row 2: the fixed label sits under the input only (middle column), so − and + stay centred on the input. */
.quantity-label {
  grid-column: 2;
  grid-row: 2;
  text-align: center;
  font-size: 0.875rem;
}
.quantity-input {
  font-family: "Unbounded", system-ui, sans-serif;
  font-size: 1.375rem;
  font-weight: 700;
  text-align: center;
  padding: 0.25rem;
  -moz-appearance: textfield;
  appearance: textfield;
}
.quantity-input::-webkit-outer-spin-button,
.quantity-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
/* Below the buttons, only when present: nothing above it moves. */
.queue-msg {
  display: flex;
  align-items: flex-start;
  gap: 0.375rem;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.35;
  color: var(--app-text-2);
}
.queue-msg .app-icon {
  flex: none;
  margin-top: 1px;
}
.queue-msg.is-problem,
.queue-msg.is-error {
  color: var(--app-danger);
  font-weight: 600;
}
.queue-msg.is-high {
  color: var(--app-warn-tt);
  font-weight: 700;
}
/* Conferma, then Rifiuta 16 px below (21 §4.11). */
.queue-actions {
  display: grid;
  gap: 1rem;
}
.queue-sending {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
}
.undo-bar {
  display: block;
  height: 4px;
  margin-top: 0.5rem;
  background: var(--app-surface-2);
  border-radius: 2px;
  overflow: hidden;
}
.undo-bar-fill {
  display: block;
  height: 100%;
  background: var(--app-info-tt);
  transform-origin: left;
  animation: undo-drain 4s linear forwards;
}
@keyframes undo-drain {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}
/* Phone: the two groups of the detail do not exist for the layout (the card is the one of F11/F28, unchanged). */
.queue-info,
.queue-act {
  display: contents;
}
/* Detail of the selected request (tablet/desktop, 50 §0.3): border 2 px `text`, padding 24, bigger code, name, stepper
   and buttons. Conferma 64, Rifiuta 48, 16 between them; messages still below the buttons. */
.queue-card.is-detail {
  gap: 1.25rem;
  padding: 1.5rem;
  border: 2px solid var(--app-text);
  border-radius: 1.125rem;
}
.is-detail .queue-info,
.is-detail .queue-act {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.is-detail .queue-info {
  gap: 0.75rem;
}
.is-detail .queue-act {
  gap: 1rem;
}
.is-detail .queue-meta {
  font-size: 0.875rem;
}
.is-detail .queue-time {
  font-size: 0.875rem;
}
.is-detail .queue-code {
  font-size: 2.25rem;
  white-space: nowrap; /* 1024: the 36 px code never wraps (F39-7) */
}
.is-detail .queue-name {
  font-size: 1.1875rem;
}
.is-detail .stepper {
  grid-template-columns: 3.5rem minmax(0, 6rem) 3.5rem;
  justify-content: start;
  column-gap: 0.625rem;
}
.is-detail .stepper .app-icon-btn {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 0.875rem;
}
.is-detail .quantity-label {
  white-space: nowrap; /* wider than the 96 px field: it overflows evenly on both sides, centred under it */
  justify-self: center;
}
.is-detail .quantity-input {
  height: 3.5rem;
  font-size: 1.75rem;
  border-radius: 0.875rem;
}
.is-detail .queue-actions > .app-btn:first-child {
  min-height: 4rem; /* Conferma 64 (D43); Rifiuta stays 48 */
}
.is-detail .queue-msg {
  font-size: 0.9375rem;
}
/* F39-7: actions in a 280 column on the right only when the detail is at least 600 wide (container `queue-detail` in
   the view); narrower (1024 and the tablet) they stay below. Top-aligned: a message under Rifiuta never moves Conferma. */
@container queue-detail (min-width: 600px) {
  .queue-card.is-detail.is-pending {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 17.5rem;
    column-gap: 2rem;
    align-items: start;
  }
}
/* Trial (D28): a glow on the border of a request that just arrived, twice. No movement, no sound, no vibration. */
.queue-card.is-new {
  border-color: var(--app-action);
  animation: queue-glow 1.1s ease-out 2;
}
@keyframes queue-glow {
  0% { box-shadow: 0 0 0 0 transparent; }
  40% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--app-action) 55%, transparent); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@media (prefers-reduced-motion: reduce) {
  .queue-card.is-new {
    animation: none;
    border-width: 3px;
  }
  .undo-bar {
    display: none; /* the text "Annulla (N s)" says the same */
  }
}
</style>
