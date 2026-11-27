// Customer area (F10): /scan, the visit page (two steps, return from Wallet, bad link), the Profile name flow and the
// confirmation of "Esci" (D32). 360 px, both themes; no horizontal scroll, targets >= 44 px.
//   E2E_APP_URL=http://localhost:<web port> node e2e/customer-area.mjs
import { APP, check, createFixtures, finish, newUser, openBrowser, pageFor, section } from './lib.mjs'

let browser
const audit = async (page, name) => {
  const r = await page.evaluate(() => ({
    hscroll: document.documentElement.scrollWidth > window.innerWidth,
    small: [...document.querySelectorAll('main button, main a, header button, dialog button')]
      .filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.height < 43.5 || b.width < 43.5) })
      .map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)),
  }))
  check(`${name}: no horizontal scroll`, !r.hscroll)
  check(`${name}: tap targets >= 44 px`, r.small.length === 0, r.small.join(' | '))
}

try {
  const fx = createFixtures(0)
  browser = await openBrowser()
  for (const scheme of ['light', 'dark']) {
    section(`360 px, ${scheme}`)
    const user = newUser(`area-${scheme}`)
    const page = await pageFor(browser, user.token, { width: 360, height: 800 })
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
    await page.getByText('Fatto? Ora chiedi il timbro').waitFor()
    check('return from Wallet: does not claim the card was added', (await page.getByText(/card è stata aggiunta:/).count()) === 1 && (await page.getByText(/aggiunta a Google Wallet|card aggiunta/i).count()) === 0)
    await audit(page, 'visit after Wallet')

    await page.goto(`${APP}/v/00000000-0000-0000-0000-000000000000`)
    await page.getByText('Questo link non è valido.').waitFor()
    check('bad link: always a way out', (await page.getByRole('link', { name: 'Vai alla pagina iniziale' }).count()) === 1)
    await audit(page, 'bad link')

    await page.goto(`${APP}/profile`)
    await page.getByRole('button', { name: 'Modifica nome' }).waitFor()
    await page.getByRole('button', { name: 'Modifica nome' }).click()
    check('profile: focus goes into the name field', await page.evaluate(() => document.activeElement?.id === 'display-name'))
    await page.fill('#display-name', 'Al')
    await page.getByRole('button', { name: 'Salva' }).click()
    check('profile: invalid name -> message under the field, focus stays', (await page.getByText('Scrivi almeno 3 caratteri').count()) === 1 && (await page.evaluate(() => document.activeElement?.id)) === 'display-name')
    await page.fill('#display-name', 'Marta Conti')
    await page.getByRole('button', { name: 'Salva' }).click()
    await page.getByText('Nome aggiornato.').waitFor()
    check('profile: saved line stays, focus back on "Modifica nome"', await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Modifica nome'))
    await audit(page, 'profile')

    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('button', { name: 'Esci' }).click()
    await page.locator('dialog[open]').waitFor()
    check('sign-out asks first; focus on the safe button "Resta connesso"', await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Resta connesso'))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    check('Esc keeps the user logged in', page.url().includes('/profile') && (await page.locator('dialog[open]').count()) === 0)
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('button', { name: 'Esci' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Esci' }).click()
    await page.waitForURL(/\/login/)
    check('"Esci" in the dialog signs out', true)
  }
} catch (e) {
  console.error('✘ unexpected error:', e.message)
  process.exitCode = 1
}
await finish(browser)
