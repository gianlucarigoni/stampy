// Feedback flows: staff outcome rows (F11) and the customer's /r/:requestId (F10: approval with new stamps, B18;
// rejection; prize dialog, trace, Esc, reduced motion). The customer part drives the staff through the API.
//   npm run dev, then from stampy-frontend/:   node e2e/feedback.mjs
import { APP, cardCount, check, cleanup, createFixtures, eventsOf, finish, newUser, openBrowser, openRequest, pageFor, queueAnchorScenario, section, setCard } from './lib.mjs'

let browser
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
const dialogOpen = (page) => page.evaluate(() => !!document.querySelector('dialog[open]'))

try {
  const fx = createFixtures(5)
  const [plain, reward, rejected, staffReward, escape] = fx.customers
  // `reward`, `staffReward`, `escape` start with a full card (5/5): the next product is the free one.
  for (const c of [reward, staffReward, escape]) await setCard(fx.venueId, fx.staff, c, 5)
  const reqPlain = await openRequest(fx.venueId, plain)
  const reqRejected = await openRequest(fx.venueId, rejected)
  const reqStaffReward = await openRequest(fx.venueId, staffReward)
  browser = await openBrowser()

  // ---------------- staff ----------------
  section('Staff: approval, rejection and reward feedback (F11: 4 s undo, quiet outcome rows, no toast)')
  const staff = await pageFor(browser, fx.staff.token)
  await staff.goto(`${APP}/staff/${fx.venueId}`)
  await staff.getByRole('spinbutton').first().waitFor()
  const articleOf = (code) => staff.locator('article', { hasText: code }).first()
  const queue = (await (await fetch(`${APP}/api/venues/${fx.venueId}/requests`, { headers: { Cookie: `sid=${fx.staff.token}` } })).json()).requests
  // Map request ids to codes through the queue API.
  const codeOf = (id) => queue.find((q) => q.requestId === id).publicCode
  const plainCode = codeOf(reqPlain)
  const rejectedCode = codeOf(reqRejected)
  const rewardCode = codeOf(reqStaffReward)
  await staff.waitForTimeout(500) // taps right after the list changed are ignored on purpose

  // approval of 2 products
  let a = articleOf(plainCode)
  await a.getByRole('spinbutton').fill('2')
  await a.getByRole('button', { name: /^Conferma/ }).click()
  await a.getByText(/^Confermata/).waitFor({ timeout: 8000 })
  check('approval: in-card text shows +2 timbri, no balance', /\+2 timbri/.test(await a.innerText()) && !/saldo/.test(await a.innerText()), await a.innerText())
  check('approval: card is alert-success', (await a.locator('.alert-success').count()) === 1)
  check('approval: no reward chip for a plain approval', (await a.getByText('Consegna:').count()) === 0)
  check('DB: card at 2', cardCount(plain.id, fx.venueId) === 2)

  // rejection
  const before = cardCount(rejected.id, fx.venueId)
  a = articleOf(rejectedCode)
  await a.getByRole('button', { name: /^Rifiuta/ }).click()
  await a.getByText(/^Rifiutata/).waitFor({ timeout: 8000 })
  check('rejection: alert-warning with "nessun timbro"', (await a.locator('.alert-warning').count()) === 1 && /nessun timbro/.test(await a.innerText()))
  check('rejection: not shown as success or error', (await a.locator('.alert-success, .alert-danger').count()) === 0)
  check('DB: rejected card unchanged', cardCount(rejected.id, fx.venueId) === before, `${before} -> ${cardCount(rejected.id, fx.venueId)}`)

  // reward on a full card
  a = articleOf(rewardCode)
  await a.getByRole('button', { name: /^Conferma/ }).click()
  await a.getByText(/^Confermata/).waitFor({ timeout: 8000 })
  const text = await a.innerText()
  check('reward outcome names the real reward ("Consegna: Caffè E2E") with the prize chip', /Premio/.test(text) && /Consegna: Caffè E2E/.test(text), text)
  check('no toast exists any more', (await staff.locator('.toast-stack').count()) === 0)
  await staff.waitForTimeout(3500) // > one poll (3 s): the outcome rows must survive
  check('approved/rejected rows survive the polls', (await staff.locator('article .alert-success').count()) === 2 && (await staff.locator('article .alert-warning').count()) === 1, `${await staff.locator('article .alert-success').count()}/${await staff.locator('article .alert-warning').count()}`)
  check('DB: reward consumed, card at 0', cardCount(staffReward.id, fx.venueId) === 0 && (await eventsOf(reqStaffReward)) === 'redeem:1')
  check('staff page has no horizontal overflow at 390 px', !(await overflow(staff)))

  section('Staff: expired / handled card is a small amber alert, the watched card does not move (F29)')
  await queueAnchorScenario(browser, { width: 390, height: 800, scheme: 'light' })

  section('Staff on tablet/desktop (F13-2): the outcome in the row and in the detail, «Chiudi <codice>» on both (F45)')
  {
    const wReq = [await openRequest(fx.venueId, newUser('w-plain')), await openRequest(fx.venueId, newUser('w-rej'))]
    const wq = (await (await fetch(`${APP}/api/venues/${fx.venueId}/requests`, { headers: { Cookie: `sid=${fx.staff.token}` } })).json()).requests
    const [okCode, rejCode] = wReq.map((id) => wq.find((q) => q.requestId === id).publicCode)
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    await ctx.addCookies([{ name: 'sid', value: fx.staff.token, url: APP }])
    const w = await ctx.newPage()
    await w.goto(`${APP}/staff/${fx.venueId}`)
    const row = (code) => w.locator('.queue-row', { hasText: code })
    const detail = w.locator('#queue-detail')
    await row(okCode).waitFor()
    await w.waitForTimeout(500)
    await row(okCode).locator('button').click()
    await detail.getByRole('spinbutton').fill('2')
    await detail.getByRole('button', { name: /^Conferma/ }).click()
    check('wide: during the undo window the row is quiet "Confermo 2 prodotti"', /Confermo 2 prodotti/.test(await row(okCode).innerText()))
    await detail.getByText(/^Confermata/).waitFor({ timeout: 8000 })
    check('wide: "Confermata" in the detail and in the row, +2 timbri', (await detail.locator('.alert-success').isVisible()) && (await row(okCode).locator('.alert-success').count()) === 1 && /\+2 timbri/.test(await row(okCode).innerText()))
    check('wide: F45: both "Chiudi" say the code', (await w.getByRole('button', { name: `Chiudi ${okCode}` }).count()) === 2 && (await w.getByRole('button', { name: 'Chiudi avviso' }).count()) === 0)
    check('wide: the outcome is announced once (detail only)', (await row(okCode).locator('[role="status"]').count()) === 0 && (await detail.locator('.alert-success[role="status"]').count()) === 1)
    await row(rejCode).locator('button').click()
    await detail.getByRole('button', { name: /^Rifiuta/ }).click()
    await detail.getByText(/^Rifiutata/).waitFor({ timeout: 8000 })
    check('wide: "Rifiutata" in the detail and in the row, "nessun timbro"', (await detail.locator('.alert-warning').isVisible()) && /nessun timbro/.test(await row(rejCode).innerText()))
    check('wide: F45: "Chiudi <code>" on "Rifiutata"', (await row(rejCode).getByRole('button', { name: `Chiudi ${rejCode}` }).count()) === 1)
    check('wide: the outcome of a request not selected any more is announced by its row', (await row(okCode).locator('[role="status"]').count()) === 1)
    await row(rejCode).getByRole('button', { name: `Chiudi ${rejCode}` }).click()
    check('wide: «Chiudi» in the row of the selected request → nothing selected (F39-3)', await detail.getByText('Nessuna richiesta selezionata').isVisible())
    check('wide: no horizontal overflow at 1024', !(await overflow(w)))
    await ctx.close()
  }
  await queueAnchorScenario(browser, { width: 1440, height: 900, scheme: 'dark' })

  // The customer part uses its own customers and drives the staff through the API.
  const staffCall = (requestId, action, body) =>
    fetch(`${APP}/api/venues/${fx.venueId}/requests/${requestId}/${action}`, {
      method: 'POST',
      headers: { Cookie: `sid=${fx.staff.token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  const cPlain = newUser('c-plain'), cRejected = newUser('c-rejected'), cReward = newUser('c-reward'), cEscape = newUser('c-escape'), cReduced = newUser('c-reduced')
  for (const c of [cReward, cEscape, cReduced]) await setCard(fx.venueId, fx.staff, c, 5)
  section('Customer: approval seen live (B18)')
  const cReqPlain = await openRequest(fx.venueId, cPlain)
  const cust = await pageFor(browser, cPlain.token)
  await cust.goto(`${APP}/r/${cReqPlain}`)
  await cust.getByText('Aspettiamo la conferma dello staff').waitFor()
  check('pending: "In attesa" chip and an expiry chip', (await cust.getByText('In attesa').count()) === 1 && (await cust.getByText(/Scade tra/).count()) === 1)
  check('pending: card with 0 su 5 and the next circle highlighted', (await cust.getByText('ne mancano 5').count()) === 1)
  check('pending: code in groups of 4, copy text without separator', /^[A-Z0-9]{4}[A-Z0-9]{4}$/.test(((await cust.locator('.public-code').first().innerText()).replace(/\s+/g, ''))))
  check('pending: no venue branding on the request card (D16)', (await cust.locator('.brand-card').count()) === 0)
  check('staff confirms 2 products', (await staffCall(cReqPlain, 'confirm', { stamps: 2 })).status === 200)
  await cust.getByText('Richiesta confermata').first().waitFor({ timeout: 8000 })
  check('shows "+2 timbri"', (await cust.locator('.plus-line').innerText()).replace(/\s+/g, ' ').includes('+2 timbri'))
  check('one "new" stamp for each confirmed stamp', (await cust.locator('.stamp-mark.is-fresh').count()) === 2)
  check('card says 2 su 5', await cust.getByText('ne mancano 3').isVisible())
  check('grid is labelled "2 timbri su 5"', (await cust.getByRole('img', { name: '2 timbri su 5' }).count()) === 1)
  check('no reward dialog', !(await dialogOpen(cust)))
  check('DB: card at 2', cardCount(cPlain.id, fx.venueId) === 2)
  await cust.reload()
  await cust.getByText('Richiesta confermata').first().waitFor()
  check('after a reload nothing is animated as new', (await cust.locator('.stamp-mark.is-fresh').count()) === 0)

  section('Customer: rejected request')
  const cReqRejected = await openRequest(fx.venueId, cRejected)
  const rej = await pageFor(browser, cRejected.token)
  await rej.goto(`${APP}/r/${cReqRejected}`)
  await rej.getByText('Aspettiamo la conferma dello staff').waitFor()
  await staffCall(cReqRejected, 'reject')
  await rej.getByText('Richiesta non confermata').first().waitFor({ timeout: 8000 })
  // The tab never went through /v/:venueId, so the venue is unknown: the page asks to tap the tag again (B15).
  check('says nothing was added and how to ask again', (await rej.getByText('Nessun timbro aggiunto').count()) === 1 && (await rej.getByText(/Per una nuova richiesta avvicina il telefono/).count()) === 1)
  check('no approval text, no dialog', (await rej.getByText('Richiesta confermata').count()) === 0 && !(await dialogOpen(rej)))

  section('Customer: prize dialog')
  const cReqReward = await openRequest(fx.venueId, cReward)
  const rp = await pageFor(browser, cReward.token)
  await rp.goto(`${APP}/r/${cReqReward}`)
  await rp.getByText('Premio disponibile').waitFor()
  check('full card while pending: prize alert with the reward name', await rp.getByText('Premio disponibile: Caffè E2E').isVisible())
  await staffCall(cReqReward, 'confirm', { stamps: 1 })
  await rp.getByRole('dialog').waitFor({ timeout: 8000 }) // picked up by the 2 s polling
  const dlg = rp.getByRole('dialog')
  const dlgText = await dlg.innerText()
  check('dialog names the real reward and says "Hai sbloccato"', /Hai sbloccato: Caffè E2E!/.test(dlgText), dlgText)
  check('dialog: "mostra questa schermata" is gone (D12)', !/mostra questa schermata/i.test(dlgText), dlgText)
  check('dialog is labelled', (await dlg.getAttribute('aria-labelledby')) === 'reward-title')
  check('focus starts on "Perfetto"', await rp.evaluate(() => document.activeElement?.textContent?.trim() === 'Perfetto'))
  check('confetti are drawn (animated variant)', (await rp.locator('.conf i').count()) > 0 && (await rp.locator('.conf').evaluate((e) => getComputedStyle(e).display)) !== 'none')
  await rp.waitForTimeout(3000)
  check('dialog persists without user action', await dialogOpen(rp))
  const trapped = []
  for (let i = 0; i < 4; i++) { await rp.keyboard.press('Tab'); trapped.push(await rp.evaluate(() => { const a = document.activeElement; return !a || a === document.body || !!a.closest('dialog') })) }
  check('Tab never reaches the inert page behind', trapped.every(Boolean), trapped.join())
  check('no horizontal overflow with the dialog at 390 px', !(await overflow(rp)))
  await rp.reload()
  await rp.getByRole('dialog').waitFor()
  check('reload before dismissal shows the dialog again', await dialogOpen(rp))
  await rp.getByRole('button', { name: 'Perfetto' }).click()
  await rp.waitForTimeout(300)
  check('"Perfetto" closes the dialog', !(await dialogOpen(rp)))
  check('the prize trace stays: "Premio riscattato: Caffè E2E"', await rp.getByText('Premio riscattato: Caffè E2E').isVisible())
  await rp.reload()
  await rp.getByText('Richiesta confermata').first().waitFor()
  await rp.waitForTimeout(500)
  check('reload after dismissal: no dialog, trace and approval still there', !(await dialogOpen(rp)) && (await rp.getByText('Premio riscattato: Caffè E2E').count()) === 1)
  check('DB: reward consumed, card at 0', cardCount(cReward.id, fx.venueId) === 0 && (await eventsOf(cReqReward)) === 'redeem:1')

  section('Customer: Esc closes and counts as dismissed')
  const cReqEsc = await openRequest(fx.venueId, cEscape)
  await staffCall(cReqEsc, 'confirm', { stamps: 1 })
  const ep = await pageFor(browser, cEscape.token)
  await ep.goto(`${APP}/r/${cReqEsc}`)
  await ep.getByRole('dialog').waitFor()
  await ep.keyboard.press('Escape')
  await ep.waitForTimeout(300)
  check('Esc closes the dialog', !(await dialogOpen(ep)))
  await ep.reload()
  await ep.getByText('Richiesta confermata').first().waitFor()
  await ep.waitForTimeout(500)
  check('after Esc and reload it does not reappear', !(await dialogOpen(ep)))

  section('Customer: prefers-reduced-motion = sober variant (D10)')
  const cReqRm = await openRequest(fx.venueId, cReduced)
  const rmCtx = await browser.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' })
  await rmCtx.addCookies([{ name: 'sid', value: cReduced.token, url: APP }])
  const rm = await rmCtx.newPage()
  await rm.goto(`${APP}/r/${cReqRm}`)
  await rm.getByText('Premio disponibile').waitFor()
  await staffCall(cReqRm, 'confirm', { stamps: 3 }) // reward + 2 stamps
  await rm.getByRole('dialog').waitFor({ timeout: 8000 })
  check('no confetti, same prize block', (await rm.locator('.conf').evaluate((e) => getComputedStyle(e).display)) === 'none' && /Hai sbloccato: Caffè E2E!/.test(await rm.getByRole('dialog').innerText()))
  check('stamps are "new" but do not move (animation none)', (await rm.locator('.stamp-mark.is-fresh .stamp-body').first().evaluate((e) => getComputedStyle(e).animationName)) === 'none')
  check('no horizontal overflow (reduced motion)', !(await overflow(rm)))
} catch (e) {
  console.error('✘ unexpected error:', e.message)
  try { cleanup() } catch {}
  process.exit(1)
}
await finish(browser)
