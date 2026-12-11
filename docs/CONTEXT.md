# Stampy — Contesto e decisioni

> Documento **statico**: si modifica solo quando cambia una decisione (prodotto, architettura,
> sicurezza), non per riportare avanzamenti. Lo stato del codice vive in `CODEBASE.md`, ciò
> che resta da fare in `BACKLOG.md`, la storia in `archive/`.
> Ultima revisione: 11 dicembre 2026 (§5.5 poteri di owner e staff). Prima: 3 dicembre 2026 (§4.9 fonti di design, §5.7 anonimizzazione implementata).

---

## 1. Cos'è Stampy

Stampy sostituisce le tessere fedeltà a timbri di carta con una card digitale nel Wallet dello
smartphone (Google Wallet, in futuro Apple Wallet), per locali food & beverage (bar, pizzerie,
ristoranti, gelaterie, panifici…). **Nessuna app da scaricare per il cliente.**

Obiettivi: esperienza veloce per il cliente, poco attrito per lo staff, personalizzazione per
locale, dati utili al gestore del locale su visite, premi e tendenze.

Mercato iniziale: piccole/medie attività locali in Italia, spesso ancora con le tessere di carta.

## 2. Vincoli

- Nessun cliente pilota confermato: lo sviluppo è in solitaria.
- **Budget minimo: il ricavo viene prima dell'investimento.** Ogni scelta tecnica deve restare
  a costo ~0 (per questo l'auth non usa SMS a pagamento e il Wallet parte da Google).
- Nessuna scadenza fissa.
- Le scelte di business (prezzo, modello) vengono **dopo** aver parlato con 2-3 gestori di
  locali veri. Non sono un compito tecnico rimandabile, ma non bloccano il backend.

## 3. Attori e flussi

- **Cliente**: un solo account sulla piattaforma, una card per ogni locale a cui aderisce.
  Entra da un link (tag NFC o QR sul banco) → login (email con codice, oppure Google) →
  se non ha una card per quel locale, il backend la crea e restituisce il link al Wallet.
- **Staff** (titolare/personale del locale): stessa web app, stesso metodo di login, ruolo per
  locale. Vede la coda delle richieste in attesa, le conferma o le rifiuta.
- **Team Stampy**: configura locali e promozioni con degli script (`create-venue`,
  `create-owner`); nessun self-service nell'MVP.

## 4. Decisioni — prodotto

### 4.1 Cliente e card

- **Un cliente per piattaforma**, non duplicato per locale.
- **Una card per locale**: più locali = più card distinte nel Wallet. Ogni locale ha la propria
  identità di brand e la propria formula. Una vista riepilogativa multi-locale è un'evoluzione
  futura fuori dal Wallet (web app), non MVP.
- **Identificativo primario: email verificata.** Niente password. Registrazione e login sono lo
  stesso gesto (se l'email non esiste, l'utente viene creato).
- **Apple Wallet è nell'MVP** (2026-11-27): si fa dopo la validazione di Google, nel momento deciso
  dal proprietario. Il login con Apple è secondario e si decide a parte. Il telefono con SMS è
  escluso per ora, non per sempre (lo schema è pronto). Email e telefono non vengono uniti.
- Nessun fuzzy matching. Per i casi limite (cambio email), unione manuale da supporto/admin.
- **Stesso account con metodi diversi**: chi accede con Google usando la stessa email arriva
  allo stesso account, ma solo alle condizioni del §5.3.

### 4.2 Promozioni

- Un solo modello nell'MVP: **timbri** (`type = "stamps"`), config `{v:1, stampsRequired, reward}`.
- Lo schema deve rendere gli altri modelli un'estensione: `type` + configurazione JSONB.
- Le promozioni le configura il team Stampy, non il gestore del locale (self-service rimandato).
- **Una sola promozione attiva per locale**, imposta dal DB (vincolo sugli intervalli).
- **Cambio di promozione** (deciso il 2026-11-09): il cliente **perde i timbri della vecchia
  promozione** e riparte da zero con la nuova. Vale anche per una card piena con premio non
  riscosso. L'azzeramento è *lazy*: avviene alla conferma dello staff, non al cambio (niente cron,
  niente aggiornamento in blocco delle card), quindi un rifiuto o una scadenza non toccano la card.
  Il cliente e lo staff vengono **avvisati prima della conferma** ("nuova promozione, la card
  riparte da zero"), senza mai mostrare quanti timbri si perdono. Il messaggio sul pass Wallet è
  rimandato (BACKLOG B22).

### 4.3 Interazione nel locale

- **NFC** come metodo principale, **QR** come ripiego. Il tag contiene un semplice record NDEF
  con un URL: viene letto dal sistema operativo del telefono, non da JavaScript.
  **La Web NFC API non si usa** (non esiste su Safari/iOS).
- L'operazione (timbri o premio) è **sempre confermata dallo staff**, mai automatica:
  il tag si può copiare e il cliente potrebbe toccarlo più volte.
- Il flusso completo, gli status code e i limiti sono in `CODEBASE.md` §5.

### 4.4 Regola dei timbri (invariante di prodotto)

Lo staff digita **quanti prodotti sono stati consumati, premio incluso**. Il backend divide la
quantità in segmenti consecutivi; il prodotto premio **consuma un'unità** della quantità e
**non è un timbro**.

```
soglia 10, card 0, quantità 15
  prodotti 1-10   → timbro 10     (card piena: premio disponibile)
  prodotto 11     → redeem 1      (gratis, consuma 1 della quantità)
  prodotti 12-15  → timbro 4
  → card 4/10, 1 premio consumato
```

- Quantità **esattamente** alla soglia (10 da 0): la card resta a **10/10** e il premio è
  **disponibile**. Il prodotto successivo è gratis (`confirm` con quantità 1 → solo
  `redeem`, card 0). **Non azzerare la card alla soglia**: il premio andrebbe perso.
- `stampsCount ∈ [0, stampsRequired]`; `rewards` = premi **consumati** in quella conferma.
- Tetto per conferma: **50 prodotti** (protegge dagli errori di digitazione).
- La regola vale **solo** per `type = "stamps"`: gli altri modelli avranno una funzione propria.
- L'anteprima dei segmenti per lo staff è rimandata.

### 4.5 Interfaccia dello staff

- Prima fase: **web app** su qualsiasi tablet/telefono, nessun hardware dedicato.
- Il terminale dedicato (e il vero "POS a tocco", Apple VAS / Google Smart Tap) resta un
  obiettivo dichiarato per più avanti: richiede hardware certificato ed è un secondo prodotto.
- L'hardware si progetta **dopo** aver osservato lo staff vero con la web app.
- **Storici delle richieste** (deciso il 2026-11-26, F5): **due route distinte**, con service e filtri
  condivisi e un solo componente frontend. Il **cliente** (`GET /requests/mine`) vede di default tutte le
  proprie richieste con il nome del locale e può filtrare per esito, locale, numero di timbri e data; i locali
  del filtro sono quelli in cui ha una card. **Staff e owner**
  (`GET /venues/:venueId/requests/history`) vedono solo il locale in cui sono, col codice card e mai l'email;
  il frontend passa il `venueId` del locale scelto, ma l'autorizzazione resta il ruolo letto da
  `venue_members`. Nessun storico cross-locale per lo staff e nessun blocco backend di `/requests/mine` ai
  membri (lo scope è già `cards.user_id` in SQL).

### 4.6 Wallet

- Partire **con Google Wallet** (gratuito). **Apple Wallet è nell'MVP** (2026-11-27): senza, circa
  metà dei clienti non salva la card. Arriva dopo la validazione di Google, nel momento deciso dal
  proprietario, e l'Apple Developer Program (99 $/anno) si paga solo allora.
- **Nessuna interfaccia astratta "wallet provider"**: c'è un solo provider. Si estrae quando
  arriva Apple. Tutto il codice Google vive in `api/wallet/`; `cards.service` conosce solo
  `buildObjectId`.
- **Modello Google**: una LoyaltyClass per locale (identità e branding: nome, logo, colore,
  banner); tutto ciò che dipende dalla promozione (premio, soglia, contatore) vive
  nell'object della card, così la card sopravvive a un cambio di promozione.
- Il link "Aggiungi a Google Wallet" è firmato in locale (JWT RS256 con la chiave del service account).
- `wallet_status` registra solo che il cliente ha **toccato "Aggiungi a Google Wallet"** (deciso il 2026-11-03): `not_added` → `active`, impostato da `POST /venues/:venueId/card/wallet-added`. **Non** prova che il pass sia nel wallet (servirebbero le notifiche di Google, BACKLOG B10/V1). Un semplice tocco sul tag con una card `not_added` mostra la schermata del wallet ("Aggiungi a Google Wallet" / "Richiedi il timbro") e non apre nessuna richiesta di timbro; una volta `active`, ogni tocco apre la richiesta da solo. `removed` non è usato.
- Account issuer in modalità demo; l'accesso alla pubblicazione è ancora da richiedere.

### 4.7 Multi-tenant

Multi-tenant **fin dal primo schema**: ogni tabella figlia porta `venue_id` e le FK composte
`(id, venue_id)` impediscono incoerenze tra locali. Non si passa da "isolato" a multi-tenant dopo.

### 4.8 Dashboard del gestore del locale

Ibrida: numeri semplici (soci, timbri assegnati, premi riscattati) + grafici nel tempo.
Non iniziata.

### 4.9 Stack

- **Backend**: Node.js + Express 5 + TypeScript (`strict`), Drizzle ORM, PostgreSQL 16.
- **Frontend**: Vue 3 + TypeScript + Vite (vedi `CODEBASE.md` §2).
- **DB relazionale, non documentale**: il modello è relazionale (card → utente + locale, eventi →
  card) e servono vincoli (multi-tenant, idempotenza, una promozione attiva). La parte variabile
  delle promozioni usa `type` + `JSONB`.
- **Validazione**: `class-validator` per i DTO HTTP; `zod` per env, branding,
  `promotions.config`, metadata di `auth_events`.
- **Migrazioni**: `generate` + `migrate`, **mai `push`** (cancellerebbe i vincoli scritti a mano,
  es. `promotions_no_overlap` con `btree_gist`). Leggere sempre l'SQL generato.
- **Auth**: cookie `httpOnly` + sessione revocabile nel DB, non un JWT in `localStorage`.
- **Metodo di sviluppo del backend: TDD** (deciso il 2026-11-05): prima un test rosso,
  concordato con il proprietario, poi il codice minimo, poi il refactoring a test verdi.
  Runner: **Vitest** (`describe`/`it`/`expect`), nessun mock del DB: i test `api/` usano il
  DB di sviluppo con dati propri ripuliti in `afterAll`. Il frontend resta fuori da questa
  regola per ora.
- **Istruzioni per gli agenti** (2026-11-27): sono a tre livelli: `AGENTS.md` (regole sempre
  caricate, circa 140 righe), skill `task-start`/`task-finish` (procedure con comandi) e
  `docs/agents/` (riferimenti letti solo quando servono). Ogni regola sta in un solo punto.
- **Fonti di design** (2026-12-03): Figma non si aggiorna più; fanno fede
  `design-review/mockup/*.mjs` e `design-review/context/`.

## 5. Decisioni — auth e sessioni

Obiettivo: costo ~0 al lancio, buona esperienza al banco, tutto tracciabile nel DB,
una struttura estendibile ad Apple e telefono senza riscritture.

### 5.1 Principi

- **Niente password.** Il rischio residuo è una casella email compromessa, accettato per questo
  livello di rischio (nessun pagamento, conferma dello staff).
- **Nessun account o identità senza prova di possesso** (codice OTP o IdP autorevole):
  difesa contro il *pre-hijacking*. Nessuna funzione "cambia email" non verificata.
- **Chiave dell'identità: `(provider, sub)`**, mai l'email (può cambiare).
- `users.email` è UNIQUE e impostata **solo dopo** la prova di possesso: un account per
  email anche con richieste simultanee.
- `users` (chi sono) è separato da `auth_identities` (come lo dimostrano).
- Risposta **identica** per email esistente e inesistente.

### 5.2 Codici OTP

- 6 cifre, validi **5 minuti**, monouso, legati alla challenge (il client invia
  `challengeId` + codice), salvati solo come **HMAC** con un segreto del server.
- Un nuovo invio **invalida il precedente** nella stessa transazione.
- **5 tentativi** per codice; il quinto con il codice giusto riesce; al quinto tentativo
  sbagliato la challenge viene invalidata.
- **45 secondi** tra due invii allo stesso destinatario (lato server).
- **5 invii/ora** per destinatario (finestra scorrevole), poi sospensione di 1 ora.
- I limiti sono **per destinatario**, mai un contatore globale (bloccherebbe tutta l'app).
- **Due** errori `400` su verify (decisione cambiata il 2026-11-02, su richiesta del proprietario;
  sostituisce l'unico `"Codice non valido o scaduto"`): `InvalidCode` / `"Codice non valido"` =
  codice sbagliato su una sfida viva, con `attemptsRemaining`; `CodeExpired` / `"Codice scaduto"` =
  la sfida non è utilizzabile (oltre `expires_at` secondo `now()` del DB, tentativi esauriti,
  già usata, sostituita da un nuovo invio, o `challengeId` sconosciuto). Compromesso accettato:
  lo vede solo chi possiede un `challengeId`, e l'endpoint di invio resta identico per email
  esistenti e inesistenti (§5.1), quindi non si aggiunge enumerazione degli account.
- **Cooldown saltato quando l'ultimo codice è morto**: i 45 s tra gli invii non si applicano se
  l'ultima sfida non è consumata ed è scaduta o senza tentativi (l'utente può chiedere subito un
  nuovo codice). Il tetto di 5 invii/ora si applica sempre.
- Valori nostri, non standard: gli standard (NIST/OWASP) fissano tetti più larghi.

### 5.3 Google

- Verifica di firma, `aud`, `iss`, `exp` del token. L'identità è il claim `sub`, non l'email.
- `email_verified` falso: rifiuto sempre, per qualunque dominio (evento `google_untrusted_email_rejected`).
- Collegamento automatico a un account esistente **solo** se l'email è `@gmail.com` oppure c'è `hd`
  (in entrambi i casi con `email_verified` true).
- **Google con email di terzi (es. libero.it, senza `hd`):** se Google la dichiara verificata
  (`email_verified`), l'accesso è ammesso e crea un utente nuovo; **non** si collega in automatico a un
  utente già esistente con quella email (rifiuto con un invito a usare l'email con codice, e l'evento
  `google_untrusted_email_rejected`). Deciso dal proprietario il 2026-11-11; nessuna migrazione.
- **Rischi residui accettati (deciso dal proprietario il 2026-11-26, B25 #65):**
  - Il `nonce` **non** si controlla: un ID token rubato è riusabile fino alla scadenza (circa un'ora).
  - **Pre-hijacking con email di terzi:** chi controlla una casella non Gmail e senza `hd` e ha un account
    Google con quell'indirizzo può registrarsi con Google prima del vero titolare; se il titolare entra poi
    col codice trova lo stesso utente, raggiungibile anche dall'identità Google dell'altro.
  - Motivo: impatto basso (card timbri con conferma dello staff, nessun pagamento), probabilità molto bassa,
    nessun cliente pilota, budget quasi zero.
  - Scartate: scollegare l'identità Google di terzi al primo codice OTP (probabile migrazione per salvare `hd`),
    codice obbligatorio per tenere un account Google di terzi, `nonce` monouso legato al browser.
  - **Si riapre se:** i premi hanno valore o si salvano dati personali oltre all'email; capita un caso reale;
    il login Google si estende a staff o owner.

### 5.4 Sessioni e cookie

- Token casuale di 32 byte (43 caratteri base64url); nel DB si salva solo il suo **SHA-256**.
- Cookie `sid`: `httpOnly`, **`SameSite=Lax`** (Strict romperebbe l'apertura da un tag
  NFC/QR), `Secure` solo in produzione, `Path=/`, non firmato (`cookie-parser` senza
  segreto). `maxAge` = tetto assoluto (90 giorni), **non rinnovato**.
- **Scorrevole con tetto assoluto**: 30 giorni dall'ultima attività, rinnovato al massimo ogni
  **5 minuti**, mai oltre **90 giorni** da `created_at` (nessuna colonna nuova).
- **Un solo 401** per cookie mancante, manomesso, scaduto, revocato, utente anonimizzato o
  tetto superato. Nessun log sui 401.
- **Logout**: revoca **solo la sessione corrente** (`revoked_at` scritto solo se NULL),
  evento `logout` nella stessa transazione e solo se la revoca è avvenuta, cookie
  rimosso con le stesse opzioni. L'"esci da tutti i dispositivi" non esiste.
- Frontend e `/api` devono stare **sulla stessa origin** (rischio Safari ITP).

### 5.5 Staff e ruoli

- Stesso metodo di login del cliente, **account personale**.
- Ruolo (`owner`/`staff`) in `venue_members`, letto **a ogni richiesta**: mai nella
  sessione, mai in `req.auth`, mai dal body. Il `venueId` nel path è solo un selettore.
- Non membro → **403**.
- Primo `owner` con `scripts/create-owner.ts <email> <slug>` dopo il primo login
  dell'utente (idempotente, `--force` per promuovere uno `staff`).
- Owner e staff hanno gli stessi **poteri operativi** (coda, conferma e rifiuto, storico del locale): vale per
  ora, potrà cambiare.
- **Solo l'`owner`** può vedere dettagli e informazioni che riguardano i suoi locali e i suoi dipendenti
  (deciso il 2026-12-11). Oggi: nome **ed email** di chi ha gestito richieste del suo locale, membri ed ex membri,
  e il filtro dello storico per quella persona (B51). È l'unico caso in cui un utente vede l'email di un altro;
  l'owner non vede nulla degli altri locali di quelle persone.

### 5.6 Limiti

- **Per card**: 10 richieste di timbro **nuove**/ora, contate su `stamp_requests` (qualsiasi
  stato), 429 con `Retry-After`. Non è un cooldown: un nuovo tocco con una richiesta pending
  ancora viva restituisce quella e non consuma quota; dopo un rifiuto o una scadenza se ne può
  fare subito una nuova.
- **Per IP** sulle route `/auth/email/*`: 30 richieste/15 minuti (`express-rate-limit`),
  attivo in produzione o con `IP_RATE_LIMIT=on`, spento con `off`. In sviluppo è un
  pass-through. Dipende da `TRUST_PROXY` (numero di hop, **mai `true`**).
- I due limiti hanno scopi diversi: quello per card protegge la card, quello per IP
  protegge l'app da raffiche automatizzate.

### 5.7 Audit e privacy

- `auth_events` append-only (solo INSERT): invii, invii bloccati, tentativi falliti,
  verifiche, login, collegamenti, Google rifiutato, logout, revoche.
- Mai l'email in chiaro: solo `subject_hash` (HMAC). `metadata` con una whitelist zod per
  tipo di evento; niente IP, niente dominio dell'email, niente codici.
- **Gli utenti non si cancellano, si anonimizzano** (GDPR): identità rimosse, email e
  dati personali svuotati, `anonymized_at` impostato, sessioni revocate; i log di timbri ed
  eventi restano. Implementata con B4 (cliente, self-service) e B40 (owner, staff e admin:
  `scripts/remove-member.ts` e `scripts/anonymize-member.ts`, solo il team).
- Retention di `otp_challenges`/`auth_events`: **rimandata a prima del primo utente reale**.

## 6. Decisioni — dati (invarianti)

Il dettaglio tecnico è in `CODEBASE.md` §6; qui ci sono le regole che non si possono violare.

- Una card per persona per locale (`UNIQUE user_id, venue_id`); la card è la relazione
  cliente ↔ locale e non scade con la promozione.
- Una sola promozione attiva per locale (`btree_gist` EXCLUDE sulla sovrapposizione degli intervalli).
- Una sola richiesta `pending` per card (indice UNIQUE parziale).
- Una richiesta può generare **più** `stamp_event` (uno per segmento): `request_id` **non** è
  UNIQUE, l'unicità sta su `idempotency_key = {requestId}:{n}`.
- Card piena (`stamps_count = stampsRequired`) = **premio disponibile**, non un dato da correggere.
- La fonte di verità per la scadenza è `expires_at`: scadenza **lazy** (niente cron), solo da
  `pending`, applicata da polling, coda e confirm/reject.
- Le FK sono sempre `ON DELETE RESTRICT`: i log sono immutabili, per questo si anonimizza.
- Email sempre minuscole e senza spazi (CHECK nel DB); nessun'altra normalizzazione.

## 7. Cosa non fare

- Non sviluppare hardware dedicato né il "POS a tocco" (Apple VAS / Google Smart Tap) in
  parallelo al software: è hardware certificato, non un'estensione della web app.
- Non implementare Apple Wallet prima di aver validato il flusso su Google Wallet.
- Non modellare il cliente come isolato per locale (serve un cliente + più card).
- Non costruire un motore generico di regole per le promozioni finché non serve davvero.
- Non usare la Web NFC API: non esiste su iOS. Il tag si legge in modo nativo (URL).
- Non decidere il modello di business prima di aver parlato con gestori di locali veri.
- Non reintrodurre un'interfaccia astratta "wallet provider" finché non esiste Apple.
- Non reintrodurre password, login con email non verificata, né un UNIQUE su
  `stamp_events.request_id`.
- Mai fidarsi del client per autorizzazione, quantità o segmenti.
- Non mettere i ruoli nella sessione o in `req.auth`, né dati personali nei log o in
  `auth_events.metadata`.
- Non aggiornare `last_seen_at`/`expires_at` a ogni richiesta, né superare il tetto assoluto
  calcolato da `created_at`.
- Non aggiornare lo stato di una richiesta senza il filtro `status = 'pending'`.
- Non usare `new Date()` per le scadenze: sempre il `now()` del DB.
- Non usare `drizzle-kit push`.
- Non unire lo storico del cliente e quello dello staff in una route sola con un selettore di ruolo,
  né costruire uno storico cross-locale per lo staff (vedi §4.5).

## 8. Domande di prodotto aperte

Non sono decisioni: sono scelte ancora da fare (tracciate in `BACKLOG.md` §6).

- Cosa succede ai timbri accumulati alla **scadenza** della promozione senza che ne parta un'altra (il cambio è deciso, vedi §4.2).
- Modello di business e prezzo.
- Aspetto e contenuto del supporto fisico (tag/QR) e del pass.
- Dashboard: quali numeri servono davvero al gestore del locale.
