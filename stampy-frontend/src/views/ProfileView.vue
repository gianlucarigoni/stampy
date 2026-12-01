<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getMyCards, getMyVenues, type MyCard } from '@/api/endpoints'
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

// Until the roles are known (`null`) the history row is a placeholder: nothing appears and then disappears (21 §5.5).
const isMember = ref<boolean | null>(null)
const cards = ref<MyCard[] | null>(null) // null = loading or failed
const cardsError = ref(false)

function loadCards() {
  cards.value = null
  cardsError.value = false
  getMyCards()
    .then((r) => (cards.value = r.cards))
    .catch(() => (cardsError.value = true))
}

onMounted(async () => {
  loadCards()
  try {
    isMember.value = (await getMyVenues()).venues.length > 0
  } catch {
    isMember.value = false /* the 403 from the server is the real check */
  }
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

    <!-- The customer history is for customers: owners and staff see their venue's history from the menu. -->
    <AppCard v-if="isMember === false" :to="{ name: 'history' }"><span class="fw-semibold">Storico richieste</span></AppCard>
    <AppCard v-else-if="isMember === null" aria-busy="true">
      <span class="app-skeleton-line" style="width: 50%; height: 1.125rem" />
    </AppCard>

    <!-- One card per venue, with the venue's real branding (BACKLOG B30). -->
    <h2 class="section-title">Le tue card</h2>
    <AppCard v-if="cardsLoading" aria-busy="true">
      <div class="profile-card-skeleton">
        <span class="app-skeleton-line" style="width: 100%; height: 6rem" />
        <span class="app-skeleton-line" style="width: 60%; height: 1.125rem" />
        <span class="app-skeleton-line" style="width: 100%; height: 3.125rem" />
      </div>
      <span class="visually-hidden" role="status">Carico le tue card…</span>
    </AppCard>
    <AppCard v-else-if="cardsError">
      <div class="page-stack">
        <AppAlert type="error" title="Non siamo riusciti a caricare le tue card">Controlla la connessione e riprova.</AppAlert>
        <AppButton icon="arrow-clockwise" @click="loadCards">Riprova</AppButton>
      </div>
    </AppCard>
    <AppEmptyState v-else-if="cards && cards.length === 0" title="Non hai ancora card" :heading-level="2">
      Avvicina il telefono al tag di un locale per avere la tua prima card.
      <template #actions><AppButton variant="secondary" :to="{ name: 'no-venue' }">Vai alla pagina iniziale</AppButton></template>
    </AppEmptyState>
    <BrandCard v-for="c in cards ?? []" :key="c.venueId" :card="c" />
  </div>
</template>
