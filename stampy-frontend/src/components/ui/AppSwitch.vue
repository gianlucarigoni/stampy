<script setup lang="ts">
// On/off switch (F25): a native checkbox with role="switch", stretched invisibly over the whole row (≥ 48 px tall), so
// a tap anywhere on the label toggles it and Space works from the keyboard. On = orange track AND a check in the knob
// (never colour alone); the ring is drawn on the track.
import { useId } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ label: string; id?: string }>()
const model = defineModel<boolean>({ default: false })
const inputId = props.id ?? `switch-${useId()}`
</script>

<template>
  <div class="app-switch">
    <input :id="inputId" v-model="model" type="checkbox" role="switch" class="app-switch-input" />
    <label :for="inputId" class="app-switch-label">{{ label }}</label>
    <span class="app-switch-track" aria-hidden="true">
      <span class="app-switch-knob"><AppIcon v-if="model" name="check" :size="14" /></span>
    </span>
  </div>
</template>
