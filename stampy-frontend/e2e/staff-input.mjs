// Regression: a quantity typed by keyboard must survive the 3 s queue polling and the clock
// re-render, and Confirm must send exactly that quantity. Before the fix the field snapped
// back to 1 at the next poll (the value lived only in `@change`).
//   npm run dev   (repo root), then from stampy-frontend/:   node e2e/staff-input.mjs
import { check, cleanup, createFixtures, eventsOf, finish, newUser, openBrowser, openRequest, pageFor, section, cardCount, APP } from './lib.mjs'

let browser
try {
  const fx = createFixtures(1)
  const [customer] = fx.customers
  const requestId = await openRequest(fx.venueId, customer)
  browser = await openBrowser()
  const page = await pageFor(browser, fx.staff.token)
  await page.goto(`${APP}/staff/${fx.venueId}`)
  const input = page.getByRole('spinbutton').first()
  await input.waitFor()

  section('Typed quantity is stable')
  await input.click()
  await input.press('Control+A')
  await input.pressSequentially('3')
  // 7 s > two poll rounds (3 s each); the clock re-render also happens every 10 s.
  const seen = new Set()
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(1000)
    seen.add(await input.inputValue())
  }
  check('value stays 3 for 7 s while polling', [...seen].join() === '3', [...seen].join())

  section('Invalid text is never sent silently')
  await input.press('Control+A')
  await input.pressSequentially('60')
  await page.waitForTimeout(3500)
  check('60 stays visible after a poll', (await input.inputValue()) === '60')
  // F11 (D26): primary buttons are never disabled. The tap sends nothing, puts the focus on the quantity field and
  // the message ("Massimo 50.", "Minimo 1.") appears under the buttons (F28: no reserved row).
  const confirmBtn = page.getByRole('button', { name: /^Conferma/ })
  check('Confirm is not disabled (never-disabled primary)', !(await confirmBtn.isDisabled()))
  const rejectBtn = page.getByRole('button', { name: /^Rifiuta/ })
  const cy = async (loc) => { const b = await loc.boundingBox(); return b.y + b.height / 2 }
  const top = async (loc) => (await loc.boundingBox()).y
  // F28: the field is cleared of any message first, so the buttons' position is the "no message" one.
  await input.press('Control+A'); await input.pressSequentially('3'); await input.blur()
  const yConfirm0 = await top(confirmBtn), yReject0 = await top(rejectBtn)
  await input.press('Control+A'); await input.pressSequentially('60')
  let sent = 0
  page.on('request', (r) => r.url().includes('/confirm') && sent++)
  await confirmBtn.click()
  check('tapping Confirm with a bad quantity focuses the field', await input.evaluate((el) => el === document.activeElement))
  check('message "Massimo 50." is shown', await page.getByText('Massimo 50.').isVisible())
  const msg = page.locator('.queue-msg')
  check('F28: the message is below the buttons', (await top(msg)) > (await top(rejectBtn)))
  check('F28: the message is announced (role=alert) and the field points at it', (await msg.getAttribute('role')) === 'alert' && (await input.getAttribute('aria-describedby')) === (await msg.getAttribute('id')))
  check('F28: invalid message does not move Conferma / Rifiuta', Math.abs((await top(confirmBtn)) - yConfirm0) <= 1 && Math.abs((await top(rejectBtn)) - yReject0) <= 1, `${yConfirm0}/${yReject0} -> ${await top(confirmBtn)}/${await top(rejectBtn)}`)
  const minusBtn = page.getByRole('button', { name: /in meno/ }), plusBtn = page.getByRole('button', { name: /in più/ })
  check('F28: − and + share the input vertical centre (±1 px)', Math.abs((await cy(minusBtn)) - (await cy(input))) <= 1 && Math.abs((await cy(plusBtn)) - (await cy(input))) <= 1, `${await cy(minusBtn)}/${await cy(input)}/${await cy(plusBtn)}`)
  check('F28: fixed label "prodotti consumati" below the input, no "premio compreso"', (await page.getByText('prodotti consumati', { exact: true }).count()) === 1 && (await page.getByText(/premio compreso/).count()) === 0)
  await input.press('Control+A')
  await input.pressSequentially('0')
  await confirmBtn.click()
  check('message "Minimo 1." is shown', await page.getByText('Minimo 1.').isVisible())
  await page.waitForTimeout(4500) // longer than the undo window: a tap that sent nothing must not fire later
  check('nothing was sent for an invalid quantity', sent === 0, String(sent))

  section('Confirm sends the typed value')
  await input.press('Control+A')
  await input.pressSequentially('3')
  const body = page.waitForRequest((r) => r.url().includes('/confirm') && r.method() === 'POST')
  await page.getByRole('button', { name: /^Conferma/ }).click()
  // D27: the call is delayed by 4 s so "Annulla" can cancel it.
  await page.getByText(/^Confermo 3 prodotti/).waitFor()
  check('"Annulla" is offered before the call leaves', (await page.getByRole('button', { name: /^Annulla/ }).count()) === 1)
  check('no stamp recorded during the undo window', (await eventsOf(requestId)) === '')
  check('request body is {stamps: 3}', (await body).postData() === '{"stamps":3}', (await body).postData() ?? '')
  await page.getByText(/^Confermata/).first().waitFor({ timeout: 8000 })
  check('DB: 1 stamp event of quantity 3', (await eventsOf(requestId)) === 'stamp:3', await eventsOf(requestId))
  check('DB: card at 3 stamps', cardCount(customer.id, fx.venueId) === 3)

  // Tablet/desktop (F13-2): the stepper and the buttons live in the detail, bigger; the same rules hold there.
  for (const [width, height] of [[1024, 768], [1440, 900]]) {
    section(`Detail of the selected request at ${width} px (F13-2)`)
    const other = newUser(`wide${width}`)
    const reqW = await openRequest(fx.venueId, other)
    const ctx = await browser.newContext({ viewport: { width, height } })
    await ctx.addCookies([{ name: 'sid', value: fx.staff.token, url: APP }])
    const w = await ctx.newPage()
    await w.goto(`${APP}/staff/${fx.venueId}`)
    const detail = w.locator('#queue-detail')
    const field = detail.getByRole('spinbutton')
    await field.waitFor()
    await w.waitForTimeout(500)
    await field.click(); await field.press('Control+A'); await field.pressSequentially('3')
    await w.waitForTimeout(3500)
    check(`${width}: typed 3 survives a poll in the detail`, (await field.inputValue()) === '3')
    const conf = detail.getByRole('button', { name: /^Conferma/ }), rej = detail.getByRole('button', { name: /^Rifiuta/ })
    await field.blur()
    const y0 = [await top(conf), await top(rej)]
    await field.press('Control+A'); await field.pressSequentially('60')
    await conf.click()
    check(`${width}: bad quantity: the field gets the focus and "Massimo 50." appears below the buttons`, (await field.evaluate((el) => el === document.activeElement)) && (await top(detail.locator('.queue-msg'))) > (await top(rej)))
    check(`${width}: the message does not move Conferma / Rifiuta`, Math.abs((await top(conf)) - y0[0]) <= 1 && Math.abs((await top(rej)) - y0[1]) <= 1, `${y0} -> ${await top(conf)}/${await top(rej)}`)
    await field.press('Control+A'); await field.pressSequentially('2')
    const sentBody = w.waitForRequest((r) => r.url().includes(`/requests/${reqW}/confirm`) && r.method() === 'POST')
    await conf.click()
    check(`${width}: request body is {stamps: 2}`, (await sentBody).postData() === '{"stamps":2}', (await sentBody).postData() ?? '')
    await detail.getByText(/^Confermata/).waitFor({ timeout: 8000 })
    check(`${width}: DB: 1 stamp event of quantity 2`, (await eventsOf(reqW)) === 'stamp:2', await eventsOf(reqW))
    await ctx.close()
  }
} catch (e) {
  console.error('✘ unexpected error:', e.message)
  try { cleanup() } catch {}
  process.exit(1)
}
await finish(browser)
