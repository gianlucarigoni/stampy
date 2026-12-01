<script setup lang="ts">
// Account functions (F17): the Profile only informs, this page acts. "Cambia nome" opens the same modal as the Profile pencil;
// "Elimina account" leads to the deletion flow (D18-D20, unchanged).
import { onMounted, ref } from 'vue'
import { getMyVenues } from '@/api/endpoints'
import EditNameDialog from '@/components/EditNameDialog.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppStatusLine from '@/components/ui/AppStatusLine.vue'
import { useAuth } from '@/composables/useAuth'

const { user } = useAuth()

const editing = ref(false)
const nameSaved = ref(false) // stays until the user interacts again (no toast)
function onNameClosed(saved: boolean) {
  editing.value = false
  if (saved) nameSaved.value = true
}
function startEditing() {
  nameSaved.value = false
  editing.value = true
}

// Owners and staff cannot delete their account (BACKLOG B4b). The backend answers 403 anyway: this only avoids offering a
// button that cannot work. Until the roles are known (`null`) the deletion block is a placeholder (21 §5.5).
const isMember = ref<boolean | null>(null)
onMounted(async () => {
  try {
    isMember.value = (await getMyVenues()).venues.length > 0
  } catch {
    isMember.value = false /* the 403 from the server is the real check */
  }
})
</script>

<template>
  <div class="page-stack">
    <h1 class="h4 mb-0">Impostazioni</h1>

    <AppCard>
      <h2 class="h2 mb-2">Nome visualizzato</h2>
      <p class="settings-name">{{ user?.displayName || 'Non impostato' }}</p>
      <AppButton variant="secondary" @click="startEditing">Cambia nome</AppButton>
      <AppStatusLine v-if="nameSaved">Nome aggiornato.</AppStatusLine>
    </AppCard>
    <EditNameDialog :open="editing" @close="onNameClosed" />

    <AppCard v-if="isMember !== null">
      <h2 class="h2 mb-2">Elimina account</h2>
      <AppAlert v-if="isMember" type="warning">Questo account gestisce un locale e non può essere eliminato da qui.</AppAlert>
      <AppButton v-else variant="danger-outline" :to="{ name: 'delete-account' }">Elimina account</AppButton>
    </AppCard>
    <AppCard v-else aria-busy="true">
      <span class="app-skeleton-line" style="width: 40%; height: 1.125rem; margin-bottom: 0.875rem" />
      <span class="app-skeleton-line" style="width: 100%; height: 3.25rem" />
      <p class="visually-hidden" role="status">Un momento…</p>
    </AppCard>
  </div>
</template>
