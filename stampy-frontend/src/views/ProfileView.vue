<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getMyCards, getMyHistory, type MyCard } from '@/api/endpoints'
import BrandCard from '@/components/BrandCard.vue'
import EditNameDialog from '@/components/EditNameDialog.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppIconButton from '@/components/ui/AppIconButton.vue'
import AppStatusLine from '@/components/ui/AppStatusLine.vue'
import { useAuth } from '@/composables/useAuth'

const { user } = useAuth()

const editing = ref(false)
const nameSaved = ref(false) // "Nome aggiornato." stays until the user interacts again (21 §5.4, no toast)

function onNameClosed(saved: boolean) {
  editing.value = false
  if (saved) nameSaved.value = true
}
function startEditing() {
  nameSaved.value = false
  editing.value = true
}

// F27: the history card is shown to anyone (customer, staff, owner) with at least one request as a customer. Until the
// answer is known (`null`) it is a placeholder; on a network error it is simply left out (it comes back on reload).
// `GET /requests/mine` counts the requests of archived venues too, which `GET /cards/mine` leaves out.
const hasHistory = ref<boolean | null>(null)
const cards = ref<MyCard[] | null>(null) // null = loading or failed
const cardsError = ref(false)

function loadCards() {
  cards.value = null
  cardsError.value = false
  getMyCards()
    .then((r) => (cards.value = r.cards))
    .catch(() => (cardsError.value = true))
}

onMounted(() => {
  loadCards()
  getMyHistory({ limit: 1 })
    .then((page) => (hasHistory.value = page.total > 0))
    .catch(() => (hasHistory.value = false))
})

const cardsLoading = computed(() => cards.value === null && !cardsError.value)
</script>

<template>
  <div class="page-stack">
    <AppCard>
      <div class="profile-head">
        <div>
          <h1 class="profile-name">{{ user?.displayName || 'Il tuo profilo' }}</h1>
          <p class="profile-email">{{ user?.email }}</p>
        </div>
        <AppIconButton icon="pencil-simple" label="Modifica nome" @click="startEditing" />
      </div>
      <AppStatusLine v-if="nameSaved">Nome aggiornato.</AppStatusLine>
    </AppCard>
    <EditNameDialog :open="editing" @close="onNameClosed" />

    <!-- Only the user's own requests as a customer: a venue's history stays in the staff menu. -->
    <AppCard v-if="hasHistory" :to="{ name: 'history' }"><span class="fw-semibold">Le tue richieste</span></AppCard>
    <div v-else-if="hasHistory === null" class="card app-card profile-history-skeleton" aria-busy="true">
      <span class="app-skeleton-line" style="width: 50%; height: 1.125rem" />
    </div>

    <!-- One card per venue, with the venue's real branding (BACKLOG B30). -->
    <h2 class="section-title">Le tue card</h2>
    <!-- F36: same geometry as a BrandCard front (header, status pill, one row of 10 stamps), so nothing jumps. -->
    <div v-if="cardsLoading" class="brand-card-skeleton" aria-busy="true">
      <div class="brand-card-id brand-card-head">
        <span class="app-skeleton-line brand-card-skeleton-logo" />
        <div class="brand-card-names">
          <span class="app-skeleton-line" style="width: 60%; height: 1.125rem" />
          <span class="app-skeleton-line" style="width: 40%; height: 0.875rem; margin-top: 0.375rem" />
        </div>
      </div>
      <div class="brand-card-body">
        <span class="app-skeleton-line" style="width: 8rem; height: 2rem" />
        <div class="brand-card-stamps" style="--cols: 10">
          <span v-for="n in 10" :key="n" class="brand-card-slot" />
        </div>
      </div>
      <span class="visually-hidden" role="status">Caricamento delle tue card…</span>
    </div>
    <AppCard v-else-if="cardsError">
      <div class="page-stack">
        <AppAlert type="error" title="Non siamo riusciti a caricare le tue card">Controlla la connessione e riprova.</AppAlert>
        <AppButton icon="arrow-clockwise" @click="loadCards">Riprova</AppButton>
      </div>
    </AppCard>
    <AppEmptyState v-else-if="cards && cards.length === 0" title="Non hai ancora card" :heading-level="2">
      Per averne una avvicina il telefono al tag o inquadra il QR di un locale.
      <template #actions><AppButton variant="secondary" :to="{ name: 'no-venue' }">Vai alla pagina iniziale</AppButton></template>
    </AppEmptyState>
    <BrandCard v-for="c in cards ?? []" :key="c.venueId" :card="c" />
  </div>
</template>
