# Report: f19 — F19 — Login: bottone Google, opzioni di renderButton

- **Issue:** #101
- **Branch:** feat/f19-google-button
- **Data:** 2026-12-02

## Obiettivo

Restare sul bottone ufficiale di Google Identity Services (`renderButton`, scelta A del proprietario) e usarne al meglio
le opzioni: testo «Continua con Google» in italiano indipendente dalla lingua del browser, varianti di `shape` ×
`logo_alignment` in chiaro e scuro a 360 e 390 px da far scegliere al proprietario, altezza reale dell'iframe annotata
per F15. Solo frontend, fuori dal TDD.

## Scelta del proprietario (2026-12-02)

**B + `outline_dark`**: `shape: 'rectangular'`, `logo_alignment: 'center'`, `theme: 'outline'` in chiaro e
**`outline_dark`** in scuro (al posto di `filled_black`, l'ipotesi della issue). È ciò che c'è nel codice. Le pagine
intere `pagina-*.png` e `focus-390-*.png` sono rifatte con la scelta finale.

## Varianti mostrate al proprietario

Foglio di confronto: [`f19-google-button/varianti.png`](f19-google-button/varianti.png) (tutte le varianti, con un
client ID vero, browser in `en-US`). I singoli ritagli sono nella stessa cartella con il nome
`<larghezza>-<schema>-<tema>-<shape>-<logo>.png`. Le pagine intere con l'ipotesi B sono `pagina-360-light.png`,
`pagina-390-light.png`, `pagina-360-dark.png`, `pagina-390-dark.png`, `pagina-1024-light.png`.

| | `shape` | `logo_alignment` | Nota |
|---|---|---|---|
| A | `rectangular` | `left` | era il valore in `main` |
| **B** | `rectangular` | `center` | ipotesi della issue, **scelta** |
| C | `pill` | `left` | |
| D | `pill` | `center` | |

Tema scuro: l'ipotesi è `filled_black` (nel codice). Ho aggiunto un confronto con **`outline_dark`**
(`360-dark-outline_dark-rectangular-center.png`, `390-…`): esiste nella pagina di riferimento ed è fondo scuro con
bordo chiaro, la «G» senza il quadrato bianco di `filled_black`. A occhio somiglia di più al tema «Dark» delle linee
guida del brand (fondo `#131314`, bordo `#8E918F`), ma Google **non collega** i nomi delle linee guida (Light/Neutral/Dark)
ai valori di `theme`: è un'impressione, non un fatto. Scelto: `outline_dark`.

## Decisioni e motivazioni

- **`hl=it` nell'URL dello script.** In `main` c'era solo `locale: 'it'`; la guida *display-button* chiede entrambi
  (`gsi/client?hl=<codice>` + `locale`). Verificato: con il browser in `en-US` l'iframe è caricato con `hl=it`, il
  bottone dice «Continua con Google», il documento interno ha `lang="it"`, il titolo dell'iframe è «Pulsante Accedi con
  Google». Non ho provato un account Google con lingua diversa connesso (vedi sotto).
- **`logo_alignment: 'center'`** e **`outline_dark` in scuro** (prima `left` e `filled_black`): scelta del proprietario
  sulle varianti. `shape: 'rectangular'` e `outline` in chiaro invariati. Il tipo di `look.theme` in
  `renderGoogleButton` è ora `'outline' | 'outline_dark'`.
- **Correzione di un difetto già in `main`: riquadro bianco intorno al bottone in tema scuro.** Misurato sui pixel:
  in scuro l'area trasparente dell'iframe (i 10 px a sinistra e a destra dati dal `margin: -2px -10px` che Google mette
  sull'iframe, i 2 px sopra e sotto, gli angoli della pillola) era **bianca** (`255,255,255`). La slot aveva
  `color-scheme: light dark` con un commento che diceva l'opposto («keep it transparent»). Causa (comportamento dei
  browser, non documentazione di Google): il documento dell'iframe di Google non dichiara un `color-scheme` (`normal`,
  cioè chiaro); quando lo schema usato dall'elemento iframe (qui `dark`) è diverso da quello del documento interno, il
  browser lo dipinge opaco. Con `color-scheme: light` sulla slot i due coincidono e l'iframe torna trasparente: dopo la
  correzione quei pixel hanno il colore della card (`37,29,23`). È stile del contenitore, non dell'iframe: niente
  `transform`, scala o overlay. Rientra nella voce («eventuale stile della slot», criterio 3 «chiaro/scuro»).
  In chiaro nulla cambia (lo schema era già `light`). Verificato solo in Chromium (Playwright).
- Varianti renderizzate **nel browser** chiamando `renderButton` sulla slot reale, non committate: nel codice resta una
  sola configurazione.

## Fatti dalla documentazione ufficiale (letta il 2026-12-02)

Fonti: `developers.google.com/identity/gsi/web/reference/js-reference` (GsiButtonConfiguration),
`.../gsi/web/guides/display-button`, `.../gsi/web/guides/personalized-button`, `developers.google.com/identity/branding-guidelines`.
Nessuna pagina mostra una data di aggiornamento.

- `theme`: valori nella tabella **`outline`, `filled_blue`, `filled_black`, `outline_dark`** (tutti con il trattino
  basso; nessuna forma con il trattino `filled-blue`). L'incoerenza vera è altrove: `outline_dark` è descritto come
  «A black-filled button theme», ha testo `#FFFFFF` mentre le linee guida danno `#E3E3E3` per il tema Dark; lo stroke di
  `filled_blue`/`filled_black` è scritto `#OB57D0` (lettera O).
  Accettati davvero da Google (prova): `outline`, `filled_black`, `outline_dark` disegnano bottoni diversi; `filled_blue`
  non l'ho provato.
- `shape`: `rectangular`, `pill`, `circle`, `square` (l'introduzione dice «circular», la tabella `circle`).
- `logo_alignment`: `left` (default), `center`, solo per `type: standard`.
- `width`: «The minimum button width, in pixels. The maximum width is 400 pixels.» Nessun minimo dichiarato
  (la guida del bottone personalizzato dice che sotto 200 px non è personalizzato).
- `locale`: facoltativo; altrimenti lingua dell'account Google o del browser; va aggiunto `hl` all'URL dello script.
- Linee guida: prominenza almeno pari agli altri login di terzi, dimensioni simili; la «G» non si modifica; si può
  scalare mantenendo le proporzioni. **Non dichiarati**: altezza in px, raggio, larghezza oltre 400 px.

## Misure (Chromium, Playwright, densità 1)

| Viewport | Slot | iframe | Bottone dentro l'iframe |
|---|---|---|---|
| 360 px | 310 × 44 | 330 × 44 (`margin: -2px -10px`) | **310 × 40** |
| 390 px | 340 × 44 | 360 × 44 | **340 × 40** |
| 1024 px | 398 × 44 (card più stretta di 400) | 418 × 44 | **398 × 40** |

Uguale in tutte le varianti (forma, logo, tema). L'iframe è alto 44 e la slot riserva 44: **nessun salto** all'arrivo
del bottone. La larghezza resta entro i 400 px.

## Nota per F15 (focus e altezza)

- **Altezza**: la parte visibile e cliccabile è **40 px** (`[role=button]` dentro l'iframe), sotto il bersaglio di 44.
  L'iframe è alto 44 ma i 2 px sopra e sotto sono margine trasparente di Google.
- **Focus da tastiera**: ordine Tab = campo email → «Invia il codice» → iframe di Google. L'anello è di Google: il bottone
  diventa azzurro chiaro con bordo blu in chiaro (`focus-390-light.png`), grigio più chiaro con bordo blu in scuro con
  `outline_dark` (`focus-390-dark.png`).
- **Nome accessibile** (testo del `role=button` dentro l'iframe): «Continua con Google» + «Continua con Google. Si apre
  in una nuova scheda». Cosa annunciano davvero VoiceOver/TalkBack: non verificato.

## Assunzioni e cose da validare

Non verificato:
- telefono reale (le misure sono di Chromium desktop a densità 1, viewport ridotta), Safari iOS/ITP, Firefox;
- screen reader (VoiceOver, TalkBack);
- un account Google **connesso** con lingua diversa dall'italiano (con `hl` + `locale` dovrebbe vincere `it`, ma il
  bottone personalizzato con nome e foto non è comparso: nessun account connesso nel browser di prova);
- la correzione del `color-scheme` su Safari/Firefox;
- il contrasto di `outline_dark` misurato con uno strumento (solo a vista).

## File toccati e test

- File: `stampy-frontend/src/utils/googleIdentity.ts` (`hl=it`, `logo_alignment: 'center'`, tipo del tema),
  `stampy-frontend/src/components/GoogleSignInButton.vue` (`outline_dark` in scuro, `color-scheme: light` sulla slot,
  commenti corretti);
  screenshot in `docs/reports/f19-google-button/`.
- Test: nessuno aggiunto (frontend, fuori dal TDD); backend non toccato, suite invariata 528 → 528.
- `npm run type-check` e `npm run build` puliti.
- e2e: nessuno script cita il bottone Google del login (grep su `e2e/`). Eseguiti con `E2E_APP_URL=http://localhost:5176`:
  `npm run e2e` (6 script) tutti verdi, `node e2e/email-request.mjs` ✔ 20 ✘ 0.

## Modifiche proposte ai documenti

### CODEBASE.md

Riga `components/GoogleSignInButton.vue` (§ frontend), sostituire la parte fra parentesi con:

> (F9, F19: solo `renderButton`, `text: continue_with`, `size: large`, `shape: rectangular`, `logo_alignment: center`,
> larghezza = contenitore fino a 400 px, `theme: outline` in chiaro e `outline_dark` in scuro (scelta del proprietario
> sulle varianti del 2026-12-02; Google non dà una regola per lo scuro), ridisegnato al resize e al
> cambio tema; slot con `color-scheme: light` perché l'iframe di Google resti trasparente in scuro). Altezza reale del
> bottone 40 px dentro un iframe di 44 (misurata in Chromium il 2026-12-02, non dichiarata da Google): la slot riserva 44.

Riga `utils/googleIdentity.ts`: «carica `https://accounts.google.com/gsi/client?hl=it` …, `renderButton` (`locale: 'it'`:
con `hl=it` il testo è italiano anche con il browser in un'altra lingua)».

### BACKLOG.md

- F19 → §8 (2026-12-02): bottone ufficiale `rectangular`, logo centrato, `outline`/`outline_dark`, testo italiano con
  `hl=it` + `locale`, riquadro bianco in scuro corretto con `color-scheme: light` sulla slot.
- F15: aggiungere le misure di Chromium (40 px visibili, iframe 44, ordine di Tab, anello di focus in chiaro e scuro,
  nome accessibile); il punto 3 («contrasto di `filled_black`») diventa «contrasto di `outline_dark`»; resta da
  misurare su telefono.

## Lacune emerse e task suggerite

- **`OTP_PROVIDER=both` nei worktree** (vedi «Problemi di ambiente»): proposta, `worktree-start.sh` scrive
  `OTP_PROVIDER=console` nel `.env` del worktree, oppure `email-request.mjs` si rifiuta di partire se il backend non è in
  `console`.
- `email-request.mjs` scrive per default in `docs/reports/t2-screenshots/`, che sono file **tracciati**: ogni
  esecuzione li sovrascrive. Proposta: default in una cartella ignorata da git. Anche `profile-cards.mjs` lascia
  `profile-cards-*.png` non tracciati nella radice del frontend.
- **Test instabile nel backend** (non toccato da F19): `/verify` dopo il rebase su `08a6808` ha dato prima ✔ 542 ✘ 1,
  poi ✔ 543 ✘ 0. Il test che fallisce è `test/api/cards-mine.test.ts` › «restituisce solo le card dell'utente
  autenticato» (B44): confronta con `toEqual` due risposte intere di `GET /cards/mine` fatte in momenti diversi.
  Ipotesi da verificare: il `saveUrl` è un JWT firmato a ogni chiamata, quindi cambia se le due chiamate cadono in
  secondi diversi (`iat`), oppure l'ordine per `created_at` è indeterminato con due card create nello stesso istante.
  Proposta: confrontare solo id e campi stabili, oppure aggiungere una chiave secondaria all'ordinamento.
- Il commento della slot in `main` diceva il contrario di quello che succedeva (riquadro bianco): corretto qui.

## Problemi di ambiente

- **Email vere inviate durante gli e2e.** Il `.env` del backend del worktree, copiato da `worktree-start.sh` da quello
  principale, ha `OTP_PROVIDER=both`. L'intestazione di `e2e/email-request.mjs` dice di usare solo `console`; l'ho
  notato dopo averlo eseguito. Il log del server mostra **12 codici** emessi per indirizzi di prova `e2e-…@test.it`, che
  con `both` vanno anche via Gmail: probabilmente 12 email reali verso il dominio `test.it` (rimbalzate o consegnate a
  terzi). Non annullabile. Gli indirizzi sono generati dallo script, non sono dati di persone reali.
- `email-request.mjs` ha sovrascritto i file tracciati `docs/reports/t2-screenshots/*.png`: ripristinati con
  `git checkout`, non nel diff.
- Il backend del worktree ha `ALLOWED_ORIGINS=http://localhost:5173` mentre `APP_ORIGIN` è `:5176`: non ha dato problemi
  qui (le chiamate passano dal proxy di Vite), lo segnalo soltanto.
- Il server MCP di Playwright salva i suoi file (snapshot, log console) in `.playwright-mcp/` della cartella principale
  (ignorata da git); gli screenshot li ho salvati nel worktree.
- La porta 5176 è stata aggiunta dal proprietario agli «Authorized JavaScript origins» prima delle prove.

## Cosa ho capito e cosa no

- La task chiedeva di fermarsi se mancava il client ID: mancava, mi sono fermato, il proprietario l'ha aggiunto.
- «Annota i valori del tema accettati davvero (la pagina ha nomi incoerenti)»: oggi la pagina usa sempre il trattino
  basso; l'incoerenza è nelle descrizioni e nei colori di `outline_dark`, e nel fatto che esiste un quarto tema non citato
  nella issue.
- La correzione del `color-scheme` non era chiesta esplicitamente: l'ho fatta perché il criterio «chiaro/scuro» non
  sarebbe stato rispettato e perché è stile della slot, già nominato nella issue. Se il proprietario la vuole in una voce
  a parte, si separa.
