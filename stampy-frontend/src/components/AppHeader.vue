<script setup lang="ts">
// Header (21 §4.9): 56 px, wordmark placeholder (name = $product-name / --app-product-name, D5) and the controls.
// `centered`: three equal columns (start slot | wordmark | default slot), so the wordmark stays in the middle whether
// or not the start slot has content. Without it: wordmark left, slot right.
// `title` slot (staff area, P6): replaces the wordmark with the active venue chip; the middle column then takes the
// free width (`minmax(0, 1fr)`) so a long venue name is truncated by the chip instead of pushing the controls out.
// `wide` (tablet/desktop, D34, from 48em): one row, the caller puts everything in the default slot (back, wordmark or
// venue chip, the header links). Inside `.app-shell` the header becomes the 64 px sticky bar (styles/components.scss).
// «Vai al contenuto» (D42) is the first Tab stop of every page with this header: visible only while focused.
defineProps<{ centered?: boolean; wide?: boolean }>()

// A plain `href="#main"` would add a hash to the URL (a router navigation); focusing <main> does the same job.
// Without `preventScroll` the browser brings it into view, below the sticky header (`scroll-padding-top`).
function skipToMain() {
  document.querySelector<HTMLElement>('main')?.focus()
}
</script>

<template>
  <a class="skip-link" href="#main" @click.prevent="skipToMain">Vai al contenuto</a>
  <header v-if="wide" class="app-header app-header-wide"><slot /></header>
  <header v-else class="app-header" :class="[centered ? 'app-header-centered' : 'app-header-split', { 'app-header-title': $slots.title }]">
    <div v-if="centered" class="d-flex justify-content-start"><slot name="start" /></div>
    <slot name="title"><span class="wordmark">Stampy</span></slot>
    <div v-if="centered" class="d-flex justify-content-end"><slot /></div>
    <slot v-else />
  </header>
</template>
