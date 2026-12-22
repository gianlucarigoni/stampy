# 40 · Mockup mobile: flusso Staff

Sorgente `mockup/staff/staff.mjs` → `staff.html` (32 frame, 16 schermate × chiaro/scuro). Figma: 2 importazioni (20 + 12 frame, nodi `98:2`…`117:2` e `118:2`…`129:2`). Validazione 32/32 ok (contrasto minimo 5,05; Conferma/Rifiuta 48 px, distanza 16; stepper e pillole 44). Verifica a vista in Figma: `get_screenshot` su Q05 chiaro (`110:2`), confrontato con il PNG locale.

## 0. Riallineamento della coda al codice (F41, 2026-12-03)

**Questa sezione vince sul resto del file** dove i due si contraddicono. Q01–Q10 sono rifatti da `mockup/staff/staff.mjs` sul comportamento di oggi di `QueueCard.vue` e `StaffQueueView.vue` (F11, F28, F29), allineati ai mockup tablet/desktop di F39 (`50-responsive-spec.md` §0). Classi nuove in coda a `lib/components.css` (sezione «F41»: `.qbm`, `.qcm`, `.stm`), nessun effetto su tablet/desktop; `req()` e `stepper()` di `lib/lib.mjs` restano com'erano (li usano ancora il pilota e `tablet/lib-t.mjs`). Validazione 32/32 (contrasto minimo 5,05). Screenshot liberi a 360 e 390: `node mockup/staff/shots.mjs <cartella> [360,390] [Q01,Q07]`.

| Prima (2026-11-26) | Oggi (codice) | Frame |
|---|---|---|
| Più vecchia in alto, prima card con bordo 2 px e chip «1°» | Più nuova in alto (D28), nessun «1°»; le card restano al loro posto fino a «Chiudi» | Q01, Q04, Q07, Q08, Q10 |
| Solo il codice | Codice + nome del cliente in grassetto, «Nome non indicato» in grigio se manca (D30) | tutte le card |
| «Consegna: Caffè gratis» sulla card in attesa (richiede backend) | «Consegna: premio» + «· card piena»: in coda niente nome del premio (D29); il nome compare solo nell'esito, dalla risposta della conferma | Q01, Q05 |
| Stepper − / valore / + con preset 1·2·5 (a 360 px i preset uscivano dalla card) | Griglia su 2 righe: − (44), campo largo, + (44); «prodotti consumati» fisso sotto il campo (F28) | tutte le card in attesa, Q06 |
| «Conferma N timbri» | «Conferma» senza numero, 48 px; «Rifiuta» outline pericolo a 16 px sotto | tutte le card in attesa |
| Riga riservata sotto lo stepper per i messaggi | Messaggi **sotto i pulsanti**, solo quando servono: «Inserisci un numero intero da 1 a 50.» / «Minimo 1.» / «Massimo 50.» (rosso), «Stai confermando N prodotti.» (avviso, oltre 5), errore dell'azione col codice davanti (F28) | Q06, Q08 |
| Esito con barra e «Annulla entro 4 s» **dopo** l'invio; poi riga quieta «Gestita 14:32» | «Annulla» **prima** dell'invio (D27): alert info «Confermo N prodotti · invio tra N s» con barra e «Annulla (N s)»; dopo, alert che restano fino a «Chiudi»: «Confermata 14:32 · +N timbri» (con «Consegna: {premio}» e «Premio disponibile alla prossima visita»), «Rifiutata 14:33 · nessun timbro»; stato «Invio…» | Q04, Q05 |
| Card «Scaduta / Già gestita» alta quanto prima, chip + «Chiudi» a tutta larghezza | Alert giallo piccolo (`AppAlert` `warning`): titolo «Scaduta» / «Già gestita» / «Non più in coda», `codice · HH:MM · nome`, testo, «Chiudi {codice}» 44 px; niente altezza bloccata (F29); la card guardata non si muove perché `useScrollAnchor` compensa lo scroll | Q07 |
| Titolo «Richieste in coda» + chip «3 in coda» e testo a parte | Barra sticky: «Richieste» + chip con orologio «3 in coda · la più vecchia da 4 min» | Q01–Q10 |
| Banner di connessione sotto l'header | Alert `warning` dentro la barra sticky: «Connessione assente: la coda potrebbe non essere aggiornata (ultimo aggiornamento 14:32). Riprovo…» | Q08 |
| Pillola fluttuante «↓ 1 nuova» | Pulsante «↑ 1 nuova» nella barra sticky (solo se lo staff è sceso); in cima la nuova entra sopra con chip «Nuova» e alone sul bordo (2 impulsi, solo box-shadow) | Q03 |
| «Chiudi tutti» come link | Pulsante secondario 48 sopra la lista, con 2 o più card chiudibili | Q05, Q07 |

**Header e menu (F43, 2026-12-03, decisione del proprietario: un mix tra codice e mockup)**: [«Indietro»] · chip del locale attivo · burger, come in `21-design-system.md` §4.9. «Indietro» è obbligatoria dove l'app la mostra (nei frame staff: SH01–SH03, verso la coda); il chip dice in che locale si è e cambia locale con un tocco; menu del mockup (≥ 220, icone, «Esci» separato) con le voci del codice: Profilo · Storico locale · Cambia locale · Impostazioni · Esci (Q10). «Cambia locale» porta a «I tuoi locali» ed è il secondo punto di ingresso accanto al chip (F44, 2026-12-03); c'è solo con 2 o più locali. Q11 con «I tuoi locali» e l'icona del codice. Titolo dello storico: «Storico locale». **Figma non si aggiorna più**: i frame in Figma sono la versione del 2026-11-26 e non fanno fede.

**Storico (F46, 2026-12-22)**: SH01–SH03 seguono `RequestHistory.vue` nelle righe («nome · dettaglio», «Premio riscattato: …»; Approvate e Non confermate hanno il chevron perché si aprono, F50) e nel pannello (interruttore «Gestita da me», F25; Esito «Non confermate»). Non ridisegnati: le scorciatoie di periodo (F33) e il campo «Gestita da» del titolare (F26).

## Frame
L01 elenco locali · L02 tavola caricamento/errore · Q01 coda (3 richieste) · Q02 vuota «in ascolto» · Q03 tavola richiesta nuova («↑ 1 nuova», chip «Nuova» e alone) · Q04 invio ritardato con «Annulla (3 s)» · Q05 tavola esiti (premio «Consegna», card piena, rifiutata, invio, «Chiudi tutti») · Q06 tavola quantità (non valida, alta, minimo) · Q07 Scaduta/Già gestita come alert piccolo · Q08 avviso di connessione nella barra + errore dell'azione con codice · Q09 scheletro · Q10 menu aperto · Q11 non autorizzato · SH01 storico · SH02 filtri aperti · SH03 vuoto con filtri.

## Cosa cambia rispetto all'app
- **Header**: chip del **locale attivo** (tappabile per cambiare locale) + burger; titolo di pagina «Richieste in coda» (nel pilota il titolo era il nome del locale: ora è nell'header) con contatore «3 in coda · la più vecchia da 2 min» (chip neutro).
- *(superato da F41, vedi §0)* **Card della coda stabili**: prima card con bordo 2 px e chip «1°»; codice grande a gruppi (`44EE-7A5B`, P2); «da N min» / «scade tra N min» (chip avviso nell'ultimo minuto); premio = chip rosa «Premio» + «Consegna: Caffè gratis» (nome del premio: richiede backend, D29); stepper − / valore / + e preset 1·2·5; «Conferma N timbri» 48 px; «Rifiuta» outline pericolo a 16 px sotto. **Conferma sempre attivo** con quantità non valida (messaggio al posto dell'etichetta).
- *(superato da F41, vedi §0)* **Esiti in loco con Annulla** (Q04/Q05): la card toccata si comprime in un esito (verde, rosa per il premio, avviso per il rifiuto) con barra a tempo di 4 s e «Annulla»; poi riga quieta «Gestita 14:32 · +2 timbri» con ✕ (non sparisce da sola). **Annulla funziona solo con invio ritardato di 4 s** (D27 a, richiede codice); un annullamento dopo l'invio richiede backend (D27b): non assunto.
- *(superato da F29/F41, vedi §0)* **Scaduta / Già gestita** (Q07): la card resta con la stessa altezza; i controlli sono sostituiti da un chip e da «Chiudi» (D25 default).
- *(superato da F41, vedi §0)* **Richiesta nuova** (Q03): contatore aggiornato e pillola «↓ 1 nuova» (nessun suono/vibrazione, D28 sobria); il chip «Nuova» sulla card esiste come componente ma la card nuova sta fuori schermo.
- *(superato da F41, vedi §0)* **Errori** (Q08): banner sticky avviso con ora dell'ultimo aggiornamento; errore con codice e ✕ dentro la card interessata.
- **Menu** (Q10): ≥ 220 px, voci con icona (Profilo, Storico richieste, Cambia locale), «Esci» separato; la voce attiva ha la barra, non l'arancione pieno.
- **Non autorizzato** (Q11): testo dell'app «Non sei autorizzato a gestire questo locale.» + bottone «Vai ai tuoi locali» (era un link). Il 404 resta identico tra locale inesistente e di un altro (invariante di sicurezza).
- **Storico del locale**: codice al posto del locale, giorni, chip, riga premio evidenziata; titolo con nome del locale; **nessun filtro per locale** (D21).

## Scostamenti / decisioni autonome
- «Nuova promozione: la card riparte da zero»: dal F41 è mostrata in Q03 (chip neutro con freccia circolare, come nel codice).
- *(F41: vale ancora, con card più alte per il nome)* Q01: la terza card **non** si vede (con due card da ~300 px il frame è pieno): il segnale «ce n'è un'altra» è nel contatore «3 in coda».
- *(risolto nel codice: «↑ N nuove» sta nella barra sticky, F41)* Q03: la pillola «↓ 1 nuova» è sovrapposta a «Rifiuta» della seconda card: da rivedere per non coprire un'azione [V].
- Differenza Figma ↔ PNG locale (solo Q05 chiaro, a 1x): layout e colori uguali; il chip del locale in header è ~25 px più stretto e il tag «richiede backend» va a capo (larghezze del testo leggermente diverse). Modificabilità dei livelli non verificata.
- Testi miei da approvare: «Il cliente può rifare la richiesta.», «Un collega l'ha già confermata.» (entrambi oggi nel codice), «Annulla entro 4 s» (superato: oggi «Annulla (N s)»).

## Non verificato
Auto-aggiornamento della coda, comportamento dei salti di layout (statico), soglia «quantità alta» a 5 (provvisoria), resa a telefono vero.
