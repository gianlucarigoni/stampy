# Report: f48 — F48 — Badge Google Wallet: niente riquadro bianco, misura del telefono su tablet e desktop

- **Issue:** #147
- **Branch:** fix/f48-badge-wallet
- **Data:** 2026-12-11

## Obiettivo

Dal giro di test manuale del proprietario: togliere il riquadro bianco dietro il badge Wallet nel tema scuro e riportare
il badge su tablet e desktop alla misura del telefono. Solo frontend, fuori dal TDD.

## Decisioni e motivazioni

- Decisioni del proprietario: via il riquadro; 306×48 a ogni larghezza (annulla la scelta di F13-3 «a tutta colonna»).
- Tolta anche la regola `padding-block` del retro della card, che serviva solo al badge a tutta colonna.

## Assunzioni e cose da validare

- Linee guida Google lette il 2026-12-11
  (https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines): si possono adattare altezza e
  larghezza in proporzione; minimo 48 dp e 8 dp di spazio libero; vietato cambiare colore, font, raggio, padding interno,
  testo, o deformarlo; il badge esiste solo nero, primary o condensed; deve essere uguale o più grande degli altri
  pulsanti; per gli sfondi scuri la pagina non dice nulla. Non c'è un'API configurabile come `renderButton` di Google
  Sign-In per il badge su link.
- Con 306 px il badge è più stretto di «Richiedi il timbro» (462 px da 768): possibile contestazione in revisione.
- Non verificati: telefono vero, Safari.

## File toccati e test

- File: `stampy-frontend/src/styles/customer.scss`, `stampy-frontend/src/components/GoogleWalletButton.vue`.
- Test: nessuno aggiunto; suite 573 → 573. `type-check` e `build` puliti.
- e2e (riscaldamento e giro valido, nessun rosso): `customer-area` 93 ✔, `profile-cards` 125 ✔. Controllo temporaneo,
  non committato: badge 306×48 a 390, 768, 1440 in scuro; Visita a 1440 e retro card a 768 guardati a vista.

## Modifiche proposte ai documenti

### CODEBASE.md
Riga `components/GoogleWalletButton.vue` (e §8 «card del Profilo»): sostituire «da 48em a tutta la colonna (F13-3)» con
«stessa misura a ogni larghezza (306×48), senza riquadro in nessun tema (F48)»; togliere «da 48em il badge Wallet è a
tutta colonna e il retro non deve superare il fronte».

### BACKLOG.md
§8: «F48 (#147) chiusa: badge Wallet senza riquadro bianco e alla misura del telefono». V13 (badge largo ~73 px) non
serve più. V12: il badge ora sta sullo sfondo scuro anche nella Visita.

## Lacune emerse e task suggerite

Dallo stesso giro di test, non fatte (serve prima lo schizzo): navbar uguale su tutte le pagine (logo sempre, «Coda» e
«Storico locale» anche su Profilo e Impostazioni, larghezza piena, via «Cambia locale»), modo di tornare indietro su
tablet e desktop. Pulsante Google del login visto tagliato in Brave con DevTools: non riprodotto in Chromium headless.

## Problemi di ambiente

Nessuno.

## Cosa ho capito e cosa no

«Il rettangolo bianco sotto il button di Google» = il riquadro bianco dietro il badge Wallet nel tema scuro.
