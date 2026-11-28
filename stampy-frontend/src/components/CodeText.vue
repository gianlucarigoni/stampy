<script setup lang="ts">
// Card code in groups of 4 with a dash between them (P2, "44EE-7A5B"). The dash is drawn by CSS, so the text that
// is selected and copied stays "44EE7A5B" (21 §P2) and a screen reader reads the groups without a symbol.
import { codeGroups } from '@/utils/code'

defineProps<{ code: string; large?: boolean }>()
</script>

<template>
  <span class="public-code" :class="{ 'public-code-large': large }"><span v-for="(g, i) in codeGroups(code)" :key="i">{{ g }}</span></span>
</template>
