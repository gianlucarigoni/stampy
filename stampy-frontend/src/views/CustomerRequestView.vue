<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { getRequest, type StampRequest } from '@/api/endpoints'
import CodeText from '@/components/CodeText.vue'
import PromotionNotice from '@/components/PromotionNotice.vue'
import RewardDialog from '@/components/RewardDialog.vue'
import StampCard from '@/components/StampCard.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppChip from '@/components/ui/AppChip.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import { usePolling } from '@/composables/usePolling'
import { newStampCount } from '@/utils/code'
import { isRewardSeen, markRewardSeen } from '@/utils/seenStorage'
import { requestOrigin } from '@/utils/requestOrigin'

const props = defineProps<{ requestId: string }>()

const POLL_MS = 2000

type Screen =
  | { kind: 'loading' }
  | { kind: 'pending'; balance: StampRequest }
  | { kind: 'closed'; result: StampRequest }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string }

const router = useRouter()
const screen = shallowRef<Screen>({ kind: 'loading' })
// Reward modal: shown for an approval that redeemed a reward, until the customer closes it.
const rewardOpen = ref(false)
// B18: true only when this page SAW the request pass from pending to approved. Opening an already approved request
// (a reload) shows the final card quietly: the stamps are not "new" for someone who already saw them.
const fresh = ref(false)
let rewardTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(rewardTimer))

// How this page was entered (router state, F23). "Richiedi di nuovo" only from the visit flow (a reload keeps it); from
// the history the page is a record: no new stamps animation, no reward dialog, no current balance.
const origin = requestOrigin()
const venueId = origin?.from === 'visit' ? origin.venueId : null
const fromHistory = origin?.from === 'history'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// This page only reads: reloading it never opens a new stamp request.
async function refresh(): Promise<boolean> {
  try {
    const result = await getRequest(props.requestId)
    const wasPending = screen.value.kind === 'pending'
    screen.value =
      result.status === 'pending'
        ? { kind: 'pending', balance: result }
        : { kind: 'closed', result }
    if (result.status === 'approved' && wasPending && !fromHistory && (result.stampsAdded ?? 0) > 0) fresh.value = true
    // Real data from the backend only. Dismissal is remembered per request (localStorage).
    const shouldOpen =
      !fromHistory && result.status === 'approved' && (result.rewardsRedeemed ?? 0) > 0 && !isRewardSeen(props.requestId)
    if (!shouldOpen) {
      rewardOpen.value = false
    } else if (!rewardOpen.value) {
      // Let the new stamps fill first (110 ms apart + 0.9 s), then the prize: one thing moves at a time.
      const wait = fresh.value && !reducedMotion() ? 700 + Math.min(result.stampsAdded ?? 0, 10) * 110 : 0
      clearTimeout(rewardTimer)
      rewardTimer = setTimeout(() => (rewardOpen.value = true), wait)
    }
    return result.status === 'pending'
  } catch (err) {
    // Patchy connection at the counter: keep trying. A 401 is handled by the router.
    if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) return true
    // Missing and someone else's request answer the same 404; a malformed id answers 400.
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
      screen.value = { kind: 'not-found' }
    } else {
      screen.value = {
        kind: 'error',
        message: err instanceof ApiError && err.status === 429 ? err.message : 'Riprova tra un attimo.',
      }
    }
    return false
  }
}

const polling = usePolling(refresh, POLL_MS, { pauseWhenHidden: true })

function closeReward() {
  markRewardSeen(props.requestId)
  rewardOpen.value = false
}

const askAgain = () => router.replace({ name: 'visit', params: { venueId: venueId ?? '' } })

async function load() {
  screen.value = { kind: 'loading' }
  if (await refresh()) polling.start()
}

// "Scade tra 4 minuti". Display only: the backend decides when a request expires, the next poll tells.
const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 1000)
onBeforeUnmount(() => clearInterval(clock))
const expiryText = computed(() => {
  if (screen.value.kind !== 'pending') return ''
  const left = Math.ceil((new Date(screen.value.balance.expiresAt).getTime() - now.value) / 1000)
  if (left <= 0) return 'In scadenza'
  if (left < 60) return `Scade tra ${left} s`
  const minutes = Math.ceil(left / 60)
  return `Scade tra ${minutes} ${minutes === 1 ? 'minuto' : 'minuti'}`
})

const closed = computed(() => (screen.value.kind === 'closed' ? screen.value.result : null))
const redeemed = computed(() => closed.value?.status === 'approved' ? (closed.value.rewardsRedeemed ?? 0) : 0)
const rewardName = (r: StampRequest) => r.reward ?? r.rewardName ?? ''

onMounted(load)
</script>

<template>
  <!-- R09 loading: the title area and the card keep the size they will have. -->
  <div v-if="screen.kind === 'loading'">
    <AppCard aria-busy="true">
      <p class="t-lede" role="status">Un momento…</p>
      <div class="app-skeleton">
        <span class="app-skeleton-line" style="width: 60%; height: 1.625rem" />
        <span class="app-skeleton-line" style="width: 100%; height: 1.125rem" />
      </div>
    </AppCard>
  </div>

  <div v-else-if="screen.kind === 'pending'" class="page-stack" aria-live="polite">
    <div class="page-stack" style="gap: 0.75rem">
      <h1 class="page-title">Aspettiamo la conferma dello staff</h1>
      <div class="status-row">
        <AppChip><i class="dotlive pulse" aria-hidden="true" />In attesa</AppChip>
        <AppChip variant="warn" icon="clock">{{ expiryText }}</AppChip>
      </div>
      <p class="t-lede mb-0" style="font-size: 0.9375rem">La richiesta resta valida solo per pochi minuti: se scade potrai rifarla.</p>
    </div>
    <PromotionNotice v-if="screen.balance.promotionChanged" variant="customer" />
    <StampCard :count="screen.balance.stampsCount" :required="screen.balance.stampsRequired" :venue-name="screen.balance.venueName">
      <div v-if="screen.balance.stampsCount >= screen.balance.stampsRequired" class="mt-3">
        <AppAlert type="prize" :title="`Premio disponibile${screen.balance.rewardName ? `: ${screen.balance.rewardName}` : ''}`">
          Il prossimo prodotto è gratis: mostra questa schermata al personale.
        </AppAlert>
      </div>
      <p class="code-line">Codice card: <CodeText :code="screen.balance.publicCode" large /></p>
    </StampCard>
  </div>

  <!-- From the history (F23): only the outcome of that request. Not the current balance, not "Premio disponibile". -->
  <AppCard v-else-if="closed && closed.status === 'approved' && fromHistory">
    <div class="page-stack">
      <p v-if="closed.venueName" class="stamp-card-venue mb-0">{{ closed.venueName }}</p>
      <AppAlert v-if="redeemed > 0" type="prize" class="mb-0" :title="`${redeemed > 1 ? `${redeemed} premi riscattati` : 'Premio riscattato'}${rewardName(closed) ? `: ${rewardName(closed)}` : ''}`" />
      <AppAlert type="success" class="mb-0" title="Richiesta approvata">
        <span v-if="(closed.stampsAdded ?? 0) > 0" class="plus-line"><em>+{{ closed.stampsAdded }}</em> {{ closed.stampsAdded === 1 ? 'timbro' : 'timbri' }}</span>
      </AppAlert>
    </div>
  </AppCard>

  <!-- From 992 (D38 b): card 512 on the left, outcome and code in a 360 column on the right. The outcome stays first in
       the DOM (read before the card, R-5); below 992 `.request-side` is `display: contents` and nothing moves. -->
  <div v-else-if="closed && closed.status === 'approved'" class="page-stack request-done" aria-live="polite">
    <div class="request-side">
      <!-- The prize outlives its dialog: this trace stays after "Perfetto" (P-5, K-5). -->
      <AppAlert v-if="redeemed > 0" type="prize" class="mb-0" :title="`${redeemed > 1 ? `${redeemed} premi riscattati` : 'Premio riscattato'}${rewardName(closed) ? `: ${rewardName(closed)}` : ''}`">
        Lo staff lo sa già: ti consegna il premio.
      </AppAlert>
      <AppAlert type="success" class="mb-0" title="Richiesta approvata">
        <span v-if="(closed.stampsAdded ?? 0) > 0" class="plus-line"><em>+{{ closed.stampsAdded }}</em> {{ closed.stampsAdded === 1 ? 'timbro' : 'timbri' }}</span>
      </AppAlert>
      <!-- Desktop only (display: none below 992): the same code the card shows on the phone and the tablet. -->
      <AppCard class="request-code-side">
        <p class="code-line mt-0">Codice card: <CodeText :code="closed.publicCode" /></p>
      </AppCard>
    </div>
    <StampCard
      :count="closed.stampsCount"
      :required="closed.stampsRequired"
      :venue-name="closed.venueName"
      :new-count="newStampCount(closed.stampsCount, closed.stampsAdded ?? 0)"
      :fresh="fresh"
    >
      <div v-if="closed.stampsCount >= closed.stampsRequired" class="mt-3">
        <AppAlert type="prize" :title="`Premio disponibile${closed.rewardName ? `: ${closed.rewardName}` : ''}`">
          Il prossimo timbro dà il premio.
        </AppAlert>
      </div>
      <p class="code-line request-code-in">Codice card: <CodeText :code="closed.publicCode" /></p>
    </StampCard>
    <RewardDialog v-if="rewardOpen" :reward="rewardName(closed)" :count="redeemed || 1" :venue-name="closed.venueName" @close="closeReward" />
  </div>

  <AppCard v-else-if="closed">
    <div class="page-stack">
      <AppAlert type="warning" class="mb-0" :title="closed.status === 'expired' ? 'Richiesta scaduta' : 'Richiesta non confermata'">
        Nessun timbro aggiunto.
      </AppAlert>
      <p class="code-line" style="margin: 0">Codice card: <CodeText :code="closed.publicCode" /></p>
      <AppButton v-if="venueId" icon="arrow-clockwise" @click="askAgain">Richiedi di nuovo</AppButton>
      <p v-else-if="fromHistory" class="t-lede mb-0">Per una nuova richiesta avvicina il telefono al tag o inquadra il QR.</p>
      <p v-else class="t-lede mb-0">Avvicina di nuovo il telefono al tag del locale per fare una nuova richiesta.</p>
    </div>
  </AppCard>

  <AppEmptyState v-else-if="screen.kind === 'not-found'" title="Richiesta non trovata">
    Avvicina di nuovo il telefono al tag del locale per fare una nuova richiesta.
    <template #actions><AppButton :to="{ name: 'no-venue' }">Vai alla pagina iniziale</AppButton></template>
  </AppEmptyState>

  <AppCard v-else>
    <div class="page-stack">
      <AppAlert type="error" class="mb-0" title="Qualcosa non ha funzionato">{{ screen.kind === 'error' ? screen.message : '' }}</AppAlert>
      <AppButton icon="arrow-clockwise" @click="load">Riprova</AppButton>
    </div>
  </AppCard>
</template>
