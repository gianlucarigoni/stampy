// Customer area (F10): /scan, the visit page (two steps, return from Wallet, bad link), the Profile name flow and the
// confirmation of "Esci" (D32). Both themes; no horizontal scroll, targets >= 44 px.
// Width: 360 px, or E2E_WIDTH (T15). From 768 the header shows the entries as links, below they are in the «Menu».
//   E2E_APP_URL=http://localhost:<web port> [E2E_WIDTH=1180] node e2e/customer-area.mjs
import { APP, check, createFixtures, finish, newUser, openBrowser, pageFor, psql, section } from './lib.mjs'

const WIDTH = Number(process.env.E2E_WIDTH || 360)
if (!Number.isInteger(WIDTH) || WIDTH <= 0) throw new Error(`E2E_WIDTH must be a width in px, got "${process.env.E2E_WIDTH}"`)
const WIDE = WIDTH >= 768 // `TABLET_UP` (48em) of the app
const VIEWPORT = { width: WIDTH, height: 800 }

// The header entries: dropdown items of the «Menu» below 768, links and «Esci» in the bar from 768.
const openMenu = async (page) => {
  if (!WIDE) await page.getByRole('button', { name: 'Menu' }).click()
}
// From 768 only the rendered entries count; between 768 and 992 staff labels are visually hidden, hence `textContent`.
const menuEntries = (page) =>
  WIDE
    ? page.locator('header nav .app-nav-item').evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0).map((e) => e.querySelector('span')?.textContent.trim()))
    : page.locator('#app-menu .dropdown-item').allInnerTexts().then((t) => t.map((x) => x.trim()))

let browser
const TARGETS = 'main button, main a, header button, header nav a, dialog button'
// T11: measure only a settled page. A target sized by its image (the Wallet badge: `height: auto`) is only
// its 8 px padding on each side until the SVG has loaded, so wait until every image inside a target is done (loaded or
// failed: a broken one must still be measured, small) and the targets' boxes are the same on two consecutive frames.
// The predicate runs once per frame (polling 'raf') and must be synchronous: a returned Promise is truthy and would end
// the wait at once. If it never settles, measure anyway: the check then shows what is wrong.
const settled = async (page) => {
  await page.evaluate(() => delete window.__e2eBoxes)
  return page
    .waitForFunction(
      (sel) => {
        const targets = [...document.querySelectorAll(sel)]
        const loaded = targets.every((e) => [...e.querySelectorAll('img')].every((i) => i.complete))
        const boxes = loaded ? targets.map((e) => { const b = e.getBoundingClientRect(); return `${b.width}x${b.height}` }).join() : null
        const same = boxes !== null && boxes === window.__e2eBoxes
        window.__e2eBoxes = boxes
        return same
      },
      TARGETS,
      { polling: 'raf', timeout: 10_000 },
    )
    .then(() => '', () => ' [not settled after 10 s]')
}
const audit = async (page, name) => {
  const note = await settled(page)
  const r = await page.evaluate((sel) => ({
    hscroll: document.documentElement.scrollWidth > window.innerWidth,
    small: [...document.querySelectorAll(sel)]
      .filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.height < 43.5 || b.width < 43.5) })
      .map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)),
  }), TARGETS)
  check(`${name}: no horizontal scroll`, !r.hscroll)
  check(`${name}: tap targets >= 44 px`, r.small.length === 0, r.small.join(' | ') + note)
}

try {
  const fx = createFixtures(0)
  browser = await openBrowser()
  for (const scheme of ['light', 'dark']) {
    section(`${WIDTH} px, ${scheme}`)
    const user = newUser(`area-${scheme}`)
    const page = await pageFor(browser, user.token, VIEWPORT)
    await page.emulateMedia({ colorScheme: scheme })
    await page.route('https://pay.google.com/**', (r) => r.abort()) // the save link opens in a new tab: no network

    await page.goto(`${APP}/scan`)
    await page.getByRole('heading', { level: 1, name: 'Avvicina il telefono al tag o inquadra il QR' }).waitFor()
    check('/scan: three steps', (await page.locator('.steps-timeline .step').count()) === 3)
    await audit(page, '/scan')

    await page.goto(`${APP}/v/${fx.venueId}`)
    await page.getByText('La tua card è pronta').waitFor()
    check('visit: two numbered steps, Wallet then request', (await page.locator('.visit-steps .step').count()) === 2)
    check('visit: official badge is a link, not a button', (await page.locator('a.wallet-button').count()) === 1 && (await page.locator('button:has(img[src*="google-wallet"])').count()) === 0)
    check('visit: code in groups', (await page.locator('.public-code span').count()) === 2)
    await audit(page, 'visit')
    await page.locator('a.wallet-button').click()
    await page.getByText('Fatto? Ora richiedi il timbro').waitFor()
    check('return from Wallet: does not claim the card was added', (await page.getByText('Controlla in Google Wallet che la card ci sia.').count()) === 1 && (await page.getByText(/aggiunta a Google Wallet|card aggiunta/i).count()) === 0)
    await audit(page, 'visit after Wallet')

    // F23: "Richiedi di nuovo" only when /r/:id was entered from the visit flow (router state): a reload keeps it,
    // a new tab (no state) does not show it. Its own customer: `user` must keep a card with no requests (F27 below).
    const visitor = newUser(`area-f23-${scheme}`)
    const vpage = await pageFor(browser, visitor.token, VIEWPORT)
    await vpage.emulateMedia({ colorScheme: scheme })
    await vpage.route('https://pay.google.com/**', (r) => r.abort())
    await vpage.goto(`${APP}/v/${fx.venueId}`)
    await vpage.getByText('La tua card è pronta').waitFor()
    await vpage.getByRole('button', { name: 'Richiedi il timbro' }).click()
    await vpage.waitForURL(/\/r\//)
    const reqId = vpage.url().split('/r/')[1]
    await vpage.getByRole('heading', { name: 'Aspettiamo la conferma dello staff' }).waitFor()
    psql(`UPDATE stamp_requests SET status='rejected', resolved_at=now(), resolved_by='${fx.staff.id}' WHERE id='${reqId}' AND status='pending'`)
    await vpage.getByText('Richiesta non confermata').waitFor()
    check('from the visit: "Richiedi di nuovo" present, no "Indietro"', (await vpage.getByRole('button', { name: 'Richiedi di nuovo' }).count()) === 1 && (await vpage.getByRole('button', { name: 'Indietro' }).count()) === 0)
    await audit(vpage, 'rejected from the visit')
    await vpage.reload()
    await vpage.getByText('Richiesta non confermata').waitFor()
    check('from the visit, after a reload: "Richiedi di nuovo" still there', (await vpage.getByRole('button', { name: 'Richiedi di nuovo' }).count()) === 1)
    const tab = await pageFor(browser, visitor.token, VIEWPORT)
    await tab.goto(`${APP}/r/${reqId}`)
    await tab.getByText('Richiesta non confermata').waitFor()
    check('same request in a new tab: no "Richiedi di nuovo"', (await tab.getByRole('button', { name: 'Richiedi di nuovo' }).count()) === 0 && (await tab.getByText('Per una nuova richiesta avvicina il telefono al tag o inquadra il QR del locale.').count()) === 1)
    await tab.context().close()
    await vpage.getByRole('button', { name: 'Richiedi di nuovo' }).click()
    await vpage.waitForURL(`**/v/${fx.venueId}`)
    check('"Richiedi di nuovo" goes back to the visit page of that venue', true)
    await vpage.context().close()

    await page.goto(`${APP}/v/00000000-0000-0000-0000-000000000000`)
    await page.getByText('Link non valido').waitFor()
    check('bad link: always a way out', (await page.getByRole('link', { name: 'Vai alla pagina iniziale' }).count()) === 1)
    await audit(page, 'bad link')

    const answered = page.waitForResponse((r) => r.url().includes('/api/requests/mine'))
    await page.goto(`${APP}/profile`)
    await answered
    const pencil = page.getByRole('button', { name: 'Modifica nome' })
    await pencil.waitFor()
    check('profile: pencil is 44x44 and the inline form / deletion are gone', await page.evaluate(() => {
      const b = document.querySelector('button[aria-label="Modifica nome"]').getBoundingClientRect()
      return Math.round(b.width) === 44 && Math.round(b.height) === 44 && !document.querySelector('#display-name') && !/Elimina/.test(document.body.innerText)
    }))
    await page.locator('.profile-history-skeleton').waitFor({ state: 'detached' })
    check('profile: a card but no requests, so no «Le tue richieste» (F27)', (await page.getByText('Le tue richieste').count()) === 0)
    await audit(page, 'profile')
    await pencil.click()
    await page.getByRole('dialog', { name: 'Modifica nome' }).waitFor()
    check('modal: focus goes into the name field', await page.evaluate(() => document.activeElement?.id === 'display-name'))
    await audit(page, 'modal')
    await page.fill('#display-name', 'Al')
    await page.getByRole('dialog').getByRole('button', { name: 'Salva' }).click()
    check('modal: invalid name -> message under the field, focus stays, modal open', (await page.getByText('Scrivi almeno 3 caratteri').count()) === 1 && (await page.evaluate(() => document.activeElement?.id)) === 'display-name' && (await page.locator('dialog[open]').count()) === 1)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    check('modal: Esc closes without saving, focus back on the pencil', (await page.locator('dialog[open]').count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Modifica nome' && (await page.getByRole('heading', { level: 1, name: 'E2E' }).count()) === 1)
    await pencil.click()
    check('modal: reopens with the saved name, not the discarded text', (await page.inputValue('#display-name')) === 'E2E')
    await page.getByRole('dialog').getByRole('button', { name: 'Annulla' }).click()
    check('modal: "Annulla" closes it', (await page.locator('dialog[open]').count()) === 0)
    await pencil.click()
    await page.mouse.click(5, 5) // the backdrop
    await page.waitForTimeout(250)
    check('modal: a click on the backdrop closes it', (await page.locator('dialog[open]').count()) === 0)
    await pencil.click()
    await page.fill('#display-name', 'Marta Conti')
    await page.getByRole('dialog').getByRole('button', { name: 'Salva' }).click()
    await page.getByText('Nome aggiornato.').waitFor()
    check('profile: saved line stays, new name in the header, focus back on the pencil', (await page.getByRole('heading', { level: 1, name: 'Marta Conti' }).count()) === 1 && (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Modifica nome')

    // Menu: Profilo · Impostazioni · Esci
    await openMenu(page)
    const entries = await menuEntries(page)
    check('customer menu: Profilo, Impostazioni, Esci (no history entry)', JSON.stringify(entries) === JSON.stringify(['Profilo', 'Impostazioni', 'Esci']), JSON.stringify(entries))
    await audit(page, 'menu')
    await page.getByRole('link', { name: 'Impostazioni', exact: true }).click()
    await page.getByRole('heading', { level: 1, name: 'Impostazioni' }).waitFor()
    await page.getByRole('link', { name: 'Elimina account' }).waitFor() // after the roles are known
    check('settings: name shown, "Cambia nome" and "Elimina account" present', (await page.getByText('Marta Conti', { exact: true }).count()) === 1 && (await page.getByRole('button', { name: 'Cambia nome' }).count()) === 1 && (await page.getByRole('link', { name: 'Elimina account' }).count()) === 1)
    await audit(page, 'settings')
    await page.getByRole('button', { name: 'Cambia nome' }).click()
    await page.getByRole('dialog', { name: 'Modifica nome' }).waitFor()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    check('settings: Esc closes the modal, focus back on "Cambia nome"', (await page.locator('dialog[open]').count()) === 0 && (await page.evaluate(() => document.activeElement?.textContent?.trim())) === 'Cambia nome')
    await page.getByRole('button', { name: 'Cambia nome' }).click()
    await page.fill('#display-name', 'Marta Rossi')
    await page.getByRole('dialog').getByRole('button', { name: 'Salva' }).click()
    await page.getByText('Nome aggiornato.').waitFor()
    check('settings: saved, name updated, focus back on "Cambia nome"', (await page.getByText('Marta Rossi', { exact: true }).count()) === 1 && (await page.evaluate(() => document.activeElement?.textContent?.trim())) === 'Cambia nome')
    await page.getByRole('button', { name: 'Indietro' }).click()
    await page.waitForURL('**/scan')
    check('settings: "Indietro" goes back to where the area was entered', true)
    await page.goto(`${APP}/profile`)
    await pencil.waitFor()

    await openMenu(page)
    await page.getByRole('button', { name: 'Esci' }).click()
    await page.locator('dialog[open]').waitFor()
    check('sign-out asks first; focus on the safe button "Resta connesso"', await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Resta connesso'))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    check('Esc keeps the user logged in', page.url().includes('/profile') && (await page.locator('dialog[open]').count()) === 0)
    await openMenu(page)
    await page.getByRole('button', { name: 'Esci' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Esci' }).click()
    await page.waitForURL(/\/login/)
    check('"Esci" in the dialog signs out', true)
  }

  section('Staff menu (inside a venue)')
  const staffPage = await pageFor(browser, fx.staff.token, VIEWPORT)
  await staffPage.goto(`${APP}/staff/${fx.venueId}`)
  await openMenu(staffPage)
  await staffPage.getByRole('link', { name: 'Storico locale' }).waitFor()
  // From 768 the bar also has «Coda», and «Storico locale» sits next to it on the left.
  const staffWant = WIDE ? ['Coda', 'Storico locale', 'Profilo', 'Impostazioni', 'Esci'] : ['Profilo', 'Storico locale', 'Impostazioni', 'Esci']
  const staffEntries = await menuEntries(staffPage)
  check(`staff menu: ${staffWant.join(', ')}`, JSON.stringify(staffEntries) === JSON.stringify(staffWant), JSON.stringify(staffEntries))
  await staffPage.getByRole('link', { name: 'Impostazioni', exact: true }).click()
  await staffPage.getByText('non può essere eliminato da qui').waitFor()
  check('staff settings: no delete button, a warning instead', (await staffPage.getByRole('link', { name: 'Elimina account' }).count()) === 0)
  await staffPage.getByRole('button', { name: 'Indietro' }).click()
  await staffPage.waitForURL(`**/staff/${fx.venueId}`)
  check('staff settings: "Indietro" returns to the queue', true)
} catch (e) {
  console.error('✘ unexpected error:', e.message)
  process.exitCode = 1
}
await finish(browser)
