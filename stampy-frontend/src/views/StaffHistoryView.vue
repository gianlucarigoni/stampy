<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { getHistory, getOperators, type HistoryFilters } from '@/api/endpoints'
import RequestHistory from '@/components/RequestHistory.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import { loadMemberships, memberships, membershipsFailed } from '@/composables/useMemberships'
import { operatorOptions, type OperatorFilter } from '@/utils/operators'

const props = defineProps<{ venueId: string }>()
const forbidden = ref(false)
const fetchHistory = (filters: HistoryFilters) => getHistory(props.venueId, filters)

// «Gestita da me» (F25): only for `staff` (the owner gets «Gestita da», below) of a venue with more than one member (B50). Unknown until
// /venues/mine answers; if it fails the switch simply does not appear. The memberships are the header's (C34): no second
// request; the call below only starts it if this page is the first to need it.
void loadMemberships()
const handledByMeAllowed = computed<boolean | undefined>(() => {
  if (memberships.value === null || membershipsFailed.value) return undefined
  const venue = memberships.value.find((v) => v.venueId === props.venueId)
  return venue?.role === 'staff' && venue.memberCount > 1
})

// «Gestita da» (F26): owner only, the list comes from B51. The field exists only with at least 2 people. The page is
// remounted on a venue change (RouterView keyed by path), so the list and the filter start again from nothing.
const role = computed(() => {
  if (memberships.value === null || membershipsFailed.value) return undefined
  return memberships.value.find((v) => v.venueId === props.venueId)?.role ?? null
})
const operators = shallowRef<OperatorFilter>({ status: 'loading' })
async function loadOperators() {
  if (operators.value.status === 'error') operators.value = { status: 'error', retrying: true }
  try {
    const options = operatorOptions((await getOperators(props.venueId)).operators)
    operators.value = options.length < 2 ? { status: 'none' } : { status: 'ready', options }
  } catch {
    operators.value = { status: 'error', retrying: false }
  }
}
watch(role, (r) => r === 'owner' && void loadOperators(), { immediate: true })
const operatorFilter = computed<OperatorFilter>(() => {
  if (role.value === undefined) return { status: 'unknown' }
  return role.value === 'owner' ? operators.value : { status: 'none' }
})
</script>

<template>
  <section v-if="forbidden" class="card card-body">
    <AppAlert type="error" title="Non puoi gestire questo locale">Scegli uno dei tuoi locali.</AppAlert>
    <RouterLink :to="{ name: 'staff-venues' }">I tuoi locali</RouterLink>
  </section>
  <RequestHistory
    v-else
    audience="staff"
    title="Storico locale"
    :fetch-history="fetchHistory"
    :handled-by-me-allowed="handledByMeAllowed"
    :operator-filter="operatorFilter"
    @retry-operators="loadOperators"
    :home-to="{ name: 'staff-queue', params: { venueId } }"
    home-label="Torna alla coda"
    @forbidden="forbidden = true"
  />
</template>
