// How the request page (/r/:id) was entered, carried in the router's `state` (F23). The state belongs to that history
// entry: it survives a reload, a new tab or a typed URL has none. It is UI friction, not a security check: the tag can
// be copied and /v/:venueId opens from anywhere (CONTEXT §4.3, §5.6).
export type RequestOrigin = { from: 'visit'; venueId: string } | { from: 'history' } | null

export function requestOrigin(): RequestOrigin {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null) return null
  const { from, venueId } = state as { from?: unknown; venueId?: unknown }
  if (from === 'visit' && typeof venueId === 'string' && venueId !== '') return { from, venueId }
  if (from === 'history') return { from }
  return null
}
