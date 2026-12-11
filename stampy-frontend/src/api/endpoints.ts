// Typed backend calls. Contracts: `docs/CODEBASE.md` §3.
import { api } from './client'

export interface AuthUser {
  id: string
  email: string
  displayName: string | null
}

export type VisitResult =
  | { state: 'card_created'; saveUrl: string; publicCode: string; venueName?: string; rewardName?: string }
  | { state: 'card_not_added'; saveUrl: string; publicCode: string; venueName?: string; rewardName?: string }
  | {
      state: 'request_pending'
      requestId: string
      expiresAt: string
      promotionChanged: boolean
      venueName?: string
      rewardName?: string
    }

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'expired'

export interface StampRequest {
  status: RequestStatus
  publicCode: string // card code: the customer can read it out to staff
  expiresAt: string
  stampsCount: number
  stampsRequired: number
  venueName?: string // all statuses (B31); optional so a missing value hides the row
  rewardName?: string // reward of the shown promotion, all statuses (`reward` is only on approved)
  // The venue changed promotion: the card restarts from 0 on confirmation (count/required are already the new ones).
  promotionChanged: boolean
  // Only on `approved`: what that confirmation recorded (backend-computed, never inferred here).
  stampsAdded?: number
  rewardsRedeemed?: number
  reward?: string
}

export interface MemberVenue {
  venueId: string
  name: string
  slug: string
  role: 'owner' | 'staff'
  memberCount: number // B50: current members of the venue (owner and staff), never who they are
}

export interface QueueItem {
  requestId: string
  publicCode: string
  displayName: string | null // customer's name (B39); null for an anonymised or unnamed user
  stampsCount: number
  stampsRequired: number
  promotionChanged: boolean // card still on the old promotion: it restarts from 0 on confirmation
  createdAt: string
  expiresAt: string
}

export interface ConfirmResult {
  status: 'approved'
  stampsCount: number
  stampsRequired: number
  rewards: number // rewards consumed by this confirmation
  stampsAdded: number
  reward: string // name of the promotion's reward
}

export const requestCode = (email: string) =>
  api<{ challengeId: string }>('/auth/email/request', { method: 'POST', body: { email } })

export const verifyCode = (challengeId: string, code: string) =>
  api<{ user: AuthUser }>('/auth/email/verify', { method: 'POST', body: { challengeId, code } })

/** Login with Google: the ID token from Google Identity Services; the session cookie comes back as usual. */
export const googleLogin = (idToken: string) =>
  api<{ user: AuthUser }>('/auth/google', { method: 'POST', body: { idToken } })

/** Account deletion step 1: the code goes to the session user's own email (the body stays empty). */
export const requestAccountDeletion = () =>
  api<{ challengeId: string }>('/auth/account/delete/request', { method: 'POST' })

/** Account deletion step 2: 204 and the session cookie is gone. */
export const confirmAccountDeletion = (challengeId: string, code: string) =>
  api<void>('/auth/account/delete/confirm', { method: 'POST', body: { challengeId, code } })

export const getMe = () => api<{ user: AuthUser }>('/auth/me', { timeoutMs: 4000 })

/** Sets or changes the user's own display name (3-50 characters, rules in `utils/displayName.ts`). */
export const updateDisplayName = (displayName: string) =>
  api<{ user: AuthUser }>('/auth/me', { method: 'PATCH', body: { displayName } })

export const logout = () => api<void>('/auth/logout', { method: 'POST' })

/**
 * A plain tap on the tag. With `requestStamp` ("Richiedi il timbro") a stamp request is
 * opened even if the card was never added to Wallet.
 */
export const visitVenue = (venueId: string, requestStamp = false) =>
  api<VisitResult>(
    `/venues/${encodeURIComponent(venueId)}/visit${requestStamp ? '?requestStamp=1' : ''}`,
    { method: 'POST' },
  )

/** "Aggiungi a Google Wallet" was tapped: the card goes from not_added to active. */
export const markWalletAdded = (venueId: string) =>
  api<void>(`/venues/${encodeURIComponent(venueId)}/card/wallet-added`, { method: 'POST' })

export const getRequest = (requestId: string) =>
  api<StampRequest>(`/requests/${encodeURIComponent(requestId)}`)

/** One card per venue of the connected user (`GET /cards/mine`). `saveUrl` is null when the venue has no active promotion. */
export interface MyCard {
  venueId: string
  venueName: string
  branding: { logoUrl: string; backgroundColor: string; bannerUrl?: string }
  stampsCount: number
  stampsRequired: number
  rewardName: string | null
  walletStatus: 'not_added' | 'active'
  saveUrl: string | null
}

export const getMyCards = () => api<{ cards: MyCard[] }>('/cards/mine')

export const getMyVenues = () => api<{ venues: MemberVenue[] }>('/venues/mine')

export const getQueue = (venueId: string) =>
  api<{ requests: QueueItem[] }>(`/venues/${encodeURIComponent(venueId)}/requests`)

/** `products` = products consumed, reward included. The backend computes the stamps. */
export const confirmRequest = (venueId: string, requestId: string, products: number) =>
  api<ConfirmResult>(
    `/venues/${encodeURIComponent(venueId)}/requests/${encodeURIComponent(requestId)}/confirm`,
    { method: 'POST', body: { stamps: products } },
  )

export const rejectRequest = (venueId: string, requestId: string) =>
  api<{ status: 'rejected' }>(
    `/venues/${encodeURIComponent(venueId)}/requests/${encodeURIComponent(requestId)}/reject`,
    { method: 'POST' },
  )

export interface HistoryItem {
  requestId: string
  publicCode: string
  venueName?: string // only in the customer's history (several venues)
  displayName: string | null // staff history: the customer's name (B39); in the customer's own history it is their own name
  resolverDisplayName?: string | null // staff history only (B53): who approved or rejected; null also when they have no name
  status: RequestStatus
  createdAt: string
  resolvedAt: string | null
  stamps: number | null // confirmed quantity (reward included); only `approved`
  stampsAdded: number | null
  rewardsRedeemed: number | null
  reward: string | null // name of the reward redeemed (B33); null when none, and unless `approved`
}

/** One page of the history (B19): cursor pagination, `total` counts every row matching the filters. */
export interface HistoryPage {
  requests: HistoryItem[]
  total: number
  pageStart: number
  pageEnd: number
  prevCursor: string | null
  nextCursor: string | null
}

/** Every filter is optional; absent means "not filtered" (see `GET /venues/:venueId/requests/history`). */
export interface HistoryFilters {
  status?: RequestStatus
  reward?: true // B49: only requests with a reward (only `true` exists; with a status other than approved → 0 rows)
  handledByMe?: true // B50, staff route only: approved/rejected requests resolved by the logged-in user (only `true` exists)
  operatorId?: string // B51, owner only: requests handled by that user; never together with `handledByMe` (400)
  minStamps?: number
  maxStamps?: number
  from?: string // ISO instant or YYYY-MM-DD
  to?: string // ISO instant or YYYY-MM-DD, inclusive
  venueId?: string // customer history only (B34): the staff route answers 400
  limit?: number
  cursor?: string // `nextCursor` of the previous page, with the same filters
}

const queryString = (filters: HistoryFilters) => {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== '') qs.set(key, String(value))
  return qs.size > 0 ? `?${qs}` : ''
}

/** B51: who approved or rejected at least one request of the venue, former members included. */
export interface Operator {
  userId: string
  displayName: string | null
  email: string | null // both `null` for an anonymised user
  isMember: boolean
}

/** Owner only (staff get 403). */
export const getOperators = (venueId: string) =>
  api<{ operators: Operator[] }>(`/venues/${encodeURIComponent(venueId)}/operators`)

/** Staff: every request of the venue. */
export const getHistory = (venueId: string, filters: HistoryFilters) =>
  api<HistoryPage>(`/venues/${encodeURIComponent(venueId)}/requests/history${queryString(filters)}`)

/** Customer: the logged-in user's own requests, all venues (`GET /requests/mine`). */
export const getMyHistory = (filters: HistoryFilters) =>
  api<HistoryPage>(`/requests/mine${queryString(filters)}`)


/** Public (no session): the venue's name for the login page (B32). 404 for unknown or malformed ids. */
export const getPublicVenue = (venueId: string) =>
  api<{ name: string }>(`/public/venues/${encodeURIComponent(venueId)}`, { timeoutMs: 4000 })
