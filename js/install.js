/* Instal·lar l'app i fer-la servir sense connexió, com a LECAA Docs (github.com/utacub/lecaa_docs).
   Chrome i Edge ofereixen la seva finestra d'instal·lació; a l'iPad, l'iPhone i el Safari del Mac s'explica com fer-ho des del menú.
   El service worker (eines/sw.js) desa l'app; aquí es baixa, si es vol, la resta de la biblioteca d'ARASAAC.
   Res d'això no surt si l'app s'obre des d'una carpeta de l'ordinador, on ja és tota sencera. */
'use strict';
const WEB = /^http/.test(location.protocol) && self === top && !self.claude && isSecureContext && 'serviceWorker' in navigator;
let reg = null, offer = null; // registre del service worker i oferta d'instal·lació del navegador
const MODES = ['standalone', 'minimal-ui', 'window-controls-overlay'].map(m => matchMedia(`(display-mode:${m})`));
const alone = () => MODES.some(m => m.matches) || navigator.standalone === true;
const UA = navigator.userAgent, iOS = /iPad|iPhone|iPod/.test(UA) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; // l'iPad diu que és un Mac
const macSafari = !iOS && /Macintosh.*Safari\//.test(UA) && +(/Version\/(\d+)/.exec(UA) || [])[1] >= 17 && !/Chrome|Chromium|Edg|OPR|Firefox/.test(UA); // des del Safari 17 es pot afegir al Dock
const way = () => !reg || alone() ? '' : offer ? 'prompt' : iOS ? 'ios' : macSafari ? 'mac' : '';
const insBtn = () => `<button class="bt inf ins" data-act="install" aria-haspopup="dialog" aria-label="${L('Instal·la l’app', 'Instala la app')}" title="${L('Instal·la l’app per obrir-la des d’una icona i fer-la servir sense connexió', 'Instala la app para abrirla desde un icono y usarla sin conexión')}"${way() ? '' : ' hidden'}>${IC('M12 3v12M7 10l5 5 5-5M4 20h16')}<span>${L('Instal·la', 'Instala')}</span></button>`;
const insShow = () => { const b = $('.ins'); if (b) b.hidden = !way(); };
if (WEB) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; insShow(); });
  addEventListener('appinstalled', () => { offer = null; insShow(); });
  MODES.forEach(m => m.addEventListener && m.addEventListener('change', insShow));
}

/* ---------- què hi ha al dispositiu ---------- */
const CAU = 'generador-cace', OPC = { ignoreVary: true }; // els mateixos que a eines/sw.js
const adr = f => new URL(`${f[0]}?v=${f[2]}`, reg.scope).href;
const LIBS = ['c', 'n'], choice = () => { const v = ls.get('gcace-fora'); return v === null ? null : LIBS.filter(g => v.includes(g)); }, setChoice = l => ls.set('gcace-fora', l.join('')); // la tria és del dispositiu, no del document
/* La llista de fitxers de la versió que està en marxa: [camí, bytes, versió, empremta, grup]. */
const fileList = () => new Promise(ok => {
  const sw = navigator.serviceWorker.controller || reg.active || reg.waiting || reg.installing; if (!sw) return ok(null);
  const ch = new MessageChannel(), tm = setTimeout(() => ok(null), 6000); ch.port1.onmessage = e => { clearTimeout(tm); ch.port1.close(); ok(e.data); }; sw.postMessage('fitxers', [ch.port2]);
});
async function offState() {
  const list = await fileList(); if (!list) return null; const have = new Set((await (await caches.open(CAU)).keys()).map(r => r.url)), s = { list, have, all: { a: 0, c: 0, n: 0 }, got: { a: 0, c: 0, n: 0 } };
  for (const f of list) { s.all[f[4]] += f[1]; if (have.has(adr(f))) s.got[f[4]] += f[1]; } return s;
}
const lack = (s, l) => ['a', ...l].reduce((n, g) => n + s.all[g] - s.got[g], 0), spare = (s, l) => LIBS.filter(g => !l.includes(g)).reduce((n, g) => n + s.got[g], 0);
const room = async () => { try { const e = await navigator.storage.estimate(); return e.quota ? Math.max(0, e.quota - (e.usage || 0)) : null; } catch (e) { return null; } };
const MB = n => Math.max(n > 0 ? 1 : 0, Math.round(n / 1e6)).toLocaleString(UI);

const fetchOne = async f => { const r = await fetch(f[0], { cache: 'no-cache', integrity: f[3] }); if (!r.ok) throw new Error(f[0] + ' ' + r.status); return r; };
const fetchTwice = f => fetchOne(f).catch(async e => { if (!navigator.onLine) throw e; await new Promise(ok => setTimeout(ok, 1500)); return fetchOne(f); }); // un segon intent, per si la xarxa ha fet un salt
/* Baixa el que falta de l'app i dels grups triats. Continua encara que es tanqui el diàleg; si es tanca l'app, segueix el proper cop. */
let job = null; // { did, total, ok, bad }
async function download(l, loud) {
  if (job && !job.ok && !job.bad) return; const j = job = { did: 0, total: 0 }; insDraw();
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // que el navegador no ho esborri si va just d'espai; el Firefox demana permís, i la baixada no l'ha d'esperar
    const s = await offState(); if (!s) throw new Error('service worker'); const c = await caches.open(CAU), want = s.list.filter(f => f[4] === 'a' || l.includes(f[4])), todo = want.filter(f => !s.have.has(adr(f)));
    j.total = want.reduce((n, f) => n + f[1], 0); j.did = j.total - todo.reduce((n, f) => n + f[1], 0); insDraw(); let bad = null;
    const work = async () => { for (let f; !bad && (f = todo.shift());) try { if (!await c.match(adr(f), OPC)) await c.put(adr(f), await fetchTwice(f)); j.did += f[1]; insDraw(); } catch (e) { bad = e; } };
    await Promise.all([work(), work(), work(), work()]); if (bad) throw bad; j.ok = 1;
  } catch (e) { console.warn(e); j.bad = e.name === 'QuotaExceededError' ? 'espai' : navigator.onLine ? 'baixada' : 'xarxa'; }
  insDraw(); if (dKind !== 'inst' && loud) toast(j.ok ? L('El Generador CACE ja funciona sense connexió', 'El Generador CACE ya funciona sin conexión') : L('No s’ha pogut baixar tot. Es tornarà a provar quan obris l’app.', 'No se ha podido descargar todo. Se volverá a probar cuando abras la app.'));
}
async function dropSpare(l) { const s = await offState(), c = await caches.open(CAU); for (const f of s.list) if (LIBS.includes(f[4]) && !l.includes(f[4])) await c.delete(adr(f), OPC); }

/* ---------- diàleg ----------
   prompt: abans de la finestra del navegador. ios i mac: abans dels passos. setup: el primer cop que s'obre l'app instal·lada, si encara no s'ha triat (el Safari separa les dades de l'app instal·lada). manage: des del menú Fitxer. */
let inM = '', inL = [], inS = null;
async function insDlg(m) {
  inM = m; inL = choice() || ['c', 'n']; inS = null; const pick = m !== 'ios' && m !== 'mac', box = (g, t) => `<label><input type="checkbox" data-in="inl" data-k="${g}"${inL.includes(g) ? ' checked' : ''}><span>${t} <b class="in-mb" id="mb-${g}"></b></span></label>`;
  if (job && (job.ok || job.bad)) job = null;
  dialog('inst', m === 'setup' || m === 'manage' ? L('El Generador CACE sense connexió', 'El Generador CACE sin conexión') : L('Instal·la el Generador CACE', 'Instala el Generador CACE'),
    `<p>${pick && m !== 'prompt' ? L('Perquè funcioni sense connexió, l’app es baixa en aquest dispositiu.', 'Para que funcione sin conexión, la app se descarga en este dispositivo.') : L('Instal·lada, l’app s’obre des de la seva icona, en una finestra pròpia, i funciona sense connexió. Per això es baixa en aquest dispositiu.', 'Instalada, la app se abre desde su icono, en una ventana propia, y funciona sin conexión. Por eso se descarga en este dispositivo.')}</p>
    ${pick ? `<fieldset class="in-opt"><legend>${L('Què vols tenir sense connexió?', '¿Qué quieres tener sin conexión?')}</legend>
      <label class="in-o"><input type="radio" name="fora" data-in="ino" value="0"${inL.length ? '' : ' checked'}><span><b>${L('Només l’app', 'Solo la app')}</b> <b class="in-mb" id="mb-a"></b><span class="mut">${L('Porta tot el vocabulari CACE, en color i en línia negra, i tots els idiomes. Els altres pictogrames només es veuen si ja han sortit algun cop.', 'Lleva todo el vocabulario CACE, en color y en línea negra, y todos los idiomas. Los demás pictogramas solo se ven si ya han salido alguna vez.')}</span></span></label>
      <label class="in-o"><input type="radio" name="fora" data-in="ino" value="1"${inL.length ? ' checked' : ''}><span><b>${L('L’app i tots els pictogrames d’ARASAAC', 'La app y todos los pictogramas de ARASAAC')}</b> <b class="in-mb" id="mb-t"></b><span class="mut">${L('També es poden buscar i afegir paraules noves sense connexió.', 'También se pueden buscar y añadir palabras nuevas sin conexión.')}</span></span></label>
      <div class="in-sub">${box('c', L('En color', 'En color'))}${box('n', L('En línia negra', 'En línea negra'))}</div></fieldset>` : '<p id="in-line"></p>'}
    <p class="in-wifi">${IC('M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0M12 20h.01')} ${L('Es recomana fer-ho amb una connexió wifi.', 'Se recomienda hacerlo con una conexión wifi.')}</p>
    <p class="mut" id="in-room"></p><div id="in-job" role="status"></div>`, '<button class="bt pri" data-act="insgo"></button>');
  insDraw(); $('[data-act=insgo]').focus();
  inS = await offState().catch(() => null); if (dKind === 'inst') insDraw();
}
/* Posa al dia les mides, l'espai, el progrés i el botó. */
function insDraw() {
  if (dKind !== 'inst') return; const go = $('[data-act=insgo]'), s = inS, box = $('#in-job'), t = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; }; if (!go) return;
  const busy = job && !job.ok && !job.bad, pick = inM !== 'ios' && inM !== 'mac';
  if (s) {
    const l = inL.length ? inL : LIBS; t('#mb-a', `· ${MB(s.all.a)} MB`); t('#mb-c', `· ${MB(s.all.c)} MB`); t('#mb-n', `· ${MB(s.all.n)} MB`); t('#mb-t', `· ${MB(s.all.a + l.reduce((n, g) => n + s.all[g], 0))} MB`);
    t('#in-line', L(`L’app ocupa uns ${MB(s.all.a)} MB. Tots els pictogrames d’ARASAAC són ${MB(s.all.c + s.all.n)} MB més: en obrir l’app instal·lada podràs triar si els vols.`, `La app ocupa unos ${MB(s.all.a)} MB. Todos los pictogramas de ARASAAC son ${MB(s.all.c + s.all.n)} MB más: al abrir la app instalada podrás elegir si los quieres.`));
    const need = lack(s, pick ? inL : []); room().then(r => {
      const e = $('#in-room'); if (!e || r === null) return; const few = r < need * 1.1; e.className = few ? 'in-warn' : 'mut';
      e.textContent = few ? L(`Potser no hi ha prou espai: calen uns ${MB(need)} MB i el navegador en té ${MB(r)} de disponibles.`, `Puede que no haya espacio suficiente: hacen falta unos ${MB(need)} MB y el navegador tiene ${MB(r)} disponibles.`) : L(`Espai disponible per a aquesta app: ${MB(r)} MB.`, `Espacio disponible para esta app: ${MB(r)} MB.`);
    });
  }
  $$('.in-opt', dlg).forEach(f => { f.disabled = !!busy; });
  const need = s ? lack(s, inL) : 1, left = s ? spare(s, inL) : 0, tidy = inM === 'manage' && s && !need;
  go.hidden = !!busy || !!(job && job.ok); go.disabled = tidy && !left;
  go.textContent = job && job.bad ? L('Torna-ho a provar', 'Vuelve a probar') : inM === 'prompt' ? L('Instal·la', 'Instala') : !pick ? L('Com es fa', 'Cómo se hace') : tidy ? (left ? L(`Allibera ${MB(left)} MB`, `Libera ${MB(left)} MB`) : L('Ja ho tens tot', 'Ya lo tienes todo')) : L('Baixa-ho', 'Descárgalo');
  if (!job) { box.textContent = ''; return; }
  if (busy) { // la barra es conserva, perquè els lectors de pantalla no la tornin a anunciar a cada pas
    if (!$('progress', box)) box.innerHTML = `<progress max="1" value="0" aria-label="${L('Baixada de l’app', 'Descarga de la app')}"></progress><p id="in-pc" aria-live="off"></p>`;
    $('progress', box).value = job.total ? job.did / job.total : 0; t('#in-pc', job.total ? L(`Baixant: ${MB(job.did)} de ${MB(job.total)} MB. Pots tancar aquesta finestra i continuar treballant.`, `Descargando: ${MB(job.did)} de ${MB(job.total)} MB. Puedes cerrar esta ventana y seguir trabajando.`) : L('Preparant la baixada…', 'Preparando la descarga…')); return;
  }
  box.innerHTML = job.ok ? `<p class="in-ok">${L('Fet. El Generador CACE ja funciona sense connexió en aquest dispositiu.', 'Hecho. El Generador CACE ya funciona sin conexión en este dispositivo.')}</p>` : `<p class="in-warn">${{ xarxa: L('No hi ha connexió a internet. Torna-ho a provar quan n’hi hagi.', 'No hay conexión a internet. Vuelve a probar cuando la haya.'), espai: L('No hi ha prou espai en aquest dispositiu. Allibera’n o tria només l’app.', 'No hay espacio suficiente en este dispositivo. Libera espacio o elige solo la app.'), baixada: L('No s’ha pogut baixar tot. Torna-ho a provar: el que ja s’ha baixat es conserva.', 'No se ha podido descargar todo. Vuelve a probar: lo que ya se ha descargado se conserva.') }[job.bad]}</p>`;
}
const STEPS = m => m === 'ios' ? [
  L('Toca el botó «Compartir»', 'Toca el botón «Compartir»') + ' ' + IC('M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1') + ' ' + L('del navegador, a dalt o a baix de la pantalla.', 'del navegador, arriba o abajo de la pantalla.'),
  L('Tria «Afegir a la pantalla d’inici»', 'Elige «Añadir a pantalla de inicio»') + ' ' + IC('M4 4h16v16H4zM12 8v8M8 12h8') + L('. Si no hi és, llisca la llista cap avall.', '. Si no está, desliza la lista hacia abajo.'),
  L('Toca «Afegir». El Generador CACE apareixerà a la pantalla d’inici com una app més.', 'Toca «Añadir». El Generador CACE aparecerá en la pantalla de inicio como una app más.')] : [
  L('Al menú «Arxiu» del Safari, tria «Afegir al Dock».', 'En el menú «Archivo» de Safari, elige «Añadir al Dock».'),
  L('Fes clic a «Afegir». El Generador CACE s’obrirà en una finestra pròpia, des del Dock.', 'Haz clic en «Añadir». El Generador CACE se abrirá en una ventana propia, desde el Dock.')];
const IACT = {
  install: () => { const w = way(); if (w) insDlg(w); }, offline: () => insDlg('manage'),
  insgo: async () => {
    if (inM === 'ios' || inM === 'mac') { $('.db', dlg).innerHTML = `<ol class="in-steps">${STEPS(inM).map(x => `<li>${x}</li>`).join('')}</ol><p class="mut">${L('El primer cop que obris l’app instal·lada, podràs triar si també vols tots els pictogrames sense connexió.', 'La primera vez que abras la app instalada, podrás elegir si también quieres todos los pictogramas sin conexión.')}</p>`; $('.df', dlg).remove(); $('[data-act=close]', dlg).focus(); return; }
    const l = inL.slice(), old = choice();
    if (inM === 'manage' && inS && !lack(inS, l)) { setChoice(l); await dropSpare(l); inS = await offState(); insDraw(); return $('[data-act=close]', dlg).focus(); }
    if (inM === 'prompt' && offer) { // la finestra del navegador només es pot obrir un cop per oferta, i des d'un clic
      const o = offer; try { setChoice(l); await o.prompt(); if ((await o.userChoice).outcome !== 'accepted') { if (old === null) try { localStorage.removeItem('gcace-fora'); } catch (e) {} else setChoice(old); offer = null; insShow(); return dlg.close(); } } catch (e) {} offer = null; insShow();
    } else setChoice(l);
    await download(l, true); if (job) inS = await offState().catch(() => null); insDraw(); if (dKind === 'inst') (job && job.bad ? $('[data-act=insgo]') : $('[data-act=close]', dlg)).focus();
  },
  nova: () => { if (reg && reg.waiting) reg.waiting.postMessage('ara'); else location.reload(); }, nonova: () => { $('#nova').hidden = true; },
};
const boxes = () => { if (job && (job.ok || job.bad)) job = null; $$('[data-in=inl]', dlg).forEach(i => { i.checked = inL.includes(i.dataset.k); }); $$('[data-in=ino]', dlg).forEach(i => { i.checked = !!+i.value === !!inL.length; }); insDraw(); };
const IINP = { ino: (d, v) => { inL = +v ? (inL.length ? inL : LIBS.slice()) : []; boxes(); }, inl: (d, v, i) => { inL = LIBS.filter(g => g === d.k ? i.checked : inL.includes(g)); boxes(); } };

/* ---------- inici i versions noves ---------- */
/* Una versió nova es prepara de fons i comença quan es tanca l'app, o abans si es clica «Actualitza». El document obert es recupera. */
function novaBar() { const b = $('#nova'); b.innerHTML = `<span>${L('Hi ha una versió nova del Generador CACE.', 'Hay una versión nueva del Generador CACE.')}</span><button class="bt sm" data-act="nova">${L('Actualitza', 'Actualiza')}</button><button class="ic s" data-act="nonova" aria-label="${L('Amaga', 'Oculta')}">${IC('M6 6l12 12M18 6 6 18')}</button>`; }
const backTo = () => { try { const v = sessionStorage.getItem('gcace-segueix'); sessionStorage.removeItem('gcace-segueix'); return v; } catch (e) { return null; } };
async function startOff() {
  if (!WEB) return; const sw = navigator.serviceWorker; let had = !!sw.controller;
  sw.addEventListener('controllerchange', async () => { if (!had) { had = true; return; } if (dirty || onDisk) { await keep(); try { sessionStorage.setItem('gcace-segueix', doc.id); } catch (e) {} } location.reload(); });
  try { reg = await sw.register('sw.js'); } catch (e) { return; } insShow(); // si el web no té sw.js, no s'ofereix
  const see = () => { if (reg.waiting && sw.controller) { novaBar(); $('#nova').hidden = false; } }; see();
  reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', see); });
  let at = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 36e5) { at = Date.now(); reg.update().catch(() => {}); } }); // l'app instal·lada pot estar oberta dies
  const l = choice(); if (l === null) { if (alone() && navigator.onLine && !dlg.open) insDlg('setup'); return; }
  setTimeout(async () => { if (!navigator.onLine || job) return; const s = await offState().catch(() => null); if (s && lack(s, l)) await download(l); }, 8000); // acaba el que va quedar a mitges
}
