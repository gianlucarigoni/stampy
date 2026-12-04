import { computed, shallowRef } from 'vue'
import { getMyVenues, type MemberVenue } from '@/api/endpoints'
import { useAuth } from '@/composables/useAuth'

// The user's memberships (`GET /venues/mine`), shared by the header (AppLayout) and the staff history (C34): one request
// for both. The backend still checks the role on every request: this only decides which links and switches to show.
//
// When it is asked again:
// - the answer belongs to the account that asked: another account (logout → login, a 401, account deleted) never sees
//   it, `memberships` goes back to `null` and the next staff screen asks again; a late answer for the old account is
//   dropped;
// - a failed request is retried by the next caller (next staff screen, next history); meanwhile `memberships` is `[]`;
// - otherwise not again until the page is reloaded: not on a venue change (the list does not depend on the venue) nor
//   on going back to a page. A member added or removed meanwhile shows up after a reload.
type Loaded = { userId: string; venues: MemberVenue[]; failed: boolean }
const loaded = shallowRef<Loaded | null>(null)
let inFlight: { userId: string; promise: Promise<void> } | null = null

const { user } = useAuth()
const current = computed(() => (loaded.value && loaded.value.userId === user.value?.id ? loaded.value : null))

/** `null` until `/venues/mine` answers for the current account; `[]` also when it failed (no staff links). */
export const memberships = computed(() => current.value?.venues ?? null)
/** The last request for the current account failed: the list is unknown, not empty. */
export const membershipsFailed = computed(() => current.value?.failed ?? false)

export function loadMemberships(): Promise<void> {
  const userId = user.value?.id
  if (!userId || (current.value && !current.value.failed)) return Promise.resolve()
  if (inFlight?.userId === userId) return inFlight.promise
  const promise = getMyVenues()
    .then(
      ({ venues }) => ({ venues, failed: false }),
      () => ({ venues: [], failed: true }),
    )
    .then((result) => {
      if (inFlight?.promise === promise) inFlight = null
      if (user.value?.id === userId) loaded.value = { userId, ...result }
    })
  inFlight = { userId, promise }
  return promise
}
