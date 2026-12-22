# Report: f31 — F31 — Revisione dei testi dell'app (censimento approvato)

- **Issue:** #120
- **Branch:** feat/f31-testi-app
- **Data:** 2026-12-22

## Obiettivo

Applicare la tabella dei testi approvata (#120), dopo averla riconfrontata con l'app di oggi (successiva a F13-3, F13-4, F26 e F50). Solo frontend.

## Decisioni e motivazioni

La tabella aggiornata è stata mostrata al proprietario e approvata il 2026-12-22, con queste scelte. Dove differiscono dal testo della issue vale questa sezione.

- **D1 «richiedi» al posto di «chiedi»** (1.6, 2.1, 4.3): la tabella contraddiceva la propria regola di scrittura.
- **D2 «Indietro» (7.1):** il nome accessibile è «Indietro, torna alla coda / al profilo / alle impostazioni / allo storico» (contiene la scritta visibile, WCAG 2.5.3). Elimina account torna alle Impostazioni (F17), non al Profilo. In Profilo e Impostazioni resta «Indietro» (la destinazione varia).
- **D3 errori (6.2):** il testo generico sostituisce solo «Errore interno» o un messaggio mancante, in un punto solo (`api/client.ts`). I 503 con un messaggio proprio («Impossibile inviare il codice, riprova», «Login con Google non disponibile») restano.
- **D4 titoli (6.4):** aggiunti «Impostazioni», «I tuoi locali», «Pagina non trovata», «Connessione non riuscita». Il titolo sta in `meta.title`; la coda aggiunge «(N)» e non rimette più «Stampy» all'uscita (lo fa il router).
- **D5 dialog del premio:** «Hai sbloccato: {premio}!», «Premio sbloccato!», «{N} premi sbloccati!» (prima «{premio} Sbloccato!», con il genere sbagliato per i premi femminili).
- **D6 avviso di eliminazione (3.4):** applicato ora; **la validazione legale resta aperta** (D18, B23, B24).
- **N1** «Scegli una richiesta dalla lista.»; **N2** «Caricamento…» sotto «Gestita da».
- 2.9: le due varianti della richiesta chiusa hanno lo stesso testo, quindi nel template sono un solo paragrafo.

Già fatte da altre task, non toccate: plurale sulla card del Profilo (2.10), «Storico locale» (4.5), «Prodotti consumati per {codice}» (7.3), stati di caricamento di locali e account (6.1).

## Assunzioni e cose da validare

- Testo 3.4 sull'eliminazione dell'account: da validare con un legale e con B23.
- 7.1, 7.2, 7.4: non ascoltati con un lettore di schermo.
- Testi nuovi lasciati com'erano (approvati con la tabella): «Gestita da», «Gestita da me», «Elenco non disponibile.», «Utente rimosso», «(ex)», scorciatoie del periodo, «Cancella»/«Chiudi», «Nessuna richiesta selezionata», «Il prossimo è in omaggio», «Impostazioni», «Nome visualizzato», «Cambia nome», «Non impostato».

## File toccati e test

- File: testi in `stampy-frontend/src/` (componenti, viste, `router/index.ts`, `api/client.ts`, `utils/systemError.ts`, `ui/AppDatePicker.vue` con la prop `group`, un commento in `styles/customer.scss`); selettori in `stampy-frontend/e2e/`.
- Negli e2e nessun controllo tolto o indebolito: cambiati solo i testi attesi; in `account-delete.mjs` «Torna alle impostazioni» è diventato `exact: true` (il nome del pulsante «Indietro» ora contiene la stessa frase).
- Test: nessuno aggiunto (frontend, fuori dal TDD); suite backend invariata.

## Modifiche proposte ai documenti

### CODEBASE.md
§4: «Titoli di pagina: `meta.title` in `router/index.ts` ("{titolo} · Stampy"); la coda antepone "(N)". Messaggio generico degli errori: `GENERIC_ERROR` in `api/client.ts`, usato al posto di "Errore interno".»

### BACKLOG.md
F31 → §8 (chiusa il 2026-12-22). La validazione legale del nuovo testo di eliminazione dell'account resta in B23/B24.

## Lacune emerse e task suggerite

- `design-review/` (design system e mockup) riporta ancora i testi precedenti.
- Il proprietario farà un giro sull'app per decidere i dettagli di frontend da migliorare.

## Problemi di ambiente

Nessuno.

## Cosa ho capito e cosa no

La tabella era precedente a diverse task di UI: per questo è stata riproposta prima di toccare il codice.

## Verifiche

- `npm run type-check` e `npm run build`: puliti.
- E2E con `E2E_APP_URL=http://localhost:5174`, ultimo giro di ogni script: staff-input 27 ✔, feedback 105 ✔, account-delete 21 ✔, display-name 16 ✔, profile-cards 125 ✔, customer-area 93 ✔, history 337 ✔, t6d 449 ✔, email-request 20 ✔, 0 ✘.
- 360 px (script temporaneo, 15 schermate): nessuno scorrimento orizzontale; PNG in `stampy-frontend/e2e/shots/f31-360-*.png`.
- Dopo il rebase su `main` (C35): type-check, build, `npm run e2e`, history (337 ✔), t6d (449 ✔) e `/verify` rifatti, tutti verdi; suite backend 602 → 602. `email-request.mjs` non rilanciato dopo il rebase (il commit di `main` non tocca né frontend né server).
- Non verificati: tema scuro a vista, lettore di schermo.

### Giri rossi (tutti dichiarati)
Il rosso era ogni volta un testo vecchio rimasto negli e2e (errore mio), corretto aggiornando il testo atteso:
- riscaldamento e primo giro, `feedback.mjs` (104 ✔, 1 ✘ «1440/dark: F39-3: after «Chiudi» nothing is selected»): `lib.mjs` cercava «Tocca una richiesta nella lista.»;
- secondo giro, `account-delete.mjs` (5 ✔, 1 ✘, timeout): cercava «Non si può annullare.» con il punto;
- corretti prima di arrivare a girare: «Questo link non è valido.» e, in `customer-area.mjs`, «card è stata aggiunta:». Quest'ultima frase è sparita con il corpo dell'avviso (riga 2.1): il controllo ora cerca «Controlla in Google Wallet che la card ci sia.» e continua a vietare «card aggiunta».

In `history.mjs` il controllo di assenza di «Avvicina di nuovo il telefono» resta, ma ora quella frase non esiste più in nessuna variante (2.9 le ha unificate): distingue le due varianti solo il pulsante.
