<script setup lang="ts">
// Single-choice group shown as chips (F20): native radios, visually hidden but still the real controls (arrow keys move
// and select, Tab enters the group once), inside a fieldset with a legend. The chosen chip is filled AND shows a check
// icon (never colour alone). New options are just more entries in `options`.
import { useId } from 'vue'
import AppIcon from './AppIcon.vue'

export interface ChoiceOption {
  value: string
  label: string
}

defineProps<{ legend: string; options: ChoiceOption[] }>()
const model = defineModel<string>({ default: '' })
const name = `choice-${useId()}`
</script>

<template>
  <fieldset class="app-choice-group">
    <legend class="form-label">{{ legend }}</legend>
    <div class="app-choice-list">
      <span v-for="(o, i) in options" :key="o.value" class="app-choice">
        <input :id="`${name}-${i}`" v-model="model" type="radio" class="app-choice-input" :name="name" :value="o.value" />
        <label :for="`${name}-${i}`" class="app-choice-label">
          <AppIcon v-if="model === o.value" name="check" :size="18" />
          {{ o.label }}
        </label>
      </span>
    </div>
  </fieldset>
</template>
