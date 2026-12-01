<script setup lang="ts">
// "Modifica nome" (F17): the same modal from the pencil in the Profile and from "Cambia nome" in the Settings. Native <dialog>
// like SignOutDialog (focus trap, Esc, aria-modal for free). It holds DisplayNameForm unchanged. Esc, the backdrop and
// "Annulla" close without saving (the typed text is lost, no confirmation); while saving nothing closes it.
// Focus goes into the field when it opens and back to the control that opened it when it closes. No animation.
import { nextTick, ref, watch } from 'vue'
import DisplayNameForm from '@/components/DisplayNameForm.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { useAuth } from '@/composables/useAuth'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [saved: boolean] }>()

const { user } = useAuth()
const dialog = ref<HTMLDialogElement | null>(null)
const form = ref<InstanceType<typeof DisplayNameForm> | null>(null)
let opener: HTMLElement | null = null

// The form keeps the busy state to itself (it is unchanged): the dialog reads it from the submit button's aria-busy.
const saving = () => !!dialog.value?.querySelector('[aria-busy="true"]')
function requestClose() {
  if (!saving()) emit('close', false)
}

watch(
  () => props.open,
  async (open) => {
    if (open) opener = document.activeElement as HTMLElement | null
    await nextTick()
    if (open && !dialog.value?.open) {
      dialog.value?.showModal()
      form.value?.focus()
    }
    if (!open && dialog.value?.open) {
      dialog.value.close()
      opener?.focus()
      opener = null
    }
  },
  { immediate: true },
)
</script>

<template>
  <dialog
    ref="dialog"
    class="edit-name-dialog"
    aria-labelledby="edit-name-title"
    @cancel.prevent="requestClose"
    @click.self="requestClose"
  >
    <div v-if="open" class="d-grid gap-3">
      <h2 id="edit-name-title" class="h5 mb-0">Modifica nome</h2>
      <DisplayNameForm ref="form" :initial="user?.displayName" submit-label="Salva" @saved="emit('close', true)" />
      <AppButton variant="secondary" @click="requestClose">Annulla</AppButton>
    </div>
  </dialog>
</template>

<style scoped>
.edit-name-dialog {
  width: min(24rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
  padding: 1.25rem;
  color: var(--app-text);
  background: var(--app-surface);
  border: 1.5px solid var(--app-field);
  border-radius: 1.125rem;
}
.edit-name-dialog::backdrop {
  background: var(--app-scrim);
}
</style>
