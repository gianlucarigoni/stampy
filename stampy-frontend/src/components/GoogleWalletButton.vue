<script setup lang="ts">
// Official "Add to Google Wallet" badge (it, Google brand rules): the SVG is not recolored or redrawn, it sits in a link
// (the pass is saved by Google in another tab). In the dark theme it gets a light plate so its black body keeps contrast.
// `condensed` switches to the narrow badge below 380 px, like Google's guidelines allow.
defineProps<{ href: string }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <a class="wallet-button" :href="href" target="_blank" rel="noopener noreferrer" aria-label="Aggiungi a Google Wallet" @click="emit('click')">
    <picture>
      <source media="(min-width: 380px)" srcset="/google-wallet/add-to-google-wallet-it.svg" />
      <img src="/google-wallet/add-to-google-wallet-it-condensed.svg" alt="" />
    </picture>
  </a>
</template>
