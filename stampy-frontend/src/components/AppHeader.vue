<script setup lang="ts">
// Header (21 §4.9): 56 px, wordmark placeholder (name = $product-name / --app-product-name, D5) and the controls.
// `centered`: three equal columns (start slot | wordmark | default slot), so the wordmark stays in the middle whether
// or not the start slot has content. Without it: wordmark left, slot right.
// `chip` slot (staff area, P6): the active venue chip, next to the wordmark; the middle column then takes the free
// width (`minmax(0, 1fr)`) so a long venue name is truncated by the chip instead of pushing the controls out.
// `home`: the wordmark is a link there (signed-in pages); without it, plain text.
// `wide` (tablet/desktop, D34, from 48em): one row, the caller puts everything in the default slot (back, wordmark or
// venue chip, the header links). Inside `.app-shell` the header becomes the 64 px sticky bar (styles/components.scss).
// «Vai al contenuto» (D42) is the first Tab stop of every page with this header: visible only while focused.
import { RouterLink } from 'vue-router'

defineProps<{ centered?: boolean; wide?: boolean; home?: string }>()

// A plain `href="#main"` would add a hash to the URL (a router navigation); focusing <main> does the same job.
// Without `preventScroll` the browser brings it into view, below the sticky header (`scroll-padding-top`).
function skipToMain() {
  document.querySelector<HTMLElement>('main')?.focus()
}
</script>

<template>
  <a class="skip-link" href="#main" @click.prevent="skipToMain">Vai al contenuto</a>
  <header v-if="wide" class="app-header app-header-wide">
    <component :is="home ? RouterLink : 'span'" class="wordmark" :to="home">Stampy</component>
    <slot name="chip" />
    <slot />
  </header>
  <header v-else class="app-header" :class="[centered ? 'app-header-centered' : 'app-header-split', { 'app-header-title': $slots.chip }]">
    <div v-if="centered" class="d-flex justify-content-start"><slot name="start" /></div>
    <div class="app-header-brand">
      <component :is="home ? RouterLink : 'span'" class="wordmark" :to="home">Stampy</component>
      <slot name="chip" />
    </div>
    <div v-if="centered" class="d-flex justify-content-end"><slot /></div>
    <slot v-else />
  </header>
</template>
