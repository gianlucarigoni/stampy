// Desktop · Staff (1440×900). D34 A: header con voci e contatore (Profilo/Esci con testo); D35 A: lista 360 + dettaglio; D39 a: storico a righe per giorno con barra filtri sempre visibile (campi 48); + tavola degli stati del puntatore (D43).
import { MODE, ic, btn, chip, card, be, alert, field, cap, headerW, main, V, day, stChip, hBar, hChips, hrow2 } from '../tablet/lib-t.mjs';
// F39 (2026-12-02): storico con la barra di oggi (Esito menu, Timbri solo con Approvate/Premio, preset come link, «Gestita da me» F25 segnaposto); tavola del puntatore con lo stepper F28 (niente preset).
import { screens as T } from '../tablet/staff.mjs';
MODE.desk = true;
const D = (s, o = {}) => ({ ...s, W: 1440, H: 900, prefix: 'Desktop', flow: 'staff', ...o });
const hs = (cur) => headerW({ kind: 'staff', cur });
const wrL = (inner) => `<div class="wr stack g12" style="max-width:720px;width:100%">${inner}</div>`;
// --- tavola puntatore ---
const navItem = (icon, label, o = {}) => `<a class="${o.cur ? 'cur' : ''} ${o.hov ? 'hov' : ''} ${o.focus ? 'focus' : ''}" data-tap data-h="44" ${o.cur ? 'aria-current="page"' : ''}>${ic(icon, 22)}${label}${o.badge ? `<span class="badge">${o.badge}</span>` : ''}</a>`;
const cell = (c, inner, note = '') => `<div class="cell"><div class="cap">${c}</div>${inner}${note ? `<div class="curs">${note}</div>` : ''}</div>`;
const board = () => `<div class="pb">
${cell('Primario · default', btn('primary', 'Conferma 1 timbro', { icon: 'check', h: 48 }), 'cursore: <b>pointer</b>')}
${cell('Primario · hover', btn('primary', 'Conferma 1 timbro', { icon: 'check', h: 48, state: 'hov' }), 'fondo <b>action-hover</b>, nessun movimento')}
${cell('Primario · focus da tastiera', btn('primary', 'Conferma 1 timbro', { icon: 'check', h: 48, state: 'focus' }), 'anello unico 3 px, offset 2')}
${cell('Primario · premuto', btn('primary', 'Conferma 1 timbro', { icon: 'check', h: 48, state: 'pressed' }), 'fondo <b>action-pressed</b>, scala .98')}
${cell('Rifiuta · default', btn('dout', 'Rifiuta', { h: 48 }), 'cursore: <b>pointer</b>')}
${cell('Rifiuta · hover', btn('dout', 'Rifiuta', { h: 48, state: 'hov' }), 'fondo <b>danger-tint</b>')}
${cell('Secondario · hover', btn('secondary', 'Azzera filtri', { h: 48, state: 'hov' }), 'fondo <b>surface-2</b>')}
${cell('Link · hover', btn('link', 'Leggi l\'informativa', { state: 'hov' }), 'sottolineatura 2,5 px')}
${cell('Voce di navigazione', `<div class="nav" style="margin:0">${navItem('bell', 'Coda', { cur: true, badge: 3 })}${navItem('clock-counter-clockwise', 'Storico', { hov: true })}</div>`, 'attiva = <b>aria-current</b> (fondo + barra 4 px); hover = <b>surface-2</b>')}
${cell('Voce · focus da tastiera', `<div class="nav" style="margin:0">${navItem('bell', 'Coda', { focus: true, badge: 3 })}</div>`, 'l\'anello non sostituisce lo stato attivo')}
${cell('Stepper · hover', `<div class="stp2"><button class="sq hov" data-tap aria-label="Meno">${ic('minus', 22)}</button><div class="inp sm" data-h="56">1</div><button class="sq" data-tap aria-label="Più">${ic('plus', 22)}</button><span class="ql">prodotti consumati</span></div>`, 'ai limiti: nessun hover, cursore <b>default</b>')}
${cell('Riga-link · hover', `<div class="card pad0" style="width:100%"><div class="rowlink hov" data-tap data-h="56">${ic('user-circle', 24)}<b style="font:700 17px Figtree">Profilo</b>${ic('caret-right', 20, { cls: 'r' })}</div></div>`, 'righe che portano altrove (anche lo storico del cliente, F23); le righe dello storico staff non hanno hover')}
${cell('Campo · default', field({ label: 'Email', placeholder: 'nome@esempio.it', reserve: false }), 'cursore: <b>text</b>; il bordo non cambia al passaggio')}
${cell('Campo · focus', field({ label: 'Email', placeholder: 'nome@esempio.it', focus: true, reserve: false }), 'stesso anello; nessun cambio di bordo')}
${cell('Chip filtro · hover su ✕', `<span class="chipx">Esito: Approvate<button class="xbtn hov" aria-label="Rimuovi filtro" data-tap>${ic('x', 18)}</button></span>`, 'cursore: <b>pointer</b> sul solo ✕')}
${cell('Testo e codice', `<div class="card" style="width:100%"><div class="code">44EE-7A5B</div></div>`, 'cursore: <b>default</b>; il codice si seleziona con un doppio clic')}
</div>`;
const sh = (n) => `<div><h1 class="t-title w">Storico locale</h1><div class="hbar"><span>${V}</span><span class="grow"></span><span role="status">${n}</span></div></div>`;
const rows = () => `${day('Oggi')}${card(`${hrow2({ tm: '14:14', title: '44EE-7A5B', dt: 'Marta Conti · 2 timbri', chipHtml: stChip.ok })}${hrow2({ tm: '11:02', title: 'YG4G-2QN2', dt: 'Nome non indicato · <b>Premio riscattato: Caffè gratis</b>', chipHtml: stChip.prize, prz: true })}`, 'pad0')}${day('Ieri')}${card(`${hrow2({ tm: '18:05', title: '9Q23-TSZG', dt: 'Giulia Ferri · 1 timbro', chipHtml: stChip.ok })}${hrow2({ tm: '12:30', title: 'K7M4-9Q2X', dt: 'Luca Bianchi · Nessun timbro', chipHtml: stChip.exp })}`, 'pad0')}`;
const OV = {
  SH01: { changes: 'D39 a: righe per giorno (colonna 720 a sinistra); barra filtri sempre visibile (Esito menu, Periodo con preset come link); Timbri compare solo con Approvate/Premio', render: () => ({ inner: `${hs('storico')}${main(`${sh('46 richieste')}${hBar({})}${wrL(rows())}`)}` }) },
  SH02: { changes: 'Esito «Approvate»: compare Timbri Min/Max (F21); preset attivo in grassetto con spunta (F33); «Gestita da me» (F25) segnaposto; chip sotto la barra', render: () => ({ inner: `${hs('storico')}${main(`${sh('9 richieste')}${hBar({ esito: 'Approvate', min: '1', dal: '26/11/2026', al: '02/12/2026', preset: 'Ultimi 7 giorni', azz: true, mine: true })}${hChips(['Esito: Approvate', 'Timbri: da 1', 'Dal 26 nov', 'Al 2 dic'])}${wrL(`${day('Oggi')}${card(hrow2({ tm: '14:14', title: '44EE-7A5B', dt: 'Marta Conti · 2 timbri', chipHtml: stChip.ok }), 'pad0')}`)}`)}` }) },
  SH03: { changes: 'vuoto con filtri: barra + stato vuoto in card 480; con «Non confermate» niente Timbri', render: () => ({ inner: `${hs('storico')}${main(`${sh('0 richieste')}${hBar({ esito: 'Non confermate', dal: '25/11/2026', al: '26/11/2026', azz: true })}${hChips(['Esito: Non confermate', 'Dal 25 nov', 'Al 26 nov'])}${card(`<div class="stack g12" style="align-items:flex-start"><div class="hero-ic">${ic('funnel', 32)}</div><h2 class="t-section">Nessun risultato</h2><p class="lede">Nessun risultato con questi filtri.</p><div style="width:100%">${btn('secondary', 'Azzera filtri')}</div></div>`).replace('class="card ', 'style="max-width:480px;width:100%" class="card ')}`)}` }) },
  SH04: { changes: 'Esito «Premio» (F22): Timbri disponibile; chip rosa «Esito: Premio»', render: () => ({ inner: `${hs('storico')}${main(`${sh('3 richieste')}${hBar({ esito: 'Premio', azz: true })}${hChips(['Esito: Premio'])}${wrL(`${day('Oggi')}${card(hrow2({ tm: '11:02', title: 'YG4G-2QN2', dt: 'Nome non indicato · <b>Premio riscattato: Caffè gratis</b>', chipHtml: stChip.prize, prz: true }), 'pad0')}`)}`)}` }) },
};
export const screens = [
  ...T.filter(s => s.id !== 'Q01h').map(s => D(s, { ...(OV[s.id] || {}), render: OV[s.id]?.render || ((t) => ({ ...s.render(t), clip: true })) })),
  D({ id: 'PT', W: 1440, H: 780, name: 'Stati del puntatore', state: 'tavola: hover, focus, premuto, cursore', src: 'nuovo (50 §5)', changes: 'tavola di riferimento per hover (solo puntatore), focus da tastiera e cursore; nessun hover su righe e card non cliccabili', backend: 'no', isNew: 'sì', render: () => ({ inner: board(), clip: true }) }),
];
