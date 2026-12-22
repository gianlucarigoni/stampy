<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import { ApiError, GENERIC_ERROR } from '@/api/client'
import { confirmRequest, getQueue, rejectRequest, type QueueItem } from '@/api/endpoints'
import QueueCard, { UNDO_MS, type CardState, type ClosedReason } from '@/components/QueueCard.vue'
import QueueRow from '@/components/QueueRow.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppChip from '@/components/ui/AppChip.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { TABLET_UP, useMediaQuery } from '@/composables/useMediaQuery'
import { usePolling } from '@/composables/usePolling'
import { setQueueCount } from '@/composables/useQueueCount'
import { useScrollAnchor } from '@/composables/useScrollAnchor'
import { formatTime, sinceText } from '@/utils/format'

const props = defineProps<{ venueId: string }>()

const POLL_MS = 3000
const NEW_MS = 3000 // how long a request that just arrived is marked "Nuova"
const TAP_GUARD_MS = 300 // taps right after the list changed are ignored: the card under the finger may be another one
const SCROLLED_PX = 120
const SCROLLED_PX_WIDE = 8 // a row (88) is shorter than 120: one new row above the screen must already show «↑ 1 nuova»

const requests = shallowRef<QueueItem[] | null>(null) // last answer of the server
const forbidden = ref(false)
const pollError = ref('') // connection state of the background refresh, separate from the errors of the cards
const lastUpdate = ref<number | null>(null)
const announcement = ref('') // screen-reader text for the outcomes

// Cards, newest first. A card stays in `order` after it left the server's queue (handled, expired): see D25.
const order = ref<string[]>([])
const items = shallowRef<Record<string, QueueItem>>({})
const states = reactive<Record<string, CardState>>({})
const errors = reactive<Record<string, string>>({})
const newAt = reactive<Record<string, number>>({}) // ids shown as "Nuova"
const unseenNew = ref(0)
const scrolled = ref(false)
let tapGuardUntil = 0

const timers = new Map<string, ReturnType<typeof setTimeout>>() // the delayed calls (undo window)
const pendingCalls = new Map<string, () => Promise<void>>()
const stateOf = (id: string): CardState => states[id] ?? { kind: 'pending' }

// Display-only clock ("da 2 min", "scade tra …", the undo countdown). The server decides what is expired, not this.
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
let ticks = 0

// --- tablet and desktop (from 48em, F13-2, D35 A): list + detail of the selected request ---------------------------------
// Below 48em the queue is the column of cards of F11/F28/F29, unchanged. From 48em the same cards stay mounted (one per
// request, so the quantity typed in each survives a change of selection and a rotation) and only the selected one is
// shown, as the detail; the list of rows only selects. One page scroll, the detail is sticky (F39-1).
const wide = useMediaQuery(TABLET_UP)
const split = computed(() => wide.value && order.value.length > 0)
// F39-2: at the opening the first of the list (the newest, D28) is selected; after that the selection never changes by
// itself. F39-3: after «Chiudi» of the selected request nothing is selected until staff taps a row.
const selected = ref<string | null>(null)
let everSelected = false
const placeholder = ref<HTMLElement | null>(null)

function select(id: string) {
  if (Date.now() < tapGuardUntil) return // the row under the finger may have just moved (same guard as Conferma)
  selected.value = id
  everSelected = true
}

// A card (phone) or a row (tablet/desktop) that changes height above the one staff is looking at must not move it (F29:
// replaces the frozen height). On tablet/desktop the anchor is the row pressed, else the selected row (F39-1).
const list = ref<HTMLElement | null>(null)
const rows = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
const anchorRoot = computed(() => (split.value ? rows.value : list.value))
const itemEl = (id: string) => document.getElementById(`${split.value ? 'row' : 'card'}-${id}`)
useScrollAnchor(anchorRoot, () => (split.value ? '.queue-row' : '.queue-card'), () => (split.value && selected.value ? itemEl(selected.value) : null))

/** New cards whose start (code, name) ended above the visible area: the scroll was compensated to keep the watched card still. */
function countHidden(ids: string[]) {
  const limit = bar.value?.getBoundingClientRect().bottom ?? 0
  return ids.filter((id) => {
    const r = itemEl(id)?.getBoundingClientRect()
    return !!r && r.top < limit
  }).length
}

// The page's `scroll-padding-top` and the top of the sticky detail count the height of the sticky bar
// (`--queue-bar-h`, used in styles/components.scss and below): a focused element never ends up under it.
let barObserver: ResizeObserver | undefined

/** Request that left the server's queue without us acting on it: expired, or handled by a colleague. */
function markGone(id: string) {
  const item = items.value[id]
  // Indicative guess from the device clock: only the 409 `reason` is authoritative.
  const reason: ClosedReason = item && new Date(item.expiresAt).getTime() <= Date.now() + 5000 ? 'expired' : 'handled'
  states[id] = { kind: 'closed', reason }
}

/** Returns false when polling must stop. */
async function refresh(): Promise<boolean> {
  try {
    const list = (await getQueue(props.venueId)).requests
    const live = new Set(list.map((r) => r.requestId))
    const first = requests.value === null
    for (const id of order.value) if (!live.has(id) && !(id in states)) markGone(id)
    const fresh = list.filter((r) => !(r.requestId in items.value)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    items.value = { ...items.value, ...Object.fromEntries(list.map((r) => [r.requestId, r])) }
    if (fresh.length > 0) {
      order.value = [...fresh.map((r) => r.requestId), ...order.value]
      if (!everSelected) {
        // F39-2: the first of the list when the queue is opened (or, opened empty, when the first request arrives).
        selected.value = order.value[0]!
        everSelected = true
      }
      if (!first) {
        tapGuardUntil = Date.now() + TAP_GUARD_MS
        for (const r of fresh) {
          newAt[r.requestId] = Date.now()
          setTimeout(() => delete newAt[r.requestId], NEW_MS)
        }
        announcement.value = fresh.length === 1 ? 'Nuova richiesta in coda.' : `${fresh.length} nuove richieste in coda.`
      }
    }
    requests.value = list
    pollError.value = ''
    lastUpdate.value = Date.now()
    if (fresh.length > 0 && !first) {
      // After the render: the new cards are on top, and stay above the screen when the scroll kept the watched card still.
      await nextTick()
      unseenNew.value += countHidden(fresh.map((r) => r.requestId))
      onScroll()
    }
    return true
  } catch (err) {
    // Any "this venue is not yours" answer looks the same (same 404 for a foreign and a missing venue).
    if (err instanceof ApiError && [400, 403, 404].includes(err.status)) {
      forbidden.value = true
      return false
    }
    pollError.value = err instanceof ApiError && err.status !== 0 ? `Il server non risponde (errore ${err.status})` : 'Connessione assente'
    return true // transient: the next round may succeed
  }
}
const polling = usePolling(refresh, POLL_MS)

// --- actions: the call is delayed by UNDO_MS so "Annulla" can cancel it (D27, UI only) ---------------------------------
function request(item: QueueItem, action: 'confirm' | 'reject', count = 1) {
  const id = item.requestId
  if (Date.now() < tapGuardUntil || states[id]) return
  delete errors[id]
  const call = () =>
    action === 'confirm'
      ? confirmRequest(props.venueId, id, count).then((r) => {
          states[id] = {
            kind: 'done',
            at: Date.now(),
            outcome: {
              kind: 'approved',
              stampsAdded: r.stampsAdded,
              rewards: r.rewards,
              reward: r.reward,
              // The customer's card is now full: staff only needs to know a reward is waiting, not the balance.
              rewardReady: r.stampsCount >= r.stampsRequired,
            },
          }
          announcement.value = `${item.publicCode}: richiesta confermata${r.rewards > 0 ? `, consegna il premio: ${r.reward}` : ''}.`
        })
      : rejectRequest(props.venueId, id).then(() => {
          states[id] = { kind: 'done', at: Date.now(), outcome: { kind: 'rejected' } }
          announcement.value = `${item.publicCode}: richiesta rifiutata, nessun timbro aggiunto.`
        })
  const send = async () => {
    timers.delete(id)
    pendingCalls.delete(id)
    states[id] = { kind: 'sending', action }
    try {
      await call()
    } catch (err) {
      fail(item, err)
    }
  }
  pendingCalls.set(id, send)
  timers.set(id, setTimeout(send, UNDO_MS))
  states[id] = { kind: 'undo', action, products: count, deadline: Date.now() + UNDO_MS }
  now.value = Date.now()
}

function fail(item: QueueItem, err: unknown) {
  const id = item.requestId
  if (err instanceof ApiError && err.status === 409 && err.reason) {
    // The 409 says why: expired, or confirmed / rejected by a colleague (B38).
    states[id] = { kind: 'closed', reason: err.reason as ClosedReason }
    return
  }
  if (err instanceof ApiError && err.status === 404) {
    states[id] = { kind: 'closed', reason: 'gone' }
    return
  }
  // The card goes back to pending with the error inside it, prefixed by the code (21 §5.1 "della coda").
  delete states[id]
  errors[id] =
    err instanceof ApiError && err.status === 0
      ? `${item.publicCode} · Non sappiamo se è andata a buon fine: controlla la coda prima di riprovare.`
      : `${item.publicCode} · ${err instanceof ApiError ? err.message : GENERIC_ERROR}`
}

function undo(id: string) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  pendingCalls.delete(id)
  delete states[id] // no call was made: nothing to undo on the server
}

function close(id: string) {
  const wasSelected = selected.value === id
  if (wasSelected) selected.value = null // F39-3: no automatic selection
  delete states[id]
  delete errors[id]
  delete newAt[id]
  order.value = order.value.filter((x) => x !== id)
  const { [id]: _gone, ...rest } = items.value
  items.value = rest
  // The «Chiudi» that had the focus is gone: the focus goes to the empty detail, not to the top of the page.
  if (wasSelected && split.value) void nextTick(() => placeholder.value?.focus({ preventScroll: true }))
}
const closable = computed(() => order.value.filter((id) => states[id]?.kind === 'done' || states[id]?.kind === 'closed'))
const closeAll = () => [...closable.value].forEach(close)

// --- derived ------------------------------------------------------------------------------------------------------------
// Requests still waiting (a card with an outcome or an action in progress is not "in coda" any more).
const live = computed(() => order.value.filter((id) => !(id in states)).map((id) => items.value[id]!))
const oldest = computed(() => live.value.reduce<string | null>((a, r) => (a === null || r.createdAt < a ? r.createdAt : a), null))
const counter = computed(() => `${live.value.length} in coda`)
const updatedAt = computed(() => (lastUpdate.value ? formatTime(new Date(lastUpdate.value).toISOString()) : ''))

watch(live, (list) => {
  document.title = `${list.length > 0 ? `(${list.length}) ` : ''}Richieste · Stampy`
  setQueueCount(list.length) // «Coda N» in the tablet/desktop header (F39-4)
})

// "↑ N nuove": the newest card is on top, so a request that arrives while staff scrolled down is above the screen.
function onScroll() {
  scrolled.value = window.scrollY > (split.value ? SCROLLED_PX_WIDE : SCROLLED_PX)
  if (!scrolled.value) unseenNew.value = 0
}
const toTop = () => window.scrollTo({ top: 0 })

function flush() {
  // Leaving the page must not lose a tap that was still in its undo window: the call goes out now.
  for (const id of [...pendingCalls.keys()]) {
    clearTimeout(timers.get(id))
    void pendingCalls.get(id)?.()
  }
}

onUnmounted(() => {
  clearInterval(clock)
  window.removeEventListener('scroll', onScroll)
  barObserver?.disconnect()
  document.documentElement.style.removeProperty('--queue-bar-h')
  flush()
  setQueueCount(null)
})

onMounted(async () => {
  window.addEventListener('scroll', onScroll, { passive: true })
  barObserver = new ResizeObserver(() => {
    const h = bar.value?.getBoundingClientRect().height ?? 0
    document.documentElement.style.setProperty('--queue-bar-h', `${h}px`)
  })
  if (bar.value) barObserver.observe(bar.value)
  clock = setInterval(() => {
    // 4 times a second only while a countdown is visible, otherwise every 10 s.
    const counting = Object.values(states).some((s) => s.kind === 'undo')
    if (counting || ++ticks % 40 === 0) now.value = Date.now()
  }, 250)
  if (await refresh()) polling.start()
})
</script>

<template>
  <AppEmptyState v-if="forbidden" icon="warning-circle-fill" title="Non puoi gestire questo locale">
    Scegli uno dei tuoi locali.
    <template #actions>
      <AppButton :to="{ name: 'staff-venues' }">I tuoi locali</AppButton>
    </template>
  </AppEmptyState>

  <template v-else>
    <!-- Sticky: counter, connection banner and "new requests" stay in view while staff scrolls. -->
    <div ref="bar" class="queue-bar">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <h1 class="h2 mb-0">Richieste</h1>
        <AppChip v-if="requests" variant="neutral" icon="clock">
          {{ counter }}<template v-if="oldest"> · la più vecchia da {{ sinceText(oldest, now) }}</template>
        </AppChip>
      </div>
      <AppAlert v-if="pollError" type="warning" class="mb-0">
        {{ pollError }}: la coda potrebbe non essere aggiornata<template v-if="updatedAt"> (ultimo aggiornamento {{ updatedAt }})</template>. Riprovo…
      </AppAlert>
      <AppButton v-if="unseenNew > 0 && scrolled" compact variant="secondary" @click="toTop">
        ↑ {{ unseenNew === 1 ? '1 nuova' : `${unseenNew} nuove` }}
      </AppButton>
      <!-- Tablet/desktop: «Chiudi tutti» sits in the bar, next to «↑ N nuove», on the title's row (Q05): neither changes the
           height of the bar, so the sticky detail below never moves when they appear. -->
      <AppButton v-if="split && closable.length >= 2" compact variant="secondary" @click="closeAll">Chiudi tutti gli avvisi</AppButton>
    </div>
    <p class="visually-hidden" role="status">{{ announcement }}</p>

    <div v-if="!requests && wide" class="queue-layout is-split">
      <div class="queue-rows">
        <AppSkeleton v-for="n in 3" :key="n" card :lines="2" height="1.25rem" />
      </div>
      <AppSkeleton card :lines="5" height="3.5rem" />
    </div>
    <div v-else-if="!requests" class="d-grid gap-3">
      <AppSkeleton v-for="n in 2" :key="n" card :lines="4" height="3.5rem" />
    </div>

    <template v-else>
      <section v-if="live.length === 0" class="card card-body queue-empty">
        <p class="fw-bold mb-1">Nessuna richiesta in attesa</p>
        <p class="mb-0 text-body-secondary"><span class="dot" aria-hidden="true" /> In ascolto · aggiornato alle {{ updatedAt }}</p>
      </section>

      <AppButton v-if="!split && closable.length >= 2" compact variant="secondary" class="mb-3" @click="closeAll">Chiudi tutti gli avvisi</AppButton>

      <div class="queue-layout" :class="{ 'is-split': split }">
        <ul v-if="split" ref="rows" class="queue-rows" aria-label="Richieste in coda">
          <QueueRow
            v-for="id in order"
            :key="id"
            :item="items[id]!"
            :state="stateOf(id)"
            :now="now"
            :is-new="id in newAt"
            :selected="id === selected"
            @select="select(id)"
            @close="close(id)"
          />
        </ul>
        <!-- Phone: the column of cards. Tablet/desktop: the detail, i.e. the card of the selected request (the others stay
             mounted but hidden: their quantity is kept). -->
        <section id="queue-detail" class="queue-detail" :aria-label="split ? 'Richiesta selezionata' : undefined">
          <div ref="list" class="queue-list">
            <QueueCard
              v-for="id in order"
              v-show="!split || id === selected"
              :key="id"
              :item="items[id]!"
              :state="stateOf(id)"
              :now="now"
              :is-new="id in newAt"
              :error="errors[id]"
              :detail="split"
              @confirm="(n) => request(items[id]!, 'confirm', n)"
              @reject="request(items[id]!, 'reject')"
              @undo="undo(id)"
              @close="close(id)"
            />
          </div>
          <div v-if="split && !selected" ref="placeholder" class="queue-none" tabindex="-1">
            <p class="fw-bold mb-1">Nessuna richiesta selezionata</p>
            <p class="mb-0">Scegli una richiesta dalla lista.</p>
          </div>
        </section>
      </div>
    </template>
  </template>
</template>

<style scoped>
.queue-bar {
  position: sticky;
  top: var(--app-sticky-top); /* 0 on the phone; under the 64 px header from 48em */
  z-index: 10;
  display: grid;
  gap: 0.75rem;
  margin: 0 -0.5rem 0.75rem;
  padding: 0.5rem;
  background: var(--app-bg);
}
.queue-list {
  display: grid;
  gap: 1rem;
  overflow-anchor: none; /* useScrollAnchor keeps the watched card still, the same on every browser */
}
.queue-empty {
  margin-bottom: 1rem;
}
.dot {
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  margin-right: 0.25rem;
  background: var(--app-ok);
  border-radius: 50%;
}

/* --- Tablet and desktop (48em / 62em, the breakpoints of styles/stampy.scss): list + sticky detail (D35 A, 50 §0.3) --- */
@media (min-width: 48em) {
  /* One row: title and counter, then «↑ N nuove» and «Chiudi tutti»; the connection banner on its own row below. */
  .queue-bar {
    grid-template-columns: minmax(0, 1fr) auto auto;
    column-gap: 0.75rem;
    align-items: center;
  }
  .queue-bar > :first-child {
    grid-row: 1;
    grid-column: 1;
    min-height: 3rem; /* as tall as the buttons: they appear without changing the bar */
  }
  .queue-bar > .app-btn {
    grid-row: 1;
    width: auto !important; /* AppButton is full width by default (w-100 is !important) */
    padding-inline: 1rem;
  }
  .queue-bar > .alert {
    grid-column: 1 / -1;
  }
  .queue-empty {
    max-width: 30rem; /* a small card, not an empty panel (Q02) */
    margin-inline: auto;
  }
  .queue-layout.is-split {
    display: grid;
    grid-template-columns: 16.5rem minmax(0, 1fr); /* list 264 */
    gap: 1.5rem;
    align-items: start;
  }
  .queue-rows {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    overflow-anchor: none;
  }
  .is-split .queue-detail {
    position: sticky;
    top: calc(var(--app-sticky-top) + var(--queue-bar-h, 0px) + 0.75rem);
    container: queue-detail / inline-size; /* F39-7: actions on the right from 600 px of detail (QueueCard) */
  }
  .queue-none {
    display: grid;
    place-content: center;
    min-height: 15rem;
    padding: 1.5rem;
    text-align: center;
    color: var(--app-text-2);
    border: 1.5px dashed var(--app-field);
    border-radius: 1.125rem;
  }
  .queue-none .fw-bold {
    color: var(--app-text);
  }
}
@media (min-width: 62em) {
  .queue-layout.is-split {
    grid-template-columns: 22.5rem minmax(0, 1fr); /* list 360 */
  }
}
/* Very little height (400% zoom): nothing sticky, it would cover half the screen (50 §6). */
@media (min-width: 48em) and (max-height: 31em) {
  .queue-bar,
  .is-split .queue-detail {
    position: static;
  }
}
</style>
