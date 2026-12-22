import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { setUnauthorizedHandler } from '@/api/client'
import { useAuth } from '@/composables/useAuth'
import { destinationAfterLogin, safeNext } from '@/utils/redirect'

declare module 'vue-router' {
  interface RouteMeta {
    // Column of the page from 48em (50-responsive-spec §1, read by AppLayout): `col` 32rem (default: customer pages,
    // forms), `list` 720 px (history, D39 a), `venues` 560 px (venue list), `wide` up to 1100 px of content (staff queue,
    // D35: set by F13-2 together with the two-column queue). Below 48em every page keeps the phone column.
    width?: 'col' | 'list' | 'venues' | 'wide'
    /** Name of the page in the tab title, "{title} · Stampy" (F31). The staff queue adds its "(N)" by itself. */
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // One login page for everyone; `?next=` brings the user back where they were going.
    {
      path: '/login',
      name: 'login',
      meta: { title: 'Accedi' },
      component: () => import('@/components/EmailLogin.vue'),
    },
    {
      path: '/session-error',
      name: 'session-error',
      meta: { title: 'Connessione non riuscita' },
      component: () => import('@/views/SessionErrorView.vue'),
    },
    {
      // Layout for authenticated pages only: header and logout.
      path: '/',
      component: () => import('@/components/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', redirect: '/staff' },
        // Where NFC tags and QR codes point.
        {
          path: 'v/:venueId',
          name: 'visit',
          meta: { title: 'La tua card' },
          component: () => import('@/views/CustomerVisitView.vue'),
          props: true,
        },
        {
          path: 'r/:requestId',
          name: 'request',
          meta: { title: 'La tua richiesta' },
          component: () => import('@/views/CustomerRequestView.vue'),
          props: true,
        },
        {
          path: 'profile',
          name: 'profile',
          meta: { title: 'Profilo' },
          component: () => import('@/views/ProfileView.vue'),
        },
        {
          path: 'settings',
          name: 'settings',
          meta: { title: 'Impostazioni' },
          component: () => import('@/views/SettingsView.vue'),
        },
        {
          path: 'name',
          name: 'display-name',
          meta: { title: 'Il tuo nome' },
          component: () => import('@/views/DisplayNameView.vue'),
        },
        {
          path: 'history',
          name: 'history',
          component: () => import('@/views/CustomerHistoryView.vue'),
          meta: { title: 'Le tue richieste', width: 'list' },
        },
        {
          path: 'account/delete',
          name: 'delete-account',
          meta: { title: 'Elimina account' },
          component: () => import('@/views/DeleteAccountView.vue'),
        },
        {
          path: 'scan',
          name: 'no-venue',
          meta: { title: 'Benvenuto' },
          component: () => import('@/views/NoVenueView.vue'),
        },
        {
          path: 'staff',
          name: 'staff-venues',
          component: () => import('@/views/StaffVenuesView.vue'),
          meta: { title: 'I tuoi locali', width: 'venues' },
        },
        {
          path: 'staff/:venueId',
          name: 'staff-queue',
          component: () => import('@/views/StaffQueueView.vue'),
          props: true,
          meta: { title: 'Richieste', width: 'wide' },
        },
        {
          path: 'staff/:venueId/history',
          name: 'staff-history',
          component: () => import('@/views/StaffHistoryView.vue'),
          props: true,
          meta: { title: 'Storico locale', width: 'list' },
        },
      ],
    },
    // Development only: every base component in every state (used to check F9–F12 screens). `import.meta.env.DEV` is
    // replaced by `false` in the production build, so the page and its import are dropped from the bundle.
    ...(import.meta.env.DEV
      ? [{ path: '/dev/components', name: 'dev-components', component: () => import('@/views/dev/ComponentsDemo.vue') }]
      : []),
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      meta: { title: 'Pagina non trovata' },
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
})

const { user, checkSession, clearUser } = useAuth()

router.beforeEach(async (to) => {
  if (to.name === 'session-error') return true

  try {
    await checkSession()
  } catch {
    return { name: 'session-error', query: { next: to.fullPath } }
  }

  if (!user.value && to.matched.some((r) => r.meta.requiresAuth)) {
    return { name: 'login', query: { next: to.fullPath } }
  }
  // Logged in without a display name (new account, or an old one): ask for it once, then go on.
  // The login page is left alone: it forwards a logged-in user by itself and lands here.
  if (user.value && user.value.displayName === null && to.matched.some((r) => r.meta.requiresAuth) && to.name !== 'display-name') {
    return { name: 'display-name', query: { next: safeNext(to.fullPath) ?? undefined } }
  }
  // The name is already set: nothing to ask here.
  if (to.name === 'display-name' && user.value?.displayName) return destinationAfterLogin(to.query.next)
  // Already logged in on the login page: continue as if they had just logged in.
  if (to.name === 'login' && user.value) return destinationAfterLogin(to.query.next)
  return true
})

// Screen readers get no page load in a SPA: after each navigation focus moves to <main>.
router.afterEach(async (to, from) => {
  // A query change (history filters) keeps the page, so also its title.
  if (to.path !== from.path || from.matched.length === 0) document.title = to.meta.title ? `${to.meta.title} · Stampy` : 'Stampy'
  if (from.matched.length === 0 || to.path === from.path) return
  await nextTick()
  document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
})

// A 401 on any call mid-session means the session is gone. Without a user there is nothing
// to expire (e.g. the first session probe), so the guard handles that case.
setUnauthorizedHandler(() => {
  if (!user.value) return
  clearUser()
  const current = router.currentRoute.value
  if (current.name === 'login') return
  void router.replace({ name: 'login', query: { next: safeNext(current.fullPath) ?? undefined } })
})

export default router
