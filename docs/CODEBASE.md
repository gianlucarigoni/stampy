# Stampy — Mappa del codice e stato

> Documento **vivo**: descrive il codice **così com'è adesso**. Si aggiorna nella stessa
> modifica che cambia codice, endpoint, schema o test. Se questo file contraddice il codice,
> **vince il codice** e questo file va corretto.
> Non contiene decisioni di prodotto (`CONTEXT.md`) né cose da fare (`BACKLOG.md`).
> Ultimo allineamento con il codice: 11 dicembre 2026.

**Stato in una riga**: backend completo dal tocco del tag alla conferma dello staff (card,
richieste, auth email con invio reale (Gmail) e login con Google, sessioni, ruoli, coda,
confirm/reject, aggiornamento del pass Google). Ciò che manca è nel `BACKLOG.md`. `stampy-frontend/`
(Vue 3 + TS + Vite + Vue Router, `/api` in proxy su `:3000` in sviluppo) ha il login (email con codice e
«Continua con Google»), le pagine del cliente (schermata Wallet, polling della richiesta, Profilo, storico), la
coda dello staff e lo storico dello staff.

---

## 1. Stack e comandi

- Node.js + **Express 5.2.1** + TypeScript `strict`, Drizzle ORM, PostgreSQL 16 (Docker).
- `cookie-parser` senza segreto (cookie non firmati), `express-rate-limit` per il limiter per IP.
- `class-validator`/`class-transformer` per i DTO, `zod` per env, branding, config delle
  promozioni, metadata di audit.
- `jsonwebtoken` per firmare il link del Wallet, `nanoid` per `public_code` (fino a 3 tentativi
  in caso di collisione), `google-auth-library` verifica gli ID token del login con Google
  (`api/auth/google/google-token.service.ts`).

```bash
# dalla radice del repo (package.json radice: solo `concurrently`, niente workspaces)
npm run dev            # backend + frontend (http://localhost:5173)

# da stampy-backend/
npm run dev            # nodemon su src (si riavvia da solo; .env è letto solo all'avvio)
npm start              # node dist/index.js (produzione: serve prima `npm run build`)
npm run start:dev      # tsx src/index.ts (usato da nodemon)
npm run typecheck      # tsc --noEmit (solo src)
npm run typecheck:all  # tsc --noEmit -p tsconfig.check.json (src + scripts + test)
npm run build          # rm -rf dist && tsc -> dist/ (è ciò che esegue `npm start`)
npm test               # Vitest: unit + api (avvia l'app da solo, usa il DB di sviluppo)
npm run test:unit      # solo test/unit (niente DB)
npm run test:api       # solo test/api
npm run test:watch     # Vitest in modalità watch
```

Variabili d'ambiente (`src/config/env.ts`, zod, il processo termina se non valide):
`PORT`, `NODE_ENV`, `DATABASE_URL`, `APP_ORIGIN` (origin del frontend), `ALLOWED_ORIGINS` (opzionale: origin extra, separate da virgola), `WALLET_ISSUER_ID`,
`WALLET_SERVICE_ACCOUNT_EMAIL`, `WALLET_SERVICE_ACCOUNT_KEY_PATH`, `OTP_HMAC_SECRET`,
`TRUST_PROXY` (numero di hop, default 0), `IP_RATE_LIMIT` (`on`/`off`, facoltativa),
`OTP_PROVIDER` (`console` | `gmail` | `both`, default `console`; **in produzione solo `gmail`**: `console` e `both` loggano il codice e fanno fallire l'avvio), `GMAIL_USER` e `GMAIL_APP_PASSWORD` (password per le app; obbligatorie se il provider non è `console`, una stringa vuota vale «assente»), `GOOGLE_CLIENT_ID` (client ID OAuth di tipo Web per il login con Google, **non è un segreto**; facoltativa, una stringa vuota vale «assente»: senza, `POST /api/auth/google` risponde `503`). `envSchema` è esportato per i test.
Frontend: `VITE_GOOGLE_CLIENT_ID` in `stampy-frontend/.env.local` (ignorato da git; assente = nessun pulsante «Continua con Google»); il client ID deve avere tra le «Origini JavaScript autorizzate» l'origine da cui si apre l'app (una per porta in sviluppo, senza wildcard). Guida di configurazione: `docs/google/google-sign-in-setup.md`.

## 2. Struttura

```text
src/
  app.ts                    express: trust proxy (solo se > 0), cors() ristretto ad APP_ORIGIN + ALLOWED_ORIGINS con credentials,
                            morgan, cookieParser(), bodyParser.json(), /api con requireSameOrigin,
                            errorHandlers
  index.ts                  createServer + SELECT 1 prima di mettersi in ascolto
  config/
    env.ts                  zod su process.env (vedi §1)
    serviceAccount.ts       carica la chiave JSON del service account del Wallet
  db/
    index.ts                pg Pool + drizzle (logger spento in tutti gli ambienti), esporta db e pool
    tx.ts                   Tx e DbOrTx (servizi che girano da soli o dentro una transazione)
    schema.ts               schema Drizzle completo: 11 tabelle, 9 enum (fonte di verità)
    types.ts                tipi derivati ($inferSelect) + enum riesportati
  api/
    routes.ts               monta /health, /auth, /venues, /requests
    health/
      health.router.ts      GET /api/health
      health.controller.ts  health
    auth/
      auth.router.ts        /email/* e /google pubbliche; /account/* e /me e /logout dietro isAuthenticated
      auth.controller.ts    me, logout
      account/
        account.router.ts   /delete/request e /delete/confirm: limiter IP -> isAuthenticated -> validate
        account.controller.ts requestDeletion (OTP all'email di sessione), confirmDeletion (verifica, consumo, anonimizzazione in una transazione, cookie rimosso)
        account.service.ts  isDeletionBlocked (owner/staff/admin, letto dal DB), anonymizeUser(userId, tx)
      retention/
        retention.service.ts purgeExpired(): otp_challenges > 1 giorno, sessions finite da > 30 giorni, auth_events > 12 mesi
      auth-events/
        auth-events.service.ts log() append-only, whitelist zod dei metadata, hashSubject
      email/
        email.router.ts     request/verify
        email.controller.ts request, verify
        email.dto.ts        emailDTO, verifyDTO
      google/
        google.router.ts    POST /: limiter IP -> validate(body) -> controller
        google.controller.ts login: verifica del token, `loginWithGoogle` + sessione + eventi in una transazione, cookie dopo il commit; evento di rifiuto fuori dalla transazione
        google.dto.ts       googleLoginDTO (`idToken`, stringa 1-4096)
        google-token.service.ts GoogleTokenService (client `google-auth-library` iniettato): `verify(idToken)` con `audience = GOOGLE_CLIENT_ID`, restituisce solo `{sub,email,emailVerified,hd}`; 503 senza client ID, `InvalidGoogleToken` per qualsiasi errore di verifica
        google-email.ts     classifyGoogleEmail: `autorevole` (Gmail, oppure `hd`, con `email_verified`) | `terzi` | `non-verificata`
      identity/
        identity.service.ts loginWithEmail e loginWithGoogle: utente + identità, in una transazione
      otp/
        otp.service.ts      crea/consuma/invalida challenge, tentativi, cooldown, tetto orario
      session/
        session.service.ts  hashToken, create, authenticate (scorrevole + tetto),
                            revoke, sessionCookieOptions
    cards/
      cards.router.ts       GET /mine (isAuthenticated)
      cards.controller.ts   mine: mappa la risposta e firma il saveUrl di ogni card
      cards.service.ts      addOrGetCard (INSERT ... ON CONFLICT su user_id+venue_id),
                            getUserCards (card + locale non archiviato + promozione attiva, una query)
    wallet/
      wallet.service.ts     LoyaltyClass per locale, object per card, JWT del saveUrl,
                            `updateCard` (PATCH REST di saldo + moduli di testo)
    public/                 endpoint **non autenticati** (B32): il prefisso `/public` rende visibile il confine
      public.router.ts      GET /venues/:venueId: `ipPublicRateLimit` -> controller (nessun isAuthenticated)
      public.controller.ts  venueName: `isUUID` (malformato = stesso 404), risposta `{name}`
      public.service.ts     nome del locale per id (nessun filtro su archiviato: non è un caso né implementato né testato)
    venues/
      venues.router.ts      /mine, /:venueId/visit, route staff (ordine dei middleware)
      venues.controller.ts  visit (rate limit per card), mine
      venues.dto.ts         venueIdDTO
      venues.service.ts     locale non archiviato, promozione attiva (now() del DB)
      membership/
        membership.service.ts ruolo da venue_members, locali dell'utente (con `memberCount`, B50), venueId non-UUID -> null
      staff/
        staff.controller.ts queue, confirm, reject
        staff.dto.ts        params dello staff + confirmDTO (intero 1..50) + staffHistoryQueryDTO (filtri dello storico + `handledByMe`, B50, + `operatorId`, B51)
      operators/
        operators.controller.ts  chi ha gestito richieste del locale, solo owner (B51)
        operators.service.ts     la regola «ha gestito» (`resolved_by` + `approved`/`rejected` nel locale), usata dall'elenco e dal `404` del filtro
    requests/
      requests.router.ts    GET /mine (storico del cliente), GET /:requestId (isAuthenticated)
      requests.controller.ts  polling: status, publicCode, expiresAt, stampsCount, stampsRequired, venueName, rewardName; `mine` (storico del cliente)
      history.mapper.ts     `historyRow`: l'unico mapping di una riga di storico (staff e cliente; `venueName` solo per il cliente; `displayName` e `reward` per entrambi; `resolverDisplayName` (B53) solo per lo staff, `withResolverName`); `historyPage`: riga + `total`, `pageStart`, `pageEnd`, `prevCursor`, `nextCursor`
      history/cursor.ts     `encodeCursor` / `decodeCursor` (B19): cursore opaco `n|p.<base64url([createdAt, id])>`, `createdAt` come testo UTC con i microsecondi
      requests.dto.ts       requestIdDTO
      requests.service.ts   ownership in SQL, scadenza lazy, rate limit, coda, storico, polling
      resolve/
        resolve.service.ts  confirm/reject in una transazione; il 409 porta `reason` (`RequestNotValidError`)
  errors/                   una classe + handler per errore; quello generico PER ULTIMO;
                            body-parser.error.ts: JSON malformato → 400, body troppo grande → 413
  utils/
    auth-context.ts         requireAuth(req) -> { user, session }, 401 se mancante
    typed-request.ts        TypedRequest<B,Q,P>, TypedAuthRequest (auth?: AuthContext)
    middlewares/
      session.middleware.ts isAuthenticated: cookie -> service -> req.auth
      membership.middleware.ts  requireRole("owner","staff"); requireOwnerForQuery(param): parametro di query riservato agli owner, `403` appena presente, dopo `requireRole` e prima di `validate(query)` (B51)
      ip-rate-limit.middleware.ts  express-rate-limit per IP, pass-through in sviluppo; `buildIpRateLimit(finestra, max)` costruisce i secchi: `ipAuthRateLimit` (30 / 15 min, `/auth/*`) e `ipPublicRateLimit` (60 / 15 min, `/public/*`), stessa attivazione e stesso 429 `TryLaterError`
      validation.middleware.ts  validate(dto, "body" | "query" | "params")
      origin.middleware.ts  requireSameOrigin: su POST/PUT/PATCH/DELETE, se c'è `Origin` deve essere APP_ORIGIN o una di ALLOWED_ORIGINS, altrimenti 403 `OriginNotAllowed`; senza `Origin` passa
    stamps.ts               splitStamps(stampsRequired, currentCount, quantity), pura
    email/email-sender.ts   EmailSender, ConsoleEmailSender (vietato in produzione), createEmailSender(provider) → console | gmail | both (both: prima la console, poi Gmail); `emailSender` è creato da `OTP_PROVIDER`
    email/gmail-email-sender.ts  GmailEmailSender: SMTP `smtp.gmail.com:465` con nodemailer; se l'invio fallisce logga `[EMAIL] invio fallito: <messaggio>` (mai destinatario o codice) e rilancia
    email/otp-email.ts      renderOtpEmail(code): oggetto, testo e HTML (CSS inline, arancione #f16417, tema scuro con `prefers-color-scheme`, nessuna risorsa esterna)
    schemas/                branding.schema.ts, promotion-config.schema.ts
    types/auth.type.ts      AuthUser, AuthSessionInfo, AuthContext
scripts/                    utilità: create-owner, create-venue, purge-retention, remove-member, anonymize-member (+ member-cli), reset-data.sql (vedi §7)
drizzle/                    migrazioni 0000-0003 + meta (fonte di verità dello schema SQL)
```

Convenzione di `api/`: ogni cartella di dominio espone i file `<domain>.router.ts`,
`<domain>.controller.ts`, `<domain>.service.ts` e `<domain>.dto.ts` (dove servono);
i file di supporto vivono in una sottocartella col nome del loro ambito (`email/`, `staff/`,
`membership/`, `resolve/`, `otp/`, `identity/`, `google/`, `session/`, `auth-events/`, `account/`, `retention/`). Tutti i
middleware vivono in `utils/middlewares/`.

### Frontend (`stampy-frontend/src/`)

```text
api/client.ts               api(): unico wrapper di fetch (GET/POST/PATCH), ApiError (con `details` dei `400` del validator, mai mostrati così come sono), hook per il 401, timeout (8 s; 4 s per `getMe`)
api/endpoints.ts            chiamate tipizzate al backend (contratti: §3)
router/index.ts             route, guardia `beforeEach` (utente autenticato con `displayName === null` → `/name?next=…`), handler del 401 (-> /login?next=); `RouteMeta.width` (F13-1): larghezza della colonna da 48em (`col` predefinita, `list` per `history` e `staff-history`, `venues` per `staff-venues`, `wide` per `staff-queue`, F13-2)
composables/useAuth.ts      stato di sessione (a livello di modulo), checkSession (in cache), setUser, logout, accountDeleted (svuota la tab senza chiamare il backend)
composables/usePolling.ts   polling senza sovrapposizioni, si ferma allo smontaggio
composables/useCountdown.ts countdown da retryAfterSeconds del server
composables/useMediaQuery.ts (F13-1, 2026-12-03) `useMediaQuery(query)` reattivo; `TABLET_UP` = `(min-width: 48em)`, lo stesso breakpoint di `$bp-tablet`; `DESKTOP_UP` = `(min-width: 62em)` (F13-4)
composables/useQueueCount.ts (F13-1) stato condiviso del numero di richieste in coda: `queueCount` in sola lettura, `setQueueCount(n | null)`; lo legge `AppLayout` solo su `staff-queue` per «Coda N» nell'header largo; lo scrive `StaffQueueView` (F13-2) e lo azzera allo smontaggio
composables/useScrollAnchor.ts (F29, 2026-12-02) tiene ferma sullo schermo la card della coda che lo staff sta guardando quando cambiano altezza le card sopra: ancora = card premuta (fino a 0,5 s dopo il rilascio), poi card col focus se visibile, poi card più vicina al centro; `top` misurato in `onBeforeUpdate` e in `onUpdated`, `scrollBy` istantaneo della differenza (`behavior: 'instant'`), prima del disegno; `overflow-anchor: none` su lista e card; da F13-2 container e selettore sono letti a ogni aggiornamento (card sul telefono, righe da 48em) e il parametro `preferred` è la riga selezionata (ordine: premuta → selezionata se a schermo → focus → centro)
composables/useMemberships.ts (C34, 2026-12-04) membership dell'utente (`GET /venues/mine`) condivise da `AppLayout` (header) e `StaffHistoryView` («Gestita da me»): `memberships` (`null` finché non risponde, `[]` anche su errore), `membershipsFailed`, `loadMemberships()` (una sola richiesta in volo). Il dato è legato allo `userId` che l'ha chiesto: dopo logout/401/account eliminato/login di un altro account torna `null` e si richiede; dopo un errore riprova il chiamante successivo; altrimenti non si ricarica (né al cambio di locale né al ritorno sulla pagina) fino al reload
utils/tabStorage.ts         sessionStorage avvolto in try/catch (login ed eliminazione dell'account)
utils/requestOrigin.ts      (F23, 2026-12-02) lettura tipizzata dello `state` del router con cui si entra in `/r/:id`: `{ from: 'visit', venueId }` dalla Visita, `{ from: 'history' }` dallo storico; non è un controllo di sicurezza
utils/redirect.ts           safeNext (guardia open-redirect), destinationAfterLogin
utils/format.ts             formattazione di attese e orari: `waitMinutes` (attesa in minuti arrotondata per eccesso, per «Riprova tra N min»), `sinceText` («da X» della coda)
utils/systemError.ts        `systemMessage`: testo dell'errore di sistema (F9): senza risposta → «Connessione non riuscita» + cosa fare; con risposta del server il suo messaggio italiano letterale; altro → «Qualcosa non ha funzionato. Riprova tra un attimo.»
utils/code.ts               `codeGroups` (codice card a gruppi da 4) e `newStampCount` (quanti cerchi sono «nuovi»: gli ultimi `stampsAdded` pieni; il conteggio arriva dal backend)
styles/stampy.scss          Bootstrap 5.3 (solo Sass, niente JS): token dir-i (F7), poi le parti usate; font in `public/fonts/`; importa `components.scss` e `customer.scss`. Responsive (F13-1, 2026-12-03): breakpoint in `em` (`$bp-tablet` 48em, `$bp-desktop` 62em, `$bp-desktop-max` 61.98em), margine di pagina `--app-page-m` 16 · 32 · 40, `--app-sticky-top` (0 sul telefono, `4rem` da 48em, 0 sotto 31em di altezza), `scroll-padding-top: calc(var(--app-sticky-top) + 1rem)` (80 px da 48em, WCAG 2.4.11); gradini D41 da 48em: `h1`/`.h1` 28 → 32, `.t-big` 38 → 44 (`.reward-title` non toccato). In `components.scss`: `.skip-link`, `.app-shell`, header sticky, `.app-main-*` (colonne), `.app-nav*` (voci dell'header largo); `.hist-day-title` usa `top: var(--app-sticky-top)`
styles/customer.scss        stili dell'area del cliente (F10): `/scan`, Visita, Richiesta, card timbri, animazione «nuovo», dialog del premio, card del Profilo
components/AppHeader.vue    header (56 px): wordmark a sinistra (con la prop `home` è un link: coda del locale corrente, altrimenti `/`; F49); con `centered`, tre colonne uguali (slot `start` | wordmark | slot di default) così il wordmark sta al centro; slot `chip` per il chip del locale (`VenueSwitcher` nelle pagine staff): sotto 48em sta in una seconda riga centrata, larga al massimo quanto l'header (F51), e l'header è alto 100 px con il chip, 56 senza; variante `wide` (F13-1): barra di 64 px con le voci, da 48em, a tutta larghezza (F49). Primo elemento: «Vai al contenuto» (D42, `.skip-link`), nascosto finché non ha il focus; al clic/Invio sposta il focus su `<main>` (nessun hash nell'URL, che farebbe navigare il router); sotto 48em la navbar occupa tutta la larghezza: il tetto di 28rem è su `.app-shell > .app-main`, non più sulla pagina (F52)
components/ui/             componenti base del design system (F8, 2026-11-27): `AppButton` (varianti primary/secondary/link/danger/danger-outline, `to`/`href`, `compact` 48 px; i primari non sono MAI `disabled`: `busy` = spinner + `busyLabel` distinta + `aria-busy`, tocchi ignorati), `AppIconButton` (44×44, `label` obbligatoria, `limited` = `aria-disabled` senza sbiadire, `expanded`), `AppField` (label, suggerimento, `error` al posto del suggerimento, 2 righe riservate, `busy` sola lettura, `dead` tratteggiato, `code`; prop `inline` = label dentro il campo, senza icona d'errore (F13-4); il caso `type="date"` non esiste più, le date usano `AppDatePicker`; solo un dato sbagliato è `error`, rete/5xx/429 vanno in un `AppAlert`), `AppAlert` (error/warning/success/info/prize: icona + testo + colore, ruoli ARIA per tipo, `announce`, `dismissible`, `dismissLabel` per l'etichetta della X, default «Chiudi avviso», F29), `AppChip` e `AppStatusChip`, `AppCard` (con `to` è riga-link), `AppSkeleton`, `AppEmptyState`, `AppStatusLine` (`role=status`; al posto dei toast, che il design system non prevede), `AppMenu` (burger + tendina: voci con icona da 48 px, «Esci» dopo un separatore, segnaposto con `loading`), `AppSelect` (F20: menu personalizzato, pulsante `aria-haspopup="listbox"` min 52 px + `role="listbox"`, `v-model` stringa, `options`, `label`, `id`; Invio/Spazio/↑/↓ aprono, ↑/↓/Home/End/lettera spostano, Esc riporta il focus al pulsante, Tab e clic fuori chiudono; bordo `var(--app-field-bw)` = `$input-border-width` (2 px, come i campi; da aperto cambia solo il colore, F33); usato per l'Esito (`id="h-status"`) e per il Locale dello storico), `AppSwitch` (F25, 2026-12-03: interruttore, checkbox nativa `role="switch"` invisibile e stesa su tutta la riga (≥ 48 px) con `<label for>`; spento = binario `surface` con bordo `field` 2 px, acceso = binario `action` + spunta nel pomello, mai solo colore; anello di focus `ring` 3 px; stili `.app-switch*` in `components.scss`; in `ComponentsDemo`), `AppDatePicker` (F13-4: campo data come bottone con la label dentro, che apre un calendario in un `<dialog>` modale nativo; settimana da lunedì, giorni 44 px, «Cancella» / «Chiudi», tastiera con frecce, Home/End, PagSu/PagGiù; date future e intervalli invertiti non selezionabili; valori `YYYY-MM-DD`), `AppIcon` + `icons.ts` (Phosphor MIT, path inline; qualche icona non ancora usata; F17 ha aggiunto `gear` e `pencil-simple`, F18 `swap`). Stile in `styles/components.scss` (importato da `stampy.scss`); `utils/focus.ts#focusFirstInvalid` per il focus sul primo campo non valido
components/AppLayout.vue    route di layout per le pagine autenticate: UN header per clienti e staff (`<AppHeader centered>`), `<RouterView>`. Menu = `AppMenu` (burger 44 px, `aria-expanded`, si chiude con Escape / clic fuori / navigazione) costruito da `menuItems`: "Profilo" e "Impostazioni" (F17, sempre prima di «Esci»); con un locale di cui l'utente è membro (schermate staff: coda e storico; dal 2026-12-11, F49, anche Profilo, Impostazioni ed Elimina account, con l'ultimo locale aperto nella scheda, `stampy.venue` in `sessionStorage`, svuotato al logout e valido solo se l'account ne è membro; il login non lo usa, D33; `memberships` di `useMemberships`, chieste solo quando c'è un locale di mezzo (C34)) il chip del locale e anche «Storico locale» (F24, 2026-12-02; prima «Storico richieste»; stessa icona, posizione e route); «Cambia locale» (F44) è stata tolta da F49: ai locali si torna con «Tutti i locali» nel chip; il wordmark «Stampy» si vede sempre, accanto al chip anche sul telefono; su `/name` il menu offre solo «Esci» (F9); «Esci» sempre per ultimo e con conferma (`SignOutDialog`, D32). Lo storico del cliente non è nel menu (sta nel Profilo) e "Elimina account" sta in Impostazioni (F17): menu cliente Profilo · Impostazioni · Esci, membro con un locale Profilo · «Storico locale» · Impostazioni · Esci. Pulsante indietro (44 px, a sinistra, `aria-label="Indietro"`) su storico, Profilo, Impostazioni e su `/r/:id` aperta dallo storico (F23: `router.back()`, stessi filtri): storico staff → la coda del locale, storico cliente → Profilo, Profilo e Impostazioni → la pagina da cui si è entrati nell'area Profilo (`profileOrigin`), `delete-account` → Impostazioni, Profilo → la pagina da cui è stato aperto (lo ricorda `router.afterEach`; non `router.back()`, perché ogni cambio di filtro è una voce di cronologia; senza origine → `/scan`). I link sono solo una comodità: il backend controlla il ruolo a ogni richiesta. **Tablet e desktop (F13-1, 2026-12-03):** sotto 48em vale quanto sopra; da 48em (`useMediaQuery(TABLET_UP)`) `AppLayout` disegna `AppHeader wide` al posto dell'header col ☰ (cambia solo l'header: `<main>` e la pagina restano montati alla rotazione). Header largo sticky di 64 px (D34 A, F39-4/5/6): cliente (o staff che non ha ancora aperto un locale nella scheda) wordmark · … · Profilo · Impostazioni │ Esci; staff con un locale wordmark · chip del locale · «Coda» (icona `bell`, «Coda N» con il contatore di `useQueueCount`, per lo screen reader «, N richieste in coda») · «Storico locale» · … · Profilo · Impostazioni │ Esci, le ultime tre solo icona sotto 62em; voce attiva con `aria-current`, fondo `surface-2` e barra 4 px `action`; «Esci» ultima, dopo un separatore, con la stessa conferma; su `/name` solo wordmark ed «Esci»; scheletri finché i ruoli non sono noti. Da 48em «Indietro» (freccia e testo, `.app-back`) sta in `<main>` sotto la barra: Profilo, Impostazioni, storico cliente, `delete-account` e `/r/:id` dallo storico; non sullo storico del locale, dove c'è «Coda» (F49, sostituisce F39-5). Non sticky sotto 31em di altezza (zoom 400%). Larghezza della colonna da `meta.width` della route, come classe di `<main>`: `col` 32rem (predefinita), `list` 720 (`history`, `staff-history`), `venues` 560 (`staff-venues`), `wide` 1100 (`staff-queue`, F13-2). Ogni barra sticky usa `top: var(--app-sticky-top)` (0 sul telefono)
components/RequestHistory.vue la schermata di storico (F12), condivisa da staff e cliente: prop `audience: 'customer' | 'staff'`; vedi «Storico» sotto. Emette `forbidden` su un 403
components/QueueCard.vue    card della coda dello staff (F11), un solo componente per tutti gli stati: in attesa, invio ritardato (timer «Annulla» di 4 s, `UNDO_MS`), invio, esito, «Scaduta» / «Già gestita» come alert giallo piccolo (`AppAlert` `warning` dismissible, titolo, `codice · HH:MM · nome`, testo, «Chiudi {codice}» 44 px; F29, 2026-12-02: niente più altezza bloccata né prop `frozenHeight`; `overflow-anchor: none`); la quantità vive nella card, quindi sopravvive al polling; nello stato in attesa lo stepper (F28) è una griglia a 2 righe (−, input, + allineati; etichetta fissa «prodotti consumati» nella colonna centrale) e non c'è più la riga riservata `.queue-msg`: `message` è `null` o uno tra errore dell'azione, quantità non valida, «Stai confermando N prodotti.», mostrato sotto `.queue-actions` con `v-if` (non sposta mai Conferma e Rifiuta); prop `detail` (F13-2) = dettaglio da 48em: bordo 2 px, codice 36, stepper 56, Conferma 64, Rifiuta 48, colonna azioni a destra con `@container queue-detail` ≥ 600 px; esporta `expiryText`
components/QueueRow.vue     (F13-2) riga della lista della coda da 48em: `<button>` con `aria-current`, codice, nome, tempi, chip «Nuova» / «Premio», invio ritardato o esito
components/QueueOutcome.vue (F13-2) alert di esito / chiusura comune a card e riga; tutti con «Chiudi {codice}» (F45)
components/VenueSwitcher.vue chip del locale nell'header staff (P6): con più locali apre un menu (un clic cambia locale restando nella stessa pagina, voce «Tutti i locali» verso `/staff`), con uno solo è un'etichetta; nessun locale ricordato (D33). Da 48em (F13-1) il popover è ancorato sotto il chip, allineato a sinistra, largo da 280 a `min(24rem, 100vw − 2rem)`; il chip (max 20rem) si restringe per primo, col nome troncato
components/SignOutDialog.vue <dialog> nativo di conferma di «Esci» (D32, «Resta connesso» / «Esci»), per tutti gli utenti (il menu è unico)
components/RateLimitAlert.vue avviso unico del 429 (F9): «Hai fatto troppe richieste» + «Riprova tra N min.» (minuti, niente conto alla rovescia al secondo); lo usano login, nome, Elimina account, Visita
views/StaffHistoryView.vue  /staff/:venueId/history: `RequestHistory audience="staff"` + `getHistory(venueId)` + la card "Non sei autorizzato"; titolo «Storico locale» (F24); legge le membership da `useMemberships` (C34: nessuna seconda `GET /venues/mine`) per sapere se offrire «Gestita da me» (F25: ruolo `staff` e `memberCount > 1`) e lo passa a `RequestHistory` come `handledByMeAllowed` (`undefined` finché non si sa o se la chiamata è fallita)
views/DisplayNameView.vue /name (dentro il layout autenticato): «Come ti chiami?», non saltabile; salva con `PATCH /auth/me` e va a `?next=` (via `safeNext`); chi ha già un nome viene rimandato alla destinazione
components/DisplayNameForm.vue form del nome, usato da `/name` e dal modal `EditNameDialog` (F17); usa `AppField`: l'errore del nome (locale o `400`) è sotto il campo, che diventa invalido; 429 (`RateLimitAlert`) e rete/5xx (`systemMessage`) restano avvisi e il campo resta neutro (N-4); segnaposto «Marta»; il bottone non è mai disabilitato (nome vuoto → «Scrivi almeno 3 caratteri»); l'errore si azzera quando si riscrive e il campo è `readonly` durante il salvataggio; il focus va sul campo a ogni errore e, nel modal, entra nel campo all'apertura (`focus()` esposto al genitore; non espone lo stato «in salvataggio»: il modal lo legge da `aria-busy` sul pulsante); il focus di ritorno lo gestisce `EditNameDialog`
utils/displayName.ts        regole del nome speculari a `auth.dto.ts` (NFC, trim, spazi interni, 3-50 code point, lettere/segni combinanti/cifre/spazio/`'`/`’`/`-`/`.`, almeno una lettera; un messaggio per causa); `problemFromDetails` sceglie il messaggio di un `400` dai `details` del validator; il backend resta il controllo vero
views/ProfileView.vue       /profile (F10): nome e email in sola lettura con la matita 44×44 «Modifica nome» che apre `EditNameDialog` (F17; conferma «Nome aggiornato.» con `AppStatusLine`), riga "Storico richieste" solo con almeno una richiesta come cliente, per ogni ruolo (F27, 2026-12-02: `GET /requests/mine?limit=1`, `total > 0`; conta anche i locali archiviati, che `GET /cards/mine` esclude; in caricamento uno scheletro alto quanto la riga, 56 px; in errore di rete la card non compare, senza testo, e il resto non si blocca; il Profilo non chiama più `GET /venues/mine`), «Elimina l'account» non è più qui ma in `/settings` (F17); tra le due, **una card per locale** da `GET /cards/mine` (B30, `BrandCard.vue`), **a due facce** (F18, 2026-12-02), entrambe col `backgroundColor` del locale e la stessa intestazione (logo vero a cerchio, nome; colore del testo bianco o quasi nero secondo la luminanza WCAG, `utils/color.ts`, `textColorOn`, soglia 0,179). **Fronte**: «Premio: {rewardName}» («Carta fedeltà» se `null`) e, sotto l'intestazione a colore pieno, il colore che sfuma verso il basso (fino al 55% su bianco) con lo stato in una pillola in tinta chiara («Hai N timbri»; con 3 o meno mancanti, `FEW_MISSING`, «Mancano N timbri»; con 0 «Ancora nessun timbro»; piena: badge rosa premio «Il prossimo è in omaggio») e i timbri `StampMark` (una riga fino a 10, due sopra, nessuno oltre 20; ognuno in un tondo in tinta, con bordo inchiostro e tratteggio più scuro), uguali su ogni colore; niente contatore `n/N`. **Retro**: «Salva la card nel tuo Wallet» e, direttamente sulla sfumatura (senza lastra), il bottone ufficiale `GoogleWalletButton.vue` come `<a>` verso il `saveUrl` (`target="_blank"`), anche per una card `active`. Si gira col controllo `AppIconButton` 44×44 (icona `swap`, «Gira la card per aggiungerla al Wallet» / «Torna alla card», `aria-expanded`, `aria-controls` = retro) o con uno swipe orizzontale in entrambe le direzioni (≥ 48 px, nettamente orizzontale, la rotazione segue il dito; `touch-action: pan-y`); rotazione solo CSS 500 ms, nessuna con `prefers-reduced-motion`; facce nella stessa cella di griglia (stessa altezza); faccia nascosta `inert` + `aria-hidden`, focus al controllo della faccia visibile. Senza `saveUrl` niente retro, controllo né swipe; per chi non ha card (owner e staff compresi) lo stato vuoto «Non hai ancora card», se la chiamata fallisce «Non siamo riusciti a caricare le tue card» e il resto del Profilo funziona; non cambia `wallet_status`; gli SVG italiani stanno in `public/google-wallet/` (sempre il badge largo, F38). Lo scheletro delle card (`.brand-card-skeleton` in `styles/customer.scss`, F36) riusa la geometria della `BrandCard` con una riga di 10 timbri: stessa altezza di una card a 10 timbri (le card con meno timbri sono un po' più alte, fino a ~14 px con 5)
views/SettingsView.vue      /settings (F17, stesse guardie di `profile`): h1 «Impostazioni», due `AppCard`: «Nome visualizzato» (nome attuale o «Non impostato», «Cambia nome» apre `EditNameDialog`, «Nome aggiornato.» con `AppStatusLine`) ed «Elimina account» (bottone `danger-outline` verso `delete-account`, avviso per i membri, scheletro finché i ruoli non sono noti)
components/EditNameDialog.vue modal «Modifica nome» (F17): `<dialog>` nativo come `SignOutDialog`, contiene `DisplayNameForm` invariato con «Salva» e «Annulla»; Esc, sfondo e «Annulla» chiudono senza salvare (il testo si perde), non si chiude durante il salvataggio, il focus torna al controllo che l'ha aperto (matita del Profilo o «Cambia nome»); non è in `/dev/components` perché salva davvero il nome
views/CustomerHistoryView.vue /history: `RequestHistory audience="customer"` + `getMyHistory`, titolo «Storico richieste» (lo staff ha «Storico locale», F24); un membro di un locale viene rimandato al Profilo (solo frontend)
views/DeleteAccountView.vue /account/delete (F9): eliminazione account in due passi (avviso con «Non si può annullare.» → «Continua: invia il codice» → `requestAccountDeletion` → codice a 6 cifre → `confirmAccountDeletion`); il passo 1 è neutro, il rosso solo sul passo finale (sempre attivo, D19/D20); la sfida sopravvive al reload (`sessionStorage`); nessun invio automatico alla sesta cifra (azione irreversibile); il codice non si cancella su errore di rete, solo su «non valido» / scaduto / tentativi finiti; codice morto → un solo «Invia un nuovo codice»; un 429 sulla conferma finale sostituisce il rosso con un secondario «Riprova tra N min»; se `getMyVenues()` non è vuoto, o il backend risponde 403, mostra il messaggio di blocco senza pulsanti (scheletro finché `GET /venues/mine` non risponde); freccia «Indietro» e «Torna al profilo» verso `profile` (rotta, non `router.back()`); a successo `accountDeleted()` e `/login?deleted=1`. I testi dell'avviso sono invariati (D18/B24)
components/EmailLogin.vue   pagina /login (layout proprio, F9): email -> codice; riga col nome del locale se `?next=/v/<uuid>` (`getPublicVenue`, B32: scheletro mentre carica, 404/rete → nessuna riga); validazione al tocco: email non valida → errore sotto il campo e focus, «Scrivi le 6 cifre.» per il codice; errore di campo (`fieldError`) separato da quello di sistema (`systemMessage`/`RateLimitAlert`, in cima alla card); 429: il primario resta pieno con l'etichetta «Riprova tra N min» e il tocco prima della scadenza dice «Aspetta ancora N min»; il codice non si cancella su errore di rete; codice morto → «Codice non più valido» (campo tratteggiato) e un solo «Invia un nuovo codice» + «Cambia email»; sfida mantenuta tra i reload della tab; con `?deleted=1` mostra «Account eliminato…» anche nel passo email; riga sulla privacy (D4): il link compare solo se è definita `VITE_PRIVACY_URL`, altrimenti resta la frase; nel primo passo anche «Continua con Google» (`signInWithGoogle` → `POST /auth/google`, poi come dopo il codice: `setUser` e `destinationAfterLogin`); errori: 403 con il messaggio del backend, 401 «Accesso con Google non riuscito, riprova», 503 «…non disponibile: usa il codice via email». Da 48em (D37 a, F13-1) card centrata in orizzontale e in verticale sotto l'header, larga 480 con padding 32 (bottone Google a 400)
components/GoogleSignInButton.vue «oppure» + bottone ufficiale di Google (F9, F19: solo `renderButton`, `text: continue_with`, `size: large`, `shape: rectangular`, `logo_alignment: center`, larghezza = contenitore fino a 400 px, `theme: outline` in chiaro e `outline_dark` in scuro (scelta del proprietario sulle varianti del 2026-12-02; Google non dà una regola per lo scuro), ridisegnato al resize e al cambio tema; slot con `color-scheme: light` perché l'iframe di Google resti trasparente in scuro (prima un riquadro bianco); niente più «faccia» nostra con il bottone di Google trasparente sopra); non mostra nulla senza `VITE_GOOGLE_CLIENT_ID` o se lo script non si carica (resta il login col codice). Altezza reale del bottone 40 px dentro un iframe di 44 (`margin: -2px -10px` di Google; misurata in Chromium il 2026-12-02, non dichiarata da Google): la slot riserva 44, nessun salto all'arrivo del bottone
utils/googleIdentity.ts     carica `https://accounts.google.com/gsi/client?hl=it` solo nella pagina di login, un solo `initialize()` per client ID (il gestore del token può cambiare tra una visita e l'altra), `renderButton` (`locale: 'it'`: con `hl=it` il testo è italiano anche con il browser in un'altra lingua, F19)
components/StampMark.vue    il timbro (cerchio pieno, vuoto, «prossimo» tratteggiato, «nuovo» animato); stella `#000` sul timbro (P1)
components/StampCard.vue    card timbri della Richiesta, senza branding (D16): griglia di `StampMark`, oltre 20 posti solo numero e «ne mancano N»
components/CodeText.vue     codice card con il trattino `44EE-7A5B` disegnato dal CSS (`::before`): il testo copiato resta `44EE7A5B` e lo screen reader non legge il simbolo
components/BrandCard.vue    card per locale del Profilo a due facce (F18): colore del locale, intestazione piena, sfumatura, `StampMark` in tondi e pillola di stato, retro col bottone Wallet, flip con controllo e swipe; stili `.brand-card*` in `styles/customer.scss`
components/GoogleWalletButton.vue bottone ufficiale «Aggiungi a Google Wallet» (`<a>`, badge italiano sempre nella versione larga su ogni dispositivo, F38, 2026-12-02: largo quanto la colonna dei pulsanti con l'altezza in proporzione, tetto 408×64 (F53, 2026-12-11), senza riquadro in nessun tema (F48, 2026-12-11); `width`/`height` e `aspect-ratio` riservano lo spazio prima del caricamento (F42); si rimpicciolisce in proporzione se lo spazio non basta, `.wallet-button img` in `styles/customer.scss`; l'SVG condensed in `public/google-wallet/` non è più usato)
components/ScanHero.vue     gesto + 3 passi di `/scan`; il premio finale è un disco `--app-prize` (r 27) con il regalo nero dentro l'anello tratteggiato (F16)
components/PromotionNotice.vue avviso "nuova promozione, card da zero" (`variant` customer | staff), mostrato se `promotionChanged`; la variante cliente è un `AppAlert` info; la variante `staff` non è più usata dalla coda (che usa un chip)
components/RewardDialog.vue <dialog> nativo (showModal) per un premio ritirato (D10–D12, D23): audace con coriandoli CSS di 1,5 s, sobrio con `prefers-reduced-motion`; chip col nome del locale, titolo «{premio} Sbloccato!» («{n} × {premio} Sbloccati!», senza nome «Premio Sbloccato!»), «Lo staff lo sa già: ti consegna il premio.», bottone «Perfetto»; si apre dopo che i timbri nuovi hanno finito di riempirsi (700 ms + 110 ms × timbri; con reduced motion subito)
utils/seenStorage.ts        flag in localStorage "il modale del premio di questa richiesta è stato chiuso"
views/CustomerVisitView.vue /v/:venueId  (dove puntano i tag): visita in due passi (salva in Google Wallet, poi chiedi il timbro), ritorno da Wallet, errori con uscita («Questo link non è valido.», «Nessuna offerta attiva», 429 «Riprova tra N min» nel secondario)
views/CustomerRequestView.vue /r/:requestId  (solo polling ogni 2 s, non chiama mai visit): chip di scadenza («Scade tra N minuti», calcolato dal client su `expiresAt`: con l'orologio del telefono sbagliato mente, il backend decide comunque), `StampCard` senza branding con `venueName` (B31), timbri «nuovi» animati per `stampsAdded` **solo se la pagina vede** il passaggio `pending → approved` (aperta già approvata mostra la card finale senza animazione), alert «Premio riscattato: <nome>» persistente (traccia), alert «Premio disponibile» con card piena (con «mostra questa schermata al personale», D12 lo toglie solo dal dialog), codice 24 px in attesa e 15 px a richiesta chiusa
views/NoVenueView.vue       /scan  (connesso, nessun locale, nessun `next`): casa del cliente (D14), `ScanHero`
views/StaffVenuesView.vue   /staff  «I tuoi locali» (un solo locale: va dritto alla sua coda), ruolo «Titolare» / «Staff»
views/StaffQueueView.vue    /staff/:venueId  (F11; F13-2: lista + dettaglio da 48em) coda, esito, conferma/rifiuto con `QueueCard`; vedi «Coda dello staff» sotto
views/SessionErrorView.vue  /session-error  (la sonda di sessione è fallita per un motivo diverso da 401): pagina di stato (icona, «Connessione non riuscita», «Riprova», «Vai alla pagina iniziale»)
views/NotFoundView.vue      qualsiasi altro percorso (`AppEmptyState` con primario «Vai alla pagina iniziale»)
views/dev/ComponentsDemo.vue pagina di prova dei componenti in ogni stato, route `/dev/components` solo con `import.meta.env.DEV` (assente dalla build di produzione)
```

- **Una sola pagina di login, redirect dopo il login** (BACKLOG B7, ribaltata il 2026-11-01): le route sotto
  `AppLayout` hanno `meta.requiresAuth`. `router.beforeEach` chiama `checkSession` una volta per
  caricamento della tab (in cache); nessuna sessione -> `/login?next=<fullPath>`. Aprire `/login`
  da connessi continua come se si fosse appena fatto il login. Un `401` da qualunque chiamata
  a sessione avviata (con un utente già impostato) azzera l'utente e va su `/login?next=<percorso corrente>`.
- **`next` è validato** (`safeNext`): una stringa che inizia con `/`, non `//`, non `/\`, senza
  caratteri di controllo, non `/login...`; qualsiasi altra cosa viene ignorata. Dopo il login: un
  `next` valido vince sempre (anche per lo staff); altrimenti `GET /venues/mine`: 0 locali -> `/scan`, 1 ->
  `/staff/:venueId` (replace), 2+ -> `/staff`. `logout()` svuota lo storage della tab e va su `/login`.
- **Il flusso del cliente è diviso** (chiude B16): `/v/:venueId` chiama `POST /visit` al caricamento.
  `card_created` / `card_not_added` mostrano la schermata Wallet (il backend restituisce `saveUrl`
  ogni volta, quindi non si tiene nulla in `sessionStorage` e un reload non apre nessuna richiesta di timbro).
  "Aggiungi a Google Wallet" apre `saveUrl` e fa partire `POST /card/wallet-added`
  (best effort); "Richiedi il timbro" chiama `visit?requestStamp=1`. Quando la card è
  `active`, un semplice tocco apre da solo la richiesta. `request_pending` / una nuova richiesta ->
  `router.replace` su `/r/:requestId`. `/r/:requestId` fa solo polling su `GET /requests/:id`
  (ogni 2 s), quindi ricaricarla non crea mai una richiesta. Il suo "riprova" ha bisogno del locale, che
  l'API non restituisce (B15): `/v` lo passa nello `state` del router (`router.replace` con
  `{ from: 'visit', venueId }`, F23, 2026-12-02; prima `sessionStorage` `stampy.request.<requestId>`, tolto). Lo `state`
  sopravvive al ricaricamento; una scheda nuova o un URL digitato non lo hanno → niente «Richiedi di nuovo» e la pagina
  chiede di toccare di nuovo il tag.
- **Polling**: cliente ogni 2 s, staff ogni 3 s sulla coda. Gli errori di rete e i `5xx` continuano
  il polling. `usePolling` si aggiorna subito quando la tab torna visibile; la pagina del cliente
  salta i polling mentre la tab è nascosta, la coda dello staff no (nuove richieste) e mostra il
  conteggio dei pending nel titolo della tab.
- **Coda dello staff** (F11, 2026-11-27; sotto 48em una colonna di card; da 48em, F13-2, 2026-12-04, lista a sinistra, 264 px o 360 da 62em, e dettaglio `sticky` a destra: tutte le `QueueCard` restano montate e si mostra solo la selezionata; all'apertura è selezionata la prima, la selezione cambia solo con un tocco, dopo «Chiudi» compare «Nessuna richiesta selezionata»; «↑ N nuove» e «Chiudi tutti» stanno nella barra, che scrive `--queue-bar-h`): `QueueCard` per ogni richiesta, ordinata dalla **più nuova in alto** (client, per `createdAt`; le card restano al loro posto finché non si preme «Chiudi»). Codice card in evidenza, nome del cliente da `displayName` («Nome non indicato» se `null`, B39/D30), «da X» / «scade tra X» (orologio del dispositivo, solo visualizzazione), chip «Nuova» e chip «Premio» con «Consegna: premio» se la card è piena (D29, nessun nome del premio in coda), «Nuova promozione: la card riparte da zero». «Conferma» è sempre attivo (D26: con quantità non valida il tocco porta il focus sul campo; messaggi «Minimo 1.», «Massimo 50.», «Inserisci un numero intero da 1 a 50.»). **«Annulla» solo UI (D27)**: un timer di 4 s (`UNDO_MS`) ritarda la chiamata di Conferma **e** di Rifiuta («Confermo N prodotti» / «Rifiuto la richiesta», nessun calcolo dei timbri); «Annulla» lo cancella senza chiamare il backend; lasciando la pagina entro i 4 s la chiamata parte subito, chiudendo la scheda il tocco si perde. **Geometria stabile (D25, rivista in F29 il 2026-12-02)**: una richiesta che sparisce dalla coda o dà `409` resta come alert giallo piccolo «Scaduta» / «Già gestita» / «Non più in coda» finché non si preme «Chiudi» (niente più altezza bloccata); la card guardata non si sposta quando cambiano altezza le card sopra (`useScrollAnchor`, compensazione dello scroll, nessuna animazione; anche con la pagina in cima una nuova richiesta resta sopra e compare «↑ 1 nuova»; se scade la card guardata si trasforma al suo posto e le successive salgono); messaggi sotto i pulsanti solo quando servono (F28); tocchi ignorati per 300 ms dopo un cambio della lista (`TAP_GUARD_MS`, 0 = spento). «↑ N nuove» conta, dopo il disegno, le richieste nuove il cui inizio è finito sotto la barra fissa (prima solo se lo staff era già sceso). Il testo di «Scaduta/Già gestita» viene da `ApiError.reason` del `409` (B38: `expired` | `approved` | `rejected`); se la richiesta sparisce senza azione propria non c'è `reason` e la stima usa l'orologio del dispositivo (`expiresAt` passato → «Scaduta», altrimenti «Già gestita da un collega»: indicativa). Esito: «Confermata HH:MM · +N timbri», «Rifiutata HH:MM · nessun timbro», con «Consegna: {premio}» (nome dalla risposta del confirm) e «Premio disponibile alla prossima visita»; errori con il codice davanti («{codice} · {messaggio}», «Esito non confermato: controlla la coda prima di riprovare.»); banner di connessione («Connessione assente…», «Non riesco ad aggiornare la coda (errore N)…»). Richiesta nuova: alone sul bordo, 2 impulsi da 1,1 s (solo box-shadow; con `prefers-reduced-motion` bordo fisso), nessuna vibrazione né suono (D28, da provare su telefono). La coda tratta 400/403/404 come `forbidden` (stessa pagina per locale altrui o inesistente). Polling ogni 3 s; il titolo della tab mostra il conteggio dei pending. «Chiudi» / «Chiudi tutti», «↑ N nuove».
  separato dallo stato del refresh in background (`pollError`), quindi un `404`/`409` non viene più cancellato dal
  polling successivo; i messaggi sono sticky in alto; un errore di rete su confirm/reject dice che
  l'esito è sconosciuto ("Esito non confermato…"). Ogni card mostra "scade tra …" (orologio del dispositivo,
  solo visualizzazione), una quantità digitabile (1–50, il backend valida comunque), "Rifiuta" in
  `btn-outline-danger`, e nomi dei pulsanti che includono il codice della richiesta.
- **Feedback al cliente** (F10, 2026-11-27; sostituisce F4): `/r/:requestId` mostra «Aspettiamo la conferma dello staff» con chip «In attesa» e «Scade tra N minuti» / «In scadenza»; approvata: «Richiesta approvata» + «+N timbri» e la `StampCard` con i timbri nuovi animati (a 110 ms l'uno, massimo 10 passi di ritardo: «tonfo» e anello che si espande una volta in 0,9 s, `--app-dur-new`; con `prefers-reduced-motion` nessun movimento e anello fisso più spesso); non confermata o scaduta: «Nessun timbro aggiunto.» + «Richiedi di nuovo». Se `rewardsRedeemed > 0` si apre `RewardDialog` finché non viene chiuso; la chiusura salva `stampy.reward-seen.<requestId>` in `localStorage`, quindi un reload prima della chiusura lo mostra di nuovo e dopo la chiusura mai. Raggiungere N/N da solo non apre il dialog: resta l'alert «Premio disponibile» (con approvata e piena: «Il prossimo timbro dà il premio.»). Tutti i numeri e il nome del premio vengono dal backend; lo staff non ha più né toast né card di esito a tempo (`ToastStack.vue` eliminato in F4): l'esito sta nella `QueueCard`. **F23 (#107, 2026-12-02):** «Richiedi di nuovo» compare solo entrando dalla Visita (`state.from === 'visit'`, `utils/requestOrigin.ts`). Entrando dallo storico (`from: 'history'`): nessuna animazione `fresh`, nessun `RewardDialog`, nessun `markRewardSeen`, nessuna card col saldo attuale per le approvate (card col nome del locale, «Premio riscattato: nome» senza «Lo staff lo sa già…», «Richiesta approvata» con «+N timbri»); rifiutata/scaduta con il testo «Per una nuova richiesta avvicina il telefono al tag o inquadra il QR.» (senza `state` resta «Avvicina di nuovo il telefono al tag del locale per fare una nuova richiesta.»); in attesa come oggi con polling e, se approvata mentre la si guarda, passa alla vista «da storico» senza dialog. «Indietro» di `AppLayout.vue` (sul telefono nell'header, da 48em sotto la barra) solo con `from === 'history'`, con `router.back()` (lo storico tiene i filtri nella query).
- **Storico** (F12, 2026-11-27; `components/RequestHistory.vue`, prop `audience: 'customer' | 'staff'`, montato da `/staff/:venueId/history` e `/history`): la query string è la fonte di verità (`status`, `minStamps`, `maxStamps`, `from`, `to` e, solo cliente, `venueId`; valori malformati scartati; per lo staff un `venueId` in URL è scartato). Prima pagina con i filtri, «Carica altri» con `cursor = nextCursor` degli stessi filtri (dedup per `requestId`); `total` del backend come «N richieste» e «Mostrate X di N» (`role=status`). Le frecce avanti/indietro con «1–50 su 122» e il selettore 25/50/100 di F12 non sono state fatte: vedi `BACKLOG.md`. Righe raggruppate per **giorno locale del dispositivo** (Oggi / Ieri / data, intestazione sticky) con `AppStatusChip` («Non confermata» al posto di «Rifiutata»); riga con premio: chip «Premio», fondo `prize-tint`, «Premio riscattato: <nome>» (`reward`, B33; con più premi «N premi riscattati: <nome>»); staff: riga principale = codice card, seconda riga `displayName` · dettaglio («Marta · 2 timbri»); cliente: nome del locale, mai il proprio nome. «Filtri · N», chip dei filtri attivi rimovibili (≥ 44 px), «Azzera» come link; errori di validazione sotto il **gruppo** (Timbri, Periodo; i campi colpevoli hanno `aria-invalid`/`aria-describedby`); filtri non validi → la lista sparisce e compare «Correggi i filtri» (il pannello si apre da solo); filtro «Locale» solo per il cliente con almeno 2 card (opzioni da `GET /cards/mine`; un `venueId` che dà 404 viene tolto con `router.replace`); stati scheletro, errore con «Riprova», vuoto a due cause (nessuna richiesta / nessun risultato), errore di «Carica altri» con ritentativo; ricaricamento a cambio filtri con barra da 3 px in cima, lista non attenuata (CLS 0). Un watcher con debounce (250 ms) fa `router.push` della query solo se diversa, così Indietro ripristina i filtri e una raffica di digitazione è una voce. «Dal»/«Al» sono inviati come istanti reali (inizio del giorno locale, ultimo millisecondo del giorno locale, fuso del dispositivo): nessuna modifica backend; limite noto, un dispositivo in un fuso diverso da quello del locale vede i giorni del proprio fuso (non c'è `venues.timezone`). `AppField` ha la prop `invalid`. **F20 (2026-12-02):** il pannello filtri non ha più `<select>`: Esito = `AppChoiceGroup` (`statusOptions`: una voce in più per «Premio» o per la regola dei Timbri; `AppChoiceGroup` eliminato in C28, 2026-12-03), Locale = `AppSelect` (`venueOptions`), sopra Dal/Al la riga di preset «Oggi / Ultimi 7 giorni / Questo mese» (pulsanti `aria-pressed`, giorno locale del dispositivo; un preset è attivo finché Dal e Al valgono il suo intervallo; un secondo tocco lo toglie); le query inviate non cambiano. In `stampy.scss` `color-scheme` chiaro e scuro e `accent-color: var(--app-action)`. Il testo «Approvate» del filtro resta (il cambio in «Confermate» è di F31). **F33 (2026-12-02):** Esito = `AppSelect` (`id="h-status"`, «Tutti» + `STATUSES` con `STATUS_FILTER_TEXT`; stesse query e stesso chip); i preset del periodo stanno sotto Dal/Al come link di testo (`AppButton variant="link"`, `.hist-preset`, `aria-pressed`, spunta e grassetto da attivi, gruppo `role="group"` «Scorciatoie per il periodo»); tutti i controlli del pannello hanno il bordo dei campi (`--app-field-bw`, 2 px, in `stampy.scss`); a 390×844 Dal/Al stanno sopra la piega. **F21 (#104, 2026-12-02):** il fieldset «Timbri» esiste (`v-if`) solo se `statusHasStamps(form.status)` (oggi solo `approved`; con F22 si aggiunge lì l'esito «Premio»); `normalize()` toglie `minStamps`/`maxStamps` dai filtri applicati (`parseQuery`, quindi anche da un URL ricaricato) e dalla richiesta (`toApi`); un watcher su `form.status` azzera valori ed errori dei Timbri lasciando «Approvate», senza messaggi; l'URL normalizzato non viene riscritto (come per i valori malformati). Min/Max hanno `aria-describedby="h-stamps-msg"` solo quando il messaggio esiste. **F22 (#106, 2026-12-02):** esito «Premio» come opzione del menu Esito dopo «Approvate» (`OUTCOMES`, tipo `Outcome = RequestStatus | 'reward'`): nel form è `status='reward'`, in URL e richiesta diventa `status=approved&reward=true` (`toQuery`, `toApi`; `HistoryFilters.reward?: true` in `api/endpoints.ts`); `parseQuery` lo rilegge solo con `status=approved` (altrimenti, anche senza `status`, `reward` è scartato). `statusHasStamps` vale per `approved` e `reward`. Chip dei filtri attivi «Esito: Premio» con icona del regalo e accento `--app-prize*` (`.hist-chip.is-prize`); stato vuoto «Nessuna richiesta con premio per questi filtri.». `removeChip` normalizza anche l'URL (niente `minStamps`/`maxStamps` rimasti dopo aver tolto l'Esito). **B50** (backend, 2026-12-02): l'API dello staff accetta `handledByMe=true` e `GET /venues/mine` dà `memberCount`. **F25 (#113, 2026-12-03):** per lo **staff** di un locale con più di un membro (`memberCount > 1` da `GET /venues/mine` tramite `useMemberships`, C34; mai per l'owner, che avrà F26, né per il cliente) il pannello ha, subito sotto Esito, l'interruttore «Gestita da me» (`AppSwitch`, `id="h-mine"`; F39-9, variante A). È il campo `handledByMe` dei filtri (`''`/`'true'`): acceso → `?handledByMe=true` in URL e richiesta (B50), chip «Gestita da me», conta in «Filtri · N», si azzera con «Azzera», vale anche per «Carica altri» e «Correggi i filtri»; dall'URL si legge solo `true` e solo per lo staff; finché `handledByMeAllowed` non è noto un `handledByMe=true` nell'URL resta valido, se poi il flag non è offerto (owner, membro unico) è tolto con `router.replace`. Cambiando locale dall'header il flag si spegne (rimontaggio per `:key="route.path"`). Stato vuoto col flag: «Nessuna richiesta gestita da te con questi filtri.» (precede quello di «Premio»). **F34 (2026-12-03):** anche Dal/Al hanno `aria-describedby="h-period-msg"` solo quando il messaggio esiste; la riscrittura dell'URL normalizzato non è stata fatta. **F23 (#107, 2026-12-02):** le righe del **cliente** sono link a `/r/:id` con `state: { from: 'history' }`: il nome del locale è un `RouterLink` «stirato» (`.hist-link`, `::after` che copre tutta la riga, anello di focus `--app-ring` sul `::after` con `outline-offset: -3px`; hover = sottolineatura del nome), `aria-label` da `rowLabel` (esito, «+N timbri» / «Premio riscattato: nome» / «Nessun timbro», locale, data completa `toLocaleString('it-IT')`); al ritorno il focus va al link della riga letta da `history.state.forward` (solo se è nella prima pagina caricata). Righe dello staff non cliccabili (superato da F50, in fondo a questo punto). **F13-4 (#129, 2026-12-10; sostituisce quanto sopra su campi data e disposizione dei filtri):** da 48em i filtri sono due righe i cui campi si dividono la larghezza (Esito · Locale / «Gestita da me»; Timbri · Periodo, Periodo largo il doppio); sotto 48em una colonna. Da 62em barra sempre visibile (niente toggle, chip sotto, campi 48 con `pointer: fine`). «Min» / «Max» dentro il campo (`AppField inline`). Dal/Al sono `AppDatePicker`: bottone con il valore in `data-value` e calendario nostro in un `<dialog>`; niente digitazione, niente date future né intervalli invertiti (gli errori restano per l'URL). Righe cliente con chevron (F40) e hover solo con puntatore preciso; codice mai a capo (sotto 22,5 rem il chip staff scende accanto al dettaglio). Aprendo una riga lo storico salva nello `state` il numero di pagine (`stampyHistoryPages`), al ritorno le ricarica (max 10) e mette il focus sulla riga. **F50 (#150, 2026-12-11):** le righe dello **staff** (anche owner) approvate e rifiutate si aprono sul posto: il codice card è un `button` stirato (`.hist-expand`, `aria-expanded`, freccia giù/su) e il dettaglio (`.hist-extra`) mostra «Richiesta» + ora e «Gestita da» + `resolverDisplayName` (senza nome «Nome non indicato») e ora, con la data se il giorno è diverso dalla richiesta. Più righe possono restare aperte; una nuova prima pagina (filtri, «Riprova») le chiude, «Carica altri» no. In attesa e scadute non sono interattive. Sulle righe dello staff, fino a una lista di 26rem (telefono da 430 px, sostituisce i 22,5 rem sopra) codice e freccia stanno sopra e il chip accanto al dettaglio. Righe del cliente invariate.
- **Codice card sulla pagina del cliente**: `/r/:requestId` mostra "Codice card: …" mentre è pending e dopo la chiusura della richiesta (da `publicCode` nella risposta del polling).
- **Quantità digitata** (corregge il bug del reset): l'input mostra una stringa `drafts` per richiesta (`@input`), quindi i re-render di polling/orologio non possono sovrascriverla (il vecchio `:value` + `@change` veniva riportato al valore confermato a ogni polling). Una bozza valida aggiorna anche `products`; una non valida (vuota, non intera, fuori da 1–50) mostra il messaggio sotto il campo e «Conferma» (sempre attivo, D26) porta il focus sul campo invece di forzare il valore in silenzio. `+`/`−` mantengono i limiti 1–50. Le bozze delle richieste uscite dalla coda vengono scartate.
- **Accessibilità**: le pagine hanno un `<main>`; dopo ogni navigazione (non la prima) `router.afterEach`
  vi sposta il focus. Login: l'errore è collegato al campo (`aria-describedby`), il focus va al
  campo del codice dopo l'invio, il countdown è annunciato al massimo una volta al minuto.
- `/staff` con 0 locali reindirizza a `/scan` (quindi `/` fa lo stesso per un cliente).
- **I timbri non si calcolano mai qui**: lo stepper invia i prodotti consumati, e il saldo
  e i `rewards` mostrati vengono dalla risposta del backend.
- **Stile** (design system dir-i, F7 e F8, 2026-11-27): Bootstrap 5.3 solo via Sass. `styles/stampy.scss` ha due livelli di token: variabili Sass per ciò che Bootstrap ha (`$primary` `#f16417`, `$body-*`, `*-bg-subtle`/`-text-emphasis`/`-border-subtle` per gli alert, raggi 12/14/18/28, bordi 1,5 px, campi 2 px, alert 3 px) e custom property `--app-*` per i ruoli che Bootstrap non ha (`bg`, `surface`, `surface-2`, `field`, `link`, `action*`, `danger*`, `ok*`, `warn*`, `info*`, `prize*`, `stamp*`, `ring`, `scrim`, durate `--app-dur-*`), definiti **una volta per tema** in `:root,[data-bs-theme=light]` e `[data-bs-theme=dark]`; i componenti leggono solo `--app-*`. `$min-contrast-ratio: 4.5` e `$color-contrast-dark: #1f1612`: il testo sul primario è scuro (D1-a), niente più testo bianco forzato; bordo del primario `#9a3412` solo in chiaro. **Anello di focus unico** `--app-ring` (3 px, blu `#1d4ed8` / `#8fb0ff`) su `:focus-visible`, `.btn`, `.form-control`, `.form-select`, `.dropdown-item`; l'alone di Bootstrap è spento e il focus di `.btn` non prende i colori di hover. Hover solo da puntatore preciso (`@media (hover: none), (pointer: coarse)` rimette i colori di riposo). Movimento solo CSS con `prefers-reduced-motion`. Font **self-hosted** in `public/fonts/` (woff2 variabili latin, un file per famiglia, licenze `OFL-*.txt` accanto, nessun CDN): Unbounded (titoli), Instrument Sans (corpo), Figtree (bottoni, label); preload dei primi due in `index.html`. Nome del prodotto: `$product-name` / `--app-product-name` (D5, non ancora usato). `--stampy-brand` resta come alias di `--app-brand`. `$spacers` non cambiati (21b §7.13). `main.ts` imposta `data-bs-theme` da `prefers-color-scheme` e segue i cambi. Un solo rosso per tema (`--app-danger`) con `.danger-zone` e `.btn-danger-soft` (sezione «Elimina l'account» del Profilo). Il menu `#app-menu` marca la voce attiva con una barra a sinistra, non con il pieno arancione. **Componenti (F8)**: vedi `components/ui/` nella mappa dei file; `.btn` ha `--bs-btn-disabled-opacity: 1`; `.btn-outline-primary` e `.profile-row` sono stati rimossi; `.filter-toggle` aperto = `surface-2` + bordo `text`. I primari non sono mai `disabled` (anche «Conferma» della coda: il tocco con quantità non valida porta il focus sul campo); `$spacers` ancora non introdotti.
- Il testo della UI è in italiano, scritto direttamente nei componenti; niente i18n, Pinia, JS di Bootstrap né bootstrap-vue.

## 3. Endpoint

| Metodo e path | Auth | Comportamento |
|---|---|---|
| `GET /api/health` | no | `200` |
| `POST /api/auth/email/request` | no (limiter IP) | `202 {challengeId}`; cooldown di 45 s e tetto 5/ora → `429` + `Retry-After`; errore email → `503` |
| `POST /api/auth/email/verify` | no (limiter IP) | `200 {user:{id,email,displayName}}` + cookie `sid`; codice sbagliato su una sfida viva → `400 {error:"InvalidCode", message:"Codice non valido", attemptsRemaining}`; qualsiasi sfida non utilizzabile (scaduta, tentativi esauriti, già usata, sostituita, sconosciuta) → `400 {error:"CodeExpired", message:"Codice scaduto"}` |
| `POST /api/auth/google` | no (limiter IP) | body `{idToken}` (stringa 1-4096; il resto → `400`) → `200 {user:{id,email,displayName}}` + cookie `sid` (mai il token nel body). Il token è verificato (firma, `aud` = `GOOGLE_CLIENT_ID`, `iss`, `exp`). `sub` già noto → accesso allo stesso utente (anche se l'email nel token è cambiata); `sub` nuovo: `email_verified` falso → `403 GoogleEmailRejected` + evento `google_untrusted_email_rejected`; email libera → utente nuovo (anche con email di terzi, es. `libero.it`); email di un utente esistente → collegamento (evento `identity_linked`) **solo** se `@gmail.com` oppure `hd` presente, altrimenti `403 GoogleEmailRejected` + evento di rifiuto; dati incoerenti (utente anonimizzato, altra identità google dello stesso utente) → stesso `403` **senza** evento; token non verificabile → `401 InvalidGoogleToken`; `GOOGLE_CLIENT_ID` assente → `503`. Il nome non viene salvato (`displayName` resta `null`) |
| `GET /api/auth/me` | sì | `200 {user:{id,email,displayName}}` (sonda in sola lettura) |
| `PATCH /api/auth/me` | sì (limiter IP) | body `{displayName}` (B5/#58, 2026-11-12): dopo normalizzazione NFC, trim e riduzione degli spazi interni 3-50 caratteri, solo lettere Unicode, segni combinanti, cifre, spazio, `'`/`’`, `-`, `.`, con almeno una lettera (fix b5b, 2026-11-16; campi extra → `400`, `forbidNonWhitelisted`); `200 {user:{id,email,displayName}}`; vuoto o non valido → `400` con `details`; non autenticato o utente anonimizzato (`anonymized_at IS NULL` nel `WHERE`) → stesso `401`; il nome non si può cancellare (`NULL` solo all'inizio); nessun evento in `auth_events`; `updateMe` sta nel controller (`auth.dto.ts`) |
| `POST /api/auth/logout` | sì | `204`, cookie rimosso, evento `logout` |
| `POST /api/auth/account/delete/request` | sì (limiter IP) | nessun body; `202 {challengeId}`, il codice OTP va **sempre** all'email dell'utente di sessione (mai da body); owner/staff di un locale e admin di piattaforma → `403 Forbidden`, nessuna sfida; cooldown e tetto orario come il login (`429` + `Retry-After`) |
| `POST /api/auth/account/delete/confirm` | sì (limiter IP) | body `{challengeId, code}` (stesso DTO di `verify`) → `204` e cookie `sid` rimosso; codice sbagliato → `400 InvalidCode` con `attemptsRemaining`; sfida non utilizzabile **o di un altro indirizzo** → `400 CodeExpired`; diventato owner/staff tra richiesta e conferma → `403` (controllo dentro la transazione); l'utente è anonimizzato (vedi §6) |
| `POST /api/venues/:venueId/visit[?requestStamp=1]` | sì | nuova card → `201 {state:"card_created", saveUrl, publicCode, venueName, rewardName}`; richiesta pending viva → `200 {state:"request_pending", requestId, expiresAt, promotionChanged, venueName, rewardName}`; card `not_added` e senza `requestStamp=1` → `200 {state:"card_not_added", saveUrl, publicCode, venueName, rewardName}` (nessuna richiesta); nuova richiesta → `201` (stessi campi; `promotionChanged` = la card è ferma su una promozione non più attiva); `venueName` e `rewardName` (B31, 2026-11-27) sono in tutte le risposte e sono il nome del locale e il premio della promozione attiva; più di 10 nuove/ora per card → `429` + `Retry-After`; `requestStamp` diverso da `1` → `400` |
| `POST /api/venues/:venueId/card/wallet-added` | sì | `204`; `not_added` → `active` (UPDATE condizionato, idempotente); nessuna card per questo utente e locale → `404` |
| `GET /api/requests/:requestId` | sì | `200 {status, publicCode, expiresAt, stampsCount, stampsRequired, venueName, rewardName, promotionChanged}` (`venueName` da un join con `venues` sulla FK composita della card, quindi l'ownership resta in SQL; `rewardName` = premio della promozione mostrata, cioè la attiva se `promotionChanged`, altrimenti quella della card, **in ogni stato**; se `promotionChanged` è `true`, mai per `approved`, `stampsCount` è `0` e `stampsRequired` quello della promozione attiva; `publicCode` = il codice della card, così il cliente può leggerlo allo staff a qualsiasi passo); se `approved` anche `stampsAdded` (somma degli eventi `stamp` di quella richiesta), `rewardsRedeemed` (conteggio dei suoi eventi `redeem`) e `reward` (nome del premio della promozione, uguale a `rewardName`); richiesta di un altro o inesistente → `404` identico |
| `GET /api/public/venues/:venueId` | **no, pubblico** (B32, 2026-11-27) | `200 {name}`: solo il nome del locale, per la pagina di login (D3). UUID inesistente **o malformato** → stesso `404 {error:"VenueNotFound", message:"Venue not found"}` (formato controllato nel controller con `isUUID`, non con `validate`, che darebbe `400` e farebbe distinguere i due casi); limiter per IP `ipPublicRateLimit` (60 richieste / 15 minuti, secchio separato da quello di `/auth/email/*`); risposta mappata a mano, cookie ignorato; nessun `Cache-Control`. Dominio `src/api/public/` |
| `GET /api/venues/mine` | sì | `200 {venues:[{venueId,name,slug,role,memberCount}]}` (`memberCount`, B50, 2026-12-02: numero di membri attuali del locale, owner e staff, righe di `venue_members` contate con una sottoquery in `listVenuesOfUser`; mai nomi, email o id; locali archiviati esclusi come prima) |
| `GET /api/venues/:venueId/requests` | sì + owner/staff | `200 {requests:[{requestId,publicCode,displayName,stampsCount,stampsRequired,promotionChanged,createdAt,expiresAt}]}`, max 50, mai l'email (`displayName`, B39: `users.display_name` con `innerJoin` su `cards.user_id`; `string | null`, `null` per utente anonimizzato o senza nome) (con `promotionChanged` `true`: `stampsCount` `0` e soglia della promozione attiva) |
| `GET /api/venues/:venueId/operators` | sì + **solo owner** (staff → `403`) | `200 {operators:[{userId,displayName,email,isMember}]}`: chi ha approvato o rifiutato almeno una richiesta del locale, ex membri compresi; ordine `displayName`, `email`, `userId` (nulli in fondo); utente anonimizzato con `displayName` ed `email` a `null`; non paginato (B51). Unica risposta con l'email di altri utenti |
| `GET /api/venues/:venueId/requests/history` | sì + owner/staff | le richieste del locale, dalla più recente (`created_at DESC, id DESC`), **mai l'email**, **paginate a cursore** (B19, 2026-11-27): `limit` intero 1–100 (default 25, `HISTORY_DEFAULT_LIMIT` / `HISTORY_MAX_LIMIT` in `staff.dto.ts`), `cursor` opaco restituito da una pagina precedente (malformato → `400`); `offset` → `400`. Query facoltativa (tutti in AND, campi sconosciuti → `400`, anche `venueId`, solo del cliente): `status` (`pending\|approved\|rejected\|expired`), `minStamps` / `maxStamps` (1–50, quantità confermata, premio incluso = somma di `stamp_events.quantity` della richiesta, quindi corrispondono solo richieste `approved`), `reward` (B49, 2026-12-02: solo il valore `true`, qualsiasi altro → `400`; richieste con almeno un evento `redeem`, `exists` su `stamp_events` nelle `conds` di `getHistory`, quindi la richiesta con più premi compare una volta; con `status` diverso da `approved` → `200` con 0 righe; totali e cursori lo ereditano), `handledByMe` (B50, 2026-12-02, solo su questa route: solo il valore `true`, qualsiasi altro → `400`; DTO `staffHistoryQueryDTO`, che estende `historyQueryDTO`, quindi `GET /requests/mine` lo rifiuta con `400`; il controller lo trasforma in `handledBy` = utente di sessione e `getHistory` aggiunge `resolved_by = <utente>` nelle `conds`: approvate e rifiutate chiuse da lui, mai scadute né in attesa; totali e cursori lo ereditano; vale per owner e staff; non membro, ex membro e locale inesistente → stesso `403`), `from` / `to` (su `created_at`; `YYYY-MM-DD` letto come UTC, `to` inclusivo fino alla fine di quel giorno, oppure un istante ISO 8601 completo; `from` successivo a `to` → `400`; le date future sono accettate, il blocco è una regola della UI). Nessuna data → tutte le date; solo `from` → da quel momento; solo `to` → fino a quel momento. Le righe scadute ma ancora `pending` vengono prima fatte scadere (scadenza lazy). `200 {requests:[{requestId,publicCode,displayName,status,createdAt,resolvedAt,stamps,stampsAdded,rewardsRedeemed,reward}], total, pageStart, pageEnd, prevCursor, nextCursor}` (`total` = righe con gli stessi scope e filtri; `pageStart`/`pageEnd` posizioni 1-based della pagina, `0`/`0` se vuota; `prevCursor` `null` sulla prima pagina e `nextCursor` sull'ultima; `total` e posizione con una `count` in SQL, 2 query per pagina; il cursore non porta lo scope; `displayName` come nella coda; `stamps`, `stampsAdded`, `rewardsRedeemed`, `reward` sono `null` se non `approved`; `reward` (B33, `string | null`) è il nome del premio della promozione dell'evento `redeem` della richiesta, `null` anche per un `approved` senza premio consumato e mai presente nella coda, D29) **Solo qui (B53), `resolverDisplayName`** (`string \| null`, nella riga dopo `displayName`): `users.display_name` di `resolved_by` (`left join`), anche se non è più membro; `null` se `pending`/`expired`, senza nome o anonimizzato; mai email né id. Assente in `GET /requests/mine`. **`operatorId`** (uuid, B51, solo su questa route e **solo owner**: lo staff riceve `403` qualunque sia il valore): richieste con `resolved_by` = quell'utente, in AND con gli altri filtri e col cursore; insieme a `handledByMe` → `400`; chi non ha gestito richieste del locale (anche inesistente) → `404 {error:"OperatorNotFound", message:"Operatore non trovato"}`. |
| `GET /api/requests/mine` | sì | le richieste **proprie** del cliente connesso in **tutti** i locali, dalla più recente; stessi filtri, stessa paginazione a cursore, stessa scadenza lazy e stessa riga dello storico staff, più `venueName` e senza `resolverDisplayName`; in più `venueId` (UUID, B34, `mineQueryDTO`): solo le richieste di quel locale, che deve avere una card del cliente (verifica in SQL su `cards.user_id`), altrimenti `404 Venue not found` identico per locale altrui, senza card o inesistente; combinabile con gli altri filtri e col cursore (scope `cards.user_id` in SQL, così nessuno vede la richiesta di un altro). `200 {requests:[{requestId,publicCode,venueName,displayName,status,createdAt,resolvedAt,stamps,stampsAdded,rewardsRedeemed,reward}], total, pageStart, pageEnd, prevCursor, nextCursor}` (`displayName` = il nome del cliente stesso: servizio e mapper sono condivisi). Entrambi gli storici chiamano `requestsSrv.getHistory(scope, filters)` con scope `{venueId}` (staff) o `{userId}` (cliente). Route fissa registrata prima di `/:requestId` |
| `POST /api/venues/:venueId/requests/:requestId/confirm` | sì + owner/staff | body `{stamps}` = **prodotti consumati, premio incluso** (intero 1–50) → `200 {status:"approved", stampsCount, stampsRequired, rewards, stampsAdded, reward}` (`stampsAdded` = timbri registrati, `rewards` = premi consumati); `404`/`409` (`409` anche senza promozione attiva); il `409 «Richiesta non più valida»` ha il body `{error:"GenericError", message:"Richiesta non più valida", reason}` con `reason` = `expired` \| `approved` \| `rejected` (B38, da `RequestNotValidError`, `errors/request-not-valid.error.ts`, handler registrato prima di `genericErrorHandler`; una riga ancora `pending` con `expires_at <= now()` dà `expired`); il `404` e il `409 «Nessuna promozione attiva per questo locale»` non hanno `reason`; **promozione della card cambiata → rollover**: la card riparte da 0 sulla promozione attiva; dopo il commit il pass Google viene aggiornato best effort (un fallimento del Wallet non cambia mai la risposta) |
| `POST /api/venues/:venueId/requests/:requestId/reject` | sì + owner/staff | `200 {status:"rejected"}`, non tocca la card; `404`/`409` (stesso `reason` di `confirm`) |

| `GET /api/cards/mine` | sì | le card **proprie** del cliente connesso, una per locale, dalla più recente (B30, 2026-11-27): `200 {cards:[{venueId, venueName, branding:{logoUrl, backgroundColor, bannerUrl?}, stampsCount, stampsRequired, rewardName, walletStatus, saveUrl}]}`. `rewardName` (B44, 2026-12-02, `string | null`) è il `reward` della promozione **attiva** (lo stesso del text module `PREMIO` del pass), letto nel controller dal `promotionConfigSchema.parse` già usato per `stampsRequired`; `null` solo senza promozione attiva (stesso caso di `saveUrl: null`). Scope `cards.user_id` in SQL, locali archiviati esclusi, promozione attiva con `now()` del DB; il `saveUrl` è firmato in locale (nessuna chiamata a Google). Locale senza promozione attiva → `saveUrl: null` e `stampsRequired: 0`; card su promozione non più attiva → `stampsCount: 0` e `stampsRequired` della promozione attiva, come `visit`. Nessun `publicCode`, `cardId` o `walletObjectId`; nessuna scrittura. `venueId` alimenta il filtro per locale di B34 |

Non esiste una route di creazione della card: la crea solo `visit`; `GET /cards/mine` la legge soltanto.

Errori: `400` validazione (`details` con `property` e `constraints`, mai un'eco di
`value`), `400 MalformedBody` per JSON malformato, `413 BodyTooLarge`, `404 NotFound` JSON
per ogni route `/api` inesistente, `400` codice OTP, `401` unico, `403` non membro,
`404` risorsa inesistente o di un altro, `409` richiesta non più valida / nessuna promozione
attiva, `429` limiti (sempre `{error:"TryLaterError", message:"Riprova più tardi",
retryAfterSeconds}` + header `Retry-After` con lo stesso valore, anche dal limiter per IP),
`500` JSON generico. (Le stringhe di `message` sono letterali italiani nel codice.)

## 4. Convenzioni

- **Ordine dei middleware** su una route protetta:
  `rate limit → isAuthenticated → requireRole → validate(params) → validate(body) → controller`.
  `isAuthenticated` è montato **per route** (mai su `/api/auth` in blocco: `/email/*`
  è pubblica). Conseguenza accettata: senza cookie un parametro malformato dà **401**; con
  un ruolo mancante un `venueId` malformato dà **403**.
- **Generics aperti su `P`** in `isAuthenticated`, `requireRole` e `requireAuth`: servono
  per combinare più handler con controller tipizzati dal DTO dei params. Nessun cast nei
  controller.
- **Utente autenticato in `req.auth`**, letto con `requireAuth(req)`. **Mai `req.user`**:
  `@types/passport` dichiara già `Express.Request.user` e un nostro tipo renderebbe
  l'handler non assegnabile a `RequestHandler`.
- **Ruoli**: mai nella sessione o in `req.auth`; `requireRole` legge `venue_members` a ogni
  richiesta. Un `venueId` non-UUID è trattato come "non membro" (evita Postgres 22P02).
- **Errori**: ogni `GenericError` va scritto col suo status. Un errore ricorrente merita una
  classe + handler registrato **prima** di `genericErrorHandler`. L'handler generico espone
  status e messaggio **solo** per `GenericError`; tutto il resto → `500` JSON generico con
  i dettagli solo nei log. Gli errori del body-parser (JSON malformato, body troppo
  grande) hanno un handler dedicato (`400 MalformedBody`, `413 BodyTooLarge`).
- **Tempo**: sempre il `now()` del DB nelle query, mai `new Date()` per le scadenze.
- **UPDATE di stato**: sempre col filtro di stato nel `WHERE` (`revoked_at IS NULL`,
  `status = 'pending'`, `consumed_at IS NULL`, …).
- **Risposte**: sempre mappate, mai `res.json(row)`; il token di sessione non compare mai nel
  body.
- **Input**: `validate(dto, origin)`; validate usa whitelist e forbidNonWhitelisted
  (campi extra → 400), e un body mancante dà 400 "missing body" tramite GenericError.
- **Cookie**: sempre da `sessionCookieOptions()` (httpOnly, secure solo in produzione,
  SameSite=Lax, path `/`); solo il login aggiunge il `maxAge`.
- **Audit**: `authEventsSrv.log(type, { email?, userId?, provider?, metadata? }, tx?)`;
  l'email finisce solo in `subject_hash`, i metadata sono validati per tipo.
- **Timbri**: la regola vive **solo** in `splitStamps`; nessun altro posto ricalcola i
  segmenti. Vale solo per `type = "stamps"`.
- **Dati**: passare sempre `venueId` insieme agli id delle risorse (FK composte e
  ownership). Tipi di dominio solo da `db/types.ts`; enum solo dai `pgEnum`.

## 5. Flussi

**Login email — request**: una transazione, che per prima cosa prende un `pg_advisory_xact_lock` sul
destinatario (le richieste concorrenti dello stesso indirizzo si mettono in coda), legge i secondi dall'ultimo invio, gli invii
nell'ultima ora e l'età del più vecchio; i controlli vengono **prima** di toccare le righe
(evento `otp_send_blocked` committato); poi chiude la challenge viva (ma non una più giovane del cooldown e
ancora utilizzabile: sarebbe di una richiesta concorrente, e l'INSERT darebbe 23505), inserisce la nuova,
scrive `otp_sent`; il 23505 dall'indice parziale → 429. Dopo il commit invia l'email
(`ConsoleEmailSender`, `GmailEmailSender` o entrambi, secondo `OTP_PROVIDER`); se l'invio fallisce → `503`.

**Login email — verify**: il tentativo viene contato in modo atomico **fuori** dalla
transazione; codice sbagliato → `otp_failed`, invalidazione al quinto errore, 400 generico;
codice giusto → una transazione con consumo monouso, `loginWithEmail`, sessione, eventi
(`otp_verified`, `identity_linked` se l'identità è stata aggiunta, `login_success`). Cookie
scritto **dopo** il commit.

**Login con Google**: `GoogleTokenService.verify` (401 se il token non si verifica) → una transazione con `loginWithGoogle` (ricerca per `(google, sub)`; altrimenti `classifyGoogleEmail` e `INSERT … ON CONFLICT DO NOTHING` su `users` e su `auth_identities`; la richiesta perdente di una race rilegge per `sub` ed entra nello stesso utente), sessione con `auth_provider = google`, eventi (`identity_linked` se collegato, `login_success`); un rifiuto scrive `google_untrusted_email_rejected` **fuori** dalla transazione (altrimenti sparirebbe) e risponde 403. Cookie dopo il commit. Chi ha creato l'account con Google e un'email di terzi può poi entrare anche col codice via email: `loginWithEmail` aggiunge l'identità `email` allo stesso utente. L'email è normalizzata (minuscola) sia nel service sia nel controller (il vincolo `users_email_normalized_ck` darebbe `500`). Non c'è un `nonce` (`BACKLOG.md` B25).

**Richiesta autenticata**: cookie `sid` → controllo della forma (43 caratteri) → SHA-256 → SELECT
con join su `users` e filtri (`revoked_at NULL`, `expires_at > now()`,
`created_at > now() - 90 days`, `anonymized_at NULL`) e `needs_touch` calcolato dal
DB; se serve, UPDATE di `last_seen_at` e `expires_at = LEAST(now()+30d, created_at+90d)`.
Qualsiasi fallimento → stesso 401.

**Logout**: transazione (revoca condizionata + evento solo se la revoca è avvenuta)
→ `clearCookie` → 204.

**Tocco del cliente (`visit`)**: utente da `req.auth` (body ignorato) → locale e promozione
attiva → `addOrGetCard`. Card nuova → 201 `card_created` + `saveUrl`. Card esistente →
scadenza lazy → richiesta pending viva? 200 **senza consumare quota** → card `not_added`
e senza `?requestStamp=1` → 200 `card_not_added` + `saveUrl` (firmato di nuovo in locale) +
`publicCode`, **nessuna richiesta creata** → altrimenti `checkCardRateLimit` (10/ora per card) → `newRequest` con `ON CONFLICT` sul vincolo parziale;
se la race è persa, restituisce la richiesta pending appena creata. Le risposte con richiesta portano `promotionChanged` (`card.promotionId !== promozione attiva`); `visit` non modifica la card.
Polling e coda calcolano `promotionChanged` confrontando `cards.promotion_id` con la promozione attiva (`venueSrv.getActivePromotion`, `now()` del DB), senza salvare nulla.

**Polling del cliente**: `refreshStatus` (scadenza lazy, solo da `pending`, ownership in
SQL) → `getRequestByUserId` con join su card e promozione → `status`, `publicCode`,
`expiresAt`, `stampsCount`, `stampsRequired` (+ i campi di esito se `approved`).
Richiesta di un altro → 404.

**Coda dello staff**: scadenza lazy di **tutto il locale** (una richiesta senza polling
resterebbe `pending` per sempre) → richieste pending in ordine di arrivo, max 50.

**Confirm**: `expireIfDue` fuori dalla transazione → transazione: UPDATE condizionato
`status='pending' AND expires_at > now()` (mutex, doppia conferma → 409) → `SELECT …
FOR UPDATE` sulla card → promozione attiva (409 se non c'è) → se `card.promotion_id` è diverso il
**rollover lazy** (saldo di partenza 0, card piena compresa) → `splitStamps` con la soglia attiva → uno `stamp_event` per segmento con `idempotency_key = {requestId}:{n}` →
`cards.stamps_count = finalCount` e `cards.promotion_id` = promozione attiva. `confirm` restituisce anche il `cardId` (interno, il controller lo toglie dal body).
Dopo il commit il controller esegue `syncWalletPass`: carica locale e card (`stamps_count` e `promotion_id` aggiornati) e la promozione
scritta sulla card (`getPromotionById`, non la «attiva» riletta dopo il commit) e chiama `GoogleWalletService.updateCard`, un PATCH
su `loyaltyObject/{walletObjectId}` con `loyaltyPoints` e i 3 moduli di testo (valori
assoluti, quindi ripetibile; timeout 5 s, 2 retry sugli errori transitori; silenzioso, nessuna
notifica). Qualsiasi errore (pass non ancora salvato, Google giù) viene solo loggato come
`[wallet] … (card <id>): <status|code>` — nessun dato personale — e la risposta resta 200:
il DB è la fonte di verità, il pass una vista derivata. Il comportamento con un vero issuer
è ancora non verificato (`BACKLOG.md` V1).

**Reject**: stesso UPDATE condizionato con `status='rejected'`; nessuna scrittura su card o
eventi; stessa distinzione 404/409.

**Primo owner**: `scripts/create-owner.ts <email> <slug> [--force]` — l'utente deve esistere
e non essere anonimizzato, il locale non archiviato; `INSERT … ON CONFLICT DO NOTHING`; non
promuove uno `staff` senza `--force`.

**Nuovo locale**: `scripts/create-venue.ts --name … --slug … --logo … --color … --stamps …
--reward … [--banner …]` — valida con gli stessi schemi zod del backend, crea
locale + promozione attiva in una transazione, idempotente sullo slug, stampa l'URL del tag
(`APP_ORIGIN/v/<venueId>`). `APP_ORIGIN` è l'origin del **frontend** (sviluppo: `http://localhost:5173`): il tag deve aprire nel browser la pagina del cliente, ed è anche il campo `origins` del JWT di salvataggio nel Wallet. Riavviare il backend dopo aver cambiato `.env`. CORS e il controllo di `Origin` (B3) accettano **solo** `APP_ORIGIN` più le origin elencate in `ALLOWED_ORIGINS` (lista separata da virgola, normalizzata, mai `*`; un valore non URL fa fallire l'avvio). Per provare insieme dal PC e dal telefono sulla stessa rete Wi-Fi in sviluppo: `APP_ORIGIN` = indirizzo usato dal telefono (es. `http://192.168.1.20:5173`, finisce nel tag/QR e nel JWT del Wallet) e `ALLOWED_ORIGINS=http://localhost:5173`. Da Windows con WSL2 in modalità `mirrored` il PC non raggiunge il proprio IP di LAN: dal PC si usa `localhost`.

## 6. Dati

Fonte di verità: `src/db/schema.ts`; per i vincoli scritti a mano, l'SQL in `drizzle/`.

**11 tabelle**: `users`, `auth_identities`, `otp_challenges`, `sessions`, `auth_events`,
`venues`, `venue_members`, `promotions`, `cards`, `stamp_requests`, `stamp_events`.

**9 enum**: `member_role`, `promotion_type`, `wallet_provider`, `wallet_status`,
`request_status`, `event_type`, `identity_provider`, `otp_channel`, `auth_event_type`.

Relazioni:

```text
users ──< auth_identities
  │ ──< sessions
  │ ──< auth_events            (user_id nullable: NULL = utente sconosciuto)
  ├──< venue_members >── venues ──< promotions
  └──< cards >──────────────────────┘  (card -> promozione dello stesso locale)
          ├──< stamp_requests
          └──< stamp_events (-> promotion, -> stamp_request opzionale, -> operatore=users)
otp_challenges   (nessuna FK: il destinatario può non essere ancora un utente)
```

Invarianti da non rompere:

- `users.email` UNIQUE, minuscola e senza spazi (CHECK); NULL ammesso (anonimizzato).
- `auth_identities`: UNIQUE `(provider, provider_user_id)` e `(user_id, provider)`.
- `otp_challenges`: indice UNIQUE parziale su `(channel, destination)` dove `consumed_at`
  e `invalidated_at` sono NULL — **una sola challenge viva**; il vincolo ignora
  `expires_at`, quindi una challenge scaduta va chiusa prima di inserirne una nuova.
- `sessions.token_hash` UNIQUE (SHA-256, mai il token).
- `venues.slug` UNIQUE; `venue_members` PK `(user_id, venue_id)`.
- `promotions_no_overlap`: `btree_gist` EXCLUDE su `(venue_id, tstzrange(starts_at,
  ends_at))` — **scritto a mano nella migrazione 0001**, non in `schema.ts`. Una promozione
  senza fine occupa il locale per sempre.
- `cards`: UNIQUE `(user_id, venue_id)`, UNIQUE `(id, venue_id)`, FK composta
  `(promotion_id, venue_id) → promotions(id, venue_id)`.
- `stamp_requests`: indice UNIQUE parziale su `card_id` dove `status='pending'`; indice
  parziale `(venue_id, created_at)` per la coda.
- `stamp_events`: `request_id` **non** è UNIQUE (indice semplice); `idempotency_key` UNIQUE;
  `quantity > 0`; FK composte su card, promotion e request.
- `stamps_count >= 0` e **nessun** tetto massimo: `= stampsRequired` è il normale stato
  "premio disponibile".
- Anonimizzazione invece di cancellazione: tutte le FK sono `RESTRICT`. `AccountService.anonymizeUser(userId, tx)` (B4, 2026-11-11), sempre dentro la transazione del chiamante e idempotente (`false` se l'utente non c'è o è già anonimizzato): `users.email` e `display_name` a NULL e `anonymized_at = now()`; cancella le `auth_identities`; revoca le sessioni vive (un evento `session_revoked` ciascuna); azzera `auth_events.subject_hash` calcolando l'hash **prima** di svuotare l'email, così si ripuliscono anche gli eventi con `user_id` NULL (è l'unico `UPDATE` su `auth_events`). Card, richieste, timbri e `venue_members` restano. L'email resta libera: chi rientra è un utente nuovo con card nuove.
- Retention (`RetentionService.purgeExpired`, `scripts/purge-retention.ts`, `npm run script:purge-retention`, lanciato a mano; lo scheduler dell'host non c'è): `otp_challenges` con `created_at` oltre 1 giorno, `sessions` con `LEAST(expires_at, revoked_at)` oltre 30 giorni, `auth_events` oltre 12 mesi (è l'unico `DELETE` su `auth_events`). Non tocca `users`, `cards` né `stamp_*`.

Migrazioni (una per modifica):

```bash
npx drizzle-kit generate --config=src/drizzle.config.ts --name=NAME
node --env-file=.env ./node_modules/.bin/drizzle-kit migrate --config=src/drizzle.config.ts
```

Leggere **sempre** l'SQL generato prima di applicarlo. Mai `push`/`introspect`.
Verifica dei vincoli: `test/api/db-constraints.test.ts` (transazione con
ROLLBACK, non sporcano il DB).

## 7. Test

**Metodo (deciso il 2026-11-05, solo backend): TDD** con test concordati col proprietario prima
del codice (regola completa in `AGENTS.md`). Runner: **Vitest**. Non ci sono più script di test
`tsx`: tutti sono stati portati in Vitest il 2026-11-05.

```text
stampy-backend/test/
  unit/      niente server, niente DB            (stamps, wallet-update, env-email, env-google, email-sender, google-email, google-token)
  api/       app in-process + DB di sviluppo     (tutti gli altri)
  helpers/   server.ts (startServer, request, cookieToken), fixtures.ts (utenti, sessioni, locali, cleanup: per id gli utenti di `newUser`, anche anonimizzati, per email quelli creati dalle API),
             auth-db.ts (sfide OTP, conteggi eventi)
```

- La **cartella dice se il test tocca il DB**: `unit/` mai, `api/` sempre.
- Un test `api/` crea i propri dati (utenti `<prefisso>-<run>-<tag>@test.it`, locali con slug
  `<prefisso>-<run>-<tag>`, promozione da 10 timbri) con `makeFixtures(prefisso)` e li elimina in
  `afterAll` con `fx.cleanup()`; non dipende dall'ordine né dai dati di un altro file, e non
  richiede nessun locale preesistente nel DB.
- Struttura `describe` (endpoint o funzione) → `describe` (scenario) → `it` (comportamento in italiano).
- `vitest.config.mts`: `fileParallelism: false` (un file alla volta sul DB condiviso). Con
  `NODE_ENV=test` (impostato da Vitest) `morgan` è spento; il logger di Drizzle (query e parametri) è spento in **tutti** gli ambienti (`db/index.ts`, `logger: false`, 2026-12-11). Il default di `NODE_ENV` in `env.ts` resta `development`: in staging/produzione impostare `NODE_ENV=production`.
- **`OTP_PROVIDER` è forzato a `console` nei test** (`test.env` in `vitest.config.mts`, C17): vince sul `.env`, quindi i test non mandano mai email vere (prima, con `both` o `gmail`, i test `api/otp-request*` spedivano a indirizzi finti `@test.it`, con timeout e `503`). I test dei sender non spediscono nulla (`jsonTransport`).
- L'aggiornamento del pass Google dopo `confirm` è sostituito da un finto (`vi.spyOn(walletSrv, "updateCard")`):
  i test non chiamano mai Google.
- L'output di default stampa solo il riepilogo e i test falliti; `npx vitest run --reporter=verbose`
  elenca ogni test.

```bash
npm test                         # tutto Vitest
npm run test:unit                # solo test/unit
npm run test:api                 # solo test/api
npx vitest run -t "5 codici"     # un solo test per nome
.claude/skills/verify/scripts/verify.sh   # typecheck + suite, base 602 (fallisce se meno)
```

| File | Test | Copertura |
|---|---|---|
| `unit/stamps.test.ts` | 24 | soglie, soglia esatta, più premi, card piena, soglia 1, tetto 50, input impossibili (19 casi + 5 errori) |
| `unit/wallet-update.test.ts` | 5 | `updateCard` con un client mockato: PATCH, URL, saldo, 3 moduli, niente id/classId/notifyPreference, timeout/retry, l'errore si propaga |
| `unit/env-email.test.ts` | 12 | validazione di `OTP_PROVIDER` e delle credenziali Gmail con `envSchema` (default `console`, stringa vuota = assente, `gmail`/`both` senza credenziali → errore, valore sconosciuto, `console`/`both` in produzione → errore, `gmail` in produzione valido) |
| `unit/email-sender.test.ts` | 13 | `renderOtpEmail` (codice, minuti, colore del brand, niente script né risorse esterne), `GmailEmailSender` con `jsonTransport` di nodemailer (un messaggio, corpo, `From`, errore che si propaga e logga senza email né codice), `createEmailSender` (console / gmail / both con l'ordine console→Gmail anche se Gmail fallisce) |
| `unit/vitest-env.test.ts` | 2 | `OTP_PROVIDER` è `console` durante i test; `emailSender` è un `ConsoleEmailSender` (C17) |
| `unit/google-email.test.ts` | 8 | `classifyGoogleEmail`: Gmail e Workspace verificati → `autorevole`, non verificati → `non-verificata`, `libero.it` → `terzi`, domini simili a gmail.com (`gmail.com.evil.it`, `xgmail.com`) mai `autorevole`, dominio in maiuscolo |
| `unit/google-token.test.ts` | 5 | `GoogleTokenService.verify` con un client finto: `audience` uguale a `GOOGLE_CLIENT_ID`, claim restituiti con email normalizzata, payload senza `sub` o `email`, errore della libreria → `InvalidGoogleToken` senza il messaggio interno, senza client ID → `503` senza chiamare la libreria |
| `unit/env-google.test.ts` | 2 | `GOOGLE_CLIENT_ID`: stringa vuota → `undefined`, valorizzato → passa invariato |
| `api/display-name-gaps.test.ts` | 10 | `PATCH /api/auth/me` (fix b5b): NFC e segni combinanti (José scomposto, devanagari, thai), un nome senza lettere (`...`, `---`, `123`) → 400, NBSP interno/emoji/`<` → 400 |
| `api/display-name.test.ts` | 22 | `PATCH /api/auth/me` (B5/#58): auth e `Origin` estranea, nome valido (trim, spazi interni, apostrofi, accenti, 3 e 50 caratteri), nome non valido (vuoto, corto, lungo, `<`/`>`, controllo, campi extra), risposta mappata, utente anonimizzato → 401, nessun nome in `auth_events` |
| `api/google-login.test.ts` | 25 | `POST /api/auth/google` con `GoogleTokenService.verify` simulato (`vi.spyOn`, mai il DB): validazione, token non valido (nessuna scrittura), utente nuovo (Gmail, Workspace, email di terzi, maiuscole), collegamento (Gmail sì, email di terzi → 403 senza identità né sessione), accesso di ritorno (stesso `sub`, email cambiata, due richieste parallele), accesso col codice dopo un account Google di terzi, rifiuti (non verificata, evento con metadata vuoti e `subject_hash`, utente anonimizzato con identità rimasta, rientro dopo l'anonimizzazione, altra identità google), `GET /me` dopo il login, nessuna email in chiaro negli eventi |
| `api/otp-request-email-failure.test.ts` | 2 | `sendOtp` che rigetta → `503` senza eco di email o codice; `sendOtp` riceve l'email in minuscolo e un codice di 6 cifre (sender sostituito con `vi.spyOn`) |
| `api/otp-request-race.test.ts` | 9 | concorrenza su `POST /api/auth/email/request` (T2): 30 giri da 5 richieste e 20 simultanee → una sola 202, `challengeId` = sfida viva nel DB, eventi `otp_sent`/`otp_send_blocked`, race simulata con `vi.spyOn` su `invalidateLiveChallenge`, 2 email diverse, raffica dopo il cooldown e col tetto orario, maiuscole/minuscole mischiate |
| `api/otp-request.test.ts` | 20 | JSON malformato, 400 senza eco, 404 JSON, cooldown e body 429, cooldown saltato per un codice morto, tetto orario, finestra, race, risposta uniforme |
| `api/otp-verify.test.ts` | 16 | validazione, utente nuovo (cookie, sessione, eventi), nessuna email in chiaro, riuso, tentativi, scaduta/sostituita/inesistente, utente esistente con e senza identità, race |
| `api/session.test.ts` | 18 | 401 unico, sessione scorrevole, tetto assoluto, cookie del login vero, logout (cookie, evento, race), whitelist dei metadata di `auth_events` |
| `api/visit-polling.test.ts` | 19 | `visit`/polling con sessione, ownership, scadenza lazy; schermata wallet per `not_added`, `requestStamp=1`, `wallet-added` (204, idempotente, 401/404/400, card di un altro utente intatta); race su `newRequest` simulata con `vi.spyOn` (409 "Errore nella richiesta, riprova" senza richieste lasciate, nuovo tocco dopo il 409 → 201, race persa con pendente del vincitore → 200 `request_pending`) |
| `api/promotion-rollover.test.ts` | 33 | rollover alla conferma (saldo ripartito da 0, card piena, soglia nuova, eventi sulla promozione nuova, rifiuto/scadenza/senza promozione/altro locale invariati, doppia conferma concorrente), `promotionChanged` in `visit`, polling e coda (mai il numero dei timbri persi), sync del pass dopo il rollover (promozione della card, errore Google ignorato, race) e `saveUrl` a 0 timbri per card vecchia `not_added` |
| `api/customer-names.test.ts` | 14 | `venueName` e `rewardName` (B31) in `visit` (tutte le risposte) e nel polling (ogni stato, premio della promozione mostrata, `promotionChanged`), nessun branding né email, 404 identico |
| `api/public-venue.test.ts` | 8 | `GET /api/public/venues/:venueId` (B32): `200 {name}` senza sessione, solo `name`, UUID inesistente e malformati (`it.each`) → stesso 404 `VenueNotFound`, sessione valida ignorata, il body non porta dati degli utenti del locale |
| `api/public-venue-rate-limit.test.ts` | 1 | `ipPublicRateLimit` (B32): 429 oltre 60 richieste, secchio separato da `ipAuthRateLimit` |
| `api/resolve-reason.test.ts` | 10 | `reason` (`expired` | `approved` | `rejected`) nel 409 di confirm/reject (B38), race sull'orologio (`expireIfDue`), 404 e 409 «Nessuna promozione attiva» senza `reason` |
| `api/history-reward.test.ts` | 9 | `reward` (B33) nei due storici: nome del premio per `approved` con premio, `null` senza premio o se `rejected`/`expired`, card piena, promozione cambiata dopo la conferma (resta il nome di allora), isolamento tra locali, `GET /requests/mine`, nessun `reward` nella coda (D29) |
| `api/staff-customer-name.test.ts` | 10 | `displayName` (B39) in coda, storico staff e `GET /requests/mine`: nome presente, `null` per utente anonimizzato o senza nome, mai l'email, isolamento invariato |
| `api/staff-requests.test.ts` | 28 | `/venues/mine`, coda (401/403, senza email, isolamento tra locali), confirm 15 → 4/10 con 3 eventi, pass Google best effort, doppia conferma 409, validazione, reject, scadenza, 404 tra locali, owner, soglia esatta, card piena, rate limit di `visit` |
| `api/cards-mine.test.ts` | 32 | `GET /api/cards/mine` (B30, `rewardName` B44): 401 (senza sessione, revocata/scaduta, anonimizzato), elenco vuoto (anche owner e staff), più locali (forma esatta, ordine, branding con e senza `bannerUrl`, saldo, card piena, `walletStatus`), isolamento tra utenti (nessun `publicCode`/id/email), `saveUrl` (JWT locale, object e class giusti, promozione vecchia → 0 timbri, senza promozione attiva → `null`, nessuna chiamata di rete), locali archiviati esclusi, nessuna scrittura, `now()` del DB, nessun dato personale nei log; il confronto tra due risposte di A ignora `iat` del link di salvataggio (firmato a ogni chiamata) e sposta di proposito `Date.now` di 1 s (C31) |
| `api/history-venue-filter.test.ts` | 11 | `venueId` su `GET /requests/mine` (B34): solo le richieste del locale, combinabile con `status`, `404` identico per locale altrui / senza card / inesistente, `400` (malformato, vuoto, ripetuto), `401`, `400` sulla route dello staff |
| `api/history-pagination.test.ts` | 25 | paginazione a cursore (B19) dei due storici: `total`, `pageStart`/`pageEnd`, avanti e indietro, `prevCursor`/`nextCursor` nulli agli estremi, tie-break sull'id, microsecondi, `limit` (default 25, 1–100), cursori malformati e `offset` → `400`, filtri, pagina vuota, isolamento tra locali e clienti, scadenza lazy, forma della risposta |
| `api/history.test.ts` | 47 | storico staff e cliente (`GET /api/requests/mine`): auth/403, campi e nessuna email, filtri per stato / timbri / date (ISO, `from > to` → `400`), filtri combinati, isolamento tra tenant, scadenza lazy, attraversa i locali, `publicCode` nel polling |
| `api/account-anonymize.test.ts` | 9 | `anonymizeUser`: email e nome azzerati, identità cancellate (non quelle di altri), sessioni vive revocate con evento `session_revoked`, card/richieste/timbri/membership intatti, `subject_hash` azzerato anche per gli eventi senza utente e non per altri, idempotenza, utente inesistente, tutto o niente |
| `api/member-admin.test.ts` | 27 | script del team (B40): `removeMembership` (staff, isolamento tra locali, ultimo owner rifiutato salvo `allowLastOwner`, race fra due owner, idempotenza, utente/locale inesistente), `anonymizeMember` (membership tolte, `is_platform_admin` tolto, riuso di `anonymizeUser` nella stessa `tx`, ultimo owner, isolamento, atomicità con `vi.spyOn`, idempotenza), `formatResult` solo id, CLI con `NODE_ENV=development` senza email in output (lancia `node_modules/.bin/tsx`, non `npx`) |
| `api/account-delete.test.ts` | 14 | richiesta (401, 202 con la sfida all'email di sessione, body ignorato, owner/staff/admin → 403 identico senza sfide, cooldown 429) e conferma (401, formato, 204 + cookie rimosso + sessione vecchia 401, rientro con la stessa email = utente nuovo, codice sbagliato/scaduto/già usato, sfida di un altro indirizzo, diventato staff nel frattempo → 403) |
| `api/retention.test.ts` | 6 | `purgeExpired`: `otp_challenges` > 1 giorno, sessioni scadute/revocate > 30 giorni (le vive e le recenti restano), `auth_events` > 12 mesi, `users`/`cards`/`stamp_requests` intatti, idempotenza |
| `api/cors-origin.test.ts` | 22 | CORS ristretto ad APP_ORIGIN (preflight, mai `*`, nessun header per origin estranee), controllo di `Origin` sui metodi che cambiano stato (403 con estranea e con `null`, passa senza `Origin`, sessione non toccata, 403 prima del 404), più origin ammesse (`ALLOWED_ORIGINS=http://localhost:4999` da `vitest.config.mts`, porta fuori dagli slot dei worktree; varianti 403 `http://localhost:4998` e `https://localhost:4999`: C27) |
| `api/history-handled-by-me.test.ts` | 15 | filtro `handledByMe=true` (B50) sullo storico dello staff: solo approvate e rifiutate dell'utente autenticato (owner compreso), niente scadute né in attesa, AND con status/minStamps/from/to, total e cursori avanti e indietro, 400 per false/1/TRUE/abc/vuoto/ripetuto, 403 identico per non membro, ex membro e locale inesistente, isolamento tra locali, 401; 400 su `GET /requests/mine`; `memberCount` in `GET /venues/mine` (membri attuali, rimozione, altri locali, 1 membro, nessun dato personale, locali archiviati) |
| `api/history-resolver.test.ts` | 7 | `resolverDisplayName` (B53): approvata e rifiutata, `null` per in attesa, scaduta e senza nome, ex membro, anonimizzato, nessuna email né id, assente nello storico del cliente |
| `api/history-reward-filter.test.ts` | 18 | filtro `reward=true` (B49) nei due storici: solo `approved` con almeno un `redeem`, una volta sola con più premi, `400` per `false`/`abc`/vuoto/ripetuto, 403 (staff non membro) e 404 (`venueId` del cliente) identici a un inesistente, `total`/cursori coerenti, AND con `from`/`to`/`venueId`, 401, regressione senza `reward` |
| `api/venue-operators.test.ts` | 22 | `GET /venues/:venueId/operators` e filtro `operatorId` (B51): elenco solo per l'owner, ex membri, anonimizzati, isolamento tra locali, ordine; `404` identico per chi non ha gestito, `403` allo staff, `400` per uuid malformato e con `handledByMe`, totali e cursori coerenti, nessuna email nelle righe |
| `api/db-constraints.test.ts` | 14 | vincoli delle migrazioni 2 e 3 (email minuscole, unicità, una sfida OTP attiva, FK RESTRICT, `request_id` non univoco, `promotions_no_overlap`), ognuno in una transazione con ROLLBACK |
| `api/fixtures-cleanup.test.ts` | 3 | `makeFixtures().cleanup` (T14): utente anonimizzato di `newUser` eliminato con sessioni ed eventi, utente trovato per email, utenti di un'altra fixture intatti |

Base della suite: **602** (`BASELINE` in `verify.sh`). `verify.sh` fallisce se i test passati sono meno della base o se ce n'è uno rosso; con più test della base segnala la differenza. Con più agenti in parallelo la base la riallinea `/docs-sync`, non la singola task.

**Lavoro in parallelo (agenti).** Ogni task gira in un worktree in `../stampy-wt/<id>` con porte (`3000+N` backend, `5173+N` frontend) e database (`stampy_wt_<id>` nel container `stampy-db`) propri. Script in `.claude/scripts/`: `worktree-start.sh` (crea tutto, comprese le porte in `stampy-backend/.env` e `stampy-frontend/.env.local`, letti da `vite.config.ts`; nel `.env` del worktree forza `OTP_PROVIDER=console`, così da un worktree non parte mai un'email vera), `worktree-finish.sh` (commit, verifica su `main` aggiornato, merge solo senza conflitti, pulizia; i registri degli slot stanno in `../stampy-wt/.slots/`), `worktree-clean.sh` (orfani, solo per il proprietario), `lib-worktree.sh` (funzioni comuni), `report-template.md`, `audit.sh` (chi/quando ha cambiato lo stato delle issue). `Done` lo imposta solo `worktree-finish.sh` (tramite `project-status.sh`) e il workflow GitHub "Auto-close issue" chiude la issue; ogni cambio di stato è in `../stampy-wt/audit.log` con l'agente che l'ha fatto (`worktree-start.sh` salva la issue nello slot). L'hook `.claude/hooks/guard-protected.sh` (registrato in `.claude/settings.json`) impedisce agli agenti di scrivere `docs/` (tranne `docs/reports/*.md`), `AGENTS.md`, `.claude/` e `.github/`; `STAMPY_TASK_ALLOW` (letta all'avvio della sessione) elenca file esatti o cartelle con la barra finale (`docs/agents/`); la skill `/docs-sync` integra i report nei documenti e li elimina. Istruzioni per gli agenti su tre livelli (2026-11-27): `AGENTS.md` (regole sempre caricate, circa 140 righe), le skill `task-start` e `task-finish` (avvio e chiusura di una task nel worktree, con i comandi) e `docs/agents/` (`tdd.md`, `migrazioni.md`, `e2e.md`, `report.md`, letti solo quando servono; li modifica solo il proprietario). Provato il 2026-11-10 su Postgres reale: avvio, due worktree in parallelo, chiusura concorrente con lock, pulizia degli orfani.

Ultima esecuzione registrata: **11 dicembre 2026 (`/docs-sync` di B51, C41): `verify.sh` 602 ✔ 0 ✘ sul DB di sviluppo, typecheck pulito** (580 → 602: i 22 test di `venue-operators.test.ts`, B51).

Frontend: `npm run build` in `stampy-frontend/` esegue `vue-tsc` e la build di produzione.
Test nel browser (Playwright, devDependency `playwright`, chiude B17): `npm run e2e` esegue, in catena (si ferma al primo rosso): `staff-input.mjs` (17 check, F28: quantità digitata, Conferma sempre attiva, valore inviato), `feedback.mjs` (61 check, riscritto in F10/F11: parte staff sulla `QueueCard`, parte cliente su Richiesta e dialog del premio, lo staff è pilotato via API; F29: scenario `queueAnchorScenario` a 390 px chiaro), `account-delete.mjs` (21), `display-name.mjs` (16), `profile-cards.mjs` (125, B30 e F18: card per locale a due facce, stato dei timbri, `StampMark` uguali su ogni colore, sfumatura, retro e link Wallet, controllo 44×44 e ARIA, focus, swipe, reduced motion; F27/F36: card «Storico richieste» per ruolo, scheletri, errore di rete) e `customer-area.mjs` (93, F10/F17: `/scan`, Visita, Richiesta, timbri «nuovi», dialog, Profilo; F23: «Richiedi di nuovo» solo dalla visita). Richiedono `npm run dev` e il container `stampy-db`. Un'eccezione non gestita in uno script e2e (anche solo in un `try … finally`, fuori dal `try` o in una promessa senza `await`) diventa il check ✘ «script ran without exceptions» col messaggio e l'uscita 1: `e2e/lib.mjs` registra un handler `uncaughtException` e `finish()` esce solo dopo il turno corrente (`setTimeout(report, 0)`); un `process.exitCode` ≠ 0 impostato dallo script conta come ✘ (C30, 2026-12-02). Screenshot degli e2e: tutti gli script li salvano in `shotsDir()` di `e2e/lib.mjs`, cioè `E2E_SHOTS` se impostato, altrimenti `stampy-frontend/e2e/shots/` (risolta rispetto al file, non alla cartella corrente; ignorata da `stampy-frontend/.gitignore`); `queueAnchorScenario` salva sempre il suo screenshot (`queue-anchor-<larghezza>-<tema>.png`) (C32, 2026-12-02). Le fixture (`e2e/lib.mjs`: `createVenue`, `seedRequests`) usano il DB di `DATABASE_URL` in `stampy-backend/.env` (o `E2E_DB`), rifiutano `stampy_dev` senza `E2E_ALLOW_MAIN_DB=1` e, se il DB non ha un locale con branding, ne creano uno di ripiego; creano utenti `e2e-*@test.it` più un locale `e2e-*` e li eliminano (un e2e interrotto può lasciare locali «E2E …» nel DB del worktree). Se non è stato eseguito `playwright install`, puntare `E2E_CHROMIUM` a un binario di Chromium. **Fuori da `npm run e2e`**: `history.mjs` (204 check, riscritto in F12, ampliato in F20 (`AppSelect`, preset, `color-scheme`), F33 (Esito a tendina, bordo uguale, preset come link, campo data non valido, pannello sopra la piega), F21 (Timbri solo con «Approvate», normalizzazione dell'URL) e F22 (esito «Premio»: query, chip, Carica altri, URL, stato vuoto): raggruppamento per giorno, «Carica altri», premio col nome, filtri in URL, chip rimovibili, errori, filtro per locale, storico cliente; F23: righe cliente cliccabili verso `/r/:id`, nome accessibile, «Indietro» con filtri e focus sulla riga, scheda nuova; dura più di 120 s; F25: flag «Gestita da me» per staff con 1 o 2 membri, owner e cliente, F34), `t6d.mjs` (135 check, riscritto in F11 per la coda nuova; F44: voci esatte del menu con 2 locali e «Cambia locale» → `/staff`, al posto di «non c'è più»; F29: scenario `queueAnchorScenario` di `e2e/lib.mjs` a 360 e 390 px, chiaro e scuro, e §7 per l'alert piccolo) ed `email-request.mjs` (20 check, T2/F9: invio del codice con screenshot in `shotsDir()` (non più in `docs/reports/t2-screenshots/`, C32), cooldown, doppio clic, 5 richieste simultanee, 429 col primario «Riprova tra N min», 503 simulato; **va lanciato con il server avviato con `OTP_PROVIDER=console`**). Ultima esecuzione registrata (2026-11-27, nei worktree delle task F9–F12, Chromium a 360 e 390 px, chiaro e scuro): `customer-area` 44 ✔, `feedback` 33 ✔, `history` 65 ✔, `staff-input` 12 ✔, `account-delete` 16 ✔, `display-name` 15 ✔, `profile-cards` 14 ✔, `email-request` 20 ✔, `t6d` ✔; poi (2026-12-02, task F17, F20, F28): `customer-area` 79, `feedback` 45, `history` 105, `staff-input` 17, `account-delete` 21, `display-name` 16, `t6d` 69 ✔; poi (2026-12-02, task F33 e F21, slot 2): `history` 118 → 132, `customer-area` 79, `account-delete` 21, `display-name` 16 ✔; poi (2026-12-02, task F22, F24, F29, F18): `history` 149, `staff-input` 17, `feedback` 61, `t6d` 134, `profile-cards` 74, `customer-area` 79 ✔ (`customer-area` e `history` aggiornati da F24 per «Storico locale»); poi (2026-12-02, task F27, F23, C30, C32, dopo i rebase su `main`): `staff-input` 17, `feedback` 61, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93, `history` 171, `email-request` 20 ✔; poi (2026-12-03, task C28, T11, F25): `staff-input` 17, `feedback` 61, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93, `history` 204 ✔ (171 → 204 con F25/F34); poi (2026-12-03, task F13-1 e F44): `staff-input` 17, `feedback` 61, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93, `history` 204, `t6d` 135 ✔ (F13-1 ha anche 79 controlli mirati fuori repo a 768/1024/1440 e il confronto pixel sotto 768: header e menu identici a `main`). `customer-area.mjs` misura i target (≥ 44 px, niente scroll orizzontale) solo a pagina stabile: ogni `<img>` dentro i target caricata o fallita e box uguali su due frame (`settled`, predicato sincrono con `polling: 'raf'`: un predicato che restituisce una Promise termina subito l'attesa); se non si stabilizza in 10 s misura comunque e lo scrive nel dettaglio del check (T11, 2026-12-03). La causa del vecchio rosso intermittente «profile: tap targets >= 44 px (Aggiungi a Google Wallet)» era il badge Wallet: senza l'SVG caricato il link misura 16×16 (solo padding). Intermittenti, verdi al secondo giro: `staff-input` a Vite freddo (timeout 8 s), `feedback` in attesa di «Richiesta approvata», `history` con un `fill` in timeout dopo un giro completo. Non verificati su dispositivo: telefono reale, NFC, Wallet vero, screen reader, Safari/iOS e Firefox, animazioni a occhio. Ultimi giri (2026-12-10, F13-3 e F13-4): `staff-input` 27, `feedback` 105, `account-delete` 21, `display-name` 16, `profile-cards` 125, `customer-area` 93, `email-request` 20, `history` 305, `t6d` 446 ✔. Dopo F49 (2026-12-11) `t6d` 449 ✔. Giro manuale di test del frontend (`BACKLOG.md` T6), 2–3 novembre 2026: **A (login), B (redirect e guardie) e C (flusso del cliente) fatti**; **D (flusso dello staff) non fatto (in pausa dal 2026-11-03).** I testi e i selettori della UI nuova (F9–F12) hanno cambiato quelli descritti nella checklist T6. `customer-area.mjs` prende la larghezza da `E2E_WIDTH` (default 360, l'unica lanciata da `npm run e2e`); da 768 usa le voci dell'header al posto del «Menu» (T15). Verificato a 360, 390, 768, 1180: 93 ✔.

Utility (non test) in `stampy-backend/scripts/`: `create-owner.ts`, `create-venue.ts`, `purge-retention.ts` e `reset-data.sql`
(svuota tutte le righe del DB di sviluppo mantenendo schema e vincoli:
`docker exec -i stampy-db psql -U stampy -d stampy_dev -v ON_ERROR_STOP=1 < scripts/reset-data.sql`).
`remove-member.ts` e `anonymize-member.ts` (B40, 2026-12-03, solo il team Stampy: togliere la membership di un utente da un locale
con `DELETE` della riga di `venue_members`; anonimizzare owner/staff/admin togliendo membership e `is_platform_admin` e chiamando
`AccountService.anonymizeUser` nella stessa transazione; idempotenti; ultimo owner rifiutato con `LastOwnerError` salvo
`--allow-last-owner`, con `SELECT … FOR UPDATE` su utente e locali; output solo con id; logica in
`api/auth/account/member-admin.service.ts` (`MemberAdminService`, `formatResult`), parti comuni in `scripts/member-cli.ts`, che
risolve email e slug con `pool.query`, che non passa dal logger di Drizzle). Si lanciano con
`./node_modules/.bin/tsx --env-file=.env scripts/<nome>.ts …` e **non** con `npx`/`npm run`, che con `loglevel=notice`
ristampano la riga di comando (email compresa); meglio passare l'id dell'utente. Nessun evento di audit dedicato (servirebbe una migrazione, B24).

## 8. Da dove iniziare

| Se devi… | Guarda prima |
|---|---|
| aggiungere una route protetta | `venues.router.ts` (ordine dei middleware) + `utils/middlewares/membership.middleware.ts` |
| toccare la regola dei timbri | `utils/stamps.ts` + `test/unit/stamps.test.ts` + `CONTEXT.md` §4.4 |
| toccare confirm | `requests/resolve/resolve.service.ts` + `venues/staff/staff.controller.ts` |
| toccare l'auth | `auth/` (otp, identity, session, auth-events) + `CONTEXT.md` §5 |
| toccare l'eliminazione dell'account o la retention | `auth/account/` (con `member-admin.service.ts`, B40) + `auth/retention/` + `scripts/purge-retention.ts`, `scripts/remove-member.ts`, `scripts/anonymize-member.ts` + `test/api/account-*.test.ts`, `member-admin.test.ts`, `retention.test.ts` + frontend `views/DeleteAccountView.vue` (si entra da `views/SettingsView.vue`) |
| toccare lo schema | `db/schema.ts` → `generate` → leggere l'SQL → `migrate` → aggiornare §6 |
| cambiare l'invio delle email (OTP) | `utils/email/` (`email-sender.ts`, `gmail-email-sender.ts`, `otp-email.ts`) + `config/env.ts` (`OTP_PROVIDER`) + `test/unit/email-sender.test.ts` |
| scrivere o cambiare un test | `test/` (`unit/` senza DB, `api/` con DB, `helpers/`) + `vitest.config.mts` + §7 |
| scrivere o cambiare un e2e | `stampy-frontend/e2e/lib.mjs` (`finish()`, handler `uncaughtException`, `shotsDir()`, fixture) + `docs/agents/e2e.md` |
| aggiornare il pass del Wallet | `wallet/wallet.service.ts` (`updateCard`) + `syncWalletPass` in `venues/staff/staff.controller.ts` + `docs/google/wallet-pass-update.md` |
| toccare il login con Google | `auth/google/` + `identity.service.ts` (`loginWithGoogle`) + `test/api/google-login.test.ts`, `test/unit/google-*.test.ts` + frontend `components/GoogleSignInButton.vue`, `utils/googleIdentity.ts` + `docs/google/google-sign-in-setup.md` |
| toccare il nome visualizzato | `auth/auth.dto.ts` + `auth.controller.ts` (`updateMe`) + `test/api/display-name.test.ts` + frontend `views/DisplayNameView.vue`, `components/DisplayNameForm.vue`, `components/EditNameDialog.vue`, `views/SettingsView.vue`, `utils/displayName.ts`, guardia in `router/index.ts` |
| toccare il login del frontend | `stampy-frontend/src/components/EmailLogin.vue`, `router/index.ts`, `utils/redirect.ts`, `composables/useAuth.ts` |
| toccare l'header, la navigazione o la larghezza delle pagine (tablet/desktop) | `components/AppLayout.vue` (sotto 48em header col ☰ e `AppMenu`; da 48em `AppHeader wide` con le voci, scelta con `useMediaQuery(TABLET_UP)`; logo sempre (link), chip e voci del locale anche sulle pagine account (`stampy.venue`), niente «Cambia locale»; «Indietro» da 48em sotto la barra (F49); contatore «Coda N» da `composables/useQueueCount.ts`, solo su `staff-queue`, scritto da `StaffQueueView`) + `components/AppHeader.vue` («Vai al contenuto») + `router/index.ts` (`meta.width`: `col` 512, `list` 720, `venues` 560, `wide` 1100) + `styles/stampy.scss` (breakpoint `$bp-tablet` 48em / `$bp-desktop` 62em, `--app-page-m`, `--app-sticky-top`, `scroll-padding-top`, gradini D41) + `styles/components.scss` (`.app-shell`, `.app-main-*`, `.app-nav*`, `.skip-link`, regola `html:has(.queue-bar)` per lo `scroll-padding-top` della coda) |
| toccare le schermate del cliente o dello staff | `stampy-frontend/src/views/` + `api/endpoints.ts` |
| toccare la coda dello staff | `views/StaffQueueView.vue` (sotto 48em la colonna di card; da 48em lista + dettaglio, D35 A) + `components/QueueCard.vue` (stati, «Annulla» a 4 s, prop `detail`) + `components/QueueRow.vue` + `components/QueueOutcome.vue` + `composables/useScrollAnchor.ts` + `components/VenueSwitcher.vue` + `e2e/feedback.mjs`, `e2e/t6d.mjs`, `e2e/staff-input.mjs` (`queueAnchorScenario` in `e2e/lib.mjs`, opzione `touch`) |
| toccare la card del Profilo | `components/BrandCard.vue` (soglia `FEW_MISSING`) + `views/ProfileView.vue` (scheletri e regola della card «Storico richieste») + `styles/customer.scss` (`.brand-card*`, `.brand-card-skeleton`, `.wallet-button`) + `components/StampMark.vue` + `components/GoogleWalletButton.vue` + `e2e/profile-cards.mjs`; il badge Wallet è largo quanto la colonna, altezza in proporzione, tetto 408×64 (F53), senza riquadro; regole in `.wallet-button` e `.brand-card-wallet` |
| toccare la Richiesta del cliente, i timbri o il dialog del premio | `views/CustomerRequestView.vue` (ingresso letto da `utils/requestOrigin.ts`: `state` del router `from: 'visit'` con `venueId` dalla Visita → «Richiedi di nuovo»; `from: 'history'` dallo storico → niente `fresh`, dialog del premio e saldo; senza `state` nessun pulsante) + freccia «Indietro» in `components/AppLayout.vue` (`router.back()`) + `components/StampCard.vue`, `StampMark.vue`, `RewardDialog.vue` + `utils/code.ts` + `styles/customer.scss` + `e2e/customer-area.mjs`; da 48em le regole stanno nel blocco «Tablet and desktop (F13-3)» di `styles/customer.scss`, da 62em la Richiesta approvata è su due colonne (`.request-done`, `.request-side`; il codice è due volte nel markup) |
| toccare lo storico | `components/RequestHistory.vue` (un solo componente, `audience`; regola dei Timbri in `statusHasStamps`; esito «Premio» = valore UI `'reward'` tradotto in `toQuery`/`toApi`/`parseQuery`) + backend `requests.service.ts` (`getHistory`, `HistoryFilters`), `venues/staff/staff.dto.ts` (`staffHistoryQueryDTO`) + `components/ui/AppSelect.vue`, `AppField.vue` + `styles/components.scss` (`.hist-*`) + `components/ui/AppSwitch.vue` (F25) + `views/CustomerHistoryView.vue`, `StaffHistoryView.vue` (`handledByMeAllowed` da `GET /venues/mine`) + `e2e/history.mjs`; righe del cliente = `RouterLink` a `/r/:id` con `state: { from: 'history' }` (link stirato `.hist-link`, `aria-label` da `rowLabel`), al ritorno il focus va alla riga letta da `history.state.forward`; righe staff approvate e rifiutate espandibili (F50: `.hist-expand`, `.hist-extra`, più righe aperte, chiuse a ogni nuova prima pagina), in attesa e scadute non interattive; `components/ui/AppDatePicker.vue`, `composables/useMediaQuery.ts` |
| scoprire cosa manca | `BACKLOG.md` |
