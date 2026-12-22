<script setup lang="ts">
// Official "Add to Google Wallet" badge (it, Google brand rules): the SVG is not recolored or redrawn, it sits in a link
// (the pass is saved by Google in another tab). No plate behind it in any theme (owner, F48).
// The full badge on every screen (same proportions on phone, tablet and desktop); on a very narrow screen it scales down
// as a whole instead of switching to the condensed one.
// F42: the badge's room is reserved before the SVG arrives (or if it never does): `width`/`height` are the SVG's own
// 319×50, and the CSS (`.wallet-button img`) takes the width of the column (up to 408×64, F53) with the same aspect ratio.
defineProps<{ href: string }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <a class="wallet-button" :href="href" target="_blank" rel="noopener noreferrer" aria-label="Aggiungi a Google Wallet (si apre in una nuova scheda)" @click="emit('click')">
    <img src="/google-wallet/add-to-google-wallet-it.svg" alt="" width="319" height="50" />
  </a>
</template>
