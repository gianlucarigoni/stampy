// Flusso Staff: elenco locali, coda richieste, esiti, menu, storico del locale. Mobile 390x844.
import { META } from '../plan-data.mjs';
import { header, menuPanel, card, alert, btn, cap, emptyPage, ic, chip, sk } from '../lib/lib.mjs';

const S = (id, render) => ({ ...META[id], render });
const V = 'Bar Pasticceria Rossi';
const hdr = (o = {}) => header({ venue: V, ...o });
const shell = (inner, { top = 6, open = false, clip = false, back = false, h = hdr } = {}) => `${h({ open, back })}<main class="page tight" ${clip ? 'data-clip' : ''} style="padding-top:${top}px">${inner}</main>`;
const mini = (title, inner) => `<div class="tav-i">${cap(title)}${inner}</div>`;
// F43/F44: voci del menu come nel codice; «Cambia locale» (2 o più locali) porta a «I tuoi locali», insieme al chip nell'header (P6)
const menuStaff = menuPanel([{ icon: 'user', label: 'Profilo' }, { icon: 'clock-counter-clockwise', label: 'Storico locale' }, { icon: 'swap', label: 'Cambia locale' }, { icon: 'gear', label: 'Impostazioni' }, '-', { icon: 'sign-out', label: 'Esci' }]);

// ---- coda mobile allineata al codice di oggi (F41, 2026-12-03): QueueCard.vue + StaffQueueView.vue dopo F11, F28, F29 ----
// più nuova in alto (D28), nome del cliente (D30), niente «1°» né preset 1·2·5, «Conferma» senza numero, stepper a griglia su 2 righe
// con «prodotti consumati» sotto il campo (F28), messaggi sotto i pulsanti solo quando servono (F28), «Annulla» PRIMA dell'invio (D27),
// esiti e «Scaduta» / «Già gestita» come alert che restano fino a «Chiudi», senza altezza bloccata (F29; card guardata ferma: useScrollAnchor).
const Q = {
  a: { code: 'K7M4-9Q2X', name: 'Luca Bianchi', ago: 'da 5 s', exp: 'scade tra 5 min', stamps: 3 },
  b: { code: '9Q23-TSZG', name: 'Giulia Ferri', ago: 'da 30 s', exp: 'scade tra 5 min', stamps: 5 },
  c: { code: 'YG4G-2QN2', name: null, ago: 'da 1 min', exp: 'scade tra 4 min', stamps: 10, val: 2 },
  d: { code: '44EE-7A5B', name: 'Marta Conti', ago: 'da 4 min', exp: 'scade tra 45 s', warn: true, stamps: 1 },
  e: { code: 'B2XN-6FPQ', name: 'Paolo Neri', ago: 'da 1 s', exp: 'scade tra 5 min', stamps: 0, newR: true, promo: true },
};
/** barra sticky della coda: titolo, contatore con la più vecchia, avviso di connessione, «↑ N nuove» (solo se lo staff è sceso) */
const bar = ({ n = 3, oldest = 'da 4 min', poll = '', newUp = 0 } = {}) => `<div class="qbm"><div class="qt"><h1 class="t-section">Richieste</h1>${n === null ? '' : chip('neutral', `${n} in coda${n && oldest ? ` · la più vecchia ${oldest}` : ''}`, 'clock')}</div>
${poll ? alert('warn', '', `<b style="display:inline">${poll}</b>: la coda potrebbe non essere aggiornata (ultimo aggiornamento 14:32). Riprovo…`) : ''}${newUp ? btn('secondary', `↑ ${newUp === 1 ? '1 nuova' : newUp + ' nuove'}`, { h: 48 }) : ''}</div>`;
const codeBig = (c) => `<p class="qcode" aria-label="Codice ${c}">${c.replace('-', '<i>-</i>')}</p>`;
const qc = (c) => `<span class="qc">${c}</span>`;
const stepperM = (val, { min = false, invalid = false } = {}) => `<div class="stm" role="group" aria-label="Prodotti consumati"><button class="sq ${min ? 'min' : ''}" aria-label="Un prodotto in meno" ${min ? 'aria-disabled="true"' : ''} data-tap>${ic('minus', 22)}</button><div class="inp sm ${invalid ? 'invalid' : ''}" data-tap>${val}</div><button class="sq" aria-label="Un prodotto in più" data-tap>${ic('plus', 22)}</button><span class="ql" aria-hidden="true">prodotti consumati</span></div>`;
const qmsg = (kind, text) => `<p class="qmsg ${kind}" ${kind === 'hi' ? '' : 'role="alert"'}>${ic(kind === 'hi' ? 'warning' : 'warning-circle', 18, { fill: true })}<span>${text}</span></p>`;
const xlabel = (html, label) => html.replace('aria-label="Chiudi"', `aria-label="${label}"`);
/** QueueCard. st = pending | undo | sending | done | rejected | closed. pending: o.val, o.invalid, o.min, o.msg { kind: err|hi, text }, o.fresh (alone), o.bare (solo codice, stepper, pulsanti e messaggio: tavole) */
const qcard = (r, st = 'pending', o = {}) => {
  if (st === 'undo') return `<article class="qcm">${alert('info', o.text || 'Confermo 2 prodotti', `${qc(r.code)} · invio tra 3 s<span class="ubar" aria-hidden="true"><i></i></span>`)}${btn('secondary', 'Annulla (3 s)', { h: 48 })}</article>`;
  if (st === 'sending') return `<article class="qcm">${codeBig(r.code)}<p class="qsend" role="status"><span class="spin" aria-hidden="true"></span>Invio…</p></article>`;
  if (st === 'done') return `<article class="qcm">${alert('ok', `Confermata ${o.at || '14:32'}`, `${qc(r.code)}${o.plus ? ` · +${o.plus} ${o.plus === 1 ? 'timbro' : 'timbri'}` : ''}${o.reward ? `<p class="row" style="flex-wrap:wrap;gap:8px">${chip('prize', 'Premio', 'gift')}<b style="display:inline">Consegna: ${o.reward}</b></p>` : ''}${o.ready ? '<p><b>Premio disponibile alla prossima visita</b></p>' : ''}`, { x: true })}</article>`;
  if (st === 'rejected') return `<article class="qcm">${alert('warn', `Rifiutata ${o.at || '14:33'}`, `${qc(r.code)} · nessun timbro`, { x: true })}</article>`;
  if (st === 'closed') return `<article class="qcm">${xlabel(alert('warn', o.title || 'Scaduta', `${qc(r.code)} · ${o.at || '14:28'}${r.name ? ' · ' + r.name : ''}<p>${o.text || 'Il cliente può rifare la richiesta.'}</p>`, { x: true }), `Chiudi ${r.code}`)}</article>`;
  const full = r.stamps >= 10;
  return `<article class="qcm ${o.fresh ? 'newr' : ''}">
${o.bare ? codeBig(r.code) : `<div class="qmeta">${r.newR ? chip('action', 'Nuova', null) : ''}<span>${r.ago}</span>${r.warn ? chip('warn', r.exp, 'clock', { fill: false }) : `<span class="r">${r.exp}</span>`}</div>
${codeBig(r.code)}<p class="qname ${r.name ? '' : 'miss'}">${r.name ?? 'Nome non indicato'}</p>
${full || r.promo ? `<div class="qchips">${full ? `${chip('prize', 'Premio', 'gift')}<b>Consegna: premio</b>` : ''}${r.promo ? chip('neutral', 'Nuova promozione: la card riparte da zero', 'arrow-clockwise') : ''}</div>` : ''}
<p class="qst">${r.stamps} / 10 timbri${full ? ' · card piena' : ''}</p>`}
${stepperM(o.val ?? r.val ?? 1, { min: o.min, invalid: o.invalid })}
<div class="qacts">${btn('primary', 'Conferma', { icon: 'check', h: 48 })}${btn('dout', 'Rifiuta', { h: 48 })}</div>${o.msg ? qmsg(o.msg.kind, o.msg.text) : ''}</article>`;
};
const list = (...cards) => `<div class="qlist">${cards.join('')}</div>`;
const closeAll = btn('secondary', 'Chiudi tutti', { h: 48 });

// storico
const stChip = { ok: chip('ok', 'Approvata', 'check-circle'), exp: chip('neutral', 'Scaduta', 'clock', { fill: false }), no: chip('warn', 'Non confermata', 'x-circle'), prize: chip('prize', 'Premio', 'gift') };
// F46: come RequestHistory.vue su telefono — codice (e chevron) sulla prima riga, chip accanto a «nome · dettaglio» (senza nome: solo il dettaglio).
// Approvate e Non confermate si aprono (F50: chevron), le altre tengono la colonna
const hrow = (tm, code, dt, chipHtml, { prz = false, open = true } = {}) => `<div class="hrow ${prz ? 'prz' : ''}" ${open ? 'data-tap data-h="56"' : ''} style="display:grid;grid-template-columns:44px minmax(0,1fr) auto 20px;column-gap:12px;row-gap:4px"><div class="tm" style="grid-area:1/1/3/2">${tm}</div><div class="code" style="grid-area:1/2/2/4">${code}</div><div class="dt" style="grid-area:2/2">${dt}</div><div style="grid-area:2/3/3/5;justify-self:end;align-self:start">${chipHtml}</div>${open ? `<span style="grid-area:1/4;color:var(--text2)">${ic('caret-down', 20)}</span>` : ''}</div>`;
// F25: interruttore «Gestita da me» (AppSwitch), spento; solo per chi è `staff` in un locale con più di un membro
const mineSw = `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px" data-tap data-h="48"><b style="font:700 16px/1.2 Figtree">Gestita da me</b><span aria-hidden="true" style="position:relative;flex:none;width:52px;height:32px;border:2px solid var(--field);border-radius:99px;background:var(--surface)"><i style="position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:var(--field)"></i></span></div>`;
const day = (t) => `<div class="dayh">${t}</div>`;
const filtersRow = (n, open, tot) => `<div class="filters">${btn('secondary', `Filtri${n ? ' · ' + n : ''}`, { icon: open ? 'caret-up' : 'caret-down', h: 44 }).replace('btn secondary', `btn secondary ${open ? 'open' : ''}`)}${n ? btn('link', 'Azzera') : ''}<span class="grow"></span><span class="muted" role="status" style="font-size:14px">${tot}</span></div>`;
const sel = (label, val) => `<div class="field"><div class="lbl">${label}</div><div class="inp sel" data-tap data-h="52"><span>${val}</span>${ic('caret-down', 20)}</div></div>`;
const half = (label, val) => `<div class="field"><div class="lbl" style="font-size:14px">${label}</div><div class="inp" data-tap data-h="52"><span class="${val ? '' : 'ph'}">${val || 'Tutti'}</span></div></div>`;
const shead = `<h1 class="t-title" style="font-size:24px">Storico locale</h1><div class="small2" style="font-size:14px;color:var(--text2);margin-top:-6px">${V}</div>`;

export const screens = [
  S('L01', () => `${header()}<main class="page" style="padding-top:14px"><h1 class="t-title">I tuoi locali</h1>${card(['Bar Pasticceria Rossi', 'Gelateria Fiordilatte', 'Pizzeria Da Gigi'].map((n, i) => `<div class="rowlink" data-tap data-h="56" style="${i ? 'border-top:1.5px solid var(--border)' : ''}">${ic('storefront', 24)}<b style="font:700 17px Figtree">${n}</b>${ic('caret-right', 20, { cls: 'r' })}</div>`).join(''), 'pad0')}</main>`),
  S('L02', () => `${header()}<main class="page" style="padding-top:14px"><h1 class="t-title">I tuoi locali</h1><div class="tavola">
${mini('Caricamento', card(`<p class="muted" role="status" style="font-size:14px;margin-bottom:10px">Caricamento…</p>${[1, 2, 3].map(() => `<div style="margin-bottom:12px">${sk('100%', 56)}</div>`).join('')}`))}
${mini('Errore', card(`<div class="stack g12">${alert('err', 'Non siamo riusciti a caricare i tuoi locali', 'Controlla la connessione e riprova.')}${btn('primary', 'Riprova', { icon: 'arrow-clockwise' })}</div>`))}
</div></main>`),
  S('Q01', () => shell(`${bar()}${list(qcard(Q.b), qcard(Q.c), qcard(Q.d))}`, { clip: true })),
  S('Q02', () => shell(`${bar({ n: 0 })}${card(`<div class="row" style="gap:12px"><i class="dotlive"></i><div><b style="font:700 17px Figtree">Nessuna richiesta in attesa</b><div class="muted" style="font-size:14px">In ascolto · aggiornato alle 14:32</div></div></div>`)}`)),
  S('Q03', () => shell(`<div class="tavola" style="gap:10px">
${mini('Staff sceso nella lista: la card guardata resta ferma, la barra mostra «↑ 1 nuova»', bar({ n: 4, newUp: 1 }))}
${mini('In cima: la nuova sopra a tutte, chip «Nuova» e alone sul bordo (2 impulsi)', qcard(Q.e, 'pending', { fresh: true }))}</div>`, { top: 8, clip: true })),
  S('Q04', () => shell(`${bar()}${list(qcard(Q.b), qcard(Q.c, 'undo'), qcard(Q.d))}`, { clip: true })),
  S('Q05', () => shell(`${bar({ n: 1, oldest: 'da 4 min' })}${closeAll}<div class="tavola" style="gap:10px">
${mini('Confermata con premio: «Consegna» col nome dalla conferma', qcard(Q.c, 'done', { reward: 'Caffè gratis' }))}
${mini('Card piena dopo la conferma', qcard(Q.b, 'done', { at: '14:33', plus: 2, ready: true }))}
${mini('Rifiutata', qcard(Q.a, 'rejected'))}
${mini('Invio in corso', qcard(Q.d, 'sending'))}</div>`, { clip: true })),
  S('Q06', () => shell(`<div class="tavola" style="gap:10px">
${mini('Quantità non valida: Conferma resta attivo, messaggio sotto i pulsanti', qcard(Q.d, 'pending', { bare: true, val: '', invalid: true, msg: { kind: 'err', text: 'Inserisci un numero intero da 1 a 50.' } }))}
${mini('Quantità alta: avviso, nessun calcolo', qcard(Q.b, 'pending', { bare: true, val: 25, msg: { kind: 'hi', text: 'Stai confermando 25 prodotti.' } }))}
${mini('Minimo: − non sbiadisce, resta leggibile', `<article class="qcm">${stepperM(1, { min: true })}</article>`)}
</div>`, { top: 8, clip: true })),
  S('Q07', () => shell(`${bar({ n: 1, oldest: 'da 1 min' })}${closeAll}${list(qcard(Q.a, 'closed'), qcard(Q.b, 'closed', { title: 'Già gestita', at: '14:31', text: 'Un collega l\'ha già confermata.' }), qcard(Q.c))}`, { clip: true })),
  S('Q08', () => shell(`${bar({ poll: 'Connessione assente' })}${list(qcard(Q.b, 'pending', { msg: { kind: 'err', text: '9Q23-TSZG · Esito non confermato: controlla la coda prima di riprovare.' } }), qcard(Q.c))}`, { clip: true })),
  S('Q09', () => shell(`${bar({ n: null })}${[1, 2].map(() => card(`<div class="row" style="gap:8px">${sk('30%', 14)}</div><div style="height:12px"></div>${sk('55%', 26)}<div style="height:12px"></div>${sk('40%', 18)}<div style="height:16px"></div>${sk('100%', 56)}<div style="height:12px"></div>${sk('100%', 56)}`)).join('')}`, { clip: true })),
  S('Q10', () => `${shell(`${bar()}${list(qcard(Q.b), qcard(Q.c))}`, { open: true, clip: true })}${menuStaff}`),
  S('Q11', () => `${header()}<main class="page" style="padding-top:36px">${emptyPage({ icon: 'warning-circle', title: 'Non sei autorizzato', text: 'Non sei autorizzato a gestire questo locale.', actions: btn('primary', 'I tuoi locali') })}</main>`),
  S('SH01', () => shell(`${shead}${filtersRow(0, false, '46 richieste')}
${day('Oggi')}${card(`${hrow('14:14', '44EE-7A5B', 'Marta Conti · 2 timbri', stChip.ok)}${hrow('11:02', 'YG4G-2QN2', '<b>Premio riscattato: Caffè gratis</b>', stChip.prize, { prz: true })}`, 'pad0')}
${day('Ieri')}${card(`${hrow('18:05', '9Q23-TSZG', 'Giulia Ferri · 1 timbro', stChip.ok)}${hrow('12:30', 'K7M4-9Q2X', 'Luca Bianchi · Nessun timbro', stChip.exp, { open: false })}${hrow('10:15', 'R3T8-2LNA', 'Paolo Neri · Nessun timbro', stChip.no)}`, 'pad0')}`, { clip: true, back: true })),
  S('SH02', () => shell(`${shead}${filtersRow(2, true, '9 richieste')}
<div class="row" style="flex-wrap:wrap"><span class="chipx">Esito: Approvate<button class="xbtn" aria-label="Rimuovi filtro" data-tap>${ic('x', 18)}</button></span><span class="chipx">Dal 1 ott<button class="xbtn" aria-label="Rimuovi filtro" data-tap>${ic('x', 18)}</button></span></div>
${card(`<div class="stack g12">${sel('Esito', 'Approvate')}${mineSw}<div class="fgrid">${half('Timbri · Min', '1')}${half('Max', '')}</div><div class="fgrid">${half('Dal', '01/10/2026')}${half('Al', '')}</div></div>`)}`, { back: true })),
  S('SH03', () => shell(`${shead}${filtersRow(1, true, '0 richieste')}
${card(`<div class="stack g12">${sel('Esito', 'Non confermate')}${mineSw}<div class="fgrid">${half('Dal', '25/11/2026')}${half('Al', '26/11/2026')}</div></div>`)}
${card(emptyPage({ icon: 'funnel', title: 'Nessun risultato', text: 'Nessun risultato con questi filtri.', actions: btn('secondary', 'Azzera filtri') }))}`, { back: true })),
];
