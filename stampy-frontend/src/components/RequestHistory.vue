<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery, type RouteLocationRaw } from 'vue-router'
import { ApiError } from '@/api/client'
import type { HistoryFilters, HistoryItem, HistoryPage, RequestStatus } from '@/api/endpoints'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import AppField from '@/components/ui/AppField.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppStatusChip from '@/components/ui/AppStatusChip.vue'
import AppSwitch from '@/components/ui/AppSwitch.vue'
import { DESKTOP_UP, useMediaQuery } from '@/composables/useMediaQuery'
import type { OperatorFilter } from '@/utils/operators'

// One history screen for staff (a venue's requests) and customers (their own, all venues): the page that mounts it
// only says where the rows come from. A 403 is reported, not rendered here (F12, D21, D22, D39).
const props = defineProps<{
  audience: 'customer' | 'staff'
  title: string
  fetchHistory: (filters: HistoryFilters) => Promise<HistoryPage>
  /** Customer only: the venues the customer has a card in (B30), for the venue filter (D21). */
  fetchVenues?: () => Promise<{ venueId: string; venueName: string }[]>
  /** Where the "no requests yet" state leads. */
  homeTo: RouteLocationRaw
  homeLabel: string
  /**
   * Staff only (F25): whether the «Gestita da me» switch is offered — the user is `staff` (not owner) of a venue with more
   * than one member (B50 `memberCount`). `undefined` while not known yet: a `handledByMe` in the URL is kept meanwhile;
   * `false` drops it from the URL.
   */
  handledByMeAllowed?: boolean
  /** Staff only (F26): the owner's «Gestita da» filter. Never offered together with «Gestita da me». */
  operatorFilter?: OperatorFilter
}>()
const emit = defineEmits<{ forbidden: []; retryOperators: [] }>()
const route = useRoute()
const router = useRouter()
const ownRoute = route.name // the query string belongs to this route only

const DEBOUNCE_MS = 250
const STATUSES: RequestStatus[] = ['approved', 'rejected', 'expired', 'pending']
// "Premio" (F22) is an outcome of the menu, not a request status: in the URL and in the query it is
// `status=approved&reward=true` (B49), here it is the value 'reward' of the Esito field.
type Outcome = RequestStatus | 'reward'
const OUTCOMES: Outcome[] = ['approved', 'reward', 'rejected', 'expired', 'pending']
const STATUS_FILTER_TEXT: Record<Outcome, string> = {
  approved: 'Confermate',
  reward: 'Premio',
  rejected: 'Non confermate',
  expired: 'Scadute',
  pending: 'In attesa',
}

// `handledByMe` is '' or 'true' (B50 accepts only `true`), like the other fields a string so the form and URL stay uniform.
type Filters = { status: string; handledByMe: string; operatorId: string; venueId: string; minStamps: string; maxStamps: string; from: string; to: string }
const EMPTY: Filters = { status: '', handledByMe: '', operatorId: '', venueId: '', minStamps: '', maxStamps: '', from: '', to: '' }
const KEYS = Object.keys(EMPTY) as (keyof Filters)[]
// Only approved requests have stamps (the others sum to NULL: `minStamps` would match nothing). The Timbri filter exists
// only for these outcomes ("Premio" is a subset of the approved ones).
const statusHasStamps = (status: string) => status === 'approved' || status === 'reward'
/** Drops the Timbri filter when the outcome has no stamps: form, applied filters and the query never carry it then. */
function normalize(f: Filters): Filters {
  return statusHasStamps(f.status) ? f : { ...f, minStamps: '', maxStamps: '' }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The URL query string is the source of truth; the form mirrors it (and writes back, debounced).
const form = reactive<Filters>({ ...EMPTY })

const items = shallowRef<HistoryItem[]>([])
const total = ref(0)
const next = ref<string | null>(null)
const loaded = ref(false) // a first page is on screen
const loading = ref(false) // first page (initial or after a filter change)
const loadingMore = ref(false)
const error = ref(false)
const moreError = ref(false)
const open = ref(false)
// From 992 the filters are a bar that is always there (50 §4.4): no «Filtri» toggle.
const desktop = useMediaQuery(DESKTOP_UP)
const venues = ref<{ venueId: string; venueName: string }[]>([])
const listEl = ref<HTMLElement | null>(null)

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const today = dayKey(new Date())

/** Whole number in 1..50 or null (the backend validates again). */
function whole(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null
  const n = Number(raw)
  return n >= 1 && n <= 50 ? n : null
}

/** A real calendar day as YYYY-MM-DD, or false. */
function isDay(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d!))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d
}

/** Whether this `operatorId` can still filter: not once we know there is no such choice (F26). */
function operatorKept(id: string): boolean {
  const o = props.operatorFilter
  if (!o || !UUID.test(id) || o.status === 'none') return false
  return o.status !== 'ready' || o.options.some((x) => x.value === id)
}

/** Whitelist: unknown or malformed values are dropped silently, never a crash. */
function parseQuery(q: LocationQuery): Filters {
  const one = (k: string) => {
    const v = q[k]
    return typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : ''
  }
  const f: Filters = { ...EMPTY }
  if ((STATUSES as string[]).includes(one('status'))) f.status = one('status')
  // `reward=true` means "Premio" only together with status=approved (what the menu writes); with any other status the
  // menu could not show it, so it is dropped (B49 would answer 0 rows anyway).
  if (one('reward') === 'true' && f.status === 'approved') f.status = 'reward'
  if (props.fetchVenues && UUID.test(one('venueId'))) f.venueId = one('venueId') // the staff route has no venue filter
  if (props.audience === 'staff' && props.handledByMeAllowed !== false && one('handledByMe') === 'true') f.handledByMe = 'true'
  if (props.audience === 'staff' && operatorKept(one('operatorId'))) f.operatorId = one('operatorId')
  // The backend answers 400 to both: the owner's filter wins, unless the user is known to have the switch.
  if (f.operatorId && f.handledByMe) {
    if (props.handledByMeAllowed === true) f.operatorId = ''
    else f.handledByMe = ''
  }
  for (const k of ['minStamps', 'maxStamps'] as const) if (whole(one(k)) !== null) f[k] = String(whole(one(k)))
  for (const k of ['from', 'to'] as const) if (isDay(one(k))) f[k] = one(k)
  return normalize(f) // e.g. a reload of ?status=expired&minStamps=2: the stamps part is dropped before any request
}

const toQuery = (f: Filters) =>
  Object.fromEntries(
    KEYS.filter((k) => f[k] !== '').flatMap((k) =>
      k === 'status' && f.status === 'reward' ? [['status', 'approved'], ['reward', 'true']] : [[k, f[k]]],
    ),
  )
const sameQuery = (a: Filters, b: Filters) => KEYS.every((k) => a[k] === b[k])

// Errors are per group of fields (Timbri, Periodo): the message sits under the group, the culprit fields are marked.
type Errors = { stamps: string; period: string; minStamps: boolean; maxStamps: boolean; from: boolean; to: boolean }
const NO_ERRORS: Errors = { stamps: '', period: '', minStamps: false, maxStamps: false, from: false, to: false }
function validate(f: Filters): Errors {
  const e = { ...NO_ERRORS }
  for (const key of ['minStamps', 'maxStamps'] as const) {
    if (f[key] !== '' && whole(f[key]) === null) {
      e.stamps = 'I timbri devono essere un numero intero da 1 a 50.'
      e[key] = true
    }
  }
  if (!e.stamps && f.minStamps !== '' && f.maxStamps !== '' && whole(f.minStamps)! > whole(f.maxStamps)!) {
    e.stamps = 'Il minimo dei timbri supera il massimo.'
    e.minStamps = e.maxStamps = true
  }
  for (const key of ['from', 'to'] as const) {
    if (f[key] !== '' && (!isDay(f[key]) || f[key] > today)) {
      e.period = 'Le date nel futuro non sono ammesse.'
      e[key] = true
    }
  }
  if (!e.period && f.from !== '' && f.to !== '' && f.from > f.to) {
    e.period = 'La data "Al" è prima della data "Dal".'
    e.from = e.to = true
  }
  return e
}
const errors = ref<Errors>({ ...NO_ERRORS })
const hasErrors = computed(() => !!errors.value.stamps || !!errors.value.period)
watch(hasErrors, (on) => on && (open.value = true)) // the panel opens by itself on an error

// Time zone: the day the user picks, and the "Oggi / Ieri" grouping, are the DEVICE's local day. The filters go out
// as real instants (start of the "from" day, last millisecond of the "to" day, in local time), so the backend never
// reads them as UTC days and needs no change.
function dayStart(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y!, m! - 1, d!).toISOString()
}
function dayEnd(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y!, m! - 1, d! + 1, 0, 0, 0, -1).toISOString()
}
const toApi = (raw: Filters): HistoryFilters => {
  const f = normalize(raw)
  const reward = f.status === 'reward'
  return {
    status: reward ? 'approved' : ((f.status || undefined) as RequestStatus | undefined),
    reward: reward ? true : undefined,
    handledByMe: f.handledByMe === 'true' ? true : undefined,
    operatorId: f.operatorId || undefined,
    venueId: f.venueId || undefined,
    minStamps: f.minStamps === '' ? undefined : Number(f.minStamps),
    maxStamps: f.maxStamps === '' ? undefined : Number(f.maxStamps),
    from: f.from === '' ? undefined : dayStart(f.from),
    to: f.to === '' ? undefined : dayEnd(f.to),
  }
}

// Back from a request opened here (F23): vue-router keeps in this entry's state the path it went forward to. Opening a
// row also writes in this entry how many pages were on screen (F40): coming back, the same pages are loaded again, then
// the row gets the focus back (it may be past the first page).
const FORWARD_REQUEST = /^\/r\/([^/?#]+)/
const PAGES_KEY = 'stampyHistoryPages'
const MAX_RESTORED_PAGES = 10 // a bound on the requests a Back can cause
let returnTo: string | null =
  props.audience === 'customer' ? (FORWARD_REQUEST.exec(String(window.history.state?.forward ?? ''))?.[1] ?? null) : null
let restorePages = returnTo ? Math.min(Math.max(Math.trunc(Number(window.history.state?.[PAGES_KEY])) || 1, 1), MAX_RESTORED_PAGES) : 1
const pages = ref(0) // pages on screen (first + «Carica altre»)

// F50: staff rows that were approved or rejected open in place with who handled them and when. Several can stay open
// (closing one by itself would move the list under the finger); a new first page (filters, retry) closes them all.
const expanded = ref(new Set<string>())
const isExpandable = (i: HistoryItem) => props.audience === 'staff' && (i.status === 'approved' || i.status === 'rejected')
function toggleRow(id: string) {
  const ids = new Set(expanded.value)
  if (!ids.delete(id)) ids.add(id)
  expanded.value = ids
}
/** Called when a row is opened: vue-router merges `history.state` when it pushes, so the key stays in this entry. */
function rememberPages() {
  window.history.replaceState({ ...window.history.state, [PAGES_KEY]: pages.value }, '')
}
async function focusReturnedRow() {
  const id = returnTo
  returnTo = null
  if (!id) return
  await nextTick()
  listEl.value?.querySelector<HTMLElement>(`a[data-request="${CSS.escape(decodeURIComponent(id))}"]`)?.focus()
}

let appliedFilters: Filters = { ...EMPTY } // the filters of the rows on screen: "Carica altre" reuses them
const now = ref(new Date())

// Only the latest request may write its result (rapid changes, back/forward). A new first page cancels a pending one.
let latest = 0
async function load(f: Filters) {
  const mine = ++latest
  loading.value = true
  loadingMore.value = false
  error.value = false
  moreError.value = false
  try {
    const page = await props.fetchHistory(toApi(f))
    if (mine !== latest) return
    items.value = page.requests
    expanded.value = new Set()
    total.value = page.total
    next.value = page.nextCursor
    appliedFilters = f
    now.value = new Date()
    loaded.value = true
    pages.value = 1
    // Back from a row of a later page: load again the pages that were on screen, then give the row its focus back.
    const extra = restorePages - 1
    restorePages = 1
    if (extra > 0 && next.value) {
      loadingMore.value = true
      try {
        for (let n = 0; n < extra && next.value; n++) if (!(await fetchMore(mine))) return
      } catch {
        if (mine === latest) moreError.value = true
      } finally {
        if (mine === latest) loadingMore.value = false
      }
    }
    void focusReturnedRow()
  } catch (err) {
    if (mine !== latest) return
    if (err instanceof ApiError && (err.status === 403 || err.status === 404) && f.operatorId) {
      // F26: not an owner (403) or nobody of this venue (404): drop the filter, quietly. A real 403 comes back without it.
      void router.replace({ query: toQuery({ ...f, operatorId: '' }) })
    } else if (err instanceof ApiError && err.status === 403) {
      emit('forbidden')
    } else if (err instanceof ApiError && err.status === 404 && f.venueId) {
      // The venue of the filter is not one of the customer's any more: drop the filter, quietly.
      void router.replace({ query: toQuery({ ...f, venueId: '' }) })
    } else {
      error.value = true
      items.value = []
      total.value = 0
      next.value = null
      loaded.value = false
    }
  } finally {
    if (mine === latest) loading.value = false
  }
}

/** Appends the next page (same filters, dedup by id). False when a newer first page took over meanwhile. */
async function fetchMore(mine: number): Promise<boolean> {
  const page = await props.fetchHistory({ ...toApi(appliedFilters), cursor: next.value ?? undefined })
  if (mine !== latest) return false
  const seen = new Set(items.value.map((i) => i.requestId))
  items.value = [...items.value, ...page.requests.filter((i) => !seen.has(i.requestId))]
  total.value = page.total
  next.value = page.nextCursor
  pages.value++
  return true
}

async function loadMore() {
  if (loadingMore.value || loading.value || !next.value) return
  const mine = latest
  loadingMore.value = true
  moreError.value = false
  try {
    const firstNew = items.value.length
    if (!(await fetchMore(mine))) return
    // The button goes away on the last page: keep the keyboard user's place on the first new row.
    if (next.value === null && items.value.length > firstNew) {
      await nextTick()
      listEl.value?.querySelectorAll<HTMLElement>('li[data-row]')[firstNew]?.focus()
    }
  } catch {
    if (mine === latest) moreError.value = true
  } finally {
    if (mine === latest) loadingMore.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
const stopTimer = () => clearTimeout(timer)

// URL → form → fetch (deep links, reload, back/forward all come through here).
watch(
  () => route.query,
  (q) => {
    if (route.name !== ownRoute) return // leaving the page: its query is not ours
    stopTimer()
    const f = parseQuery(q)
    Object.assign(form, f)
    errors.value = validate(f)
    if (hasErrors.value) {
      latest++ // drop any in-flight response
      loading.value = false
      return
    }
    void load(f)
  },
  { immediate: true },
)

// form → URL, debounced. `push` so Back restores the previous filters; a burst of typing is one entry.
watch(
  form,
  () => {
    stopTimer()
    timer = setTimeout(() => {
      const f = { ...form }
      errors.value = validate(f)
      if (hasErrors.value) return // invalid: no push, no fetch
      if (!sameQuery(f, parseQuery(route.query))) void router.push({ query: toQuery(f) })
    }, DEBOUNCE_MS)
  },
  { deep: true },
)

// Leaving "Confermate": the Timbri fields go away, so do their values and their error (no message, the field is gone).
watch(
  () => form.status,
  (status) => {
    if (statusHasStamps(status)) return
    form.minStamps = ''
    form.maxStamps = ''
    errors.value = { ...errors.value, stamps: '', minStamps: false, maxStamps: false }
  },
)

// A filter that turns out not to be offered (switch: owner or single member, F25; «Gestita da»: not an owner, fewer than
// 2 people, unknown person, F26) must leave the URL, or it would filter invisibly. One replace for both: two would race.
watch(
  () => {
    const q = route.query
    const drop: string[] = []
    if (props.handledByMeAllowed === false && q.handledByMe !== undefined) drop.push('handledByMe')
    const o = props.operatorFilter?.status
    if ((o === 'none' || o === 'ready') && q.operatorId !== undefined && !operatorKept(String(q.operatorId))) drop.push('operatorId')
    return drop.join()
  },
  (drop) => {
    if (!drop || route.name !== ownRoute) return
    const keys = drop.split(',')
    void router.replace({ query: Object.fromEntries(Object.entries(route.query).filter(([k]) => !keys.includes(k))) })
  },
  { immediate: true },
)

onMounted(async () => {
  if (!props.fetchVenues) return
  try {
    venues.value = await props.fetchVenues()
  } catch {
    /* no venue filter: the rest of the history works */
  }
})
onBeforeUnmount(stopTimer)

function reset() {
  stopTimer()
  Object.assign(form, EMPTY)
  errors.value = { ...NO_ERRORS }
  if (Object.keys(route.query).length > 0) void router.push({ query: {} })
}

const operatorOptions = computed(() =>
  props.operatorFilter?.status === 'ready' ? [{ value: '', label: 'Tutti' }, ...props.operatorFilter.options] : [],
)
const operatorName = (id: string) => operatorOptions.value.find((o) => o.value === id)?.label ?? 'scelto'

// --- Active filters, shown as removable chips (what the applied query really filters by) -----------------------------
const applied = computed(() => parseQuery(route.query))
const dayText = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y!, m! - 1, d!).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: y === new Date().getFullYear() ? undefined : 'numeric' })
}
const chips = computed(() => {
  const a = applied.value
  const out: { id: string; label: string; clear: (keyof Filters)[]; prize?: boolean }[] = []
  if (a.status) out.push({ id: 'status', label: `Esito: ${STATUS_FILTER_TEXT[a.status as Outcome]}`, clear: ['status'], prize: a.status === 'reward' })
  if (a.handledByMe) out.push({ id: 'handledByMe', label: HANDLED_BY_ME_TEXT, clear: ['handledByMe'] })
  if (a.operatorId) {
    out.push({ id: 'operatorId', label: `Gestita da: ${operatorName(a.operatorId)}`, clear: ['operatorId'] })
  }
  if (a.venueId) {
    out.push({ id: 'venueId', label: `Locale: ${venues.value.find((v) => v.venueId === a.venueId)?.venueName ?? 'selezionato'}`, clear: ['venueId'] })
  }
  if (a.minStamps || a.maxStamps) {
    const label = a.minStamps && a.maxStamps ? `da ${a.minStamps} a ${a.maxStamps}` : a.minStamps ? `almeno ${a.minStamps}` : `al massimo ${a.maxStamps}`
    out.push({ id: 'stamps', label: `Timbri: ${label}`, clear: ['minStamps', 'maxStamps'] })
  }
  if (a.from) out.push({ id: 'from', label: `Dal ${dayText(a.from)}`, clear: ['from'] })
  if (a.to) out.push({ id: 'to', label: `Al ${dayText(a.to)}`, clear: ['to'] })
  return out
})
const formHasValues = computed(() => KEYS.some((k) => form[k] !== ''))

function removeChip(clear: (keyof Filters)[]) {
  stopTimer()
  const f = { ...applied.value }
  for (const k of clear) f[k] = ''
  Object.assign(f, normalize(f)) // removing the Esito chip drops Timbri from the URL too, not only from the request
  Object.assign(form, f)
  errors.value = validate(f)
  void router.push({ query: toQuery(f) })
}

// --- Rows grouped by (local) day --------------------------------------------------------------------------------------
const groups = computed(() => {
  const todayKey = dayKey(now.value)
  const y = new Date(now.value)
  y.setDate(y.getDate() - 1)
  const yesterdayKey = dayKey(y)
  const out: { key: string; label: string; rows: HistoryItem[] }[] = []
  for (const item of items.value) {
    const d = new Date(item.createdAt)
    const key = dayKey(d)
    let g = out[out.length - 1]
    if (!g || g.key !== key) {
      const label =
        key === todayKey
          ? 'Oggi'
          : key === yesterdayKey
            ? 'Ieri'
            : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: d.getFullYear() === now.value.getFullYear() ? undefined : 'numeric' })
      g = { key, label, rows: [] }
      out.push(g)
    }
    g.rows.push(item)
  }
  return out
})

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** The handling time; with the date when it is not the day of the request (just after midnight). */
function resolvedText(i: HistoryItem): string {
  if (!i.resolvedAt) return ''
  const day = dayKey(new Date(i.resolvedAt))
  return day === dayKey(new Date(i.createdAt)) ? timeOf(i.resolvedAt) : `${dayText(day)}, ${timeOf(i.resolvedAt)}`
}

const isPrize = (i: HistoryItem) => i.status === 'approved' && (i.rewardsRedeemed ?? 0) > 0

// Customer rows are links to /r/:id (F23); the link's name says the whole row, the visible parts are hidden from it.
const OUTCOME_TEXT: Record<RequestStatus, string> = {
  approved: 'Richiesta confermata',
  rejected: 'Richiesta non confermata',
  expired: 'Richiesta scaduta',
  pending: 'Richiesta in attesa',
}
function rowLabel(i: HistoryItem): string {
  // Same parts as the second line ("2 timbri" reads "+2 timbri", as on the request page), then venue and full date.
  const parts = [OUTCOME_TEXT[i.status], ...detail(i).map((p) => p.text.replace(/^(\d+ timbr[oi])$/, '+$1'))]
  if (i.venueName) parts.push(i.venueName)
  parts.push(fullDate(i.createdAt))
  return parts.join(', ')
}

/** The second line of a row: who (staff only), stamps added (the reward is not counted among them), the reward by name. */
function detail(i: HistoryItem): { text: string; prize?: boolean }[] {
  const parts: { text: string; prize?: boolean }[] = []
  if (props.audience === 'staff' && i.displayName) parts.push({ text: i.displayName })
  if (i.status === 'approved') {
    const added = i.stampsAdded ?? 0
    const rewards = i.rewardsRedeemed ?? 0
    if (added > 0) parts.push({ text: `${added} ${added === 1 ? 'timbro' : 'timbri'}` })
    if (rewards > 0) {
      const what = rewards === 1 ? 'Premio riscattato' : `${rewards} premi riscattati`
      parts.push({ text: i.reward ? `${what}: ${i.reward}` : what, prize: true })
    }
    if (added === 0 && rewards === 0) parts.push({ text: 'Nessun timbro' })
  } else if (i.status !== 'pending') {
    parts.push({ text: 'Nessun timbro' })
  }
  return parts
}

// Esito menu: "Tutti" + every outcome ("Premio" right after "Confermate": one choice, so they are alternatives).
const statusOptions = computed(() => [{ value: '', label: 'Tutti' }, ...OUTCOMES.map((s) => ({ value: s, label: STATUS_FILTER_TEXT[s] }))])
const venueOptions = computed(() => [{ value: '', label: 'Tutti i locali' }, ...venues.value.map((v) => ({ value: v.venueId, label: v.venueName }))])

// Period presets fill Dal / Al with the DEVICE's local days (same as the date fields). A preset is "on" while the two
// fields hold exactly its range, so editing a date by hand switches it off. Tapping the one that is on clears the period.
const dayBefore = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return dayKey(d)
}
const presets = computed(() => {
  const list = [
    { id: 'today', label: 'Oggi', from: today, to: today },
    { id: 'week', label: 'Ultimi 7 giorni', from: dayBefore(6), to: today },
    { id: 'month', label: 'Questo mese', from: `${today.slice(0, 8)}01`, to: today },
  ]
  return list.map((p) => ({ ...p, active: form.from === p.from && form.to === p.to }))
})
function applyPreset(p: { from: string; to: string; active: boolean }) {
  form.from = p.active ? '' : p.from
  form.to = p.active ? '' : p.to
}

const HANDLED_BY_ME_TEXT = 'Gestita da me' // text to be confirmed (F25)
// The switch writes the string field of the form ('true' / ''), so URL, chips and "Azzera" treat it like any other filter.
const handledByMe = computed({
  get: () => form.handledByMe === 'true',
  set: (on: boolean) => (form.handledByMe = on ? 'true' : ''),
})
const showHandledByMe = computed(() => props.audience === 'staff' && props.handledByMeAllowed === true)

const emptyFilteredText = computed(() =>
  applied.value.handledByMe
    ? 'Nessuna richiesta gestita da te con questi filtri.'
    : applied.value.status === 'reward'
      ? 'Nessuna richiesta con premio per questi filtri.'
      : 'Prova a cambiare o togliere qualche filtro.',
)

const countText = computed(() => (total.value === 1 ? '1 richiesta' : `${total.value} richieste`))
const showVenueFilter = computed(() => props.audience === 'customer' && venues.value.length > 1)
</script>

<template>
  <h1 class="h2 mb-3">{{ title }}</h1>

  <div class="hist-bar-row">
    <AppButton
      v-if="!desktop"
      variant="secondary"
      class="hist-toggle"
      :block="false"
      :icon="open ? 'caret-up' : 'caret-down'"
      aria-controls="h-panel"
      :aria-expanded="open"
      @click="open = !open"
    >
      Filtri{{ chips.length > 0 ? ` · ${chips.length}` : '' }}
    </AppButton>
    <AppButton v-if="formHasValues" variant="link" :block="false" @click="reset">Azzera</AppButton>
    <p class="hist-count" role="status">{{ loaded && total > 0 && !hasErrors ? countText : '' }}</p>
  </div>

  <!-- The active filters: above the panel (phone, tablet), under the always-visible bar from 992 (50 §4.4). -->
  <ul v-if="chips.length > 0 && !desktop" class="hist-chips" aria-label="Filtri attivi">
    <li v-for="c in chips" :key="c.id" class="hist-chip" :class="{ 'is-prize': c.prize }">
      <AppIcon v-if="c.prize" name="gift-fill" :size="18" class="hist-chip-icon" />
      <span class="hist-chip-text">{{ c.label }}</span>
      <button type="button" class="hist-chip-x" :aria-label="`Rimuovi filtro: ${c.label}`" @click="removeChip(c.clear)">
        <AppIcon name="x" :size="18" />
      </button>
    </li>
  </ul>

  <!-- Phone and tablet: a panel behind «Filtri»; from 992 a bar that is always there. From 768 two rows whose fields
       share the whole width, whatever is there: Esito and Locale / «Gestita da me», then Timbri and Periodo. -->
  <form v-show="open || desktop" id="h-panel" class="card card-body hist-panel" aria-label="Filtri" novalidate @submit.prevent>
    <div class="hist-frow">
      <AppSelect v-model="form.status" id="h-status" class="hist-f-status" label="Esito" :options="statusOptions" />
      <AppSelect v-if="showVenueFilter" v-model="form.venueId" id="h-venue" class="hist-f-side" label="Locale" :options="venueOptions" />
      <AppSwitch v-if="showHandledByMe" v-model="handledByMe" id="h-mine" class="hist-f-side" :label="HANDLED_BY_ME_TEXT" />
      <!-- F26, owner only. Nothing in the DOM with fewer than 2 people: Esito takes the whole row. -->
      <AppSelect v-if="operatorFilter?.status === 'ready'" v-model="form.operatorId" id="h-operator" class="hist-f-operator" label="Gestita da" :options="operatorOptions" />
      <div v-else-if="operatorFilter?.status === 'loading'" class="hist-f-operator" aria-busy="true">
        <span class="form-label">Gestita da</span>
        <p class="hist-operator-loading" role="status">Caricamento…</p>
      </div>
      <div v-else-if="operatorFilter?.status === 'error'" class="hist-f-operator">
        <span class="form-label">Gestita da</span>
        <div class="hist-operator-error">
          <span role="alert">Elenco non disponibile.</span>
          <AppButton variant="link" :block="false" :busy="operatorFilter.retrying" busy-label="Riprovo…" @click="emit('retryOperators')">Riprova</AppButton>
        </div>
      </div>
    </div>
    <div class="hist-frow">
      <fieldset v-if="statusHasStamps(form.status)" class="hist-f-stamps">
        <legend class="form-label">Timbri</legend>
        <div class="hist-pair">
          <AppField v-model="form.minStamps" id="h-min" label="Min" aria-label="Timbri, minimo" inline no-reserve type="text" inputmode="numeric" autocomplete="off" :invalid="errors.minStamps" :aria-describedby="errors.stamps ? 'h-stamps-msg' : undefined" />
          <AppField v-model="form.maxStamps" id="h-max" label="Max" aria-label="Timbri, massimo" inline no-reserve type="text" inputmode="numeric" autocomplete="off" :invalid="errors.maxStamps" :aria-describedby="errors.stamps ? 'h-stamps-msg' : undefined" />
        </div>
        <div v-if="errors.stamps" id="h-stamps-msg" class="app-field-msg is-error">
          <AppIcon name="warning-circle-fill" :size="18" />
          <span role="alert">{{ errors.stamps }}</span>
        </div>
      </fieldset>
      <fieldset class="hist-f-period">
        <legend class="form-label">Periodo</legend>
        <div class="hist-pair">
          <AppDatePicker v-model="form.from" id="h-from" label="Dal" group="Periodo" :max="form.to || today" :invalid="errors.from" :describedby="errors.period ? 'h-period-msg' : undefined" />
          <AppDatePicker v-model="form.to" id="h-to" label="Al" group="Periodo" :min="form.from || undefined" :max="today" :invalid="errors.to" :describedby="errors.period ? 'h-period-msg' : undefined" />
        </div>
        <div v-if="errors.period" id="h-period-msg" class="app-field-msg is-error">
          <AppIcon name="warning-circle-fill" :size="18" />
          <span role="alert">{{ errors.period }}</span>
        </div>
        <!-- Shortcuts for the two dates, not a filter of their own: text links, the matching one is bold with a check. -->
        <div class="hist-presets" role="group" aria-label="Scorciatoie per il periodo">
          <AppButton
            v-for="p in presets"
            :key="p.id"
            variant="link"
            class="hist-preset"
            :block="false"
            :icon="p.active ? 'check' : undefined"
            :aria-pressed="p.active"
            @click="applyPreset(p)"
          >
            {{ p.label }}
          </AppButton>
        </div>
      </fieldset>
    </div>
  </form>
  <ul v-if="chips.length > 0 && desktop" class="hist-chips" aria-label="Filtri attivi">
    <li v-for="c in chips" :key="c.id" class="hist-chip" :class="{ 'is-prize': c.prize }">
      <AppIcon v-if="c.prize" name="gift-fill" :size="18" class="hist-chip-icon" />
      <span class="hist-chip-text">{{ c.label }}</span>
      <button type="button" class="hist-chip-x" :aria-label="`Rimuovi filtro: ${c.label}`" @click="removeChip(c.clear)">
        <AppIcon name="x" :size="18" />
      </button>
    </li>
  </ul>

  <section class="hist-body" aria-label="Richieste">
    <!-- Invalid filters: the list would not match them, so it is not shown (ST-10). -->
    <AppEmptyState v-if="hasErrors" icon="funnel" title="Correggi i filtri" :heading-level="2">
      Finché i filtri non sono validi non mostriamo l'elenco.
    </AppEmptyState>

    <div v-else-if="error" class="hist-error">
      <AppAlert type="error" title="Non siamo riusciti a caricare le richieste">Controlla la connessione e riprova.</AppAlert>
      <AppButton icon="arrow-clockwise" :busy="loading" busy-label="Riprovo…" @click="load(parseQuery(route.query))">Riprova</AppButton>
    </div>

    <div v-else-if="!loaded" class="card hist-list hist-skeleton" aria-busy="true">
      <span class="visually-hidden" role="status">Caricamento…</span>
      <div v-for="n in 5" :key="n" class="hist-row" aria-hidden="true">
        <span class="app-skeleton-line hist-sk-time" />
        <span class="hist-main">
          <span class="app-skeleton-line hist-sk-name" />
          <span class="app-skeleton-line hist-sk-detail" />
        </span>
        <span class="app-skeleton-line hist-sk-chip" />
      </div>
    </div>

    <template v-else-if="items.length === 0">
      <AppEmptyState v-if="chips.length > 0" icon="funnel" title="Nessun risultato" :heading-level="2">
        {{ emptyFilteredText }}
        <template #actions><AppButton variant="secondary" @click="reset">Azzera filtri</AppButton></template>
      </AppEmptyState>
      <AppEmptyState v-else icon="clock-counter-clockwise" :title="audience === 'customer' ? 'Non hai ancora richieste' : 'Nessuna richiesta'" :heading-level="2">
        {{ audience === 'customer' ? 'Quando richiedi un timbro, la richiesta comparirà qui.' : 'Le richieste di timbro del locale compariranno qui.' }}
        <template #actions><AppButton :to="homeTo">{{ homeLabel }}</AppButton></template>
      </AppEmptyState>
    </template>

    <div v-else ref="listEl" class="hist-groups" :aria-busy="loading ? 'true' : undefined">
      <div v-if="loading" class="hist-progress" aria-hidden="true" />
      <section v-for="g in groups" :key="g.key" class="hist-day">
        <h2 class="hist-day-title">{{ g.label }}</h2>
        <ul class="card hist-list">
          <li v-for="item in g.rows" :key="item.requestId" data-row tabindex="-1" class="hist-row" :class="{ 'is-prize': isPrize(item), 'is-staff': audience === 'staff' }">
            <time class="hist-time" :datetime="item.createdAt" :title="fullDate(item.createdAt)">{{ timeOf(item.createdAt) }}</time>
            <div class="hist-main">
              <!-- Stretched link: the whole row is the tap area (≥ 56 px tall), the ring is drawn around the row. -->
              <RouterLink
                v-if="audience === 'customer'"
                class="hist-name hist-link"
                :to="{ name: 'request', params: { requestId: item.requestId }, state: { from: 'history' } }"
                :data-request="item.requestId"
                :aria-label="rowLabel(item)"
                @click="rememberPages"
              >{{ item.venueName }}</RouterLink>
              <!-- F50: same stretched area as the customer link; the details below are above it, so they stay selectable. -->
              <button
                v-else-if="isExpandable(item)"
                type="button"
                class="hist-code hist-expand"
                :aria-expanded="expanded.has(item.requestId)"
                :aria-controls="`h-row-${item.requestId}`"
                :aria-label="`${item.publicCode}, ${rowLabel(item)}`"
                @click="toggleRow(item.requestId)"
              >{{ item.publicCode }}</button>
              <span v-else class="hist-code">{{ item.publicCode }}</span>
              <span class="hist-detail">
                <template v-for="(p, i) in detail(item)" :key="i">
                  <template v-if="i > 0"> · </template>
                  <b v-if="p.prize" class="hist-prize-text">{{ p.text }}</b>
                  <template v-else>{{ p.text }}</template>
                </template>
              </span>
            </div>
            <AppStatusChip :status="isPrize(item) ? 'prize' : item.status" />
            <!-- F40 (2): customer rows open the request, at every width (on a phone there is no hover to tell). -->
            <AppIcon v-if="audience === 'customer'" name="caret-right" :size="20" class="hist-chevron" />
            <AppIcon v-else-if="isExpandable(item)" :name="expanded.has(item.requestId) ? 'caret-up' : 'caret-down'" :size="20" class="hist-chevron" />
            <!-- Rows that do not open keep the column, so the chips stay aligned. -->
            <span v-else class="hist-chevron-space" aria-hidden="true" />
            <dl v-if="isExpandable(item)" v-show="expanded.has(item.requestId)" :id="`h-row-${item.requestId}`" class="hist-extra">
              <div>
                <dt>Richiesta</dt>
                <dd><time :datetime="item.createdAt">{{ timeOf(item.createdAt) }}</time></dd>
              </div>
              <div>
                <dt>Gestita da</dt>
                <dd>{{ item.resolverDisplayName ?? 'Nome non indicato' }}<template v-if="item.resolvedAt">, <time :datetime="item.resolvedAt">{{ resolvedText(item) }}</time></template></dd>
              </div>
            </dl>
          </li>
        </ul>
      </section>

      <div class="hist-more">
        <AppAlert v-if="moreError" type="error">Non siamo riusciti a caricare altre richieste. Controlla la connessione e riprova.</AppAlert>
        <AppButton v-if="next" variant="secondary" :busy="loadingMore" busy-label="Carico…" @click="loadMore">Carica altre</AppButton>
        <p v-if="total > items.length || next" class="hist-shown" role="status">Mostrate {{ items.length }} di {{ total }}</p>
      </div>
    </div>
  </section>
</template>
