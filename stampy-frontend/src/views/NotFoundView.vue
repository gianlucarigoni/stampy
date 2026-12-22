<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
</script>

<template>
  <div class="container narrow app-shell">
    <AppHeader />
    <main id="main" tabindex="-1" class="app-main app-main-login">
      <AppEmptyState icon="compass" title="Pagina non trovata">
        <p>Controlla il link, oppure avvicina il telefono al tag o inquadra il QR.</p>
        <template #actions>
          <AppButton :to="{ path: '/' }">Vai alla pagina iniziale</AppButton>
        </template>
      </AppEmptyState>
    </main>
  </div>
</template>
