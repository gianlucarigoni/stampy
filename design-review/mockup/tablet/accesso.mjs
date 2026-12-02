// Tablet · Accesso (anonimo): A01 login, A07 codice, A04 errori di sistema. 820x1180. Card 480 centrata (50 §3.1).
import { ic, btn, field, chip, card, alert, mini, headerW, EMAIL } from './lib-t.mjs';
const S = (o) => ({ flow: 'accesso', W: 820, H: 1180, ...o });
const centered = (inner) => `${headerW({ kind: 'anon' })}<div class="pagew" style="justify-content:center;padding-bottom:64px"><div class="wrap col480">${inner}</div></div>`;
const oppure = `<div class="row" style="gap:12px"><span class="sep grow"></span><span class="muted t-small">oppure</span><span class="sep grow"></span></div>`;
const GSI = `<div class="gslot" data-tap data-h="44" aria-label="Continua con Google"><span class="gsi"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>Continua con Google</span></div><p class="gnote">bottone ufficiale di Google (renderButton, F19): resa indicativa, 40 px in uno spazio di 44, fino a 400 di larghezza</p>`;
const privacy = `<p class="privacy">Usiamo la tua email solo per farti entrare.<br><a>Leggi l'informativa sulla privacy</a></p>`;
const login = `<div class="stack g16"><h1 class="t-title w">Accedi</h1><p class="lede">Ti mandiamo un codice via email. Niente password.</p>
${field({ label: 'Email', placeholder: 'nome@esempio.it', hint: 'Ti mandiamo un codice di 6 cifre.' })}${btn('primary', 'Invia il codice')}${oppure}${GSI}${privacy}</div>`;
const codeCard = `<div class="stack g16"><h1 class="t-title w">Inserisci il codice</h1><p class="lede">Abbiamo scritto a <b>${EMAIL}</b>. Il codice vale 5 minuti.</p>
${field({ label: 'Codice a 6 cifre', placeholder: '······', hint: 'Non arriva? Controlla anche lo spam.', code: true })}${btn('primary', 'Accedi')}
<div class="row" style="justify-content:space-between;flex-wrap:wrap">${btn('link', 'Invia un nuovo codice')}${btn('link', 'Cambia email')}</div></div>`;
export const screens = [
  S({ id: 'A01', name: 'Login email', state: 'vuoto', src: 'A01', changes: 'card 480 centrata in orizzontale e in verticale; header solo wordmark; titolo 32', backend: 'no', isNew: 'no', render: () => ({ inner: centered(card(login, 'cardc')) }) }),
  S({ id: 'A07', name: 'Codice', state: 'vuoto', src: 'A07', changes: 'stessa card 480 centrata; campo codice 52 (Unbounded 28); link sulla stessa riga', backend: 'no', isNew: 'no', render: () => ({ inner: centered(card(codeCard, 'cardc')) }) }),
  S({ id: 'A04', name: 'Login email', state: 'tavola: errori di sistema (429, rete)', src: 'A04', changes: 'le due card impilate con la stessa larghezza (non affiancate: sono alternative)', backend: 'no', isNew: 'no', render: () => ({ inner: `${headerW({ kind: 'anon' })}<div class="pagew" style="padding-top:48px"><div class="wrap col480"><div class="tav1" style="gap:20px">
${mini('Troppe richieste (429)', card(`<div class="stack g16">${alert('warn', 'Hai fatto troppe richieste', 'Riprova tra 3 min.')}${btn('primary', 'Riprova tra 3 min')}</div>`, 'cardc'))}
${mini('Connessione non riuscita: il campo resta neutro', card(`<div class="stack g16">${alert('err', 'Connessione non riuscita', 'Controlla la connessione. Se continua, riprova tra poco.')}${field({ label: 'Email', value: EMAIL, reserve: false })}${btn('primary', 'Invia il codice')}</div>`, 'cardc'))}
</div></div></div>` }) }),
];
