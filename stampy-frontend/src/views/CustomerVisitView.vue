<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { markWalletAdded, visitVenue } from '@/api/endpoints'
import CodeText from '@/components/CodeText.vue'
import GoogleWalletButton from '@/components/GoogleWalletButton.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import { useCountdown } from '@/composables/useCountdown'
import { formatWait } from '@/utils/format'

const props = defineProps<{ venueId: string }>()

interface NewCard {
  saveUrl: string
  publicCode: string
  venueName?: string
  rewardName?: string
}

type Screen =
  | { kind: 'loading' }
  | ({ kind: 'card' } & NewCard)
  // Page errors (21 §5.1): link/venue wrong -> empty state with a way out; the system failed -> alert + "Riprova".
  | { kind: 'invalid' }
  | { kind: 'no-offer' }
  | { kind: 'busy'; seconds: number | null } // 429
  | { kind: 'error' }

const router = useRouter()
const screen = shallowRef<Screen>({ kind: 'loading' })
// After the Wallet link was tapped the next step is the stamp request (UX-09). The tap is an
// intent, not proof that the pass was saved (`CONTEXT.md` §4.6), so no text claims it.
const walletTapped = ref(false)
// The wait of a 429 lives in the secondary button ("Riprova tra N min"); the button stays full, a tap before the end
// only says to wait (21 §5.1).
const { remaining: waitSeconds, start: startWait } = useCountdown()
const waitNotice = ref(false)

function showFailure(err: unknown) {
  if (!(err instanceof ApiError)) {
    screen.value = { kind: 'error' }
  } else if (err.status === 429) {
    const seconds = err.retryAfterSeconds ?? null
    if (seconds) startWait(seconds)
    waitNotice.value = false
    screen.value = { kind: 'busy', seconds }
  } else if (err.code === 'VenueNotFound' || err.status === 400) {
    screen.value = { kind: 'invalid' }
  } else if (err.code === 'PromotionNotFound') {
    screen.value = { kind: 'no-offer' }
  } else {
    screen.value = { kind: 'error' }
  }
}

// `requestStamp` = the customer tapped "Richiedi il timbro". A plain tap on a card that was
// never added to Wallet shows the two steps and opens no stamp request.
async function runVisit(requestStamp = false) {
  screen.value = { kind: 'loading' }
  try {
    const result = await visitVenue(props.venueId, requestStamp)
    if (result.state === 'card_created' || result.state === 'card_not_added') {
      screen.value = {
        kind: 'card',
        saveUrl: result.saveUrl,
        publicCode: result.publicCode,
        venueName: result.venueName,
        rewardName: result.rewardName,
      }
    } else {
      // GET /requests/:id does not return the venue (BACKLOG B15): the request page needs it to offer "Richiedi di
      // nuovo". It travels in the router state of this entry (F23): only the visit flow shows the button, a reload
      // keeps it, the history or a new tab never do.
      await router.replace({
        name: 'request',
        params: { requestId: result.requestId },
        state: { from: 'visit', venueId: props.venueId },
      })
    }
  } catch (err) {
    showFailure(err)
  }
}

// The link opens in a new tab on its own; this only records the tap (not_added -> active).
// A failure here is harmless: the card stays not_added and the next tap shows this screen.
function onWalletTap() {
  walletTapped.value = true
  void markWalletAdded(props.venueId).catch(() => {})
}

function retryAfterWait() {
  if (waitSeconds.value > 0) {
    waitNotice.value = true
    return
  }
  void runVisit()
}

const home = { name: 'no-venue' } as const
onMounted(() => void runVisit())
</script>

<template>
  <!-- Same blocks as the final card (venue line, title, two steps): the page does not jump when the data arrives (V01). -->
  <div v-if="screen.kind === 'loading'">
    <p class="t-lede" role="status">Un momento…</p>
    <AppCard aria-busy="true">
      <div class="app-skeleton">
        <span class="app-skeleton-line" style="width: 46%; height: 1rem" />
        <span class="app-skeleton-line" style="width: 72%; height: 1.75rem" />
        <span class="app-skeleton-line" style="width: 100%; height: 1.125rem" />
        <span class="app-skeleton-line" style="width: 100%; height: 3.25rem" />
        <span class="app-skeleton-line" style="width: 100%; height: 3.25rem" />
      </div>
    </AppCard>
  </div>

  <div v-else-if="screen.kind === 'card'" class="page-stack">
    <!-- "Fatto?" does not claim the card was added: Google gives no answer to the tap (CONTEXT §4.6). -->
    <AppAlert v-if="walletTapped" type="info" title="Fatto? Ora chiedi il timbro">
      Non possiamo sapere se la card è stata aggiunta: controlla in Google Wallet.
    </AppAlert>
    <AppCard>
      <p v-if="screen.venueName" class="stamp-card-venue">{{ screen.venueName }}</p>
      <h1 class="page-title">La tua card è pronta</h1>
      <ol class="steps-list visit-steps">
        <li class="step" :class="{ 'step-current': !walletTapped }">
          <span class="step-n" aria-hidden="true">1</span>
          <span class="step-text">{{ walletTapped ? 'Card salvata in Google Wallet?' : 'Salvala in Google Wallet: è qui che vedrai i tuoi timbri.' }}</span>
          <div class="step-action"><GoogleWalletButton :href="screen.saveUrl" @click="onWalletTap" /></div>
        </li>
        <li class="step" :class="{ 'step-current': walletTapped }">
          <span class="step-n" aria-hidden="true">2</span>
          <span class="step-text">{{ walletTapped ? 'Chiedi il timbro allo staff.' : 'Poi chiedi il timbro allo staff.' }}</span>
          <div class="step-action">
            <AppButton :variant="walletTapped ? 'primary' : 'secondary'" @click="runVisit(true)">Richiedi il timbro</AppButton>
          </div>
        </li>
      </ol>
      <p class="code-line">Codice card: <CodeText :code="screen.publicCode" /></p>
    </AppCard>
  </div>

  <AppEmptyState v-else-if="screen.kind === 'invalid'" title="Questo link non è valido.">
    Avvicina di nuovo il telefono al tag del locale.
    <template #actions><AppButton :to="home">Vai alla pagina iniziale</AppButton></template>
  </AppEmptyState>

  <AppEmptyState v-else-if="screen.kind === 'no-offer'" title="Nessuna offerta attiva">
    Questo locale non ha un'offerta attiva al momento.
    <template #actions><AppButton :to="home">Vai alla pagina iniziale</AppButton></template>
  </AppEmptyState>

  <AppCard v-else-if="screen.kind === 'busy'">
    <div class="page-stack">
      <AppAlert type="warning" title="Hai fatto troppe richieste">
        {{ waitSeconds > 0 ? `Riprova tra ${formatWait(waitSeconds)}.` : 'Ora puoi riprovare.' }}
      </AppAlert>
      <AppButton variant="secondary" @click="retryAfterWait">
        {{ waitSeconds > 0 ? `Riprova tra ${formatWait(waitSeconds)}` : 'Riprova' }}
      </AppButton>
      <p v-if="waitNotice && waitSeconds > 0" class="t-lede mb-0" role="status">Aspetta ancora {{ formatWait(waitSeconds) }}.</p>
    </div>
  </AppCard>

  <AppCard v-else>
    <div class="page-stack">
      <AppAlert type="error" title="Qualcosa non ha funzionato">Riprova tra un attimo.</AppAlert>
      <AppButton icon="arrow-clockwise" @click="runVisit()">Riprova</AppButton>
      <AppButton variant="link" :to="home">Vai alla pagina iniziale</AppButton>
    </div>
  </AppCard>
</template>
