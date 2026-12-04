<script setup lang="ts">
import { computed, ref } from 'vue'
import { getHistory, type HistoryFilters } from '@/api/endpoints'
import RequestHistory from '@/components/RequestHistory.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import { loadMemberships, memberships, membershipsFailed } from '@/composables/useMemberships'

const props = defineProps<{ venueId: string }>()
const forbidden = ref(false)
const fetchHistory = (filters: HistoryFilters) => getHistory(props.venueId, filters)

// «Gestita da me» (F25): only for `staff` (the owner gets F26) of a venue with more than one member (B50). Unknown until
// /venues/mine answers; if it fails the switch simply does not appear. The memberships are the header's (C34): no second
// request; the call below only starts it if this page is the first to need it.
void loadMemberships()
const handledByMeAllowed = computed<boolean | undefined>(() => {
  if (memberships.value === null || membershipsFailed.value) return undefined
  const venue = memberships.value.find((v) => v.venueId === props.venueId)
  return venue?.role === 'staff' && venue.memberCount > 1
})
</script>

<template>
  <section v-if="forbidden" class="card card-body">
    <AppAlert type="error">Non sei autorizzato a gestire questo locale.</AppAlert>
    <RouterLink :to="{ name: 'staff-venues' }">I tuoi locali</RouterLink>
  </section>
  <RequestHistory
    v-else
    audience="staff"
    title="Storico locale"
    :fetch-history="fetchHistory"
    :handled-by-me-allowed="handledByMeAllowed"
    :home-to="{ name: 'staff-queue', params: { venueId } }"
    home-label="Torna alla coda"
    @forbidden="forbidden = true"
  />
</template>
