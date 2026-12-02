# Report: f27 — F27 — Profilo: «Storico richieste» solo se ci sono richieste da cliente

- **Issue:** #115 (comprende anche **F36** «Scheletro delle card del Profilo», senza issue, come suggerito da `BACKLOG.md`)
- **Branch:** feat/f27-storico-richieste-condizionale
- **Data:** 2026-12-02

## Obiettivo

F27: nel Profilo la card «Storico richieste» compare solo se l'utente ha almeno una richiesta come cliente, per ogni ruolo
(cliente, staff, owner), invece che solo per chi non è membro di un locale. F36: lo scheletro delle card del Profilo ha
l'altezza della card reale a due facce (F18). Solo frontend.

## Decisioni e motivazioni

- **Fonte:** `GET /requests/mine?limit=1` (helper esistente `getMyHistory({ limit: 1 })`), card visibile con `total > 0`.
  Tolta da `ProfileView.vue` la chiamata a `GET /venues/mine` (`isMember`): serviva solo a questa card. Nessun helper nuovo
  in `api/endpoints.ts`.
- **Esito di `GET /requests/mine` per i locali archiviati — validato:** in `requests.service.ts`, `getHistory` con ambito
  `{ userId }` filtra solo `cards.user_id`; né la query delle righe (inner join su `venues` senza condizione su
  `archived_at`) né quella del `total` (nessun join su `venues`) escludono i locali archiviati. Quindi **li conta**,
  mentre `GET /cards/mine` li esclude (`cards.service.ts`, `isNull(venues.archivedAt)`). Confermato anche dall'e2e
  (staff con richieste solo in un locale archiviato: card «Storico richieste» presente, stato vuoto «Non hai ancora card»).
  Backend non toccato.
- **Caricamento:** scheletro della riga come prima, ora alto esattamente quanto la card-link (56 px, `min-height` di
  `.app-card-link`; prima erano 53 px). È un `div.card` e non un `AppCard`, perché la card-link ha padding diverso.
  Se la risposta è `total = 0` lo scheletro sparisce: un piccolo salto è inevitabile (era già così per i membri).
- **Errore di rete:** nessuna card, nessun testo, il resto del Profilo si carica normalmente; torna al ricaricamento.
  Non ho aggiunto un testo d'errore: l'issue dice «testo da decidere» e un avviso per una voce secondaria pesava più del
  beneficio. **Da confermare** dal proprietario (eventuale testo, da confermare: «Non riusciamo a verificare il tuo
  storico. Ricarica la pagina.»).
- **F36:** lo scheletro riusa la geometria della `BrandCard` (classi `brand-card-head`, `brand-card-body`,
  `brand-card-stamps`, `brand-card-slot`): logo tondo 44 px + due righe, pillola 32 px, una riga di 10 tondi. Il bordo è
  un'ombra interna da 1,5 px, così non aggiunge altezza. Blocchi `surface-2`, nessuno shimmer (21 §4.12). Misurato
  nell'e2e: stessa altezza di una card a 10 timbri a 360 e 390 px, chiaro e scuro (scarto < 1 px).
  Le card con meno di 10 timbri hanno tondi più grandi (fino a 40 px) e sono un po' più alte (es. 5 timbri ≈ +14 px a
  360 px); con più di 10 vanno su due righe. Ho scelto 10 perché è il caso indicato da F36.
- **Non toccati:** `BrandCard` e il flip (F18), Impostazioni/F17, testi esistenti (F31), backend, `RequestHistory`,
  `CustomerRequestView`, `CustomerVisitView`.

## Assunzioni e cose da validare

- Il testo per l'errore di rete (nessuno, per ora) è **da confermare**.
- L'avviso «Questo account gestisce un locale…» non sta in `ProfileView.vue` (è in Impostazioni): non cambia.
- Un solo scheletro di card durante il caricamento, come prima (non si sa quante card arriveranno).

## File toccati e test

- File: `stampy-frontend/src/views/ProfileView.vue`, `stampy-frontend/src/styles/customer.scss`
  (`.profile-card-skeleton` sostituita da `.profile-history-skeleton`, `.brand-card-skeleton`, `.brand-card-skeleton-logo`),
  `stampy-frontend/e2e/profile-cards.mjs`, `stampy-frontend/e2e/customer-area.mjs`.
- Test backend: nessuno aggiunto (task solo frontend); suite Vitest 543 → 543 ✔ (`verify.sh`, 0 ✘).
- e2e: `profile-cards.mjs` 74 → 125 ✔; `customer-area.mjs` 79 → 81 ✔. Nuovi controlli:
  - matrice 360/390 px × chiaro/scuro su: utente nuovo (nessuna card), cliente con richieste (card), staff senza richieste
    da cliente (nessuna card), staff con richieste solo in un locale archiviato (card, che apre `/history`);
  - scheletri tenuti a schermo (richieste trattenute con `page.route`): `aria-busy`, annuncio «Carico le tue card…»,
    nessuna animazione, altezza = card reale a 10 timbri e = riga storico, a 360/390 chiaro/scuro;
  - errore di rete su `/requests/mine`: nessuna card storico, nessun avviso, le 3 card si caricano;
  - `customer-area.mjs`: utente con card ma senza richieste → nessuna «Storico richieste».
- `npm run type-check` e `npm run build` puliti (prima e dopo il rebase).
- **Giri e2e rossi** (dichiarati): giro di **riscaldamento** di `profile-cards.mjs` 117 ✔ / 8 ✘ — «customer with requests:
  card shown» e «staff, requests only at an archived venue: card shown» (×4 combinazioni). Causa: errore nel test, non nel
  codice (`waitFor({ state: 'detached' })` ritornava prima che lo scheletro fosse montato). Corretto aspettando la risposta
  di `/api/requests/mine`; poi verde a ogni giro. Dagli screenshot è emersa anche la barra dello scheletro della riga
  centrata (`.card` è `flex-direction: column`): corretta.
- Il percorso degli screenshot in `profile-cards.mjs` (`E2E_SHOTS`) non è cambiato (lo tocca C32). I nuovi PNG usano lo
  stesso `shots`: `profile-f27-<chi>-<larghezza>-<tema>.png`, `profile-skeleton-<larghezza>-<tema>.png`.

## Modifiche proposte ai documenti

### CODEBASE.md
Nella descrizione del Profilo (frontend), sostituire la regola su `isMember` con:
> `views/ProfileView.vue`: la card «Storico richieste» compare con almeno una richiesta come cliente, per ogni ruolo
> (`GET /requests/mine?limit=1`, `total > 0`; conta anche i locali archiviati, che `GET /cards/mine` esclude). In
> caricamento uno scheletro alto quanto la riga (56 px); in errore di rete la card non compare e il resto non si blocca.
> Lo scheletro delle card (`.brand-card-skeleton` in `styles/customer.scss`) riusa la geometria della `BrandCard`
> (una riga di 10 timbri). Il Profilo non chiama più `GET /venues/mine`.

§8, riga «toccare la card del Profilo»: aggiungere `views/ProfileView.vue` (scheletri e regola dello storico).

### BACKLOG.md
Spostare nel §8 con data 2026-12-02:
> **F27 (#115) chiusa: «Storico richieste» nel Profilo solo con richieste da cliente** (solo frontend). Regola unica per
> tutti i ruoli, fonte `GET /requests/mine?limit=1` e `total > 0`; validato che conta i locali archiviati. Scheletro in
> caricamento; in errore nessuna card e nessun testo (**da confermare**). Il Profilo non chiama più `GET /venues/mine`.
> **F36 chiusa** insieme: scheletro della card con la geometria della `BrandCard` (10 timbri), altezza verificata
> nell'e2e. `profile-cards.mjs` 74 → 125 ✔, `customer-area.mjs` 79 → 81 ✔. Non verificati: telefono vero, Safari/iOS,
> screen reader, tablet/desktop (F13).

Togliere F27 e F36 dalle voci aperte.

## Lacune emerse e task suggerite

- Lo scheletro delle card ha l'altezza di una card a 10 timbri: per locali con soglie diverse lo scarto resta (fino a
  ~14 px con 5 timbri, una riga in più oltre 10). Proposta, non fatta: non vale la complessità ora.
- Testo per l'errore di rete della card storico: decisione del proprietario (vedi sopra).

## Problemi di ambiente

Nessuno. `worktree-start.sh` uscito con 0, senza avvisi; `OTP_PROVIDER=console` controllato; dev server sulle porte del
worktree (3003/5176). Il rebase su `origin/main` non ha portato commit nuovi (C32 non ancora in `main` al momento del rebase).

## Cosa ho capito e cosa no

- Le righe `ProfileView.vue:52-90`/`:82` dell'issue non esistono più dopo F17/F18; ritrovate per contenuto
  (`v-if="isMember === false"`).
- Non verificato: telefono reale, Safari/iOS, screen reader, tablet/desktop; la resa è vista solo negli screenshot di
  Playwright (Chromium).
