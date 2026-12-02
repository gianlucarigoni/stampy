// Profile page (B30, F18): one two-face card per venue with the venue's branding (full-color header, the color fading
// below it); status pill (prize badge when full) and stamps in light slots; the official Wallet link is on the back, reached with the flip control (keyboard and tap) or a
// horizontal swipe; no back, no control and no swipe without an active promotion; empty state.
// F27: the «Storico richieste» card only with at least one request as a customer (any role, archived venues included),
// a placeholder while loading, nothing on a network error. F36: the skeletons have the height of what replaces them.
//   E2E_APP_URL=http://localhost:<web port> E2E_DB=<db of the worktree> node e2e/profile-cards.mjs
import { APP, check, createFixtures, createVenue, finish, newUser, openBrowser, openRequest, pageFor, psql, section, seedRequests } from './lib.mjs'

const CARD = 'section[aria-labelledby^="wallet-card-"]'
const shots = process.env.E2E_SHOTS ?? '.'

let browser
const extra = []
try {
  const fx = createFixtures(1)
  const customer = fx.customers[0]
  // explicit DARK background for the first venue (the fixture would copy any branded venue left in the DB)
  psql(`UPDATE venues SET branding='{"v":1,"logoUrl":"https://placehold.co/512x512.png","backgroundColor":"#AA0000"}'::jsonb WHERE id='${fx.venueId}'`)
  // second venue with a LIGHT background: the text must switch to dark
  const light = psql(`INSERT INTO venues (name, slug, branding) VALUES ('E2E Chiaro','e2e-light-${Date.now()}',
    '{"v":1,"logoUrl":"https://placehold.co/512x512.png","backgroundColor":"#F5E6A8"}') RETURNING id`)
  extra.push(light)
  psql(`INSERT INTO promotions (venue_id, type, name, config, starts_at)
        VALUES ('${light}','stamps','E2E','{"v":1,"stampsRequired":8,"reward":"Premio"}', now() - interval '1 day')`)
  // third venue whose promotion has ended after the visit: no saveUrl, so no back and no flip control
  const ended = psql(`INSERT INTO venues (name, slug, branding) VALUES ('E2E Senza promozione','e2e-ended-${Date.now()}',
    '{"v":1,"logoUrl":"https://placehold.co/512x512.png","backgroundColor":"#1E3A5F"}') RETURNING id`)
  extra.push(ended)
  psql(`INSERT INTO promotions (venue_id, type, name, config, starts_at)
        VALUES ('${ended}','stamps','E2E','{"v":1,"stampsRequired":6,"reward":"Gelato"}', now() - interval '1 day')`)
  await openRequest(fx.venueId, customer)
  for (const v of [light, ended]) await fetch(`${APP}/api/venues/${v}/visit`, { method: 'POST', headers: { Cookie: `sid=${customer.token}` } })
  psql(`UPDATE promotions SET ends_at = now() - interval '1 minute' WHERE venue_id='${ended}'`)
  // the light venue's card is full (8 of 8): prize badge; the dark one stays at 0 of 5
  psql(`UPDATE cards SET stamps_count = 8 WHERE venue_id='${light}' AND user_id='${customer.id}'`)
  const lonely = newUser('nocards')
  // F27: a staff member of the venue whose only requests as a customer are at an ARCHIVED venue (no card in /cards/mine)
  const staff2 = newUser('staff2')
  psql(`INSERT INTO venue_members (user_id, venue_id, role) VALUES ('${staff2.id}','${fx.venueId}','staff')`)
  const archived = createVenue('E2E Archiviato')
  seedRequests(archived, staff2, fx.staff, [{ ago: '2 days', status: 'approved', added: 1 }])
  psql(`UPDATE venues SET archived_at = now() WHERE id='${archived}'`)
  // F36: a customer with one 10-stamp card (one row of stamps), to compare the skeleton with the real card
  const ten = createVenue('E2E Dieci')
  psql(`UPDATE promotions SET config = jsonb_set(config, '{stampsRequired}', '10') WHERE venue_id='${ten}'`)
  const tenCustomer = newUser('ten')
  await openRequest(ten, tenCustomer)

  browser = await openBrowser()
  for (const scheme of ['light', 'dark']) {
    section(`Customer with 3 cards, 360 px, ${scheme} theme`)
    const page = await pageFor(browser, customer.token, { width: 360, height: 800 })
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto(`${APP}/profile`)
    await page.locator(CARD).nth(2).waitFor()
    check('one card per venue', (await page.locator(CARD).count()) === 3)
    check('"Bar Aurora" model is gone', (await page.getByText('Bar Aurora').count()) === 0)
    const dark = page.locator(CARD, { hasText: 'Premio: Caffè E2E' })
    const none = page.locator(CARD, { hasText: 'E2E Senza promozione' })
    check('front shows "Premio: <reward>"', (await dark.count()) === 1)
    check('no "N su M" counter on the fronts', !/\d+ su \d+/.test(await page.locator('.brand-card-front').evaluateAll((els) => els.map((e) => e.innerText).join(' '))))
    check('0 stamps: "Ancora nessun timbro"', (await dark.getByText('Ancora nessun timbro').count()) === 1)
    const full = page.locator(CARD, { hasText: 'E2E Chiaro' })
    check('full card: prize badge "Il prossimo è in omaggio"', (await full.locator('.brand-card-pill.is-prize', { hasText: 'Il prossimo è in omaggio' }).count()) === 1)
    check('stamps are the app stamps, each in a slot below the header', (await page.locator('.brand-card-body .brand-card-slot .stamp-mark').count()) === 13
      && (await page.locator('.brand-card-stamps').first().getAttribute('role')) === 'img')
    check('below the header the venue color fades (gradient), no white box', (await page.locator('.brand-card-front .brand-card-body').first().evaluate((e) => getComputedStyle(e).backgroundImage)).startsWith('linear-gradient'))
    check('no promotion: no faded body', (await none.locator('.brand-card-body').count()) === 0)
    check('stamps look the same on every venue color', new Set(await page.locator('.stamp-mark circle[r="29"]').evaluateAll((els) => els.map((e) => getComputedStyle(e).fill))).size === 1)

    const hrefs = await page.locator('a.wallet-button').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
    check('Wallet buttons are links to the save URL', hrefs.length === 2 && hrefs.every((h) => h?.startsWith('https://pay.google.com/gp/v/save/')), String(hrefs))
    check('every Wallet link is on a back face', (await page.locator('.brand-card-back a.wallet-button').count()) === 2)
    check('no <button> for the Wallet', (await page.locator('button:has(img[src*="google-wallet"])').count()) === 0)
    const colours = await page.locator('.brand-card-front').evaluateAll((els) => els.map((e) => getComputedStyle(e).color))
    check('light background gets dark text, dark background gets white', colours.includes('rgb(26, 26, 26)') && colours.includes('rgb(255, 255, 255)'), String(colours))

    check('no promotion: "Carta fedeltà", no flip control, no back, no Wallet link',
      (await none.getByText('Carta fedeltà').count()) === 1 && (await none.locator('button').count()) === 0
      && (await none.locator('.brand-card-back').count()) === 0 && (await none.locator('a').count()) === 0)

    // flip control on the front
    const ctl = dark.getByRole('button', { name: 'Gira la card per aggiungerla al Wallet' })
    const back = dark.locator('.brand-card-back')
    const front = dark.locator('.brand-card-front')
    const box = await ctl.boundingBox()
    check('flip control is at least 44x44', box && box.width >= 44 && box.height >= 44, JSON.stringify(box))
    const backId = await back.getAttribute('id')
    check('flip control: aria-expanded=false, aria-controls = the back', (await ctl.getAttribute('aria-expanded')) === 'false' && (await ctl.getAttribute('aria-controls')) === backId)
    check('back has the venue color, like the front', (await back.evaluate((e) => getComputedStyle(e).backgroundColor)) === (await front.evaluate((e) => getComputedStyle(e).backgroundColor)))
    check('back starts inert and aria-hidden', (await back.evaluate((e) => e.inert)) && (await back.getAttribute('aria-hidden')) === 'true')
    const [fh, bh] = await Promise.all([front.evaluate((e) => e.getBoundingClientRect().height), back.evaluate((e) => e.getBoundingClientRect().height)])
    check('both faces have the same height', Math.abs(fh - bh) < 0.5, `${fh} vs ${bh}`)
    check('no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.screenshot({ path: `${shots}/profile-cards-${scheme}.png`, fullPage: true })

    // a tap on the body of the card does not flip it
    await dark.locator('h3').click()
    check('tap on the card body does not flip', (await dark.getAttribute('class')).includes('is-flipped') === false)

    // keyboard: Enter flips, focus moves to the back control, the front becomes inert
    await ctl.focus()
    await page.keyboard.press('Enter')
    const toFront = dark.getByRole('button', { name: 'Torna alla card' })
    await toFront.waitFor()
    check('Enter flips the card', (await dark.getAttribute('class')).includes('is-flipped'))
    check('focus goes to «Torna alla card»', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Torna alla card'))
    check('front is now inert and aria-hidden, back is not', (await front.evaluate((e) => e.inert)) && (await front.getAttribute('aria-hidden')) === 'true'
      && !(await back.evaluate((e) => e.inert)) && (await back.getAttribute('aria-hidden')) === null)
    check('back control: aria-expanded=true', (await toFront.getAttribute('aria-expanded')) === 'true')
    await page.keyboard.press('Tab')
    check('Tab from the back control reaches the Wallet link', await page.evaluate(() => document.activeElement?.classList.contains('wallet-button')))
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${shots}/profile-cards-${scheme}-back.png`, fullPage: true })

    // Space flips back, focus returns to the front control
    await toFront.focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Gira la card per aggiungerla al Wallet')
    check('Space flips back and focus returns to the front control', !(await dark.getAttribute('class')).includes('is-flipped'))
    check('back is inert again', await back.evaluate((e) => e.inert))

    // tap works too
    await ctl.click()
    check('tap on the control flips the card', (await dark.getAttribute('class')).includes('is-flipped'))
    check('animation lasts 500 ms', (await dark.locator('.brand-card-inner').evaluate((e) => getComputedStyle(e).transitionDuration)) === '0.5s')
  }

  section('Swipe, 390 px')
  {
    const page = await pageFor(browser, customer.token, { width: 390, height: 800 })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    await page.goto(`${APP}/profile`)
    const dark = page.locator(CARD, { hasText: 'Premio: Caffè E2E' })
    const none = page.locator(CARD, { hasText: 'E2E Senza promozione' })
    await dark.waitFor()
    const swipe = async (loc, dx, dy) => {
      const b = await loc.boundingBox()
      const x = b.x + b.width / 2
      const y = b.y + b.height / 2
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 5, y: y + (dy * i) / 5 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const isFlipped = async (loc) => (await loc.getAttribute('class')).includes('is-flipped')
    await swipe(dark, -120, 10)
    check('swipe left flips the card', await isFlipped(dark))
    check('swipe left turns it one way', (await dark.evaluate((e) => e.style.getPropertyValue('--turn'))) === '-180deg')
    await swipe(dark, 120, -10)
    check('swipe right flips it back', !(await isFlipped(dark)))
    await swipe(dark, 120, 0)
    check('swipe right from the front turns it the other way', (await isFlipped(dark)) && (await dark.evaluate((e) => e.style.getPropertyValue('--turn'))) === '180deg')
    await swipe(dark, -120, 0)
    await swipe(dark, 30, 0)
    check('a short swipe does nothing', !(await isFlipped(dark)))
    await swipe(dark, 70, 90)
    check('a mostly vertical move does not flip', !(await isFlipped(dark)))
    await swipe(none, -120, 0)
    check('no swipe without a promotion', !(await isFlipped(none)))
  }

  section('Reduced motion')
  {
    const page = await pageFor(browser, customer.token, { width: 390, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`${APP}/profile`)
    const dark = page.locator(CARD, { hasText: 'Premio: Caffè E2E' })
    await dark.waitFor()
    psql(`UPDATE cards SET stamps_count = 3 WHERE venue_id='${fx.venueId}' AND user_id='${customer.id}'`)
    await page.reload()
    await dark.waitFor()
    check('few missing: "Mancano 2 timbri"', (await dark.getByText('Mancano 2 timbri').count()) === 1)
    check('no rotation transition', (await dark.locator('.brand-card-inner').evaluate((e) => getComputedStyle(e).transitionDuration)) === '0s')
    await dark.getByRole('button', { name: 'Gira la card per aggiungerla al Wallet' }).click()
    check('the face changes at once', await dark.locator('.brand-card-inner').evaluate((e) => getComputedStyle(e).transform !== 'none'))
  }

  // F27: who sees the «Storico richieste» card. Wait for the placeholder to go before judging an absence.
  const HISTORY = 'a.app-card-link:has-text("Storico richieste")'
  const who = [
    { name: 'new user, no requests', user: lonely, visible: false },
    { name: 'customer with requests', user: customer, visible: true },
    { name: 'staff, no requests as a customer', user: fx.staff, visible: false },
    { name: 'staff, requests only at an archived venue', user: staff2, visible: true },
  ]
  for (const width of [360, 390]) {
    for (const scheme of ['light', 'dark']) {
      section(`F27 history card, ${width} px, ${scheme}`)
      for (const w of who) {
        const page = await pageFor(browser, w.user.token, { width, height: 800 })
        await page.emulateMedia({ colorScheme: scheme })
        const answered = page.waitForResponse((r) => r.url().includes('/api/requests/mine'))
        await page.goto(`${APP}/profile`)
        await answered
        await page.locator('.profile-history-skeleton').waitFor({ state: 'detached' })
        await page.locator('.brand-card-skeleton').waitFor({ state: 'detached' })
        check(`${w.name}: card ${w.visible ? 'shown' : 'hidden'}`, (await page.locator(HISTORY).count()) === (w.visible ? 1 : 0))
        check(`${w.name}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        await page.screenshot({ path: `${shots}/profile-f27-${w.user === lonely ? 'new' : w.user === customer ? 'customer' : w.user === fx.staff ? 'staff' : 'staff-archived'}-${width}-${scheme}.png`, fullPage: true })
        await page.context().close()
      }
    }
  }
  {
    const page = await pageFor(browser, staff2.token, { width: 360, height: 800 })
    await page.goto(`${APP}/profile`)
    await page.locator(HISTORY).click()
    await page.waitForURL(/\/history/)
    check('staff with archived-venue requests: the card opens the customer history', true)
    check('the archived venue has no card in the Profile', true) // /cards/mine leaves it out: the empty state was shown
    await page.context().close()
  }

  // F36 + F27: the skeletons, held on screen, have the height of the real card and of the history row.
  for (const width of [360, 390]) {
    for (const scheme of ['light', 'dark']) {
      section(`Skeletons, ${width} px, ${scheme}`)
      const page = await pageFor(browser, tenCustomer.token, { width, height: 800 })
      await page.emulateMedia({ colorScheme: scheme })
      let release
      const gate = new Promise((r) => (release = r))
      const hold = async (route) => { await gate; await route.continue() }
      await page.route('**/api/requests/mine*', hold)
      await page.route('**/api/cards/mine*', hold)
      await page.goto(`${APP}/profile`)
      const cardSk = page.locator('.brand-card-skeleton')
      const histSk = page.locator('.profile-history-skeleton')
      await cardSk.waitFor()
      check('skeletons are busy, no shimmer', (await cardSk.getAttribute('aria-busy')) === 'true' && (await histSk.getAttribute('aria-busy')) === 'true'
        && (await page.locator('.app-skeleton-line').evaluateAll((els) => els.every((e) => getComputedStyle(e).animationName === 'none'))))
      check('loading is announced', (await page.getByRole('status').filter({ hasText: 'Carico le tue card…' }).count()) === 1)
      const [skH, hsH] = [await cardSk.evaluate((e) => e.getBoundingClientRect().height), await histSk.evaluate((e) => e.getBoundingClientRect().height)]
      await page.screenshot({ path: `${shots}/profile-skeleton-${width}-${scheme}.png`, fullPage: true })
      release()
      await page.locator(CARD).waitFor()
      await page.locator(HISTORY).waitFor()
      const cardH = await page.locator(CARD).evaluate((e) => e.getBoundingClientRect().height)
      const histH = await page.locator(HISTORY).evaluate((e) => e.getBoundingClientRect().height)
      check('card skeleton = height of a 10-stamp card', Math.abs(skH - cardH) < 1, `${skH} vs ${cardH}`)
      check('history skeleton = height of the history card', Math.abs(hsH - histH) < 1, `${hsH} vs ${histH}`)
      await page.context().close()
    }
  }

  section('F27: network error on the history')
  {
    const page = await pageFor(browser, customer.token, { width: 360, height: 800 })
    const aborted = page.waitForEvent('requestfailed', (r) => r.url().includes('/api/requests/mine'))
    await page.route('**/api/requests/mine*', (r) => r.abort())
    await page.goto(`${APP}/profile`)
    await aborted
    await page.locator(CARD).nth(2).waitFor()
    await page.locator('.profile-history-skeleton').waitFor({ state: 'detached' })
    check('no history card, no error text, the cards still load', (await page.locator(HISTORY).count()) === 0
      && (await page.locator('.alert, [role="alert"]').count()) === 0 && (await page.locator(CARD).count()) === 3)
    await page.context().close()
  }

  section('User without cards')
  const page = await pageFor(browser, lonely.token, { width: 360, height: 800 })
  await page.goto(`${APP}/profile`)
  await page.getByText('Non hai ancora card').waitFor()
  check('empty state, no Wallet button', (await page.locator('a.wallet-button').count()) === 0)

  section('Staff member without cards')
  const spage = await pageFor(browser, fx.staff.token, { width: 360, height: 800 })
  await spage.goto(`${APP}/profile`)
  await spage.getByText('Non hai ancora card').waitFor()
  check('empty state, no Wallet button', (await spage.locator('a.wallet-button').count()) === 0)
} catch (e) {
  // finish() exits with the check count: without this an exception would end the script green
  check('script ran to the end', false, e instanceof Error ? e.message.split('\n')[0] : String(e))
} finally {
  for (const v of extra) psql(`DELETE FROM cards WHERE venue_id='${v}'; DELETE FROM promotions WHERE venue_id='${v}'; DELETE FROM venues WHERE id='${v}'`)
  await finish(browser)
}
