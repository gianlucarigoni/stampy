// Staff queue checklist (T6-D, rewritten for F11: compact cards, 4 s "Annulla", Scaduta / Già gestita, venue chip).
// npm run dev, then from stampy-frontend/:   E2E_APP_URL=http://localhost:<web port> node e2e/t6d.mjs
// Screenshots go to shotsDir() (E2E_SHOTS, default e2e/shots/, ignored by git).
import { APP, psql as sql, cardCount, check, cleanup, createFixtures, eventsOf, finish, newUser, openBrowser, openRequest, pageFor, queueAnchorScenario, section, setCard, shotsDir } from './lib.mjs'

const SHOTS = shotsDir()
const api = (path, token, method = 'GET', body) =>
  fetch(`${APP}/api${path}`, { method, headers: { Cookie: `sid=${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
const UNDO = 4500 // a bit more than the 4 s undo window

let browser
try {
  const fx = createFixtures(10)
  const [c1, c2, c3, c4, c5, c6, c7, c8, c9, c10] = fx.customers
  const V = fx.venueId
  browser = await openBrowser()
  const staff = await pageFor(browser, fx.staff.token)
  const bad404 = []
  staff.on('response', (r) => { if (r.status() === 404) bad404.push(r.url()) })
  const consoleErrors = []
  staff.on('console', (m) => { if (m.type() === 'error' && !/409/.test(m.text())) consoleErrors.push(m.text()) })
  const codeOf = async (id) => (await (await api(`/venues/${V}/requests`, fx.staff.token)).json()).requests.find((q) => q.requestId === id).publicCode
  // The code is the customer's card code: an older request of the same customer may still show as a closed card below. Newest is first.
  const art = (code, page = staff) => page.locator('article', { hasText: code }).first()
  // Taps in the 300 ms after the list changed are ignored on purpose (a card may have moved under the finger).
  const appear = async (code) => { await art(code).waitFor(); await staff.waitForTimeout(450) }
  const confirmOf = (code, page = staff) => art(code, page).getByRole('button', { name: /^Conferma/ })

  section('1. Empty queue')
  await staff.goto(`${APP}/staff/${V}`)
  await staff.getByText('Nessuna richiesta in attesa').waitFor()
  await staff.getByText(/In ascolto · aggiornato alle/).waitFor()
  check('empty message + "In ascolto"', true)
  check('page title is "Richieste · Stampy"', (await staff.title()) === 'Richieste · Stampy', await staff.title())
  check('header shows the venue chip (single venue: plain label)', (await staff.locator('.venue-chip').count()) === 1)

  section('2. Request appears within 3 s, newest on top')
  const r1 = await openRequest(V, c1)
  const t0 = Date.now()
  const code1 = await codeOf(r1)
  await art(code1).waitFor({ timeout: 7000 })
  check(`appears within one poll round (${Date.now() - t0} ms)`, Date.now() - t0 <= 6000)
  const txt = await art(code1).innerText()
  check('shows code, customer name, "0 / 5 timbri"', txt.includes(code1) && txt.includes('E2E') && /0 \/ 5 timbri/.test(txt), txt)
  check('tab title shows count "(1) Richieste · Stampy"', (await staff.title()) === '(1) Richieste · Stampy', await staff.title())
  check('"Nuova" chip on the card that just arrived', (await art(code1).getByText('Nuova', { exact: true }).count()) === 1)
  check('counter "1 in coda"', (await staff.getByText(/^1 in coda/).count()) === 1)
  const r8 = await openRequest(V, c8)
  const code8 = await codeOf(r8)
  await art(code8).waitFor({ timeout: 5000 })
  const y1 = (await art(code1).boundingBox()).y
  const y8 = (await art(code8).boundingBox()).y
  check('newer request (c8) is above the older one (c1)', y8 < y1, `${y8} vs ${y1}`)

  section('3. Stepper')
  const a = art(code1)
  const minus = a.getByRole('button', { name: /in meno/ }), plus = a.getByRole('button', { name: /in più/ }), qty = a.getByRole('spinbutton')
  check('"−" at its minimum (aria-disabled, not faded)', (await minus.getAttribute('aria-disabled')) === 'true')
  await plus.click(); await plus.click()
  check('plus twice → 3', (await qty.inputValue()) === '3')
  await staff.waitForTimeout(7000)
  check('quantity kept across polls', (await qty.inputValue()) === '3')
  await qty.fill('50')
  check('"+" at its maximum', (await plus.getAttribute('aria-disabled')) === 'true')
  await qty.fill('51')
  await a.getByRole('button', { name: /^Conferma/ }).click()
  check('51 → "Massimo 50." and Confirm still enabled', (await a.getByText('Massimo 50.').count()) === 1 && !(await a.getByRole('button', { name: /^Conferma/ }).isDisabled()))
  await qty.fill('8')
  check('8 → warning "Stai confermando 8 prodotti."', (await a.getByText('Stai confermando 8 prodotti.').count()) === 1)
  await qty.fill('1')

  section('4. "Annulla": no call leaves')
  let calls = 0
  staff.on('request', (rq) => { if (rq.url().includes(`/requests/${r1}/`) && rq.method() === 'POST') calls++ })
  await confirmOf(code1).click()
  await a.getByRole('button', { name: /^Annulla/ }).click()
  await staff.waitForTimeout(UNDO)
  check('no POST after "Annulla"', calls === 0, String(calls))
  check('card is back with Conferma / Rifiuta', (await confirmOf(code1).count()) === 1)
  check('DB: card untouched', cardCount(c1.id, V) === 0 && (await eventsOf(r1)) === '')

  section('5. Confirm 1 product')
  await confirmOf(code1).click()
  await a.getByText(/^Confermo 1 prodotto/).waitFor()
  await a.getByText(/^Confermata/).waitFor({ timeout: 8000 })
  const o = await art(code1).innerText()
  check('quiet row "+1 timbro", no balance', /\+1 timbro/.test(o) && !/saldo/.test(o), o)
  check('success alert in place of the card', (await art(code1).locator('.alert-success').count()) === 1)
  check('DB card at 1', cardCount(c1.id, V) === 1)
  await staff.waitForTimeout(9000)
  check('outcome row does NOT disappear by itself', (await art(code1).count()) === 1)
  // F45: every «Chiudi» of the queue carries the code, the outcomes too (no generic «Chiudi avviso»).
  check('F45: "Chiudi <code>" on the "Confermata" alert', (await a.getByRole('button', { name: `Chiudi ${code1}` }).count()) === 1 && (await staff.getByRole('button', { name: 'Chiudi avviso' }).count()) === 0)
  await a.getByRole('button', { name: `Chiudi ${code1}` }).click()
  check('"Chiudi" removes it', (await art(code1).count()) === 0)

  section('6. Full card: chip "Premio" + "Consegna il premio", then the reward in the outcome')
  await setCard(V, fx.staff, c2, 3)
  await setCard(V, fx.staff, c3, 5)
  const r2 = await openRequest(V, c2); const code2 = await codeOf(r2)
  const r3 = await openRequest(V, c3); const code3 = await codeOf(r3)
  await appear(code2); await appear(code3) // not just waitFor: a tap inside the 300 ms guard is ignored on purpose
  const full = await art(code3).innerText()
  check('full card shows "Premio" and "Consegna il premio" (no reward name in the queue)', /Premio/.test(full) && /Consegna il premio/.test(full) && !/Caffè E2E/.test(full), full)
  await art(code2).getByRole('spinbutton').fill('3')
  await confirmOf(code2).click()
  await art(code2).getByText(/^Confermata/).waitFor({ timeout: 8000 })
  const outcome2 = await art(code2).innerText()
  check('outcome: prize chip + "Consegna: Caffè E2E", no balance', /Premio/.test(outcome2) && /Consegna: Caffè E2E/.test(outcome2) && !/saldo/.test(outcome2), outcome2)
  check('no Unicode glyphs ✔ ⚠ in the page', !/[✔⚠]/.test(await staff.locator('main').innerText()))
  check('no toast', (await staff.locator('.toast-stack').count()) === 0)

  section('7. Colleague handled it: "Già gestita" as a small amber alert, selectable code (F29)')
  const r4 = await openRequest(V, c4); const code4 = await codeOf(r4)
  await appear(code4)
  const h4 = (await art(code4).boundingBox()).height
  await api(`/venues/${V}/requests/${r4}/confirm`, fx.staff.token, 'POST', { stamps: 1 }) // "the colleague"
  await art(code4).getByText('Già gestita', { exact: true }).waitFor({ timeout: 6000 })
  const h4b = (await art(code4).boundingBox()).height
  check(`card shrinks to a small alert (${h4} → ${h4b}), no frozen height`, h4b < h4 / 2 && (await art(code4).locator('.alert-warning').count()) === 1)
  check('no Conferma on it, "Chiudi <code>" present', (await confirmOf(code4).count()) === 0 && (await art(code4).getByRole('button', { name: `Chiudi ${code4}` }).count()) === 1)
  check('code is still there, selectable', (await art(code4).locator('.queue-code-sm').evaluate((el) => getComputedStyle(el).userSelect)) !== 'none')
  // 409 with `reason`: the colleague confirms inside our undo window
  const r5 = await openRequest(V, c5); const code5 = await codeOf(r5)
  await appear(code5)
  await confirmOf(code5).click()
  await api(`/venues/${V}/requests/${r5}/confirm`, fx.staff.token, 'POST', { stamps: 1 })
  await art(code5).getByText("Un collega l'ha già confermata.").waitFor({ timeout: 9000 })
  check('409 reason=approved → "Un collega l\'ha già confermata."', true)
  check('DB: only one confirm event (the colleague)', cardCount(c5.id, V) === 1)

  section('8. Reject')
  const r6 = await openRequest(V, c6); const code6 = await codeOf(r6)
  await appear(code6)
  await art(code6).getByRole('button', { name: /^Rifiuta/ }).click()
  await art(code6).getByText(/^Rifiutata/).waitFor({ timeout: 8000 })
  check('rejected outcome "nessun timbro", amber alert', (await art(code6).locator('.alert-warning').count()) === 1 && /nessun timbro/.test(await art(code6).innerText()))
  check('balance unchanged (card 0)', cardCount(c6.id, V) === 0)
  check('F45: "Chiudi <code>" on the "Rifiutata" alert', (await art(code6).getByRole('button', { name: `Chiudi ${code6}` }).count()) === 1)

  section('9. Double-click confirm')
  const r7 = await openRequest(V, c7); const code7 = await codeOf(r7)
  await appear(code7)
  let hits = 0
  staff.on('request', (rq) => { if (rq.url().includes(`/requests/${r7}/confirm`)) hits++ })
  await confirmOf(code7).dblclick()
  await staff.waitForTimeout(UNDO + 1500)
  check(`one confirm request sent (${hits})`, hits === 1)
  check('DB card at 1', cardCount(c7.id, V) === 1)

  section('10. Request expires')
  const r9 = await openRequest(V, c9); const code9 = await codeOf(r9)
  await appear(code9)
  await confirmOf(code9).click()
  sql(`UPDATE stamp_requests SET expires_at = now() - interval '1 second' WHERE id='${r9}'`)
  await art(code9).getByText('Scaduta', { exact: true }).waitFor({ timeout: 9000 })
  check('409 reason=expired → alert "Scaduta"', (await art(code9).locator('.alert-warning').count()) === 1)
  check('"Scaduta" text: "Il cliente può rifare la richiesta."', (await art(code9).getByText('Il cliente può rifare la richiesta.').count()) === 1)
  check('DB card unchanged', cardCount(c9.id, V) === 0)
  const r10 = await openRequest(V, c10); const code10 = await codeOf(r10)
  await appear(code10)
  sql(`UPDATE stamp_requests SET expires_at = now() - interval '1 second' WHERE id='${r10}'`)
  // Only the device clock is available here (the DB row was aged by hand, `expiresAt` the page knows is still in the future),
  // so the text is the generic "Già gestita"; a real expiry (`expiresAt` passed) reads "Scaduta".
  await art(code10).getByText(/^(Scaduta|Già gestita)$/).waitFor({ timeout: 6000 })
  check('leaves the server queue → card stays, without Conferma', (await confirmOf(code10).count()) === 0)
  check('"Chiudi tutti gli avvisi" with 2+ closed cards', (await staff.getByRole('button', { name: 'Chiudi tutti gli avvisi' }).count()) === 1)
  await staff.getByRole('button', { name: 'Chiudi tutti gli avvisi' }).click()
  check('"Chiudi tutti gli avvisi" clears the closed rows', (await art(code9).count()) === 0 && (await art(code10).count()) === 0)

  section('10b. The watched card does not move (F29): 360 and 390 px, light and dark')
  for (const width of [360, 390]) for (const scheme of ['light', 'dark']) await queueAnchorScenario(browser, { width, scheme })
  section('10c. Tablet and desktop (F13-2): the watched row and the detail do not move, selection rules F39-1/2/3')
  for (const [width, scheme, touch] of [[768, 'light'], [1024, 'light'], [1024, 'dark'], [1180, 'light', true], [1440, 'light'], [1440, 'dark']]) {
    await queueAnchorScenario(browser, { width, scheme, touch })
  }

  section('11. Authorization (same page for a foreign and a missing venue)')
  const br = sql(`SELECT branding FROM venues WHERE branding <> '{}'::jsonb LIMIT 1`)
  const otherId = sql(`INSERT INTO venues (name, slug, branding) VALUES ('E2E second','e2e-second-'||substr(gen_random_uuid()::text,1,8),'${br}'::jsonb) RETURNING id`).split('\n')[0]
  sql(`INSERT INTO promotions (venue_id, type, name, config, starts_at) VALUES ('${otherId}','stamps','E2E','{"v":1,"stampsRequired":5,"reward":"X"}', now() - interval '1 day')`)
  const s2 = await pageFor(browser, fx.staff.token)
  await s2.goto(`${APP}/staff/${otherId}`)
  await s2.getByText('Non puoi gestire questo locale').waitFor()
  const missing = await pageFor(browser, fx.staff.token)
  await missing.goto(`${APP}/staff/00000000-0000-4000-8000-000000000000`)
  await missing.getByText('Non puoi gestire questo locale').waitFor()
  check('foreign and missing venue → same "Non puoi gestire questo locale"', true)
  const cu = await pageFor(browser, fx.customers[0].token)
  await cu.goto(`${APP}/staff/${V}`)
  await cu.getByText('Non puoi gestire questo locale').waitFor()
  check('customer-only on /staff/<id> → same page', true)

  section('12. Two venues: header chip menu')
  sql(`INSERT INTO venue_members (user_id, venue_id, role) VALUES ('${fx.staff.id}','${otherId}','staff')`)
  const two = await pageFor(browser, fx.staff.token)
  await two.goto(`${APP}/staff`)
  await two.getByRole('heading', { name: 'I tuoi locali' }).waitFor()
  await two.locator('a.app-card-link').nth(1).waitFor() // the heading is there before the list has loaded
  check('picker with 2 venues', (await two.locator('a.app-card-link').count()) === 2)
  await two.locator('a.app-card-link', { hasText: 'E2E second' }).click()
  await two.waitForURL(`**/staff/${otherId}`)
  const chip = two.locator('button.venue-chip')
  await chip.waitFor()
  check('chip shows the active venue', /E2E second/.test(await chip.innerText()))
  await chip.click()
  check('menu lists both venues + "Tutti i locali"', (await two.locator('#venue-menu a').count()) === 3)
  check('active venue has aria-current', (await two.locator('#venue-menu a[aria-current]').innerText()).includes('E2E second'))
  await two.locator('#venue-menu a:not([aria-current])').first().click()
  await two.waitForURL(`**/staff/${V}`)
  check('one tap on another venue changes venue', true)
  await two.locator('button.venue-chip').click()
  await two.getByRole('link', { name: 'Tutti i locali' }).click()
  await two.waitForURL('**/staff')
  check('"Tutti i locali" keeps the full page', true)
  await two.goto(`${APP}/staff/${V}`)
  await two.getByRole('button', { name: 'Menu' }).click()
  // F49 (owner, 2026-12-11): no "Cambia locale" in the menu, the chip is the one way to the venues page.
  check('staff menu with 2 venues: Profilo, Storico locale, Impostazioni, Esci', JSON.stringify(await two.locator('#app-menu .dropdown-item').allInnerTexts().then((t) => t.map((x) => x.trim()))) === JSON.stringify(['Profilo', 'Storico locale', 'Impostazioni', 'Esci']))
  await two.keyboard.press('Escape')
  // F49: the header keeps the venue on the account pages, and the wordmark goes back to its queue.
  await two.getByRole('button', { name: 'Menu' }).click()
  await two.locator('#app-menu').getByRole('link', { name: 'Profilo' }).click()
  await two.waitForURL('**/profile')
  await two.locator('button.venue-chip').waitFor()
  check('profile: the venue chip stays', true)
  await two.locator('header a.wordmark').click()
  await two.waitForURL(`**/staff/${V}`)
  check('the wordmark goes back to the queue of the venue', true)
  await two.setViewportSize({ width: 1440, height: 800 })
  await two.locator('.app-nav').getByRole('link', { name: 'Impostazioni' }).click()
  await two.waitForURL('**/settings')
  check('wide settings: chip, «Coda», «Storico locale» and wordmark stay', (await two.locator('button.venue-chip').count()) === 1 && (await two.locator('.app-nav a', { hasText: 'Coda' }).count()) === 1 && (await two.locator('.app-nav a', { hasText: 'Storico locale' }).count()) === 1 && (await two.locator('header a.wordmark').count()) === 1)
  await two.locator('main').getByRole('button', { name: 'Indietro' }).click()
  await two.waitForURL(`**/staff/${V}`)
  check('wide settings: "Indietro" returns to the queue', true)

  section('13. "Esci" asks for confirmation (D32)')
  // A separate staff user: the sign-out revokes its session, the other sections still need theirs.
  const leaver = newUser('leaver')
  sql(`INSERT INTO venue_members (user_id, venue_id, role) VALUES ('${leaver.id}','${V}','staff')`)
  const three = await pageFor(browser, leaver.token)
  await three.goto(`${APP}/staff/${V}`)
  await three.getByRole('button', { name: 'Menu' }).click()
  await three.locator('#app-menu').getByRole('button', { name: 'Esci' }).click()
  await three.getByText('Vuoi uscire?').waitFor()
  await three.getByRole('button', { name: 'Resta connesso' }).click()
  await three.waitForTimeout(300)
  check('"Resta connesso" keeps the session', new URL(three.url()).pathname === `/staff/${V}`)
  await three.getByRole('button', { name: 'Menu' }).click()
  await three.locator('#app-menu').getByRole('button', { name: 'Esci' }).click()
  await three.getByRole('dialog').getByRole('button', { name: 'Esci' }).click()
  await three.waitForURL('**/login**')
  check('confirmed "Esci" leads to the login', true)

  section('14. Layout: 360 and 390 px, light and dark, touch targets')
  const fresh = await openRequest(V, c1)
  const freshCode = await codeOf(fresh)
  for (const width of [360, 390]) for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width, height: 760 }, colorScheme: scheme })
    await ctx.addCookies([{ name: 'sid', value: fx.staff.token, url: APP }])
    const p = await ctx.newPage()
    const bad = []; p.on('response', (r) => { if (r.status() >= 400 && r.status() !== 401 && r.status() !== 409) bad.push(r.status() + ' ' + r.url()) })
    await p.goto(`${APP}/staff/${V}`)
    await art(freshCode, p).waitFor()
    await p.waitForTimeout(500)
    check(`${width}/${scheme}: theme attribute`, (await p.evaluate(() => document.documentElement.getAttribute('data-bs-theme'))) === scheme)
    check(`${width}/${scheme}: no horizontal scroll`, !(await overflow(p)))
    check(`${width}/${scheme}: no 4xx/5xx in network`, bad.length === 0, bad.join(' | '))
    await p.screenshot({ path: `${SHOTS}/queue-${width}-${scheme}.png`, fullPage: true })
    await ctx.close()
  }
  section('14b. Tablet and desktop (F13-2, D35 A): list + detail, sizes of the detail, actions column (F39-7)')
  const more = [await openRequest(V, c2), await openRequest(V, c3)]
  const moreCodes = [await codeOf(more[0]), await codeOf(more[1])]
  for (const [width, height, touch] of [[768, 1024], [1024, 768], [1180, 820, true], [1440, 900]]) for (const scheme of ['light', 'dark']) {
    const tag = `${width}/${scheme}${touch ? '/touch' : ''}`
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, hasTouch: !!touch })
    await ctx.addCookies([{ name: 'sid', value: fx.staff.token, url: APP }])
    const p = await ctx.newPage()
    const bad = []; p.on('response', (r) => { if (r.status() >= 400 && r.status() !== 401 && r.status() !== 409) bad.push(r.status() + ' ' + r.url()) })
    await p.goto(`${APP}/staff/${V}`)
    await p.locator('.queue-row').nth(2).waitFor()
    await p.waitForTimeout(500)
    if (touch) check(`${tag}: pointer: coarse emulated`, await p.evaluate(() => matchMedia('(pointer: coarse)').matches))
    check(`${tag}: no horizontal scroll`, !(await overflow(p)))
    check(`${tag}: no 4xx/5xx in network`, bad.length === 0, bad.join(' | '))
    const listW = (await p.locator('.queue-rows').boundingBox()).width
    const wantList = width >= 992 ? 360 : 264
    check(`${tag}: list column ${wantList} (${listW})`, Math.abs(listW - wantList) <= 1)
    const first = p.locator('.queue-row').first()
    check(`${tag}: the first row (newest) is selected`, (await first.locator('button[aria-current="true"]').count()) === 1 && (await first.innerText()).includes(moreCodes[1]))
    const det = p.locator('#queue-detail .queue-card:visible')
    check(`${tag}: one card in the detail, the selected one`, (await det.count()) === 1 && (await det.innerText()).includes(moreCodes[1].slice(0, 4)))
    const code = await det.locator('.queue-code').boundingBox()
    const codeSize = await det.locator('.queue-code').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    check(`${tag}: code 36 on one line (${codeSize} px, ${code.height.toFixed(0)} px tall)`, codeSize === 36 && code.height < 36 * 1.6)
    const conf = await det.getByRole('button', { name: /^Conferma/ }).boundingBox()
    const rej = await det.getByRole('button', { name: /^Rifiuta/ }).boundingBox()
    const minus = await det.getByRole('button', { name: /in meno/ }).boundingBox()
    const field = await det.getByRole('spinbutton').boundingBox()
    check(`${tag}: Conferma 64, Rifiuta 48, 16 between (${conf.height}, ${rej.height}, ${(rej.y - conf.y - conf.height).toFixed(1)})`, Math.abs(conf.height - 64) <= 1 && Math.abs(rej.height - 48) <= 1 && Math.abs(rej.y - conf.y - conf.height - 16) <= 1)
    check(`${tag}: stepper 56 (${minus.width}×${minus.height}, field ${field.height})`, Math.abs(minus.height - 56) <= 1 && Math.abs(minus.width - 56) <= 1 && Math.abs(field.height - 56) <= 1)
    const detW = (await p.locator('#queue-detail').boundingBox()).width
    const right = conf.x > code.x + code.width
    check(`${tag}: F39-7: actions ${detW >= 600 ? 'on the right (280)' : 'below'} with a ${detW.toFixed(0)} px detail`, detW >= 600 ? right && Math.abs(conf.width - 280) <= 1 : !right && conf.y > field.y + field.height)
    const badge = await p.locator('.app-nav-badge').innerText()
    check(`${tag}: header "Coda ${badge}" = requests in the queue`, badge === String(await p.locator('.queue-row-btn').count()))
    // Selecting another row: the detail follows, the quantity typed in the first is kept.
    await det.getByRole('spinbutton').fill('4')
    await p.locator('.queue-row', { hasText: moreCodes[0] }).locator('button').click()
    check(`${tag}: tapping a row moves the selection and the detail`, (await p.locator('#queue-detail .queue-card:visible').innerText()).includes(moreCodes[0].slice(0, 4)))
    await p.locator('.queue-row', { hasText: moreCodes[1] }).locator('button').click()
    check(`${tag}: back on the first: its quantity (4) is still there`, (await p.locator('#queue-detail .queue-card:visible').getByRole('spinbutton').inputValue()) === '4')
    await p.screenshot({ path: `${SHOTS}/queue-wide-${width}-${scheme}${touch ? '-touch' : ''}.png` })
    await ctx.close()
  }

  await staff.reload()
  await art(freshCode).waitFor()
  const cb = await confirmOf(freshCode).boundingBox()
  const rb = await art(freshCode).getByRole('button', { name: /^Rifiuta/ }).boundingBox()
  check(`Conferma and Rifiuta ≥ 44 px tall (${cb.height}, ${rb.height})`, cb.height >= 44 && rb.height >= 44)
  check(`16 px between Conferma and Rifiuta (${rb.y - (cb.y + cb.height)})`, Math.abs(rb.y - (cb.y + cb.height) - 16) <= 1)
  const fav = await staff.evaluate(() => document.querySelector('link[rel~=icon]')?.href)
  const favRes = fav ? await fetch(fav) : { status: 0 }
  check(`favicon declared and served (${fav} → ${favRes.status})`, favRes.status === 200)
  check('no 404 seen in staff page network', bad404.length === 0, bad404.join(' | '))
  check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '))
} catch (e) {
  console.error('✘ unexpected error:', e.stack)
  try { cleanup() } catch {}
  process.exit(1)
}
try { sql(`DELETE FROM venue_members WHERE venue_id IN (SELECT id FROM venues WHERE name='E2E second'); DELETE FROM promotions WHERE venue_id IN (SELECT id FROM venues WHERE name='E2E second'); DELETE FROM venues WHERE name='E2E second'`) } catch (e) { console.error('cleanup2', e.message) }
await finish(browser)
