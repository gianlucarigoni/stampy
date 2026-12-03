<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { getMyVenues, type MemberVenue } from '@/api/endpoints'
import AppHeader from '@/components/AppHeader.vue'
import SignOutDialog from '@/components/SignOutDialog.vue'
import VenueSwitcher from '@/components/VenueSwitcher.vue'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppIconButton from '@/components/ui/AppIconButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppMenu, { type MenuItem } from '@/components/ui/AppMenu.vue'
import { useAuth } from '@/composables/useAuth'
import { TABLET_UP, useMediaQuery } from '@/composables/useMediaQuery'
import { queueCount } from '@/composables/useQueueCount'
import { requestOrigin } from '@/utils/requestOrigin'

const route = useRoute()
const router = useRouter()
const { logout } = useAuth()

const error = ref('')
const confirmingSignOut = ref(false)
const signingOut = ref(false)
const menu = ref<InstanceType<typeof AppMenu> | null>(null)

// Memberships, asked once and only on staff screens (customers never need them).
// The backend still checks the role on every request: this only decides which links to show.
const memberships = ref<MemberVenue[] | null>(null)
async function loadMemberships() {
  if (memberships.value !== null) return
  try {
    memberships.value = (await getMyVenues()).venues
  } catch {
    memberships.value = [] // no staff links; "Esci" still works
  }
}

const isStaffScreen = computed(() => route.name === 'staff-queue' || route.name === 'staff-history')
watch(isStaffScreen, (on) => on && loadMemberships(), { immediate: true })

// Owner and staff may both see the queue and the history of their venue.
const staffVenueId = computed(() => {
  const id = route.params.venueId
  if (!isStaffScreen.value || typeof id !== 'string') return null
  return memberships.value?.some((v) => v.venueId === id) ? id : null
})

// One header for everyone: "Profilo" first (customer: the history lives there; staff and
// owners have no customer history there); "Impostazioni" (name, account deletion) comes last before "Esci". Inside a venue the user belongs to, "Storico locale" (that
// venue's requests) comes right after, then "Cambia locale" with 2 or more venues: a second way in to the venues page
// besides the header chip (P6; owner, 2026-12-03, F44). With one venue /staff bounces back to the queue, so no entry.
const menuItems = computed<MenuItem[]>(() => {
  // On /name (B28 4) every link would only bounce back here until the name is saved: the menu offers just "Esci".
  if (route.name === 'display-name') return []
  const items: MenuItem[] = [{ label: 'Profilo', to: { name: 'profile' }, name: 'profile', icon: 'user' }]
  const venueId = staffVenueId.value
  if (venueId) {
    items.push({ label: 'Storico locale', to: { name: 'staff-history', params: { venueId } }, name: 'staff-history', icon: 'clock-counter-clockwise' })
    if ((memberships.value?.length ?? 0) >= 2) items.push({ label: 'Cambia locale', to: { name: 'staff-venues' }, name: 'staff-venues', icon: 'swap' })
  }
  items.push({ label: 'Impostazioni', to: { name: 'settings' }, name: 'settings', icon: 'gear' })
  return items
})

// Back control: only on the history and profile pages, always at the same spot. Staff go to the
// queue of the venue. A customer has no home screen: from the history back goes to the profile;
// from the profile, to the page they opened it from (not `router.back()`: every filter change is
// a history entry, back would only undo a filter). A request opened from the customer history (F23) goes back to it with
// `router.back()`: same filters, and the history gives the focus back to that row. The state is read again on every
// navigation (`route.fullPath`): `window.history.state` is not reactive.
const requestFromHistory = computed(() => route.name === 'request' && !!route.fullPath && requestOrigin()?.from === 'history')
const showBack = computed(
  () =>
    requestFromHistory.value ||
    route.name === 'history' ||
    route.name === 'profile' ||
    route.name === 'settings' ||
    route.name === 'delete-account' ||
    (route.name === 'staff-history' && !!staffVenueId.value),
)
let profileOrigin: string | null = null
const stopOrigin = router.afterEach((to, from) => {
  const inProfileArea = from.name === 'profile' || from.name === 'settings' || from.name === 'history' || from.name === 'delete-account'
  if ((to.name === 'profile' || to.name === 'settings') && !inProfileArea) profileOrigin = from.matched.length > 0 ? from.fullPath : null
})
onBeforeUnmount(stopOrigin)
function goBack() {
  if (requestFromHistory.value) router.back()
  else if (route.name === 'staff-history') router.push({ name: 'staff-queue', params: { venueId: staffVenueId.value! } })
  else if (route.name === 'history') router.push({ name: 'profile' })
  else if (route.name === 'delete-account') router.push({ name: 'settings' })
  else router.push(profileOrigin ?? { name: 'no-venue' })
}

// "Esci" asks first (D32); the dialog's confirm does the real sign-out.
function signOut() {
  menu.value?.close()
  confirmingSignOut.value = true
}
async function doSignOut() {
  error.value = ''
  signingOut.value = true
  try {
    await logout()
    confirmingSignOut.value = false
    await router.replace({ name: 'login' })
  } catch (err) {
    confirmingSignOut.value = false
    error.value = err instanceof ApiError ? err.message : 'Errore interno'
  } finally {
    signingOut.value = false
  }
}

// Venue chip in the header: only inside a venue the user belongs to (queue and history), and only once the roles are known.
const switcherVenues = computed(() => (staffVenueId.value ? memberships.value : null))

// Roles unknown yet on a staff screen: the menu keeps a placeholder instead of jumping when the links appear (21 §5.5).
const menuLoading = computed(() => isStaffScreen.value && memberships.value === null)
watch(() => route.fullPath, () => menu.value?.close())

// --- Tablet and desktop (from 48em, D34): the menu items become header links, no burger. ---------------------------
// Below 48em the header above is untouched. Only the header switches: <main> and the page stay mounted on a rotation.
const wide = useMediaQuery(TABLET_UP)
// Inside a venue: venue chip, «Coda» and «Storico locale» on the left; Profilo, Impostazioni and Esci on the right,
// icon only below 62em (CSS). Elsewhere (customer, or staff outside a venue): wordmark and text links (F39-6).
const staffNav = computed(() => !!staffVenueId.value || menuLoading.value)
// «Coda N» only on the queue page, where the queue view already knows N (F39-4: no second polling).
// Right-hand links: the menu items without «Storico locale», which sits on the left next to «Coda».
const sideItems = computed(() => menuItems.value.filter((i) => i.name !== 'staff-history'))
const queueBadge = computed(() => (route.name === 'staff-queue' ? queueCount.value : null))
// Back arrow (F39-5): only where the phone has it for the customer and the header has no link to that page
// (history → Profilo, Elimina account → Impostazioni, a request opened from the history); never on staff pages.
const showBackWide = computed(() => requestFromHistory.value || route.name === 'history' || route.name === 'delete-account')
// Column of the page (route `meta.width`, 50 §1): `col` 32rem by default.
const mainClass = computed(() => `app-main app-main-${route.meta.width ?? 'col'}`)
</script>

<template>
  <div class="container narrow app-shell">
    <AppHeader v-if="wide" wide>
      <AppIconButton v-if="showBackWide" icon="arrow-left" label="Indietro" @click="goBack" />
      <VenueSwitcher v-if="switcherVenues" :venues="switcherVenues" :current-id="staffVenueId!" :route-name="route.name === 'staff-history' ? 'staff-history' : 'staff-queue'" />
      <span v-else-if="menuLoading" class="venue-chip-skeleton app-skeleton-line" aria-hidden="true" />
      <span v-else class="wordmark">Stampy</span>
      <nav class="app-nav" :class="{ 'app-nav-staff': staffNav }" aria-label="Principale">
        <template v-if="staffVenueId">
          <RouterLink class="app-nav-item" :to="{ name: 'staff-queue', params: { venueId: staffVenueId } }">
            <AppIcon name="bell" :size="22" />
            <span>Coda</span>
            <template v-if="queueBadge !== null">
              <span class="app-nav-badge" aria-hidden="true">{{ queueBadge }}</span>
              <span class="visually-hidden">, {{ queueBadge === 1 ? '1 richiesta in coda' : `${queueBadge} richieste in coda` }}</span>
            </template>
          </RouterLink>
          <RouterLink class="app-nav-item" :to="{ name: 'staff-history', params: { venueId: staffVenueId } }">
            <AppIcon name="clock-counter-clockwise" :size="22" />
            <span>Storico locale</span>
          </RouterLink>
        </template>
        <span v-else-if="menuLoading" class="app-nav-skeleton app-skeleton-line" aria-hidden="true" />
        <span class="app-nav-grow" />
        <RouterLink v-for="item in sideItems" :key="item.name" class="app-nav-item app-nav-side" :to="item.to">
          <AppIcon v-if="item.icon" :name="item.icon" :size="22" />
          <span class="app-nav-label">{{ item.label }}</span>
        </RouterLink>
        <span class="app-nav-sep" aria-hidden="true" />
        <button type="button" class="app-nav-item app-nav-side app-nav-quiet" @click="signOut">
          <AppIcon name="sign-out" :size="22" />
          <span class="app-nav-label">Esci</span>
        </button>
      </nav>
    </AppHeader>
    <AppHeader v-else centered>
      <template #start>
        <AppIconButton v-if="showBack" icon="arrow-left" label="Indietro" @click="goBack" />
      </template>
      <template v-if="switcherVenues || menuLoading" #title>
        <VenueSwitcher v-if="switcherVenues" :venues="switcherVenues" :current-id="staffVenueId!" :route-name="route.name === 'staff-history' ? 'staff-history' : 'staff-queue'" />
        <span v-else class="venue-chip-skeleton app-skeleton-line" aria-hidden="true" />
      </template>
      <AppMenu ref="menu" :items="menuItems" :loading="menuLoading" @signout="signOut" />
    </AppHeader>

    <main id="main" tabindex="-1" :class="mainClass">
      <AppAlert v-if="error" type="error">{{ error }}</AppAlert>
      <RouterView :key="route.path" />
    </main>
    <SignOutDialog :open="confirmingSignOut" :busy="signingOut" @confirm="doSignOut" @cancel="confirmingSignOut = false" />
  </div>
</template>
