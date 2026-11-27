<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { getMyCards, getMyVenues, type MyCard } from '@/api/endpoints'
import BrandCard from '@/components/BrandCard.vue'
import DisplayNameForm from '@/components/DisplayNameForm.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppStatusLine from '@/components/ui/AppStatusLine.vue'
import { useAuth } from '@/composables/useAuth'

const { user } = useAuth()

const editingName = ref(false)
const nameSaved = ref(false) // "Nome aggiornato." stays until the user interacts again (21 §5.4, no toast)
const nameForm = ref<InstanceType<typeof DisplayNameForm> | null>(null)
const editButton = ref<InstanceType<typeof AppButton> | null>(null)

// Keyboard focus follows the form: into the field when it opens, back to the button when it closes.
async function startEditingName() {
  nameSaved.value = false
  editingName.value = true
  await nextTick()
  nameForm.value?.focus()
}
async function stopEditingName(saved = false) {
  editingName.value = false
  nameSaved.value = saved
  await nextTick()
  ;(editButton.value?.$el as HTMLElement | undefined)?.focus()
}

// Owners and staff cannot delete their account from here (BACKLOG B4b). The backend answers 403
// anyway: this only avoids offering a button that cannot work. Until the roles are known (`null`) the two role-dependent
// blocks (history, deletion) are placeholders: nothing appears and then disappears (21 §5.5).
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
    <h1 v-if="editingName" class="visually-hidden">Il tuo profilo</h1>

    <AppCard v-if="!editingName">
      <div class="profile-head">
        <div>
          <h1 class="profile-name">{{ user?.displayName || 'Il tuo profilo' }}</h1>
          <p class="profile-email">{{ user?.email }}</p>
        </div>
        <AppButton ref="editButton" variant="link" :block="false" @click="startEditingName">Modifica nome</AppButton>
      </div>
      <AppStatusLine v-if="nameSaved">Nome aggiornato.</AppStatusLine>
    </AppCard>
    <AppCard v-else>
      <DisplayNameForm ref="nameForm" :initial="user?.displayName" submit-label="Salva" @saved="stopEditingName(true)" />
      <AppButton variant="secondary" class="mt-3" @click="stopEditingName()">Annulla</AppButton>
    </AppCard>

    <!-- The customer history is for customers: owners and staff see their venue's history from the menu. -->
    <template v-if="!editingName">
      <AppCard v-if="isMember === false" :to="{ name: 'history' }"><span class="fw-semibold">Storico richieste</span></AppCard>
      <AppCard v-else-if="isMember === null" aria-busy="true">
        <span class="app-skeleton-line" style="width: 50%; height: 1.125rem" />
      </AppCard>
    </template>

    <!-- One card per venue, with the venue's real branding (BACKLOG B30). -->
    <template v-if="!editingName">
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
    </template>

    <AppCard v-if="!editingName && isMember !== null">
      <h2 class="h2 mb-2">Elimina l'account</h2>
      <AppAlert v-if="isMember" type="warning">Questo account gestisce un locale e non può essere eliminato da qui.</AppAlert>
      <AppButton v-else variant="danger-outline" :to="{ name: 'delete-account' }">Elimina account</AppButton>
    </AppCard>
    <AppCard v-else-if="!editingName" aria-busy="true">
      <span class="app-skeleton-line" style="width: 40%; height: 1.125rem; margin-bottom: 0.875rem" />
      <span class="app-skeleton-line" style="width: 100%; height: 3.25rem" />
      <p class="visually-hidden" role="status">Un momento…</p>
    </AppCard>
  </div>
</template>
