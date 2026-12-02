// lib-t.mjs · pezzi comuni dei mockup TABLET (820x1180, verifica orizzontale 1180x820). Riusa ../lib/lib.mjs: nessun token nuovo.
import { ic, btn, field, chip, card, be, alert, sk, stepper, req, stampFull, stampEmpty, cap } from '../lib/lib.mjs';
export { ic, btn, field, chip, card, be, alert, sk, stepper, req, cap };
export const MODE = { desk: false };
export const V = 'Bar Pasticceria Rossi';
export const EMAIL = 'marta.conti@esempio.it';
export const word = () => `<div class="word"><i>${ic('star', 16, { fill: true, style: 'color:#000' })}</i>Stampy</div>`;
const navItem = (icon, label, o = {}) => `<a class="${o.cur ? 'cur' : ''}" data-tap data-h="44" ${o.cur ? 'aria-current="page"' : ''}>${ic(icon, 22)}${label}${o.badge ? `<span class="badge" aria-label="${o.badge} richieste in coda">${o.badge}</span>` : ''}</a>`;
const venueChip = (open) => `<button class="venuechip ${open ? 'open' : ''}" data-tap>${ic('storefront', 20)}<span>${V}</span>${ic(open ? 'caret-up' : 'caret-down', 16)}</button>`;
/** header largo (D34 A) con le voci del menu di oggi (F17, F24): Profilo · [Storico locale] · Impostazioni · Esci.
 *  kind: anon | cliente (anche staff fuori da un locale) | staff. Cliente: voci con testo (c'è spazio). Staff: Coda (contatore)
 *  e «Storico locale» con testo; Profilo, Impostazioni ed Esci solo icona sul tablet verticale, con testo da 992 (labels).
 *  back: freccia «Indietro» dove il telefono ce l'ha (storico cliente → Profilo, Elimina account → Impostazioni; F39: da decidere). */
export const headerW = ({ kind, cur = '', badge = 4, open = false, labels = MODE.desk, back = false }) => {
  const lnk = (icon, label, c = false, txt = true) => `<a class="lnk ${c ? 'cur' : ''}" data-tap data-h="44" aria-label="${label}" ${c ? 'aria-current="page"' : ''}>${ic(icon, 22)}${txt ? label : ''}</a>`;
  const right = kind === 'anon' ? '' : kind === 'cliente'
    ? `<span class="grow"></span><div class="nav">${navItem('user', 'Profilo', { cur: cur === 'profilo' })}${navItem('gear', 'Impostazioni', { cur: cur === 'impostazioni' })}</div><span class="sepv"></span>${lnk('sign-out', 'Esci')}`
    : `<div class="nav">${navItem('bell', 'Coda', { cur: cur === 'coda', badge })}${navItem('clock-counter-clockwise', 'Storico locale', { cur: cur === 'storico' })}</div><span class="grow"></span>${lnk('user', 'Profilo', false, labels)}${lnk('gear', 'Impostazioni', false, labels)}<span class="sepv"></span>${lnk('sign-out', 'Esci', false, labels)}`;
  const backB = back ? `<button class="iconbtn backb" aria-label="Indietro" data-tap>${ic('arrow-left', 24)}</button>` : '';
  return `<header class="hw"><div class="wrap">${backB}${kind === 'staff' ? venueChip(open) : word()}${right}</div></header>`;
};
export const main = (inner, { col = '', cls = '' } = {}) => `<main class="wrap ${col} mainw ${cls}">${inner}</main>`;
/** frame tablet. kind T = 820x1180, D = layout desktop (verifica orizzontale 1180x820) */
export const frameT = (s, theme, inner, clip = false) => `<section class="frame ${s.W >= 992 ? 'D' : 'T'}" id="${s.id}-${theme}" data-theme="${theme}" data-w="${s.W}" data-h="${s.H}" data-name="${s.prefix || 'Tablet'} · ${s.id} · ${s.name} · ${s.state} · ${theme === 'light' ? 'chiaro' : 'scuro'}" data-screen="${s.id}" style="width:${s.W}px;height:${s.H}px">${inner}${clip ? '<i data-clip></i>' : ''}</section>`;
export const mini = (title, inner) => `<div class="tav-i">${cap(title)}${inner}</div>`;

// ---- stati/pezzi della coda (versione A: lista + dettaglio) ----
export const R1 = { first: true, code: '44EE-7A5B', ago: 'da 2 min', exp: 'scade tra 1 min', warn: true, stamps: 1, val: 1 };
export const R2 = { code: 'YG4G-2QN2', ago: 'da 1 min', exp: 'scade tra 4 min', prize: true, stamps: 10, val: 2 };
export const R3 = { code: '9Q23-TSZG', ago: 'da 30 s', exp: 'scade tra 5 min', stamps: 5, val: 1 };
export const R4 = { code: 'K7M4-9Q2X', ago: 'da 5 s', exp: 'scade tra 5 min', stamps: 3, val: 1, newR: true };
export const headC = ({ n = 4, extra = 'la più vecchia da 2 min', live = true } = {}) => `<div><h1 class="t-title w">Richieste in coda</h1><div class="hbar">${n === null ? '' : chip('neutral', `${n} in coda`, null)}${extra ? `<span>${extra}</span>` : ''}<span class="grow"></span>${live ? `<span class="row" style="gap:8px"><i class="dotlive"></i><span role="status">In ascolto · aggiornato alle 14:32</span></span>` : ''}</div></div>`;
export const li = (r, o = {}) => `<div class="li ${o.sel ? 'sel' : ''} ${o.q ? 'q' : ''} ${o.dead ? 'dead' : ''}" data-tap data-h="76"><div class="lc"><b class="c16">${r.code}</b>${o.q ? chip('ok', 'Gestita', 'check-circle') : o.deadLabel ? '' : r.prize ? chip('prize', 'Premio', 'gift') : r.newR ? chip('action', 'Nuova', null) : ''}</div><div class="lm" ${o.deadLabel ? 'style="display:flex;align-items:center;gap:8px"' : ''}>${o.deadLabel ? chip('neutral', o.deadLabel, 'clock', { fill: false }) + 'da 6 min' : o.q ? o.q : `${r.first ? '1° · ' : ''}${r.ago} · ${r.exp}`}</div></div>`;
export const detail = (r, { wide = MODE.desk } = {}) => `<section class="card det" style="${wide ? 'grid-template-columns:minmax(0,1fr) 280px' : ''}"><div class="stack g16"><div class="row" style="gap:10px">${r.first ? '<span class="chip neutral one">1°</span>' : ''}<span class="small2" style="font-size:14px">${r.ago}</span><span class="grow"></span>${chip('warn', r.exp, 'clock', { fill: false })}</div>
<div class="det-code" style="font:700 36px/1 Unbounded;letter-spacing:.04em">${r.code}</div>
${r.prize ? `<div class="prz">${chip('prize', 'Premio', 'gift')}<b>Consegna: Caffè gratis ${be()}</b></div>` : ''}
<div class="small2" style="font-size:15px">${r.stamps} / 10 timbri</div>
<div class="stack g8"><div class="lbl2">Prodotti consumati (premio compreso)</div>${stepper(r.val, [1, 2, 5].includes(r.val) ? r.val : 0, {})}</div></div>
<div class="acts">${btn('primary', `Conferma ${r.val} ${r.val === 1 ? 'timbro' : 'timbri'}`, { icon: 'check', h: 64 })}${btn('dout', 'Rifiuta', { h: 48 })}</div></section>`;
export const outcome = ({ kind = 'ok', title, sub }) => `<div class="outcome ${kind === 'prize' ? 'prizeo' : kind === 'warn' ? 'warno' : ''}" role="status"><div class="oh">${ic(kind === 'prize' ? 'gift' : kind === 'warn' ? 'x-circle' : 'check-circle', 22, { fill: true })}<div><b>${title}</b>${sub}</div></div>${kind !== 'warn' ? '<div class="undo" style="width:62%;background:currentColor"></div>' : ''}${btn('secondary', 'Annulla', { h: 48 })}</div>`;
export const quiet = (txt, icon = 'check-circle') => `<div class="quiet" role="status">${ic(icon, 20)}<span class="grow">${txt}</span><button class="xbtn" aria-label="Chiudi" data-tap>${ic('x', 20)}</button></div>`;
export const split = (listHtml, detailHtml, wide = MODE.desk) => `<div class="mdl" style="grid-template-columns:${wide ? '360px' : '264px'} minmax(0,1fr)"><div class="lst">${listHtml}</div>${detailHtml}</div>`;
export const coda = ({ wide = MODE.desk, sel = 0, rows = [R1, R2, R3, R4], det = R1, badge, head = headC(), over = '' } = {}) => split(rows.map((r, i) => li(r, { sel: i === sel })).join(''), over || detail(det, { wide }), wide);

// ---- coda A dopo F11/F28/F29 (F39): più nuova in alto (D28), nome del cliente (D30), stepper a griglia (F28),
//      niente preset 1·2·5 né «1°», «Conferma» senza numero, Annulla PRIMA dell'invio (D27), Scaduta = alert piccolo (F29) ----
export const Q = {
  a: { code: 'K7M4-9Q2X', name: 'Luca Bianchi', ago: 'da 5 s', exp: 'scade tra 5 min', stamps: 3, val: 1 },
  b: { code: '9Q23-TSZG', name: 'Giulia Ferri', ago: 'da 30 s', exp: 'scade tra 5 min', stamps: 5, val: 1 },
  c: { code: 'YG4G-2QN2', name: null, ago: 'da 1 min', exp: 'scade tra 4 min', prize: true, stamps: 10, val: 2 },
  d: { code: '44EE-7A5B', name: 'Marta Conti', ago: 'da 4 min', exp: 'scade tra 45 s', warn: true, stamps: 1, val: 1 },
  e: { code: 'B2XN-6FPQ', name: 'Paolo Neri', ago: 'da 1 s', exp: 'scade tra 5 min', stamps: 0, val: 1, newR: true, promo: true },
};
const nameOf = (r, cls) => `<div class="${cls} ${r.name ? '' : 'miss'}">${r.name ?? 'Nome non indicato'}</div>`;
export const stepper2 = (val, { min = false, invalid = false } = {}) => `<div class="stp2" role="group" aria-label="Prodotti consumati"><button class="sq ${min ? 'min' : ''}" aria-label="Un prodotto in meno" ${min ? 'aria-disabled="true"' : ''} data-tap>${ic('minus', 22)}</button><div class="inp sm ${invalid ? 'invalid' : ''}" data-tap data-h="56">${val}</div><button class="sq" aria-label="Un prodotto in più" data-tap>${ic('plus', 22)}</button><span class="ql" aria-hidden="true">prodotti consumati</span></div>`;
/** riga della lista. o.state = pending | undo | done | rejected | closed (closed: o.title, o.text); o.sel; o.fresh = «Nuova» */
export const li2 = (r, o = {}) => {
  const st = o.state || 'pending';
  if (st === 'undo') return `<div class="li2 undo" role="status"><div class="lc"><b class="c16">${r.code}</b></div><div class="lm"><b>${o.text || 'Confermo 1 prodotto'}</b> · invio tra 3 s</div></div>`;
  if (st === 'done') return alert('ok', `Confermata ${o.at || '14:32'}`, `<span class="qc">${r.code}</span> · +${o.plus ?? 1} ${(o.plus ?? 1) === 1 ? 'timbro' : 'timbri'}`, { x: true });
  if (st === 'rejected') return alert('warn', `Rifiutata ${o.at || '14:33'}`, `<span class="qc">${r.code}</span> · nessun timbro`, { x: true });
  if (st === 'closed') return alert('warn', o.title || 'Scaduta', `<span class="qc">${r.code}</span> · 14:28${r.name ? ' · ' + r.name : ''}<span style="display:block;margin-top:4px">${o.text || 'Il cliente può rifare la richiesta.'}</span>`, { x: true });
  return `<div class="li2 ${o.sel ? 'sel' : ''} ${r.newR && o.fresh ? 'newr' : ''}" data-tap data-h="88" ${o.sel ? 'aria-current="true"' : ''}><div class="lc"><b class="c16">${r.code}</b>${r.newR && o.fresh ? chip('action', 'Nuova', null) : r.prize ? chip('prize', 'Premio', 'gift') : ''}</div>${nameOf(r, 'ln')}<div class="lm">${r.ago} · ${r.exp}</div></div>`;
};
const qmsg = (kind, text) => `<p class="qmsg ${kind}" ${kind === 'hi' ? '' : 'role="alert"'}>${ic(kind === 'hi' ? 'warning' : 'warning-circle', 18, { fill: true })}<span>${text}</span></p>`;
/** pannello di dettaglio della richiesta selezionata (stessi contenuti della QueueCard in attesa). msg: { kind: err|hi, text } */
export const det2 = (r, { wide = MODE.desk, msg = null, min = false, invalid = false, val } = {}) => {
  const v = val ?? r.val;
  const info = `<div class="stack g12"><div class="meta">${r.newR ? chip('action', 'Nuova', null) : ''}<span>${r.ago}</span><span class="grow"></span>${r.warn ? chip('warn', r.exp, 'clock', { fill: false }) : `<span>${r.exp}</span>`}</div>
<div class="dc" aria-label="Codice ${r.code}">${r.code}</div>${nameOf(r, 'dn')}
${r.prize || r.promo ? `<div class="row" style="flex-wrap:wrap;gap:10px">${r.prize ? `${chip('prize', 'Premio', 'gift')}<b style="font:700 15px Figtree">Consegna: premio</b>` : ''}${r.promo ? chip('neutral', 'Nuova promozione: la card riparte da zero', 'arrow-clockwise') : ''}</div>` : ''}
<div class="muted" style="font-size:15px">${r.stamps} / 10 timbri${r.prize ? ' · card piena' : ''}</div>${stepper2(v, { min, invalid })}</div>`;
  const acts = `<div class="acts">${btn('primary', 'Conferma', { icon: 'check', h: 64 })}${btn('dout', 'Rifiuta', { h: 48 })}${msg ? qmsg(msg.kind, msg.text) : ''}</div>`;
  return `<section class="det2 ${wide ? 'wide' : ''}" aria-label="Richiesta selezionata">${info}${acts}</section>`;
};
/** dettaglio in uno stato non «in attesa»: lo stesso alert della riga, più grande (undo ha «Annulla») */
export const detState = (inner) => `<section class="det2" aria-label="Richiesta selezionata">${inner}</section>`;
export const detUndo = (r, text = 'Confermo 2 prodotti') => detState(`${alert('info', text, `<span style="font:700 15px Unbounded;letter-spacing:.04em">${r.code}</span> · invio tra 3 s<span class="undo" style="display:block;width:62%;background:currentColor"></span>`)}<div style="max-width:280px">${btn('secondary', 'Annulla (3 s)', { h: 48 })}</div>`);
export const detEmpty = () => `<section class="det2 ph" aria-label="Richiesta selezionata"><div class="stack g8" style="align-items:center">${ic('hand-tap', 32)}<b style="font:700 17px Figtree;color:var(--text)">Nessuna richiesta selezionata</b><span style="font-size:15px">Tocca una richiesta nella lista.</span><span class="tagd">testo e comportamento da decidere (F39)</span></div></section>`;
/** barra della coda (sticky sotto l'header): titolo, contatore, «↑ N nuove», «Chiudi tutti» */
export const qhead = ({ n = 4, oldest = 'da 4 min', closeAll = false, newUp = 0 } = {}) => `<div class="qbar"><h1 class="t-title w">Richieste</h1>${n === null ? '' : chip('neutral', `${n} in coda${n && oldest ? ` · la più vecchia ${oldest}` : ''}`, 'clock')}<span class="grow"></span>${newUp ? btn('secondary', `↑ ${newUp === 1 ? '1 nuova' : newUp + ' nuove'}`, { h: 48 }) : ''}${closeAll ? btn('secondary', 'Chiudi tutti', { h: 48 }) : ''}</div>`;
export const split2 = (listHtml, detailHtml, wide = MODE.desk) => `<div class="mdl2" style="grid-template-columns:${wide ? '360px' : '264px'} minmax(0,1fr)"><div class="lst2" aria-label="Richieste in coda">${listHtml}</div><div class="stick">${detailHtml}</div></div>`;
export const QORDER = [Q.a, Q.b, Q.c, Q.d]; // più nuova in alto (D28)
export const coda2 = ({ wide = MODE.desk, rows = QORDER, sel = 0, det } = {}) => split2(rows.map((r, i) => li2(r, { sel: i === sel })).join(''), det ?? det2(rows[sel], { wide }), wide);

// ---- storico dopo F20-F23, F33 (F39): Esito = menu, Timbri solo con Approvate/Premio, preset come link sotto Dal/Al ----
export const presetLinks = (on = '') => `<div class="presets" role="group" aria-label="Scorciatoie per il periodo">${['Oggi', 'Ultimi 7 giorni', 'Questo mese'].map(p => `<button class="btn link ${p === on ? 'on' : ''}" aria-pressed="${p === on}" data-tap data-h="44">${p === on ? ic('check', 18) : ''}${p}</button>`).join('')}</div>`;
export const selF = (label, val, { h = 52, w = '' } = {}) => `<div class="field" ${w ? `style="width:${w}px"` : ''}><div class="lbl">${label}</div><div class="inp sel" data-tap data-h="${h}" aria-haspopup="listbox"><span>${val}</span>${ic('caret-down', 20, { style: 'margin-left:auto' })}</div></div>`;
export const inF = (label, val, { ph = '', h = 52, w = '' } = {}) => `<div class="field" ${w ? `style="width:${w}px"` : ''}><div class="lbl">${label}</div><div class="inp" data-tap data-h="${h}"><span class="${val ? '' : 'ph'}">${val || ph}</span></div></div>`;
const mineTag = '<span class="tagd">«Gestita da me»: F25 (#113), forma e posto da definire</span>';
/** pannello filtri del tablet (toggle «Filtri»). o: esito, locale (solo cliente con ≥ 2 card), min, max, dal, al, preset, mine (F25, staff) */
export const hPanel = (o = {}) => {
  const stamps = ['Approvate', 'Premio'].includes(o.esito);
  return card(`<div class="hfilt">${selF('Esito', o.esito || 'Tutti')}${o.locale ? selF('Locale', o.locale) : o.mine ? `<div class="stack g8" style="padding-top:26px"><div class="chk" data-tap data-h="48"><i></i>Gestita da me</div></div>` : '<div></div>'}
${stamps ? `<fieldset class="full"><legend>Timbri</legend><div class="pair">${inF('Min', o.min || '')}${inF('Max', o.max || '')}</div></fieldset>` : ''}
<fieldset class="full"><legend>Periodo</legend><div class="pair">${inF('Dal', o.dal, { ph: 'gg/mm/aaaa' })}${inF('Al', o.al, { ph: 'gg/mm/aaaa' })}</div>${presetLinks(o.preset)}</fieldset>${o.mine ? `<div class="full">${mineTag}</div>` : ''}</div>`);
};
/** barra filtri sempre visibile da 992 (50 §4.4): gli stessi controlli del pannello su una riga (a capo se non entrano) */
export const hBar = (o = {}) => {
  const stamps = ['Approvate', 'Premio'].includes(o.esito);
  return `<div class="fbar2">${selF('Esito', o.esito || 'Tutti', { h: 48, w: 200 })}${o.locale ? selF('Locale', o.locale, { h: 48, w: 230 }) : ''}${o.mine ? `<div style="padding-top:22px"><div class="chk" data-tap data-h="48"><i></i>Gestita da me</div></div>` : ''}
${stamps ? `<fieldset><legend>Timbri</legend><div class="row" style="gap:8px">${inF('Min', o.min || '', { h: 48, w: 96 })}${inF('Max', o.max || '', { h: 48, w: 96 })}</div></fieldset>` : ''}
<fieldset><legend>Periodo</legend><div class="row" style="gap:8px">${inF('Dal', o.dal, { ph: 'gg/mm/aaaa', h: 48, w: 160 })}${inF('Al', o.al, { ph: 'gg/mm/aaaa', h: 48, w: 160 })}</div>${presetLinks(o.preset)}</fieldset>${o.azz ? `<div style="padding-top:22px">${btn('link', 'Azzera')}</div>` : ''}</div>${o.mine ? mineTag : ''}`;
};
export const hChips = (list) => `<div class="row" style="flex-wrap:wrap">${list.map(t => { const pz = t.startsWith('Esito: Premio'); return `<span class="chipx ${pz ? 'pz' : ''}">${pz ? ic('gift', 18, { fill: true }) : ''}${t}<button class="xbtn" aria-label="Rimuovi filtro: ${t}" data-tap>${ic('x', 18)}</button></span>`; }).join('')}</div>`;
/** riga dello storico: staff = codice + «nome · dettaglio» (non cliccabile); cliente = nome del locale, riga intera cliccabile (F23) */
export const hrow2 = ({ tm, title, dt, chipHtml, prz = false, link = false, hov = false, code = true }) => `<div class="hrow ${prz ? 'prz' : ''} ${link ? 'lk' : ''} ${hov ? 'hov' : ''}" ${link ? 'data-tap data-h="56"' : ''}><div class="tm">${tm}</div><div class="mid">${code ? `<div class="code">${title}</div>` : `<div class="nm ${link ? 'lnkt' : ''}">${title}</div>`}<div class="dt">${dt}</div></div>${chipHtml}</div>`;

// ---- storico (righe per giorno, D39 a) ----
export const stChip = { ok: chip('ok', 'Approvata', 'check-circle'), exp: chip('neutral', 'Scaduta', 'clock', { fill: false }), no: chip('warn', 'Non confermata', 'x-circle'), prize: chip('prize', 'Premio', 'gift') };
export const hrow = (tm, title, dt, chipHtml, prz = false, code = true) => `<div class="hrow ${prz ? 'prz' : ''}"><div class="tm">${tm}</div><div class="mid">${code ? `<div class="code">${title}</div>` : `<div class="nm">${title}</div>`}<div class="dt">${dt}</div></div>${chipHtml}</div>`;
export const day = (t) => `<div class="dayh">${t}</div>`;
export const filtersBar = ({ n = 0, open = false, total }) => `<div class="filters">${btn('secondary', `Filtri${n ? ' · ' + n : ''}`, { icon: open ? 'caret-up' : 'caret-down', h: 44 }).replace('btn secondary', `btn secondary ${open ? 'open' : ''}`)}${n ? btn('link', 'Azzera') : ''}<span class="grow"></span><span class="muted" role="status" style="font-size:14px">${total}</span></div>`;
export const chipsAct = (list) => `<div class="row" style="flex-wrap:wrap">${list.map(t => `<span class="chipx">${t}<button class="xbtn" aria-label="Rimuovi filtro" data-tap>${ic('x', 18)}</button></span>`).join('')}</div>`;
export const sel = (label, val, backend = false) => `<div class="field"><div class="lbl">${label} ${backend ? be() : ''}</div><div class="inp sel" data-tap data-h="52"><span>${val}</span>${ic('caret-down', 20)}</div></div>`;
export const half = (label, val, ph = 'Tutti') => `<div class="field"><div class="lbl">${label}</div><div class="inp" data-tap data-h="52"><span class="${val ? '' : 'ph'}">${val || ph}</span></div></div>`;
export const wr = (inner) => `<div class="wrap col720 wr stack g12" style="padding:0;max-width:720px;margin:0 auto;width:100%">${inner}</div>`;
