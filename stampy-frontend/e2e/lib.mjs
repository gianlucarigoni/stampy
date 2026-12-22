// Shared helpers for the browser tests: throwaway fixtures (users `*@test.it`, one venue with
// a 5-stamp promotion) created straight in the dev DB, a headless browser, ✔/✘ checks.
// Needs `npm run dev` (backend + frontend) and the `stampy-db` container. DEV DATABASE ONLY.
import { execSync } from 'node:child_process'
import crypto from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

export const APP = process.env.E2E_APP_URL ?? 'http://localhost:5173'

// The one folder every script writes screenshots to: E2E_SHOTS if set, otherwise `e2e/shots/` next to this file
// (ignored by git in stampy-frontend/.gitignore, whatever the current directory). Never a tracked folder.
export function shotsDir() {
  const dir = process.env.E2E_SHOTS || fileURLToPath(new URL('./shots/', import.meta.url))
  mkdirSync(dir, { recursive: true })
  return dir
}

// The DB comes from the worktree's own `.env` (DATABASE_URL), the same one the API under test uses:
// fixtures and API must share one DB. `E2E_DB` overrides it. No silent default to `stampy_dev`.
function dbName() {
  if (process.env.E2E_DB) return process.env.E2E_DB
  try {
    const env = readFileSync(new URL('../../stampy-backend/.env', import.meta.url), 'utf8')
    const m = env.match(/^DATABASE_URL=.*\/([A-Za-z0-9_]+)(?:\?.*)?$/m)
    if (m) return m[1]
  } catch {
    /* handled below */
  }
  throw new Error('E2E database unknown: set E2E_DB or run from a worktree with DATABASE_URL in its .env')
}
const DB = dbName()
if (DB === 'stampy_dev' && process.env.E2E_ALLOW_MAIN_DB !== '1') {
  throw new Error('Refusing to write fixtures into the main DB stampy_dev (E2E_ALLOW_MAIN_DB=1 to allow)')
}
// Used when the DB has no venue with branding yet (fresh worktree). Same shape as `brandingSchema`.
const DEFAULT_BRANDING = JSON.stringify({ v: 1, logoUrl: 'https://placehold.co/512x512.png', backgroundColor: '#AA0000' })
const RUN = Date.now().toString(36)

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run with NODE_ENV=production')

export const psql = (sql) =>
  execSync(`docker exec -i stampy-db psql -U stampy -d ${DB} -At -v ON_ERROR_STOP=1`, { input: sql })
    .toString()
    .trim()
    .split('\n')[0]

const ids = { users: [], venues: [] }

export function newUser(tag) {
  const id = psql(`INSERT INTO users (email, display_name) VALUES ('e2e-${RUN}-${tag}@test.it','E2E') RETURNING id`)
  ids.users.push(id)
  const token = crypto.randomBytes(32).toString('base64url')
  const hash = crypto.createHash('sha256').update(token).digest('hex')
  psql(`INSERT INTO sessions (user_id, token_hash, auth_provider, expires_at, last_seen_at, user_agent)
        VALUES ('${id}','${hash}','email', now() + interval '1 day', now(), 'e2e')`)
  return { id, token }
}

/** One venue (threshold 5, reward "Caffè E2E"), one staff member, `customers` customers. */
export function createFixtures(customers = 1) {
  const branding = psql(`SELECT branding FROM venues WHERE branding <> '{}'::jsonb LIMIT 1`) || DEFAULT_BRANDING
  const venueId = psql(
    `INSERT INTO venues (name, slug, branding) VALUES ('E2E ${RUN}','e2e-${RUN}','${branding}'::jsonb) RETURNING id`,
  )
  ids.venues.push(venueId)
  psql(`INSERT INTO promotions (venue_id, type, name, config, starts_at)
        VALUES ('${venueId}','stamps','E2E','{"v":1,"stampsRequired":5,"reward":"Caffè E2E"}', now() - interval '1 day')`)
  const staff = newUser('staff')
  psql(`INSERT INTO venue_members (user_id, venue_id, role) VALUES ('${staff.id}','${venueId}','staff')`)
  return { venueId, staff, customers: Array.from({ length: customers }, (_, i) => newUser(`c${i}`)) }
}

/** A second venue (own 5-stamp promotion with reward "Caffè E2E"), cleaned up with the rest. */
export function createVenue(name) {
  const branding = psql(`SELECT branding FROM venues WHERE branding <> '{}'::jsonb LIMIT 1`) || DEFAULT_BRANDING
  const venueId = psql(
    `INSERT INTO venues (name, slug, branding) VALUES ('${name} ${RUN}','e2e-${RUN}-${ids.venues.length}','${branding}'::jsonb) RETURNING id`,
  )
  ids.venues.push(venueId)
  psql(`INSERT INTO promotions (venue_id, type, name, config, starts_at)
        VALUES ('${venueId}','stamps','E2E','{"v":1,"stampsRequired":5,"reward":"Caffè E2E"}', now() - interval '1 day')`)
  return venueId
}

/**
 * Writes finished requests straight into the DB (the API only makes them one at a time, "now").
 * rows: `{ ago: "3 days 2 hours", status, added?, reward? }`; `reward` adds a `redeem` event (the venue's reward name).
 */
export function seedRequests(venueId, customer, operator, rows) {
  const code = 'E2E' + crypto.randomBytes(4).toString('hex').toUpperCase()
  const sql = [
    `INSERT INTO cards (user_id, venue_id, promotion_id, public_code, wallet_provider, wallet_object_id)
     SELECT '${customer.id}','${venueId}', p.id, '${code}', 'google', 'e2e-obj-${crypto.randomBytes(6).toString('hex')}'
     FROM promotions p WHERE p.venue_id='${venueId}' ON CONFLICT (user_id, venue_id) DO NOTHING;`,
  ]
  for (const r of rows) {
    const id = crypto.randomUUID()
    const resolved = r.status === 'pending' ? 'NULL' : `now() - interval '${r.ago}' + interval '1 minute'`
    const exp = `now() - interval '${r.ago}' + interval '5 minutes'`
    const card = `(SELECT id FROM cards WHERE user_id='${customer.id}' AND venue_id='${venueId}')`
    sql.push(`INSERT INTO stamp_requests (id, card_id, venue_id, status, created_at, expires_at, resolved_at, resolved_by)
      VALUES ('${id}', ${card}, '${venueId}', '${r.status}', now() - interval '${r.ago}', ${exp}, ${resolved}, ${r.status === 'pending' ? 'NULL' : `'${operator.id}'`});`)
    const ev = (type, qty) =>
      sql.push(`INSERT INTO stamp_events (card_id, venue_id, promotion_id, operator_id, request_id, type, quantity, idempotency_key, created_at)
        SELECT ${card}, '${venueId}', p.id, '${operator.id}', '${id}', '${type}', ${qty}, 'e2e-${crypto.randomUUID()}', now() - interval '${r.ago}' + interval '1 minute'
        FROM promotions p WHERE p.venue_id='${venueId}';`)
    if (r.status === 'approved') {
      if ((r.added ?? 0) > 0) ev('stamp', r.added)
      if (r.reward) ev('redeem', 1)
    }
  }
  psql(sql.join('\n'))
}

export function cleanup() {
  if (ids.users.length === 0 && ids.venues.length === 0) return
  const u = ids.users.map((i) => `'${i}'`).join(',') || "'00000000-0000-0000-0000-000000000000'" // no users: keep the IN list valid
  const v = ids.venues.map((i) => `'${i}'`).join(',') || "'00000000-0000-0000-0000-000000000000'" // no venues: keep the IN list valid
  const cards = `SELECT id FROM cards WHERE user_id IN (${u})`
  psql(`DELETE FROM stamp_events WHERE card_id IN (${cards});
        DELETE FROM stamp_requests WHERE card_id IN (${cards});
        DELETE FROM cards WHERE user_id IN (${u});
        DELETE FROM venue_members WHERE user_id IN (${u});
        DELETE FROM sessions WHERE user_id IN (${u});
        DELETE FROM auth_events WHERE user_id IN (${u});
        DELETE FROM users WHERE id IN (${u});
        DELETE FROM promotions WHERE venue_id IN (${v});
        DELETE FROM venues WHERE id IN (${v});`)
}

/** DB reads, to compare what the UI shows with what was really recorded. */
export const cardCount = (userId, venueId) =>
  Number(psql(`SELECT stamps_count FROM cards WHERE user_id='${userId}' AND venue_id='${venueId}'`))
export const eventsOf = (requestId) =>
  psql(`SELECT coalesce(string_agg(type || ':' || quantity, ',' ORDER BY created_at, idempotency_key), '')
        FROM stamp_events WHERE request_id='${requestId}'`)

const call = (path, token) =>
  fetch(APP + '/api' + path, { method: 'POST', headers: { Cookie: `sid=${token}` } }).then((r) => r.json())

/** Opens a pending stamp request for the customer (first tap creates the card). */
export async function openRequest(venueId, customer) {
  await call(`/venues/${venueId}/visit`, customer.token)
  const r = await call(`/venues/${venueId}/visit?requestStamp=1`, customer.token)
  if (!r.requestId) throw new Error('No request created: ' + JSON.stringify(r).slice(0, 120))
  return r.requestId
}

/** Puts the customer's card at `count` stamps by confirming through the API as `staff`. */
export async function setCard(venueId, staff, customer, count) {
  const requestId = await openRequest(venueId, customer)
  await fetch(`${APP}/api/venues/${venueId}/requests/${requestId}/confirm`, {
    method: 'POST',
    headers: { Cookie: `sid=${staff.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ stamps: count }),
  })
}

export async function openBrowser() {
  const executablePath = process.env.E2E_CHROMIUM // optional: a cached Chromium when `playwright install` was not run
  return chromium.launch(executablePath ? { executablePath } : {})
}

export async function pageFor(browser, token, viewport = { width: 390, height: 800 }) {
  const ctx = await browser.newContext({ viewport })
  await ctx.addCookies([{ name: 'sid', value: token, url: APP }])
  return ctx.newPage()
}

let ok = 0
let ko = 0
export function check(name, pass, detail = '') {
  pass ? ok++ : ko++
  console.log(`  ${pass ? '✔' : '✘'} ${name}${pass ? '' : `  (${detail})`}`)
}
export const section = (name) => console.log(`\n${name}`)

// An exception must never end a script green (C30). `finish()` exits only after the current turn, so an exception still
// rising through the script's `finally`, or thrown anywhere without a catch, reaches the handler below and counts as a ✘.
// A script that only set `process.exitCode` in its catch also ends red.
let finished = false
function report() {
  if (process.exitCode && ko === 0) check('script ran without exceptions', false, `process.exitCode = ${process.exitCode}, error above`)
  console.log(`\nTOTAL: ✔ ${ok}  ✘ ${ko}`)
  process.exit(ko === 0 ? 0 : 1)
}
process.on('uncaughtException', (e) => {
  check('script ran without exceptions', false, e instanceof Error ? e.message.split('\n')[0] : String(e))
  console.error(e)
  if (!finished) {
    try {
      cleanup()
    } catch (err) {
      console.error('cleanup failed:', err.message)
    }
  }
  report()
})

export async function finish(browser) {
  await browser?.close()
  try {
    cleanup()
  } catch (e) {
    console.error('cleanup failed:', e.message)
  }
  finished = true
  setTimeout(report, 0)
}

/**
 * F29: closed card = small amber alert, and the card staff is looking at does not move when cards above it change.
 * Own venue and staff member (so the other sections keep their venue counts), 5 pending cards (the 5th, oldest, only
 * keeps enough page below the screen so the browser never has to clamp the scroll). Newest on top: #1 #2 #3 #4 #5.
 * The 3rd is scrolled to the middle of the screen; then:
 *   #1 and #2 handled by a colleague, #1 closed, a new request on top → the 3rd's top does not move (±1 px);
 *   a tap held on #4's Conferma while the list changes still lands on #4;
 *   the 3rd itself expires → it turns into the alert in place (same top), the cards below go up.
 * From 768 px (F13-2, D35 A) the same story on the list + detail: 12 requests (rows are short, the page must scroll),
 * the 5th ROW (rows are short: the page must be scrolled for it to sit in the middle) is selected and watched; the sticky detail never moves; the held tap is on Conferma in the DETAIL of #4
 * (selected first); when the selected request expires its row turns into the alert in place and the detail shows it;
 * after its «Chiudi» nothing is selected (F39-3). `touch`: emulated touch screen (`pointer: coarse`, 1180, D40).
 */
let anchorRuns = 0
export async function queueAnchorScenario(browser, { width, height = 760, scheme = 'light', touch = false, label = `${width}/${scheme}${touch ? '/touch' : ''}` }) {
  const tag = `anchor${++anchorRuns}`
  const wide = width >= 768
  const venueId = createVenue('E2E anchor')
  const staff = newUser(`${tag}-staff`)
  psql(`INSERT INTO venue_members (user_id, venue_id, role) VALUES ('${staff.id}','${venueId}','staff')`)
  const api = (path, method = 'GET', body) =>
    fetch(`${APP}/api${path}`, { method, headers: { Cookie: `sid=${staff.token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const queue = async () => (await (await api(`/venues/${venueId}/requests`)).json()).requests
  const ids = []
  for (let i = 0; i < (wide ? 12 : 5); i++) ids.unshift(await openRequest(venueId, newUser(`${tag}-${i}`))) // newest first
  const codes = Object.fromEntries((await queue()).map((q) => [q.requestId, q.publicCode]))

  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, hasTouch: touch })
  await ctx.addCookies([{ name: 'sid', value: staff.token, url: APP }])
  const p = await ctx.newPage()
  await p.goto(`${APP}/staff/${venueId}`)
  const card = (id) => p.locator(`#card-${id}`) // phone: the card; wide: the detail (only the selected one is visible)
  const item = (id) => p.locator(wide ? `#row-${id}` : `#card-${id}`) // what the list shows for a request
  for (const id of ids) await item(id).waitFor({ state: 'attached' })
  if (touch) check(`${label}: pointer is coarse`, await p.evaluate(() => matchMedia('(pointer: coarse)').matches))
  const top = async (id) => (await item(id).boundingBox()).y
  const detailTop = async () => (await p.locator('#queue-detail').boundingBox()).y
  const toMiddle = (id) => item(id).evaluate((el) => { const r = el.getBoundingClientRect(); window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight / 2, behavior: 'instant' }) }) // the app scrolls smoothly by default
  const still = (before, after, what) => check(`${label}: ${what}: the watched ${wide ? 'row' : 'card'} does not move (${before.toFixed(1)} → ${after.toFixed(1)})`, Math.abs(after - before) <= 1)
  const selectedRow = async () => (await p.locator('.queue-row-btn[aria-current="true"]').count()) === 0 ? null : p.locator('.queue-row-btn[aria-current="true"]').evaluate((b) => b.closest('li').id.slice(4))
  const watched = ids[wide ? 4 : 2]
  await p.waitForTimeout(450) // > the 300 ms tap guard
  let detailY = 0
  if (wide) {
    check(`${label}: F39-2: at the opening the first of the list is selected`, (await selectedRow()) === ids[0], String(await selectedRow()))
    check(`${label}: the detail shows the selected request`, (await card(ids[0]).isVisible()) && (await p.locator('#queue-detail .queue-card:visible').count()) === 1)
    await toMiddle(watched)
    await item(watched).locator('button').click()
    check(`${label}: tapping a row selects it (aria-current) and the detail follows`, (await selectedRow()) === watched && (await card(watched).isVisible()))
    detailY = await detailTop()
  }
  // The 3rd card in the middle of the screen.
  await toMiddle(watched)
  await p.waitForTimeout(450)
  if (wide) detailY = await detailTop()
  if (wide) {
    // The bar stops under the 64 px header, the detail under the bar; the focus scroll padding counts both (WCAG 2.4.11).
    const geo = await p.evaluate(() => {
      const bar = document.querySelector('.queue-bar').getBoundingClientRect()
      return { scrollY, barTop: bar.top, barBottom: bar.bottom, detail: document.querySelector('#queue-detail').getBoundingClientRect().top, pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) }
    })
    check(`${label}: page scrolled, the bar is sticky under the header (top ${geo.barTop.toFixed(1)})`, geo.scrollY > 0 && Math.abs(geo.barTop - 64) <= 1)
    check(`${label}: the detail is sticky under the bar (${geo.detail.toFixed(1)} ≥ ${geo.barBottom.toFixed(1)})`, geo.detail >= geo.barBottom - 0.5 && geo.detail - geo.barBottom <= 16)
    check(`${label}: scroll-padding-top = header + bar + 16 (${geo.pad.toFixed(1)})`, Math.abs(geo.pad - (geo.barBottom + 16)) <= 1)
  }
  const detailStill = async (what) => { if (wide) { const y2 = await detailTop(); check(`${label}: ${what}: the detail does not move (${detailY.toFixed(1)} → ${y2.toFixed(1)})`, Math.abs(y2 - detailY) <= 1) } }
  const pendingHeight = (await item(ids[0]).boundingBox()).height
  let y = await top(watched)

  await api(`/venues/${venueId}/requests/${ids[0]}/confirm`, 'POST', { stamps: 1 }) // a colleague
  await item(ids[0]).getByText('Già gestita', { exact: true }).waitFor({ timeout: 8000 })
  still(y, await top(watched), '#1 becomes "Già gestita"')
  await detailStill('#1 becomes "Già gestita"')
  const alert = item(ids[0]).locator('.alert-warning')
  const closedHeight = (await item(ids[0]).boundingBox()).height
  if (wide) check(`${label}: closed row is the small amber alert (${pendingHeight} → ${closedHeight} px)`, (await alert.count()) === 1 && closedHeight < pendingHeight * 1.6)
  else check(`${label}: closed card is a small amber alert (${pendingHeight} → ${closedHeight} px)`, (await alert.count()) === 1 && closedHeight < pendingHeight / 2)
  const alertText = await alert.innerText()
  check(`${label}: alert shows code, time, name and the text`, alertText.includes(codes[ids[0]]) && /\d{2}:\d{2}/.test(alertText) && alertText.includes('E2E') && alertText.includes("Un collega l'ha già"), alertText)
  const closeBtn = item(ids[0]).getByRole('button', { name: `Chiudi ${codes[ids[0]]}` })
  const cb = await closeBtn.boundingBox()
  check(`${label}: "Chiudi" ≥ 44 px (${cb.width}×${cb.height})`, cb.width >= 44 && cb.height >= 44)
  check(`${label}: no Conferma on the closed ${wide ? 'row' : 'card'}`, (await item(ids[0]).getByRole('button', { name: /^Conferma/ }).count()) === 0)
  check(`${label}: no frozen height left on the card`, (await item(ids[0]).evaluate((el) => el.style.minHeight)) === '')
  if (wide) check(`${label}: the selection did not change by itself`, (await selectedRow()) === watched)

  y = await top(watched)
  await api(`/venues/${venueId}/requests/${ids[1]}/reject`, 'POST')
  await item(ids[1]).getByText('Già gestita', { exact: true }).waitFor({ timeout: 8000 })
  still(y, await top(watched), '#2 becomes "Già gestita"')
  await detailStill('#2 becomes "Già gestita"')

  y = await top(watched)
  await closeBtn.evaluate((b) => b.click()) // the card may be above the screen: a script click, no scrolling into view
  await item(ids[0]).waitFor({ state: 'detached' })
  still(y, await top(watched), '"Chiudi" on #1')
  await detailStill('"Chiudi" on #1')

  y = await top(watched)
  const fresh = await openRequest(venueId, newUser(`${tag}-new`))
  await item(fresh).waitFor({ state: 'attached', timeout: 8000 })
  still(y, await top(watched), 'a new request arrives on top')
  await detailStill('a new request arrives on top')
  if (wide) check(`${label}: a new request does not change the selection`, (await selectedRow()) === watched)
  await p.getByRole('button', { name: /^↑ 1 nuova$/ }).waitFor({ timeout: 2000 }).catch(() => {})
  check(`${label}: "↑ 1 nuova" shown for the new ${wide ? 'row' : 'card'} above the screen`, (await p.getByRole('button', { name: /^↑ 1 nuova$/ }).count()) === 1)

  // A tap already started on #4's Conferma: the list changes under the finger, the tap still lands on #4.
  if (wide) {
    await item(ids[3]).scrollIntoViewIfNeeded()
    await p.waitForTimeout(450)
    await item(ids[3]).locator('button').click() // select #4: its Conferma is in the detail
  }
  const conf4 = card(ids[3]).getByRole('button', { name: /^Conferma/ })
  await conf4.scrollIntoViewIfNeeded()
  await p.waitForTimeout(450)
  const box = await conf4.boundingBox()
  const row4 = wide ? await top(ids[3]) : 0
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await p.mouse.down()
  await api(`/venues/${venueId}/requests/${fresh}/reject`, 'POST') // the new card above becomes "Già gestita"
  await item(fresh).getByText('Già gestita', { exact: true }).waitFor({ timeout: 8000 })
  const moved = (await conf4.boundingBox()).y - box.y
  if (wide) check(`${label}: held tap in the detail: the selected row #4 does not move either (${row4.toFixed(1)} → ${(await top(ids[3])).toFixed(1)})`, Math.abs((await top(ids[3])) - row4) <= 1)
  await p.waitForTimeout(450)
  await p.mouse.up()
  check(`${label}: held tap: #4's Conferma stays under the finger (${moved.toFixed(1)} px)`, Math.abs(moved) <= 1)
  check(`${label}: the tap lands on #4 ("Confermo 1 prodotto")`, (await card(ids[3]).getByText(/^Confermo 1 prodotto/).count()) === 1)
  if (wide) {
    check(`${label}: the row of #4 is the quiet "Confermo 1 prodotto"`, (await item(ids[3]).getByText(/^Confermo 1 prodotto/).count()) === 1)
    check(`${label}: no other request took the tap`, (await p.locator('#queue-detail').getByText(/^Confermo|^Rifiuto la richiesta/).count()) === 1 && (await p.locator('.queue-rows').getByText(/^Confermo|^Rifiuto la richiesta/).count()) === 1)
  } else check(`${label}: no other card took the tap`, (await p.getByText(/^Confermo|^Rifiuto la richiesta/).count()) === 1)
  await card(ids[3]).getByRole('button', { name: /^Annulla/ }).click()

  // The watched card itself expires: it turns into the alert in place, the cards below go up.
  await toMiddle(watched)
  await p.waitForTimeout(450)
  if (wide) {
    await item(watched).locator('button').click() // selected again
    await p.waitForTimeout(100)
  }
  y = await top(watched)
  const below = await top(ids[3])
  psql(`UPDATE stamp_requests SET expires_at = now() - interval '1 second' WHERE id='${watched}'`)
  await item(watched).locator('.alert-warning').waitFor({ timeout: 8000 })
  still(y, await top(watched), 'it expires itself (transforms in place)')
  const belowAfter = await top(ids[3])
  if (wide) {
    await card(watched).locator('.alert-warning').waitFor({ timeout: 2000 })
    check(`${label}: the selected request expired: the detail shows the same alert`, (await card(watched).locator('.alert-warning').isVisible()) && (await card(watched).getByRole('button', { name: /^Conferma/ }).count()) === 0)
    check(`${label}: it stays selected`, (await p.locator(`#row-${watched}.is-selected`).count()) === 1)
    check(`${label}: only the detail announces it (the row's alert has no role)`, (await item(watched).locator('[role]').count()) === 0)
    await card(watched).getByRole('button', { name: `Chiudi ${codes[watched]}` }).click()
    await p.getByText('Nessuna richiesta selezionata').waitFor({ timeout: 2000 })
    check(`${label}: F39-3: after «Chiudi» nothing is selected, the detail says so`, (await p.getByText('Scegli una richiesta dalla lista.').isVisible()) && (await selectedRow()) === null && (await p.locator('.queue-row.is-selected').count()) === 0)
    check(`${label}: the focus goes to the empty detail`, await p.evaluate(() => !!document.activeElement?.classList.contains('queue-none')))
    await p.waitForTimeout(3500) // one more poll: still nothing selected
    check(`${label}: still nothing selected after a poll`, (await selectedRow()) === null)
  } else check(`${label}: the cards below go up (${below.toFixed(0)} → ${belowAfter.toFixed(0)})`, belowAfter < below - 50)
  check(`${label}: no horizontal scroll`, !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)))
  await p.screenshot({ path: `${shotsDir()}/queue-anchor-${width}-${scheme}${touch ? '-touch' : ''}.png` })
  await ctx.close()
  for (const q of await queue()) await api(`/venues/${venueId}/requests/${q.requestId}/reject`, 'POST') // leave nothing pending
}
