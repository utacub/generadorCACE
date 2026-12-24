/* Interfície del Generador CACE: edició, documents .cace i exportació. */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let doc, pages = [], sel = null, tab = 'format', undoS = [], redoS = [], lastKey = '', lastAt = 0, filter = '', open = new Set();
const word = s => { const c = s && bag(doc, s.ci); return c && c.w[s.wi]; }; // ci: categoria del llibre o, si és negatiu, monogràfic (vegeu monos.js)
const locate = w => { for (let ci = -doc.monos.length; ci < doc.cats.length; ci++) { const wi = bag(doc, ci).w.indexOf(w); if (wi >= 0) return { ci, wi }; } return null; };
const mark = d => { for (const c of bags(d)) for (const w of c.w) w.z = zN++; return d; };
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const tema = () => document.documentElement.dataset.tema;
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- recuperació al navegador ---------- */
const mem = new Map(); let db = null, saveT = 0;
const req = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
async function openDB() { // el nom de la base és el de la primera versió, perquè els documents que ja hi havia no es perdin
  try { const r = indexedDB.open('cace-paper', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); db = await req(r); } catch (e) { db = null; }
}
const store = m => db.transaction('docs', m).objectStore('docs');
const allDocs = async () => (db ? await req(store('readonly').getAll()) : [...mem.values()]).sort((a, b) => b.at - a.at);
const getDoc = id => db ? req(store('readonly').get(id)) : Promise.resolve(mem.get(id));
const putDoc = d => db ? req(store('readwrite').put(d)) : Promise.resolve(mem.set(d.id, JSON.parse(JSON.stringify(d))));
const delDoc = id => db ? req(store('readwrite').delete(id)) : Promise.resolve(mem.delete(id));
function pack(d) { // el document sense les imatges que ja no es fan servir ni les dades de pantalla
  const u = new Set([d.pers.photo]), bare = c => ({ ...c, w: c.w.map(({ z, ...w }) => w) }); for (const c of bags(d)) for (const w of c.w) if (w.u) u.add(w.u); for (const x of [...d.monos, ...d.folds]) if (x.p && x.p.u) u.add(x.p.u);
  return { ...d, cats: d.cats.map(({ _first, ...c }) => bare(c)), monos: d.monos.map(bare), imgs: Object.fromEntries(Object.entries(d.imgs).filter(([k]) => u.has(k))) };
}
let dirty = false, fileH = null, onDisk = false; // canvis sense desar; fitxer obert; si el document ja s'ha desat algun cop en un fitxer
const status = () => { const e = $('#saved'); if (e) e.textContent = dirty ? L('Canvis sense desar', 'Cambios sin guardar') : onDisk ? L('Desat', 'Guardado') : ''; document.title = (doc.name || L('Sense nom', 'Sin nombre')) + ' · Generador CACE'; };
async function keep() { clearTimeout(saveT); saveT = 0; doc.at = Date.now(); try { await putDoc(pack(doc)); } catch (e) { console.warn(e); } }
const later = () => { dirty = true; status(); clearTimeout(saveT); saveT = setTimeout(keep, 700); };
addEventListener('visibilitychange', () => { if (document.hidden && saveT) keep(); });

/* Un fitxer obert és contingut de fora: només se n'accepta el que té la forma esperada. També converteix els documents de la primera versió. */
function clean(d) {
  if (!d || !Array.isArray(d.cats)) throw new Error('format');
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', col = v => /^#[0-9a-f]{6}$/i.test(v) ? v : undefined, int = v => Number.isInteger(v) && v > 0 && v < 1e7 ? v : undefined;
  const o = newDoc(str(d.name, 70)), s = d.set || {}; o.core = null; if (/^[\w-]{1,40}$/.test(d.id)) o.id = d.id; if (Number.isFinite(d.at)) o.at = d.at;
  if (!s.l1) o.set.l1 = 'ca';
  for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k]) o.set[k] = s[k];
  const S = o.set, clamp = (k, a, b) => { S[k] = Math.max(a, Math.min(b, Number.isFinite(S[k]) ? S[k] : DEFAULTS[k])); }, one = (k, l) => { if (!l.includes(S[k])) S[k] = DEFAULTS[k]; };
  clamp('cols', 1, 10); clamp('rows', 1, 12); S.cols |= 0; S.rows |= 0; clamp('margin', 4, 25); clamp('bind', 0, 25); clamp('gap', 0, 12); clamp('radius', 0, 12); clamp('labScale', .5, 2); clamp('picScale', .5, 1); clamp('tabW', 30, 90);
  one('size', Object.keys(SIZES)); one('ori', ['p', 'l']); one('mode', ['ple', 'escacs']); one('style', ['camp', 'suau', 'vora']); one('pal', ['c0', 'c1']); one('font', PICKABLE); one('lab', ['top', 'bottom']); one('impose', [1, 2, 3]); one('upper', [0, 1, 2]); one('l1', ['ca', 'es']); one('org', Object.keys(ORGS).map(Number)); one('bw', [0, 1]); one('l2', ['', ...Object.keys(LANGS)]); astClean(o, d);
  o.imgs = {}; for (const [k, v] of Object.entries(d.imgs || {})) if (/^\w{1,40}$/.test(k) && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v)) o.imgs[k] = v;
  const PK = ['p', 'i', 'fl', 'x', 'u', 'wr'], prevs = [[3, 'prev'], [4, 'prev4'], [6, 'prev5'], [8, 'prev7']].filter(([v]) => !(d.base >= v)).map(([, k]) => CACE_BASE[k]); let fresh = 0; // els documents d'abans de la tria de pictogrames es posen al dia, tret de les caselles que ja s'havien canviat a mà
  const ids = new Set([...CACE_BASE.cats.flatMap(c => c.w.map(w => w.i)), ...Object.keys(CACE_BASE.ara)].filter(Boolean));
  const texts = (v, n) => { const r = {}; for (const [k, t] of Object.entries(v && typeof v === 'object' ? v : {})) if (LANGS[k] && typeof t === 'string') r[k] = t.slice(0, n); return Object.keys(r).length ? r : null; };
  const bw = v => v.bw === 0 || v.bw === 1 ? { bw: v.bw } : {};
  const soft = t => t.length > 2 && t === t.toLocaleUpperCase('ca') ? t.toLocaleLowerCase('ca') : t; // la primera versió ho guardava tot en majúscules
  const old = (t, base, n) => { t = str(t, n); return !t || base && t.toLocaleUpperCase('ca') === base.toLocaleUpperCase('ca') ? null : { ca: soft(t) }; };
  const cell = w => {
    const x = {}; if (int(w.p)) x.p = w.p; if (ids.has(w.i)) x.i = w.i; if (o.imgs[w.u]) x.u = w.u;
    for (const f of ['fl', 'g', 'np', 'x', 'off', 'co', 'h', 'fit', 'a', 'wr']) if (w[f]) x[f] = 1; if (w.b) { x.b = w.b === 2 ? 2 : 1; if (w.s) x.s = 1; } if (/^[\w-]+\.\d+$/.test(w.k)) x.k = w.k; if (/^\w{1,40}$/.test(w.id)) x.id = w.id; Object.assign(x, bw(w));
    const pvs = prevs.map(m => m[x.k]).filter(Boolean), t = texts(w.tr, 80) || (pvs.some(v => v.t && str(w.t, 80).toLowerCase() === v.t) ? null : old(w.t, tr('ca', x.k ? keyIdx(x.k) : -1), 80)), au = texts(w.au, 80); if (t) x.tr = t; if (au) x.au = au;
    const b = !x.b && pvs.some(v => (v.p || v.i) && PK.every(k => (x[k] || 0) === (v[k] || 0))) && baseOf(x); if (b) { PK.forEach(k => { delete x[k]; if (b[k]) x[k] = b[k]; }); fresh++; }
    const ara = CACE_BASE.ara[x.i]; if (ara) { delete x.i; x[ara > 0 ? 'p' : 'i'] = ara; fresh++; } return x; // un dibuix incrustat que ara es pren d'ARASAAC
  };
  o.cats = d.cats.slice(0, 200).map(c => {
    const id = str(c.id, 40).replace(/[^\w-]/g, '') || uid(), ct = texts(c.tr, 60) || old(c.n, tr('ca', CATI[id] === undefined ? -1 : CATI[id]), 60);
    return {
      id, p: int(c.p) || 6892, c0: col(c.c0) || '#D5DCE2', c1: col(c.c1) || '#D5DCE2', ...(ct ? { tr: ct } : {}), ...(col(c.col) ? { col: c.col } : {}), on: c.on ? 1 : 0, ...(c.extra > 0 ? { extra: Math.min(20, c.extra | 0) } : {}), ...(c.a ? { a: 1 } : {}), ...bw(c),
      w: (Array.isArray(c.w) ? c.w : []).slice(0, 3000).map(cell),
    };
  });
  if (d.alt && ORGS[d.alt.org] && d.alt.org !== S.org && Array.isArray(d.alt.cats)) o.alt = { org: d.alt.org, cats: d.alt.cats.slice(0, 200).filter(c => c && /^[\w-]{1,40}$/.test(c.id)).map(c => { const ct = texts(c.tr, 60); return {
    id: c.id, p: int(c.p) || 6892, c0: col(c.c0) || '#D5DCE2', c1: col(c.c1) || '#D5DCE2', ...(ct ? { tr: ct } : {}), ...(col(c.col) ? { col: c.col } : {}), ...(c.extra > 0 ? { extra: Math.min(20, c.extra | 0) } : {}), w: (Array.isArray(c.w) ? c.w : []).slice(0, 3000).filter(r => typeof r === 'string' && /^\*?(#\w{1,40}|[\w-]+\.\d+)$/.test(r)) }; }) };
  for (const k of ['title', 'name', 'age', 'lives', 'goes', 'phone', 'interests', 'likes', 'dislikes', 'intro']) if (d.pers && d.pers[k]) o.pers[k] = str(d.pers[k], 900);
  if (d.pers && o.imgs[d.pers.photo]) o.pers.photo = d.pers.photo;
  monosClean(o, d, cell);
  if (d.solo) { // un fitxer només amb monogràfics: el llibre hi torna sencer, amb els noms i els colors que porti
    const h = new Map(o.cats.map(c => [c.id, c])), n = newDoc(); regroup(n, o.set.org); o.solo = 1; o.alt = n.alt;
    o.cats = n.cats.map(c => { const x = h.get(c.id); return x ? { ...c, p: x.p, on: x.on, ...(x.tr ? { tr: x.tr } : {}), ...(x.col ? { col: x.col } : {}), ...(x.bw === undefined ? {} : { bw: x.bw }) } : c; });
  }
  const add = d.base >= CACE_BASE.v || d.solo ? 0 : noves(o).length; if (add) setTimeout(() => toast(L(`El CACE té ${add} paraules noves. Les pots afegir a «Vocabulari».`, `El CACE tiene ${add} palabras nuevas. Las puedes añadir en «Vocabulario».`)), fresh ? 4200 : 300);
  if (fresh) setTimeout(() => toast(L(`S’han posat al dia ${fresh} pictogrames`, `Se han actualizado ${fresh} pictogramas`)), 300);
  return o;
}

/* ---------- canvis i desfer ---------- */
const snap = () => JSON.stringify({ name: doc.name, set: doc.set, cats: doc.cats, monos: doc.monos, folds: doc.folds, pers: doc.pers, core: doc.core || null, alt: doc.alt || null });
const pushUndo = s => { undoS.push(s); if (undoS.length > 120) undoS.shift(); redoS = []; };
function commit(fn, key = '', live = false) {
  const now = Date.now(); if (!key || key !== lastKey || now - lastAt > 1200) pushUndo(snap());
  const w = word(sel); lastKey = key; lastAt = now; fn();
  const g = doc.monos.filter(fitMono)[0]; if (g) toast(grewT(g)); // un monogràfic és sempre d'una sola pàgina
  if (w && word(sel) !== w && sel) sel = locate(w); refresh(live); later();
}
function travel(a, b) {
  if (!a.length) return; b.push(snap()); const w = word(sel), z = w && w.z; Object.assign(doc, JSON.parse(a.pop())); lastKey = ''; sel = null;
  if (z) for (const c of bags(doc)) for (const x of c.w) if (x.z === z) sel = locate(x);
  $('#name').value = doc.name; refresh(true); panel(); later();
}

/* ---------- pàgines ---------- */
const secs = new Map(), tiles = new Map(), vis = new Set(); let io;
const kindName = p => p.kind === 'mono' ? monoN(doc.monos[~p.ci]) : p.kind === 'cat' ? catName(doc.cats[p.ci], doc) : { cover: L('Portada', 'Portada'), personal: L('Pàgina personal', 'Página personal'), index: L('Índex', 'Índice'), credits: L('Crèdits', 'Créditos'), tabs: doc.set.tabs ? L('Pestanyes per retallar', 'Pestañas para recortar') : L('Línia de gestió', 'Línea de gestión') }[p.kind];
const newSec = () => { const s = document.createElement('section'); s.className = 'pg'; s.innerHTML = '<div class="sheet"><svg></svg><div class="cs"></div><div class="hs"></div></div><div class="cap"></div>'; return s; };
/* live: les caselles i les pàgines llisquen des d'on eren fins al lloc nou */
const viewPages = () => mv.on ? curM() ? [monoPage(doc, curM())] : [] : layout(doc);
function refresh(live = false) {
  bookStale(); if (av.on) avDraw(); mvDraw();
  const before = live && !calm.matches ? where() : null, box = $('#pages');
  pages = viewPages();
  if (WANT.size) { const f = [...WANT]; WANT.clear(); Promise.all(f.map(loadFont)).then(() => refresh()).catch(() => {}); }
  if (!io) { box.textContent = ''; io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { vis.add(e.target); draw(e.target); } else vis.delete(e.target); }), { root: box, rootMargin: '600px' }); }
  const keys = new Set(pages.map(p => p.key));
  for (const [k, s] of secs) if (!keys.has(k)) { io.unobserve(s); vis.delete(s); s.remove(); secs.delete(k); }
  pages.forEach((p, i) => {
    let s = secs.get(p.key); if (!s) { secs.set(p.key, s = newSec()); s._new = 1; }
    if (box.children[i] !== s) box.insertBefore(s, box.children[i] || null);
    if (s._new) { s._new = 0; io.observe(s); if (live) vis.add(s); }
    s._n = i; s._d = 1; const r = p.W + '/' + p.H; if (s._r !== r) s.firstChild.style.aspectRatio = s._r = r;
  });
  [...vis].sort((a, b) => a._n - b._n).forEach(draw);
  if (before) slide(before);
  if (drag) return;
  $('#undo').disabled = !undoS.length; $('#redo').disabled = !redoS.length;
  mvBar(); if (mv.on) return; const nw = doc.cats.reduce((a, c) => a + (c.on ? c.w.filter(w => !w.off && !w.b).length : 0), 0), nh = doc.cats.reduce((a, c) => a + (c.on ? c.w.filter(w => !w.off && w.h).length : 0), 0);
  $('#count').textContent = `${pages.length} ${L('pàgines', 'páginas')}, ${nw} ${L('paraules', 'palabras')}` + (nh ? `, ${nh} ${nh === 1 ? L('oculta', 'oculta') : L('ocultes', 'ocultas')} ${L('en exportar', 'al exportar')}` : '');
  const g = $('#goto'), o = pages.filter((p, i) => p.kind === 'cat' ? p.first : p.kind !== 'tabs' || pages[i - 1].kind !== 'tabs').map(p => `<option value="${p.n}">${esc(kindName(p))} (p. ${p.n + 1})</option>`).join(''); if (g._o !== o) { g._o = o; const v = g.value; g.innerHTML = o; g.value = v; if (g.selectedIndex < 0) g.selectedIndex = 0; }
}
const cellKey = c => c.it && !c.it.b ? 'w' + c.it.z : (c.dead ? 'd' : 'e') + c.ci + ':' + c.at;
const pc = (v, t) => (v / t * 100).toFixed(4) + '%';
/* Actualitza un SVG sense tornar a crear els elements que no canvien, perquè les imatges no parpellegin. */
function patch(svg, html) {
  const t = document.createElement('template'); t.innerHTML = `<svg>${html}</svg>`; const a = [...svg.children], b = [...t.content.firstChild.children];
  if (a.length !== b.length || a.some((x, i) => x.tagName !== b[i].tagName)) { svg.innerHTML = html; return; }
  a.forEach((x, i) => {
    for (const { name, value } of b[i].attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
    for (const { name } of [...x.attributes]) if (!b[i].hasAttribute(name)) x.removeAttribute(name);
    if (x.tagName === 'text' && x.textContent !== b[i].textContent) x.textContent = b[i].textContent;
  });
}
function draw(s) {
  const p = pages[s._n]; if (!p || !s._d) return; s._d = 0;
  const { svg, miss } = svgPage(p, doc), sheet = s.firstChild, cs = sheet.children[1], seen = new Set();
  if (s._s !== svg) { s._s = svg; sheet.children[0].outerHTML = svg; }
  p.cells.forEach(c => {
    const k = cellKey(c), w = c.it, html = c.els.map(e => elSVG(e, doc, miss, c.x, c.y)).join(''), global = !!w && !w.b; let el = global ? tiles.get(k) : cs._e && cs._e.get(k);
    if (!el) { el = document.createElement('div'); el.innerHTML = '<svg aria-hidden="true"></svg>'; if (global) tiles.set(k, el); else (cs._e = cs._e || new Map()).set(k, el); }
    if (el.parentNode !== cs) cs.append(el); seen.add(el);
    const pos = `left:${pc(c.x, p.W)};top:${pc(c.y, p.H)};width:${pc(c.w, p.W)};height:${pc(c.h, p.H)}`; if (el._p !== pos) el.style.cssText = el._p = pos;
    const vb = `0 0 ${n2(c.w)} ${n2(c.h)}`; if (el._v !== vb) el.firstChild.setAttribute('viewBox', el._v = vb);
    if (el._h !== html) { el._h = html; patch(el.firstChild, html); }
    const on = sel && w && word(sel) === w; el.className = 'c' + (c.dead ? ' dead' : (w && !w.b ? '' : ' e') + (w && w.h ? ' h' : '') + (on ? ' on' : '') + (drag && drag.w === w ? ' gh' : '') + (el.classList.contains('hit') ? ' hit' : ''));
    el.dataset.ci = c.ci; if (global) el.dataset.wi = c.wi; else el.dataset.at = c.at; if (w && w.b) el.dataset.hole = c.wi; else delete el.dataset.hole;
    if (c.dead) return;
    el.tabIndex = 0; el.setAttribute('role', 'button');
    const lab = global ? L('Edita ', 'Edita ') + mainT(w, doc) + (w.h ? L(' (oculta en exportar)', ' (oculta al exportar)') : '') : L('Afegeix una paraula aquí', 'Añade una palabra aquí'); if (el.getAttribute('aria-label') !== lab) el.setAttribute('aria-label', lab);
  });
  for (const el of [...cs.children]) if (!seen.has(el)) { el.remove(); }
  if (cs._e) for (const [k, el] of cs._e) if (!seen.has(el)) cs._e.delete(k);
  const hs = p.hot.map(h => `<button class="hot" data-act="${h.act}" aria-label="${doc.pers.photo ? L('Canvia la foto', 'Cambia la foto') : L('Tria una foto de l’ordinador', 'Elige una foto del ordenador')}" style="left:${pc(h.x, p.W)};top:${pc(h.y, p.H)};width:${pc(h.w, p.W)};height:${pc(h.h, p.H)}"></button>`).join(''); if (s._hs !== hs) sheet.children[2].innerHTML = s._hs = hs;
  const cap = `<span>${p.kind === 'mono' ? '' : s._n + 1 + '. '}${esc(kindName(p))}</span><span class="grow"></span>` + (p.kind === 'cat' || p.kind === 'mono' ? `<button class="bt sm" data-act="add" data-ci="${p.ci}">${L('Afegeix paraules', 'Añade palabras')}</button>` : p.kind === 'personal' ? `<button class="bt sm" data-act="tab" data-v="extres">${L('Omple-la', 'Rellénala')}</button>` : ''); if (s._c !== cap) s.lastChild.innerHTML = s._c = cap;
  if (miss.length) Promise.allSettled(miss.map(x => ensure(x, doc))).then(r => { if (r.some(x => x.status === 'fulfilled') && pages[s._n] === p) { s._d = 1; draw(s); } });
}

/* ---------- moviment suau ---------- */
const EASE = 'cubic-bezier(.22,.72,.2,1)', DUR = 360;
/* On és ara cada casella visible, comptant el que ja s'estigui movent. */
function where() {
  const m = { s: new Map(), t: new Map(), e: new Set() };
  for (const s of vis) { if (!s.isConnected) continue; const r = s.getBoundingClientRect(); m.s.set(s, r); for (const el of s.firstChild.children[1].children) if (el.dataset.wi !== undefined) { const q = el.getBoundingClientRect(); m.t.set(el, [q.left, q.top]); } else m.e.add(el); }
  return m;
}
function slide(before) {
  const els = [], list = [...vis].filter(s => s.isConnected);
  for (const s of list) { if (s._a) { s._a.cancel(); s._a = null; } for (const el of s.firstChild.children[1].children) if (el._a) { el._a.cancel(); el._a = null; } }
  for (const s of list) { // primer es mesura tot i després s'anima, per no obligar a recalcular la pàgina a cada pas
    const r = s.getBoundingClientRect(), b = before.s.get(s), dx = b ? b.left - r.left : 0, dy = b ? b.top - r.top : 0; if (Math.abs(dx) + Math.abs(dy) > .5) els.push([s, dx, dy]);
    for (const el of s.firstChild.children[1].children) {
      if (el.dataset.wi === undefined) { if (b && !before.e.has(el)) els.push([el, null]); continue; } const q = el.getBoundingClientRect(), o = before.t.get(el);
      if (!o) { if (b) els.push([el, null]); continue; }
      const x = o[0] - q.left - dx, y = o[1] - q.top - dy; if (Math.abs(x) + Math.abs(y) > .5) els.push([el, x, y, Math.abs(x) > q.width * 1.5]);
    }
  }
  for (const [el, x, y, far] of els) {
    if (far) el.animate([{ zIndex: 1 }, { zIndex: 1 }], { duration: DUR }); // les que canvien de fila passen per sota de les altres
    const a = x === null ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }) : el.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: DUR, easing: EASE });
    el._a = a; a.onfinish = () => { if (el._a === a) el._a = null; };
  }
}
const markSel = () => { const w = word(sel); $$('.c').forEach(e => e.classList.toggle('on', !!w && e === tiles.get('w' + w.z))); };
const secOf = n => pages[n] && secs.get(pages[n].key);
function goPage(n) { const s = secOf(n); if (s) $('#pages').scrollTo({ top: s.offsetTop - $('#pages').offsetTop - 14, behavior: calm.matches ? 'auto' : 'smooth' }); }
const pageOf = s => pages.findIndex(p => p.cells.some(c => c.ci === s.ci && c.wi === s.wi));
function select(s, scroll) {
  sel = s; markSel(); panel(); $('#panel').scrollTop = 0;
  if (s) { if (scroll) { const n = pageOf(s); if (n >= 0) goPage(n); } else setView('edit'); }
}
function setView(v) { document.body.dataset.view = v; $$('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); }

/* ---------- operacions amb paraules ---------- */
const gridOf = ci => ci < 0 ? setOf(ci) : av.on ? astGrid(doc, av.B, ci) : doc.set; // la graella que es veu ara: la del paper, la d'Asterics o la del monogràfic
function leave(ci, x) { const c = bag(doc, ci), S = gridOf(ci); release(c, x, S); pluck(c.w, c.w.indexOf(x)); tidy(c, S); } // treu x de la categoria
function offOn(c, x, off) { const S = gridOf(doc.cats.indexOf(c)); if (off) { release(c, x, S); x.off = 1; } else { delete x.off; absorb(c, x, S); } } // desmarca una paraula o la torna a marcar al mateix lloc
function move(from, ci, at) { // at: lloc de la graella; sense at, al final de la categoria
  const x = word(from), c = bag(doc, ci), S = gridOf(ci); if (!x || from.ci === ci && !at) return;
  commit(() => { if (from.ci === ci) return moveTo(c, x, at, S); leave(from.ci, x); if (at) putAt(c, at, x, S); else { tidy(c, S); c.w.push(x); } }, '', true); panel();
}
/* Afegeix x al lloc exacte (t.at), darrere d'una altra paraula (t.after) o al final; la següent anirà darrere d'aquesta. */
function addTo(t, x) {
  const c = bag(doc, t.ci), S = gridOf(t.ci);
  commit(() => { tidy(c, S); if (t.at) putAt(c, t.at, x, S); else { const i = c.w.indexOf(t.after); c.w.splice(i < 0 ? c.w.length : i + 1, 0, x); absorb(c, x, S); } if (t.ci >= 0) c.on = 1; sel = null; }, '', true);
  delete t.at; t.after = x; if (t === pk) $('[data-act=unhole]')?.remove();
}
const baseOf = w => { if (!w.k) return null; const [c, i] = w.k.split('.'), b = CACE_BASE.cats.find(x => x.id === c); return b && b.w[+i]; };
const changed = w => { const b = baseOf(w); return b && (!!w.tr || ['p', 'i', 'fl', 'x', 'u', 'b', 'wr'].some(k => (w[k] || 0) !== (b[k] || 0))); };
/* Una imatge importada mai no cal que sigui més gran que un A6 imprès a 300 punts per polzada (105 × 148 mm). */
const A6 = [1240, 1748], MAXB = 3.5e5;
async function readImage(f) {
  const u = URL.createObjectURL(f);
  try {
    const im = await loadImg(u), W = im.naturalWidth || 800, H = im.naturalHeight || 800; let k = Math.min(1, A6[0] / Math.min(W, H), A6[1] / Math.max(W, H)), b;
    for (let i = 0; i < 4; i++, k *= .82) {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
      b = await lightBlob(c, MAXB); if (b.size <= MAXB) break;
    }
    const id = 'u' + uid(); doc.imgs[id] = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); }); return id;
  } catch (e) { toast(L(`No s’ha pogut obrir «${f.name}». Prova-ho amb un JPG o un PNG.`, `No se ha podido abrir «${f.name}». Prueba con un JPG o un PNG.`)); return null; } finally { URL.revokeObjectURL(u); }
}
const fileLabel = f => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);
let onFiles = null;
const askFiles = (multi, fn) => { const i = $('#file'); i.multiple = multi; i.value = ''; onFiles = fn; i.click(); };
const setSrc = (w, s) => { for (const k of ['p', 'i', 'u', 'fl', 'fit', 'x', 'b', 'wr']) delete w[k]; Object.assign(w, s); };
const newWord = (t, o) => ({ tr: { [doc.set.l1]: t }, ...o, a: 1 });

/* Traducció automàtica de les paraules noves: la que ARASAAC dona al pictograma, si el text n'és una paraula clau. */
let fillT = 0;
const fillSoon = () => { clearTimeout(fillT); fillT = setTimeout(fillAuto, 500); };
async function fillAuto() {
  const { l1, l2 } = doc.set, d = doc; if (!l2 || l2 === l1) return;
  const todo = bags(doc).flatMap(c => c.w).filter(w => w.p && w.tr && w.tr[l1] && !(w.au && w.au[l2] !== undefined) && !secT(w, doc)); if (!todo.length) return;
  try { await loadIndex(l1); } catch (e) { return; } let n = 0;
  for (const w of todo.slice(0, 200)) { const t = isName(w.tr[l1], w.p, l1) ? await nameIn(w.p, l2) : ''; if (t && doc === d && doc.set.l2 === l2) { (w.au = w.au || {})[l2] = t; n++; } }
  if (n && doc === d) { refresh(); if (!$('#panel').contains(document.activeElement)) panel(); later(); }
}

/* ---------- panells ---------- */
const S_ = (k, l) => `<div class="row"><span id="l-${k}">${l}</span><button class="sws" role="switch" aria-labelledby="l-${k}" aria-checked="${!!SS(k)[k]}" data-act="sw" data-k="${k}"></button></div>`;
const step = (k, l, v, a, b) => `<div class="row"><span>${l}</span><span class="stp"><button data-act="step" data-k="${k}" data-d="-1" aria-label="${L('Menys', 'Menos')}: ${l}"${v <= a ? ' disabled' : ''}>−</button><output>${v}</output><button data-act="step" data-k="${k}" data-d="1" aria-label="${L('Més', 'Más')}: ${l}"${v >= b ? ' disabled' : ''}>+</button></span></div>`;
const seg = (k, o, l) => `<div class="seg" role="group" aria-label="${l}">${o.map(([v, t]) => `<button data-act="set" data-k="${k}" data-v="${v}" aria-pressed="${String(SS(k)[k]) === String(v)}">${t}</button>`).join('')}</div>`;
const unit = (k, v) => /Scale/.test(k) ? Math.round(v * 100) + ' %' : String(v).replace('.', ',') + ' mm';
const rng = (k, l, a, b, s) => `<div class="row"><label for="r-${k}">${l}</label><input type="range" id="r-${k}" data-in="set" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${SS(k)[k]}"><output class="un">${unit(k, SS(k)[k])}</output></div>`;
const TPL = () => ({ [L('Clàssic 4×5', 'Clásico 4×5')]: { cols: 4, rows: 5, mode: 'ple', size: 'A4', ori: 'p', gap: 3, margin: 10 }, [L('Gran 3×3', 'Grande 3×3')]: { cols: 3, rows: 3, mode: 'ple', size: 'A4', ori: 'p', gap: 4, margin: 10 }, [L('Compacte 6×8', 'Compacto 6×8')]: { cols: 6, rows: 8, mode: 'ple', size: 'A4', ori: 'p', gap: 2, margin: 8 }, [L('Escacs 5×6', 'Ajedrez 5×6')]: { cols: 5, rows: 6, mode: 'escacs', size: 'A4', ori: 'p', gap: 2, margin: 10 }, [L('Butxaca A5', 'Bolsillo A5')]: { cols: 3, rows: 4, mode: 'ple', size: 'A5', ori: 'p', gap: 2, margin: 8 }, [L('Apaïsat 6×4', 'Apaisado 6×4')]: { cols: 6, rows: 4, mode: 'ple', size: 'A4', ori: 'l', gap: 3, margin: 10 } });
const mini = ch => `<svg viewBox="0 0 62 50" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => { const x = i % 4, y = i / 4 | 0, f = !ch || (x + y) % 2 === 0; return `<rect x="${x * 16}" y="${y * 17 + .5}" width="14" height="15" rx="3" fill="${f ? '#e0a42e' : 'none'}" stroke="${f ? '#b57f17' : '#8aa3a5'}" ${f ? '' : 'stroke-dasharray="2 2"'}/>`; }).join('')}</svg>`;
const nLack = (sc = allScope(doc)) => [...(sc.book ? doc.cats.filter(c => c.on) : []), ...doc.monos.filter(m => sc.monos.includes(m.id))].reduce((a, c) => a + c.w.filter(w => lacks(w, doc)).length, 0);
const langNote = () => {
  const { l1, l2 } = doc.set; if (!l2 || l2 === l1) return ''; const n = nLack(), d = LANGS[l2].d;
  return (l2 === 'ca' || l2 === 'es' ? '' : `<p class="mut">${d ? L('Esborrany automàtic, amb paraules pendents. Abans de fer servir el llibre, l’ha de revisar algú que parli l’idioma.', 'Borrador automático, con palabras pendientes. Antes de usar el libro, debe revisarlo alguien que hable el idioma.') : L('Traducció automàtica. Convé que la revisi algú que parli l’idioma.', 'Traducción automática. Conviene que la revise alguien que hable el idioma.')}</p>`)
    + `<button class="bt sm" data-act="review">${L('Revisa les traduccions', 'Revisa las traducciones')}${n ? ` (${n === 1 ? L('en falta 1', 'falta 1') : L('en falten ', 'faltan ') + n})` : ''}</button>`;
};
/* Color o línia negra: per a tot el vocabulari (Format) i per a una categoria (Vocabulari). */
const bwBtns = (act, now, ci = '') => [[0, L('En color', 'En color')], [1, L('Línia negra', 'Línea negra')]].map(([v, t]) => `<button data-act="${act}" data-v="${v}"${ci === '' ? '' : ` data-ci="${ci}"`} aria-pressed="${now === v}">${t}</button>`).join('');
function bwSec() {
  const S = doc.set, n = doc.cats.reduce((a, c) => a + (c.on ? bwDiff(c.w, S, c, S.bw) : 0), 0), un = S.bw ? L('en color', 'en color') : L('en línia negra', 'en línea negra');
  return `<div class="sec"><h3>${L('Pictogrames', 'Pictogramas')}</h3><div class="seg" role="group" aria-label="${L('Color dels pictogrames', 'Color de los pictogramas')}">${bwBtns('bw', S.bw)}</div><p class="mut">${n ? (n === 1 ? L(`N’hi ha 1 que va a part, ${un}.`, `Hay 1 que va aparte, ${un}.`) : L(`N’hi ha ${n} que van a part, ${un}.`, `Hay ${n} que van aparte, ${un}.`)) + ' ' + L('Si cliques una opció, s’aplicarà a tots.', 'Si haces clic en una opción, se aplicará a todos.') : L('S’aplica a tot el vocabulari. També ho pots triar per a una categoria, a «Vocabulari», o per a una sola casella, clicant-la.', 'Se aplica a todo el vocabulario. También lo puedes elegir para una categoría, en «Vocabulario», o para una sola casilla, haciendo clic en ella.')}</p></div>`;
}
function langSec(note = '') { // els idiomes són de tot el document
  const s = doc.set, coll = new Intl.Collator(UI), more = Object.keys(LANGS).filter(k => k !== s.l1).sort((a, b) => (b === 'ca' || b === 'es') - (a === 'ca' || a === 'es') || coll.compare(langName(a), langName(b)));
  return `<div class="sec"><h3>${mv.on ? L('Idiomes', 'Idiomas') : L('Idiomes del llibre', 'Idiomas del libro')}</h3>${seg('l1', [['ca', L('Català', 'Catalán')], ['es', L('Castellà', 'Castellano')]], L('Idioma principal', 'Idioma principal'))}
      <div class="row"><label for="s-l2">${L('Segon idioma', 'Segundo idioma')}</label><select id="s-l2" data-in="l2"><option value="">${L('Cap', 'Ninguno')}</option>${more.map(k => `<option value="${k}"${k === s.l2 ? ' selected' : ''}>${esc(langName(k))}${LANGS[k].e !== langName(k) ? ' · ' + esc(LANGS[k].e) : ''}</option>`).join('')}</select></div>${langNote()}${note ? `<p class="mut">${note}</p>` : ''}</div>`;
}
/* Tria entre les dues organitzacions: surt a Format (llibre i Asterics) i a Vocabulari. */
const orgSeg = () => `<div class="sec"><h3>${L('Categories del CACE', 'Categorías del CACE')}</h3><div class="seg" role="group" aria-label="${L('Categories del CACE', 'Categorías del CACE')}">${[20, 15].map(n => `<button data-act="org" data-v="${n}" aria-pressed="${doc.set.org === n}">${n} ${L('categories', 'categorías')}</button>`).join('')}</div><p class="mut">${L('El vocabulari és el mateix. Amb 15, algunes categories són més àmplies.', 'El vocabulario es el mismo. Con 15, algunas categorías son más amplias.')}</p></div>`;
const PANELS = {
  format: () => {
    const s = doc.set, no = Math.floor(s.mode === 'escacs' ? (s.cols * s.rows + (s.start ? 0 : 1)) / 2 : s.cols * s.rows) || 1;
    return `${orgSeg()}<div class="sec"><h3>${L('Plantilles', 'Plantillas')}</h3><div class="chips">${Object.keys(TPL()).map(k => `<button class="bt sm" data-act="tpl" data-v="${k}">${k}</button>`).join('')}</div></div>
    <div class="sec"><h3>${L('Graella', 'Cuadrícula')}</h3>${step('cols', L('Columnes', 'Columnas'), s.cols, 1, 10)}${step('rows', L('Files', 'Filas'), s.rows, 1, 12)}
      <div class="pick" role="group" aria-label="${L('Distribució', 'Distribución')}"><button data-act="set" data-k="mode" data-v="ple" aria-pressed="${s.mode === 'ple'}">${mini(0)}${L('Tot ple', 'Todo lleno')}</button><button data-act="set" data-k="mode" data-v="escacs" aria-pressed="${s.mode === 'escacs'}">${mini(1)}${L('Escacs', 'Ajedrez')}</button></div>
      ${s.mode === 'escacs' ? seg('start', [[0, L('Comença ple', 'Empieza lleno')], [1, L('Comença buit', 'Empieza vacío')]], L('Primera casella', 'Primera casilla')) : ''}
      <p class="mut">${L(`Hi caben ${no} ${no === 1 ? 'pictograma' : 'pictogrames'} per pàgina.`, `Caben ${no} ${no === 1 ? 'pictograma' : 'pictogramas'} por página.`)}</p>
      ${S_('endBlank', L('Mostra les caselles buides', 'Muestra las casillas vacías'))}${s.mode === 'escacs' ? S_('chessBlank', L('Mostra també les buides dels escacs', 'Muestra también las vacías del ajedrez')) : ''}${S_('groups', L('Comença fila a cada grup de paraules', 'Empieza fila en cada grupo de palabras'))}</div>
    ${langSec()}
    <div class="sec"><h3>Text${UI === 'es' ? 'o' : ''}</h3>${seg('upper', [[1, L('MAJÚSCULES', 'MAYÚSCULAS')], [0, L('minúscules', 'minúsculas')], [2, L('Com s’escriu', 'Como se escribe')]], L('Majúscules o minúscules', 'Mayúsculas o minúsculas'))}
      ${seg('lab', [['top', L('A sobre', 'Encima')], ['bottom', L('A sota', 'Debajo')]], L('Posició del text', 'Posición del texto'))}${s.l2 && s.l2 !== s.l1 ? `<p class="mut">${s.lab === 'top' ? L('El segon idioma va a sota.', 'El segundo idioma va debajo.') : L('El segon idioma va a sobre.', 'El segundo idioma va encima.')}</p>` : ''}
      <div class="row"><label for="s-font">${L('Lletra', 'Letra')}</label><select id="s-font" data-in="set" data-k="font">${PICKABLE.map(k => `<option value="${k}"${k === s.font ? ' selected' : ''}>${FONTS[k].n}</option>`).join('')}</select></div>
      ${S_('bold', L('Negreta', 'Negrita'))}${rng('labScale', L('Mida del text', 'Tamaño del texto'), .6, 1.8, .05)}${rng('picScale', L('Mida del pictograma', 'Tamaño del pictograma'), .6, 1, .02)}</div>
    ${bwSec()}
    <div class="sec"><h3>${L('Aspecte', 'Aspecto')}</h3>${rng('radius', L('Cantonades arrodonides', 'Esquinas redondeadas'), 0, 12, .5)}${rng('gap', L('Separació entre caselles', 'Separación entre casillas'), 0, 12, .5)}
      ${seg('style', [['camp', L('Fons ple', 'Fondo lleno')], ['suau', L('Fons suau', 'Fondo suave')], ['vora', L('Només vora', 'Solo borde')]], L('Estil de la pàgina', 'Estilo de la página'))}
      ${seg('pal', [['c1', L('Colors refinats', 'Colores refinados')], ['c0', L('Colors originals', 'Colores originales')]], L('Colors', 'Colores'))}</div>
    <div class="sec"><h3>${L('Full', 'Hoja')}</h3><div class="row"><label for="s-size">${L('Mida', 'Tamaño')}</label><select id="s-size" data-in="set" data-k="size">${Object.keys(SIZES).map(k => `<option${k === s.size ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      ${seg('ori', [['p', 'Vertical'], ['l', L('Apaïsat', 'Apaisado')]], L('Orientació', 'Orientación'))}${rng('margin', L('Marges', 'Márgenes'), 4, 25, 1)}${rng('bind', L('Espai per enquadernar', 'Espacio para encuadernar'), 0, 25, 1)}${S_('duplex', L('S’imprimirà a doble cara', 'Se imprimirá a doble cara'))}</div>`;
  },
  vocab: () => `${orgSeg()}<input type="search" id="flt" data-in="flt" placeholder="${L('Busca una paraula del vocabulari', 'Busca una palabra del vocabulario')}" aria-label="${L('Busca una paraula del vocabulari', 'Busca una palabra del vocabulario')}" value="${esc(filter)}">
    <div class="chips" style="margin:9px 0"><button class="bt sm" data-act="cats" data-v="1">${L('Activa-les totes', 'Actívalas todas')}</button><button class="bt sm" data-act="cats" data-v="0">${L('Desactiva-les', 'Desactívalas')}</button><button class="bt sm" data-act="resetord"${ordered() ? ' disabled' : ''}>${L('Restablir ordre de les categories', 'Restablecer orden de las categorías')}</button></div>${novesBox()}<div id="cl">${catList()}</div>
    <button class="bt" data-act="newcat" style="width:100%">${L('Crea una categoria', 'Crea una categoría')}</button>`,
  extres: () => {
    const P = doc.pers, X = tx(doc), one = L('Un per línia', 'Uno por línea'), f = (k, l, p = '') => `<label class="fld"><span>${l}</span><input data-in="pers" data-k="${k}" value="${esc(P[k] || '')}" maxlength="120" placeholder="${esc(p)}" autocomplete="off"></label>`, a = (k, l, p) => `<label class="fld"><span>${l}</span><textarea data-in="pers" data-k="${k}" maxlength="900" placeholder="${esc(p)}">${esc(P[k] || '')}</textarea></label>`;
    return `<div class="sec"><h3>${L('Què porta el llibre', 'Qué lleva el libro')}</h3>${f('title', L('Títol', 'Título'), X.title)}${S_('cover', 'Portada')}${S_('personal', L('Pàgina personal', 'Página personal'))}${S_('index', L('Índex de categories', 'Índice de categorías'))}${S_('gest', L('Línia de gestió a cada pàgina', 'Línea de gestión en cada página'))}${S_('foot', L('Títol i número de pàgina al peu', 'Título y número de página al pie'))}<p class="mut">${L('La pàgina de crèdits hi és sempre, perquè la llicència d’ARASAAC demana citar-ne l’autoria.', 'La página de créditos está siempre, porque la licencia de ARASAAC pide citar su autoría.')}</p></div>
    <div class="sec"><h3>${L('Per retallar, al final', 'Para recortar, al final')}</h3>${S_('tabs', L('Pestanyes de les categories', 'Pestañas de las categorías'))}${doc.set.tabs ? rng('tabW', L('Amplada de la pestanya', 'Ancho de la pestaña'), 30, 90, 1) : ''}${S_('gestEnd', L('Línia de gestió', 'Línea de gestión'))}</div>
    <div class="sec"><h3>${L('Pàgina personal', 'Página personal')}</h3><div class="big">${P.photo ? thumb({ u: P.photo }) : ''}<div class="col"><button class="bt sm" data-act="photo">${P.photo ? L('Canvia la foto', 'Cambia la foto') : L('Afegeix una foto', 'Añade una foto')}</button>${P.photo ? `<button class="bt sm" data-act="nophoto">${L('Treu la foto', 'Quita la foto')}</button>` : ''}</div></div>
      ${f('name', L('Nom', 'Nombre'))}${f('age', L('Edat', 'Edad'))}${f('lives', L('On viu', 'Dónde vive'))}${f('goes', L('On va (escola, feina, centre)', 'Adónde va (escuela, trabajo, centro)'))}${f('phone', L('Telèfon o correu de contacte', 'Teléfono o correo de contacto'))}${a('interests', L('Els meus interessos', 'Mis intereses'), one)}${a('likes', L('M’agrada', 'Me gusta'), one)}${a('dislikes', L('No m’agrada', 'No me gusta'), one)}${a('intro', L('Text de presentació', 'Texto de presentación'), X.intro)}
      <p class="mut">${L('Aquestes dades només es desen en aquest ordinador i als fitxers que tu creïs.', 'Estos datos solo se guardan en este ordenador y en los archivos que tú crees.')}</p></div>`;
  },
};
/* Paraules que el vocabulari ha guanyat després de fer aquest document. No s'hi posen soles, perquè canviarien les pàgines d'un llibre ja fet: es proposen a «Vocabulari». */
const noves = d => { const has = new Set(d.cats.flatMap(c => c.w.map(w => w.k))); return Object.values(CACE_BASE.nou).flat().filter(k => !has.has(k)); };
function novesBox() {
  const l = noves(doc); if (!l.length) return ''; const t = l.map(k => `«${esc(tr(doc.set.l1, keyIdx(k)))}»`).join(', ');
  return `<div class="sec"><h3>${L('Paraules noves del CACE', 'Palabras nuevas del CACE')}</h3><p class="mut">${L(`Aquest document és d’abans que s’hi afegissin: ${t}. Aniran al final de la seva categoria.`, `Este documento es de antes de que se añadieran: ${t}. Irán al final de su categoría.`)}</p><button class="bt sm" data-act="noves">${L('Afegeix-les', 'Añádelas')}</button></div>`;
}
/* Cadascuna va darrere de les paraules de la seva categoria del CACE, sigui quina sigui l'organització del document. */
function addNoves() {
  const l = noves(doc); commit(() => { for (const k of l) {
    const id = k.slice(0, k.lastIndexOf('.')), of = w => homeOf(w) === id, c = doc.cats.find(c => c.id === id) || doc.cats.reduce((a, b) => b.w.filter(of).length > a.w.filter(of).length ? b : a);
    const { t, ...w } = baseOf({ k }), at = c.w.findLastIndex(of) + 1; c.w.splice(at || c.w.length, 0, { ...w, k });
  } sel = null; }, '', true); panel(); toast(l.length === 1 ? L('S’ha afegit 1 paraula', 'Se ha añadido 1 palabra') : L(`S’han afegit ${l.length} paraules`, `Se han añadido ${l.length} palabras`));
}
const baseOrd = c => { const i = orgOf(doc).findIndex(b => b.id === c.id); return i < 0 ? 999 : i; };
const ordered = () => doc.cats.every((c, i) => !i || baseOrd(doc.cats[i - 1]) <= baseOrd(c));
const GRIP = '<svg viewBox="0 0 24 24"><path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01"/></svg>';
function catList() {
  const q = plain(filter);
  return doc.cats.map((c, ci) => {
    const nm = catName(c, doc), ws = c.w.map((w, wi) => [w, wi, mainT(w, doc)]).filter(([w, , t]) => !w.b && (!q || plain(t).includes(q))); if (q && !ws.length) return '';
    const op = q || open.has(c.id), n = c.w.filter(w => !w.off && !w.b).length;
    return `<details class="cat${c.on ? '' : ' no'}" data-id="${esc(c.id)}" data-ci="${ci}"${op ? ' open' : ''}><summary>${q ? '' : `<button class="grip" data-grip="${ci}" aria-label="${esc(L('Mou ', 'Mueve ') + nm + L(': arrossega-la o fes servir les fletxes', ': arrástrala o usa las flechas'))}" title="${L('Arrossega per canviar l’ordre', 'Arrastra para cambiar el orden')}">${GRIP}</button>`}<span class="dot" style="background:${catColor(doc, c)}"></span><b>${esc(nm)}</b><span class="mut">${n}</span><button class="sws" role="switch" aria-checked="${!!c.on}" aria-label="${L('Inclou', 'Incluye')} ${esc(nm)}" data-act="caton" data-ci="${ci}"></button></summary>${op ? `<div class="in">
      <div class="row" style="margin-top:0"><input data-in="catn" data-ci="${ci}" value="${esc(nm)}" maxlength="60" aria-label="${L('Nom de la categoria', 'Nombre de la categoría')}"><input type="color" data-in="catc" data-ci="${ci}" value="${catColor(doc, c)}" aria-label="${L('Color de la categoria', 'Color de la categoría')}"></div>
      ${doc.set.l2 && doc.set.l2 !== doc.set.l1 ? `<input data-in="catn2" data-ci="${ci}" value="${esc(catT(c, doc.set.l2))}" maxlength="60" dir="auto" lang="${doc.set.l2}" aria-label="${esc(langName(doc.set.l2))}" placeholder="${esc(langName(doc.set.l2))}" style="margin-bottom:9px">` : ''}
      <div class="chips"><button class="bt sm" data-act="add" data-ci="${ci}">${L('Afegeix paraules', 'Añade palabras')}</button><button class="bt sm" data-act="all" data-ci="${ci}" data-v="0">${L('Marca-les totes', 'Márcalas todas')}</button><button class="bt sm" data-act="all" data-ci="${ci}" data-v="1">${L('Cap', 'Ninguna')}</button>${c.a ? `<button class="bt sm bad" data-act="delcat" data-ci="${ci}">${L('Elimina la categoria', 'Elimina la categoría')}</button>` : ''}${c.col ? `<button class="bt sm" data-act="nocol" data-ci="${ci}">${L('Color inicial', 'Color inicial')}</button>` : ''}</div>
      <div class="chips" style="margin-top:6px"><button class="bt sm" data-act="hid" data-ci="${ci}" data-v="1">${L('Oculta-les en exportar', 'Ocúltalas al exportar')}</button><button class="bt sm" data-act="hid" data-ci="${ci}" data-v="0">${L('Mostra-les en exportar', 'Muéstralas al exportar')}</button>${c.w.some(w => w.b) ? `<button class="bt sm" data-act="noholes" data-ci="${ci}">${L('Treu els blancs', 'Quita los huecos')}</button>` : ''}</div>
      <div class="row"><span>${L('Pictogrames', 'Pictogramas')}${(n => n ? ` <span class="mut">(${n} ${L('a part', 'aparte')})</span>` : '')(bwDiff(c.w, doc.set, c, bwCat(doc.set, c)))}</span><div class="seg nw" role="group" aria-label="${L('Color dels pictogrames de la categoria', 'Color de los pictogramas de la categoría')}">${bwBtns('cbw', bwCat(doc.set, c), ci)}</div></div>
      ${step('x' + ci, L('Pàgines en blanc extra', 'Páginas en blanco extra'), c.extra || 0, 0, 20)}
      <ul class="wl">${ws.map(([w, wi, t]) => `<li><input type="checkbox" data-in="won" data-ci="${ci}" data-wi="${wi}"${w.off ? '' : ' checked'} aria-label="${L('Inclou', 'Incluye')} ${esc(t)}">${srcOf(w) ? thumb(srcOf(w, bwOf(doc.set, c, w))) : ''}<button data-act="word" data-ci="${ci}" data-wi="${wi}">${esc(t)}</button>${w.h ? '<span class="mut">oculta</span>' : ''}</li>`).join('')}</ul></div>` : ''}</details>`;
  }).join('') || `<p class="mut">${L('Cap paraula del vocabulari no coincideix amb la cerca. La pots afegir amb el botó «Afegeix paraules» de qualsevol categoria.', 'Ninguna palabra del vocabulario coincide con la búsqueda. La puedes añadir con el botón «Añade palabras» de cualquier categoría.')}</p>`;
}
const hint2 = w => { const b = tr(doc.set.l2, idxOf(w)); return b && !secT(w, doc) ? `<button class="bt sm" data-act="use2">${L('Posa-hi', 'Pon')} «${esc(b)}»</button>` : ''; };
function cellPanel() {
  const w = word(sel), m = sel.ci < 0 && doc.monos[~sel.ci], c = bag(doc, sel.ci), bw = bwOf(setOf(sel.ci), c, w), src = srcOf(w, bw), { l1, l2 } = doc.set, bi = l2 && l2 !== l1, sw = (k, l, on) => `<div class="row"><span id="w-${k}">${l}</span><button class="sws" role="switch" aria-labelledby="w-${k}" aria-checked="${!!on}" data-act="wsw" data-k="${k}"></button></div>`;
  return `<div class="row" style="margin-top:0"><h2 style="flex:1">${L('Casella', 'Casilla')}</h2><button class="bt sm" data-act="unsel">${L('Tanca', 'Cierra')}</button></div>
    <label class="fld"><span>${bi ? langName(l1) : L('Text', 'Texto')}</span><input id="wt" data-in="wt" value="${esc(mainT(w, doc))}" maxlength="80" autocomplete="off"></label>${bi ? `<label class="fld"><span>${langName(l2)}</span><input id="wt2" data-in="wt2" lang="${l2}" dir="auto" value="${esc(secT(w, doc))}" placeholder="${L('Falta la traducció', 'Falta la traducción')}" maxlength="80" autocomplete="off"></label><div id="h2">${hint2(w)}</div>` : ''}
    ${m ? `<div id="bn">${bookNote(m, w)}</div>` : ''}<div class="big">${src ? thumb(src) : ''}<div class="col"><button class="bt sm" data-act="chg">${src ? L('Canvia el pictograma', 'Cambia el pictograma') : L('Tria un pictograma', 'Elige un pictograma')}</button><button class="bt sm" data-act="up">${L('Posa-hi una imatge teva', 'Pon una imagen tuya')}</button></div></div>
    ${src ? sw('x', L('Mostra només el text', 'Muestra solo el texto'), w.x) : ''}${w.x ? '' : sw('wr', L('La paraula escrita fa de símbol', 'La palabra escrita hace de símbolo'), w.wr)}
    ${src && !w.wr ? (w.u ? sw('fit', L('Omple la casella retallant la imatge', 'Llena la casilla recortando la imagen'), w.fit) : w.p ? sw('fl', L('Gira el símbol com en un mirall', 'Gira el símbolo como en un espejo'), w.fl) : '') + (w.x ? '' : noLine(w) ? `<p class="mut">${L('Aquest símbol sempre es veu en color: sense, quedaria buit.', 'Este símbolo siempre se ve en color: sin él, quedaría vacío.')}</p>` : sw('bw', w.u ? L('Sense color, en grisos', 'Sin color, en grises') : L('Només línia negra, sense color', 'Solo línea negra, sin color'), bw)) : ''}
    ${m ? aspPanel(m, w) : ''}
    ${sw('h', L('Oculta-la al fitxer exportat', 'Ocúltala en el archivo exportado'), w.h)}<p class="mut">${L('Aquí la veuràs ratllada. Al PDF, al PowerPoint i al Word el seu lloc quedarà buit. A Asterics AAC hi serà com a oculta, i des d’allà la podràs tornar a mostrar.', 'Aquí la verás rayada. En el PDF, el PowerPoint y el Word su lugar quedará vacío. En Asterics AAC estará como oculta, y desde allí la podrás volver a mostrar.')}</p>
    ${m ? '' : sw('g', L('Comença una fila nova', 'Empieza una fila nueva'), w.g) + sw('np', L('Comença una pàgina nova', 'Empieza una página nueva'), w.np)}
    <div class="row"><span>${L('Mou-la', 'Muévela')}</span>${MV().map(([k, l, t, d]) => `<button class="bt sm${d ? ' mv' : ''}" data-act="mv" data-d="${k}" aria-label="${l}" title="${l}"${nextTo(k) ? '' : ' disabled'}>${d ? IC(d) : t}</button>`).join('')}</div>
    ${m ? '' : `<label class="fld"><span>${L('Categoria', 'Categoría')}</span><select data-in="wc">${doc.cats.map((x, i) => `<option value="${i}"${i === sel.ci ? ' selected' : ''}>${esc(catName(x, doc))}</option>`).join('')}</select></label>`}
    <div class="chips"><button class="bt sm" data-act="addafter">${L('Afegeix-ne una al costat', 'Añade una al lado')}</button><button class="bt sm" data-act="blankafter">${L('Casella en blanc al costat', 'Casilla en blanco al lado')}</button>${changed(w) ? `<button class="bt sm" data-act="reset">${L('Torna a l’original', 'Vuelve al original')}</button>` : ''}<button class="bt sm bad" data-act="rmkeep">${L('Treu-la i deixa el lloc en blanc', 'Quítala y deja el hueco en blanco')}</button><button class="bt sm bad" data-act="rm">${m ? L('Treu-la', 'Quítala') : w.k ? L('Treu-la del llibre', 'Quítala del libro') : L('Elimina-la', 'Elimínala')}</button></div>
    ${w.k && !m ? `<p class="mut" style="margin-top:10px">${L('Si la treus, la podràs tornar a marcar a «Vocabulari».', 'Si la quitas, la podrás volver a marcar en «Vocabulario».')}</p>` : ''}`;
}
/* Botons per moure la casella triada per la graella. */
const MV = () => [['l', L('Mou-la a l’esquerra', 'Muévela a la izquierda'), '', 'M19 12H5M11 6l-6 6 6 6'], ['u', L('Mou-la amunt', 'Muévela arriba'), '', 'M12 19V5M6 11l6-6 6 6'], ['d', L('Mou-la avall', 'Muévela abajo'), '', 'M12 5v14M6 13l6 6 6-6'], ['r', L('Mou-la a la dreta', 'Muévela a la derecha'), '', 'M5 12h14M13 6l6 6-6 6']];
function nextTo(k) {
  const S = gridOf(sel.ci); return beside(bag(doc, sel.ci), word(sel), { l: -1, r: 1, u: -S.cols, d: S.cols }[k], S);
}
const thumb = s => `<img class="pic${s.fl ? ' fl' : ''}" alt="" data-src="${esc(JSON.stringify(s))}">`;
const tio = new IntersectionObserver(es => es.forEach(async e => {
  if (!e.isIntersecting) return; tio.unobserve(e.target); const i = e.target, s = JSON.parse(i.dataset.src);
  try { await ensure(s, doc); const u = urlOf(s, doc); if (u) i.src = u; } catch (x) { i.closest('.res button')?.remove(); }
}), { rootMargin: '150px' });
const hydrate = r => $$('img[data-src]', r).forEach(i => tio.observe(i));
function panel() {
  $('#tabs').innerHTML = (mv.on ? monoTabs() : [['format', L('Format', 'Formato')], ['vocab', L('Vocabulari', 'Vocabulario')], ['extres', L('Contingut', 'Contenido')]].filter(([k]) => !av.on || k !== 'extres')).map(([k, l]) => `<button role="tab" data-act="tab" data-v="${k}" aria-selected="${!sel && (mv.on ? !curM() || mv.tab === k : tab === k)}">${l}</button>`).join('');
  const p = $('#panel'), a = document.activeElement, key = p.contains(a) && a.id ? '#' + a.id : p.contains(a) && a.dataset.act ? `[data-act="${a.dataset.act}"]` + ['k', 'v', 'd', 'ci', 'wi'].filter(x => a.dataset[x] !== undefined).map(x => `[data-${x}="${a.dataset[x]}"]`).join('') : '', y = p.scrollTop;
  p.innerHTML = word(sel) || av.on && av.core ? `<div class="pnl">${word(sel) ? cellPanel() : corePanel()}</div>` : mv.on ? monoBody() : av.on && tab === 'format' ? astPanel() : PANELS[tab](); hydrate(p); p.scrollTop = y; if (key) $(key, p)?.focus({ preventScroll: true });
}

/* ---------- capçalera ---------- */
const IC = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function head() {
  const dark = tema() === 'fosc';
  $('.top').innerHTML = `<div class="brand"><img class="b-utac" src="img/utac-blanc.webp" alt="UTAC" width="640" height="367" decoding="sync"><img class="b-gc" src="img/generador-cace-blanc.svg" alt="Generador CACE" width="1870" height="676" decoding="sync"><img class="b-sim" src="img/simbol.svg" alt="Generador CACE" width="676" height="676" decoding="sync"><button class="ver" data-act="info" aria-haspopup="dialog" aria-label="${verText()}" title="${verText()}">v${NUM}</button></div>
  <button class="bt" id="fm" data-act="menu" aria-haspopup="menu" aria-expanded="false">${L('Fitxer', 'Archivo')}</button>
  <label class="name"><span class="vh">${L('Nom del document', 'Nombre del documento')}</span><input id="name" maxlength="70" autocomplete="off" placeholder="${L('Sense nom', 'Sin nombre')}" value="${esc(doc ? doc.name : '')}"></label>
  <span id="saved" role="status"></span><span class="grow"></span>
  <button class="ic" data-act="undo" id="undo" aria-label="${L('Desfés', 'Deshacer')}" title="${L('Desfés (Ctrl+Z)', 'Deshacer (Ctrl+Z)')}"${undoS.length ? '' : ' disabled'}><svg viewBox="0 0 24 24"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/></svg></button>
  <button class="ic" data-act="redo" id="redo" aria-label="${L('Refés', 'Rehacer')}" title="${L('Refés (Ctrl+Maj+Z)', 'Rehacer (Ctrl+Mayús+Z)')}"${redoS.length ? '' : ' disabled'}><svg viewBox="0 0 24 24"><path d="m15 7 5 5-5 5M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -3)"/></svg></button>
  <button class="ic" data-act="theme" aria-label="${dark ? L('Tema clar', 'Tema claro') : L('Tema fosc', 'Tema oscuro')}" title="${dark ? L('Tema clar', 'Tema claro') : L('Tema fosc', 'Tema oscuro')}">${dark ? IC('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5') : IC('M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z')}</button>
  ${insBtn()}
  <button class="bt inf" data-act="info" aria-haspopup="dialog" title="${L('Què és el CACE, crèdits i llicències', 'Qué es el CACE, créditos y licencias')}">${IC('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7h.01')}<span>${L('Informació', 'Información')}</span></button>
  <div class="seg ui" role="group" aria-label="${L('Idioma de l’app', 'Idioma de la app')}"><button data-act="ui" data-v="ca" aria-pressed="${UI === 'ca'}" title="Català">CA</button><button data-act="ui" data-v="es" aria-pressed="${UI === 'es'}" title="Castellano">ES</button></div>
  <button class="bt pri" data-act="export">${L('Exporta', 'Exporta')}</button>`;
  $('.sw').innerHTML = `<button data-act="view" data-v="edit">${L('Opcions', 'Opciones')}</button><button data-act="view" data-v="pages">${L('Pàgines', 'Páginas')}</button>`; setView(document.body.dataset.view || 'pages');
  $('#find').placeholder = L('Busca una paraula', 'Busca una palabra'); $('#find').setAttribute('aria-label', L('Busca una paraula al llibre', 'Busca una palabra en el libro')); $('#find').title = K(L('Busca una paraula al llibre (Ctrl+F)', 'Busca una palabra en el libro (Ctrl+F)')); $('#goto').setAttribute('aria-label', L('Ves a la pàgina', 'Ve a la página')); $('[data-act=zoom][data-d="-1"]').setAttribute('aria-label', L('Allunya', 'Aleja')); $('[data-act=zoom][data-d="1"]').setAttribute('aria-label', L('Apropa', 'Acerca'));
  $('#side').setAttribute('aria-label', L('Opcions del llibre', 'Opciones del libro')); $('#work').setAttribute('aria-label', L('Pàgines', 'Páginas')); document.documentElement.lang = UI;
}
const mac = /Mac|iP/.test(navigator.platform), K = s => mac ? s.replace('Ctrl+', '⌘').replace(/Maj\+|Mayús\+/, '⇧') : s;
function menu(on) {
  const m = $('#menu'), b = $('#fm'); b.setAttribute('aria-expanded', !!on); if (!on) { m.hidden = true; return; }
  const it = (a, l, k = '') => `<button role="menuitem" data-act="${a}"><span>${l}</span>${k ? `<kbd>${K(k)}</kbd>` : ''}</button>`;
  m.innerHTML = it('new', L('Document nou', 'Documento nuevo')) + it('open', L('Obre…', 'Abre…'), 'Ctrl+O') + it('recent', L('Documents recents…', 'Documentos recientes…')) + '<hr>' + it('save', L('Desa', 'Guarda'), 'Ctrl+S') + it('saveas', L('Anomena i desa…', 'Guarda como…'), L('Ctrl+Maj+S', 'Ctrl+Mayús+S')) + '<hr>' + it('import', L('Importa categories d’un fitxer .cace…', 'Importa categorías de un archivo .cace…')) + it('mimport', L('Importa monogràfics d’un fitxer .cace…', 'Importa monográficos de un archivo .cace…')) + it('export', L('Exporta a PDF, PowerPoint, Word, Asterics o ZIP…', 'Exporta a PDF, PowerPoint, Word, Asterics o ZIP…')) + (reg ? '<hr>' + it('offline', L('Ús sense connexió…', 'Uso sin conexión…')) : '');
  const r = b.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - 330)) + 'px'; m.style.top = r.bottom + 6 + 'px'; m.style.maxHeight = innerHeight - r.bottom - 14 + 'px'; m.hidden = false; $('button', m).focus();
}
document.addEventListener('pointerdown', e => { if (!$('#menu').hidden && !e.target.closest('#menu,#fm')) menu(false); if (!e.target.closest('.find')) findShut(); });

/* ---------- diàlegs ---------- */
const dlg = $('#dlg'); let dKind = '', ctl = null;
function dialog(kind, title, body, foot = '') { dKind = kind; dlg.innerHTML = `<div class="dh"><h2 id="dt">${title}</h2><button class="bt sm" data-act="close">${L('Tanca', 'Cierra')}</button></div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`; if (!dlg.open) dlg.showModal(); hydrate(dlg); }
dlg.addEventListener('close', () => { if (ctl) ctl.abort(); const k = dKind; dKind = ''; if (sel || k === 'rev') panel(); });
const TOAST = $('#toast'), toast = t => { const e = TOAST; (askD.open ? askD : dlg.open ? dlg : document.body).append(e); e.textContent = t; requestAnimationFrame(() => e.classList.add('on')); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 3600); };

/* Cercador: pk = { ci, at o after } per afegir paraules (vegeu addTo), { ci, wi } per canviar un dibuix o { icon } per triar el d'una carpeta o un monogràfic; hole: el lloc triat és una casella en blanc */
let pk = null, pkIds = [], pkN = 0, pkT = 0, lbTouched = false;
const iconFor = id => doc.folds.find(f => f.id === id) || doc.monos.find(m => m.id === id);
async function picker(o) {
  pk = o; pkB = []; lbTouched = false; const add = o.wi === undefined && !o.icon, m = add && o.ci < 0 && doc.monos[~o.ci], ic = o.icon && iconFor(o.icon), w = add || ic ? null : word(o), l1 = doc.set.l1;
  dialog('pick', ic ? L('Tria una imatge', 'Elige una imagen') : add ? L('Afegeix paraules', 'Añade palabras') : L('Canvia el pictograma', 'Cambia el pictograma'),
    `<div class="${add ? 'two' : ''}"><label class="fld"><span>${m ? L('Busca al llibre i a ARASAAC', 'Busca en el libro y en ARASAAC') : L('Busca a ARASAAC', 'Busca en ARASAAC')}${l1 !== UI ? ` (${langName(l1).toLowerCase()})` : ''}</span><input type="search" id="pq" data-in="pq" autocomplete="off" lang="${l1}" placeholder="${L('Per exemple', 'Por ejemplo')}: ${l1 === 'es' ? 'merienda' : 'berenar'}" value="${w ? esc(show(mainT(w, doc), 0, l1)) : ic ? esc(ic.n) : ''}"></label>
    ${add ? `<label class="fld"><span>${L('Text de la casella', 'Texto de la casilla')}</span><input id="pl" data-in="pl" autocomplete="off" maxlength="80"></label>${m ? `<label class="fld"><span>${L('Aspecte', 'Aspecto')}</span><select id="pa" data-in="pa">${aspSel(m)}</select></label>` : `<label class="fld"><span>${L('Categoria', 'Categoría')}</span><select id="pc" data-in="pc">${doc.cats.map((x, i) => `<option value="${i}"${i === o.ci ? ' selected' : ''}>${esc(catName(x, doc))}</option>`).join('')}</select></label>`}` : ''}</div><div class="res" id="pr"><p>${add ? L('Escriu una paraula i tria el símbol. També pots arrossegar aquí imatges teves.', 'Escribe una palabra y elige el símbolo. También puedes arrastrar aquí imágenes tuyas.') : ic ? L('Escriu una paraula per buscar-ne la imatge.', 'Escribe una palabra para buscar su imagen.') : L('Escriu una paraula per buscar-ne el símbol.', 'Escribe una palabra para buscar su símbolo.')}</p></div>`,
    `<button class="bt" data-act="pup">${add ? L('Afegeix imatges teves', 'Añade imágenes tuyas') : L('Posa-hi una imatge teva', 'Pon una imagen tuya')}</button>${add ? `<button class="bt" data-act="ptxt">${L('Afegeix només el text', 'Añade solo el texto')}</button>` : ''}<button class="bt" data-act="pnet">${L('Busca més a arasaac.org', 'Busca más en arasaac.org')}</button>${ic && ic.p ? `<button class="bt" data-act="picoff">${L('Treu la imatge triada', 'Quita la imagen elegida')}</button>` : ''}${o.hole === undefined ? '' : `<button class="bt" data-act="unhole">${L('Treu el blanc i avança les següents', 'Quita el hueco y adelanta las siguientes')}</button>`}`);
  $('#pq').focus(); $('#pq').select();
  try { await loadIndex(l1); if ((w || ic) && $('#pq') && $('#pq').value) runSearch(); } catch (e) { $('#pr').innerHTML = `<p>${L('No s’ha pogut carregar el cercador. Torna a obrir la pàgina.', 'No se ha podido cargar el buscador. Vuelve a abrir la página.')}</p>`; }
}
function runSearch() { const q = $('#pq').value; if (pk.wi === undefined && !pk.icon) bookHits(q); pkIds = search(q, doc.set.l1); pkN = 36; const t = esc(q.trim()); results(t ? L(`Cap resultat per a «${t}» a la llibreria. Prova-ho amb una altra paraula o busca-ho a arasaac.org.`, `Ningún resultado para «${t}» en la librería. Prueba con otra palabra o búscalo en arasaac.org.`) : L('Escriu una paraula i tria el símbol.', 'Escribe una palabra y elige el símbolo.')); }
function results(empty) {
  const r = $('#pr'); if (!r) return;
  const l = pkIds.slice(0, pkN), full = fullWords($('#pq').value, l, doc.set.l1); // a sota de cada pictograma, la paraula que es posarà a la casella
  r.innerHTML = bookRes() + (l.length ? l.map(i => `<button data-act="pp" data-v="${i}"><img alt="" data-src="${esc(JSON.stringify({ p: i }))}"><span>${esc(full.get(i) || picName(i, doc.set.l1))}</span></button>`).join('') + (pkIds.length > pkN ? `<p><button class="bt" data-act="pmore" style="display:inline">${L('Mostra’n més', 'Muestra más')} (${pkIds.length - pkN})</button></p>` : '') : `<p>${empty}</p>`);
  hydrate(r);
}
async function putWord(t, x) { // des del cercador
  if (pk.icon) { commit(() => { iconFor(pk.icon).p = x; }); dlg.close(); return panel(); }
  if (pk.wi !== undefined) { commit(() => setSrc(word(pk), x)); dlg.close(); return panel(); }
  if (pk.ci < 0) { const w = newWord(t, x); if (pk.asp) setAsp(doc.monos[~pk.ci], w, pk.asp); return addMono(pk, w); }
  if (await again(t)) toBook(newWord(t, x), t);
}
function toBook(w, t) {
  w.z = zN++; addTo(pk, w); fillSoon();
  toast(L(`S’ha afegit «${t}» a ${catName(doc.cats[pk.ci], doc)}`, `Se ha añadido «${t}» a ${catName(doc.cats[pk.ci], doc)}`)); panel(); const n = pageOf(locate(w)); if (n >= 0) goPage(n);
}
/* Text de la casella nova: el que s'ha escrit; si la paraula era a mig escriure, sencera. El que s'ha posat a mà a «Text de la casella» no es toca. */
const labelNow = id => { const t = $('#pl') ? $('#pl').value.trim() : '', l = doc.set.l1; return !lbTouched && fullWords(t, [id], l).get(id) || t || picName(id, l) || ''; };
async function takeFiles(fs, tgt) { // tgt: { ci, at o after }, { ci, wi } o { photo }
  fs = [...fs].filter(f => f.type.startsWith('image/')); if (!fs.length) return toast(L('Aquest fitxer no és una imatge.', 'Este archivo no es una imagen.'));
  if (tgt.photo) { const id = await readImage(fs[0]); if (id) { commit(() => { doc.pers.photo = id; }); panel(); } return !!id; }
  if (tgt.icon) { const id = await readImage(fs[0]); if (id) commit(() => { iconFor(tgt.icon).p = { u: id }; }); panel(); return !!id; }
  if (tgt.wi !== undefined) { const id = await readImage(fs[0]); if (id) commit(() => setSrc(word(tgt), { u: id })); if (!dlg.open) panel(); return !!id; }
  let n = 0; const lb = fs.length === 1 && dlg.open && dKind === 'pick' && $('#pl').value.trim(); // el text del diàleg només compta mentre és obert
  for (const f of fs) { const t = lb || fileLabel(f); if (tgt.ci >= 0 && !await again(t)) continue; const id = await readImage(f); if (id) { const x = { ...newWord(t, { u: id }), z: zN++ }; if (tgt.ci < 0) { if (tgt.asp) setAsp(doc.monos[~tgt.ci], x, tgt.asp); if (!await addMono(tgt, x)) continue; } else addTo(tgt, x); n++; } }
  if (n) { panel(); toast(n === 1 ? L('S’ha afegit la imatge', 'Se ha añadido la imagen') : L(`S’han afegit ${n} imatges`, `Se han añadido ${n} imágenes`)); const q = pageOf(locate(tgt.after)); if (q >= 0) goPage(q); } return n > 0;
}

/* Revisió de les traduccions */
let rvAll = false;
function review() {
  const { l1, l2 } = doc.set, n = nLack(); if (!n) rvAll = true;
  const li = [...doc.cats.keys(), ...monoOrder(doc).map(m => ~doc.monos.indexOf(m))].map(ci => { const c = bag(doc, ci); if (ci >= 0 && !c.on) return ''; const r = c.w.map((w, wi) => [w, wi]).filter(([w]) => !w.off && !w.b && mainT(w, doc) && (rvAll || lacks(w, doc))); return r.length ? `<h3>${esc(bagN(ci))}</h3><ul class="rv">${r.map(([w, wi]) => `<li>${srcOf(w) ? thumb(srcOf(w, bwOf(setOf(ci), c, w))) : '<span class="pic"></span>'}<span>${esc(mainT(w, doc))}</span><input data-in="rv" data-ci="${ci}" data-wi="${wi}" lang="${l2}" dir="auto" maxlength="80" value="${esc(secT(w, doc))}" aria-label="${esc(langName(l2) + ': ' + mainT(w, doc))}"></li>`).join('')}</ul>` : ''; }).join('');
  dialog('rev', `${langName(l1)} · ${langName(l2)}`, `<div class="seg" role="group" aria-label="${L('Paraules que es mostren', 'Palabras que se muestran')}"><button data-act="rvf" data-v="0" aria-pressed="${!rvAll}"${n ? '' : ' disabled'}>${L('Les que falten', 'Las que faltan')} (${n})</button><button data-act="rvf" data-v="1" aria-pressed="${rvAll}">${L('Totes', 'Todas')}</button></div>${li || `<p class="mut">${L('No falta cap traducció.', 'No falta ninguna traducción.')}</p>`}`);
}

/* ---------- buscar paraules al llibre ---------- */
let fnL = [], fnI = -1;
function findNow() {
  const q = plain($('#find').value), r = $('#fr'), all = []; fnL = []; fnI = -1; if (!q) return findShut();
  const word = new RegExp(`[\\s'/(]` + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  for (let ci = -doc.monos.length; ci < doc.cats.length; ci++) { const c = bag(doc, ci); c.w.forEach((w, wi) => {
    if (w.b) return; let n = 9;
    for (const x of [plain(mainT(w, doc)), plain(secT(w, doc))]) if (x) n = Math.min(n, x === q ? 0 : x.startsWith(q + ' ') || x.startsWith(q + '/') ? 1 : x.startsWith(q) ? 2 : word.test(x) ? 3 : q.length > 2 && x.includes(q) ? 4 : 9);
    if (n < 9) all.push([n, ci < 0 || c.on && !w.off ? 0 : 1, ci, wi, w]);
  }); }
  const far = a => mv.on ? a[2] >= 0 : a[2] < 0; // primer, el que hi ha a la vista oberta
  all.sort((a, b) => !!a[0] - !!b[0] || far(a) - far(b) || a[1] - b[1] || a[0] - b[0] || a[2] - b[2] || a[3] - b[3]); fnL = all.slice(0, 40);
  const v = esc($('#find').value.trim()), exact = all.some(a => a[0] < 2);
  r.innerHTML = (all.length ? `<p class="mut">${all.length === 1 ? L('1 resultat', '1 resultado') : all.length + L(' resultats', ' resultados')}</p>` : `<p>${L(`«${v}» no és al vocabulari.`, `«${v}» no está en el vocabulario.`)}</p>`)
    + fnL.map(([, off, ci, wi, w], i) => { const n = off || ci < 0 ? -1 : pageOf({ ci, wi }); return `<button role="option" id="fo${i}" aria-selected="false" data-act="found" data-v="${i}">${srcOf(w) ? thumb(srcOf(w, bwOf(setOf(ci), bag(doc, ci), w))) : '<span class="pic"></span>'}<span><b>${esc(mainT(w, doc))}</b>${secT(w, doc) ? ` <bdi>${esc(secT(w, doc))}</bdi>` : ''}<br><span class="mut"><i class="dot" style="background:${ci < 0 ? monoCol(doc, bag(doc, ci), w) || '#fff' : catColor(doc, doc.cats[ci])}"></i>${ci < 0 ? L('Monogràfic', 'Monográfico') + ' «' : ''}${esc(bagN(ci))}${ci < 0 ? '»' : off ? L(', ara no surt al llibre. Clica-hi per posar-l’hi.', ', ahora no sale en el libro. Haz clic para ponerla.') : n < 0 ? L(', al llibre', ', en el libro') : `, p. ${n + 1}`}</span></span></button>`; }).join('')
    + (exact || mv.on && !curM() ? '' : `<button class="bt sm" data-act="findadd">${L('Afegeix', 'Añade')} «${v}»</button>`);
  hydrate(r); r.hidden = false; $('#find').setAttribute('aria-expanded', 'true');
}
function findShut() { $('#fr').hidden = true; $('#find').setAttribute('aria-expanded', 'false'); $('#find').removeAttribute('aria-activedescendant'); }
function findPick(i) { fnI = i; $$('#fr [role=option]').forEach((b, n) => { b.setAttribute('aria-selected', n === i); if (n === i) b.scrollIntoView({ block: 'nearest' }); }); $('#find').setAttribute('aria-activedescendant', 'fo' + i); }
/* Va fins a la casella i la fa ressaltar una estona. */
function flash(s) {
  const n = pageOf(s), w = word(s); if (n < 0) return; const c = pages[n].cells.find(c => c.it === w), sec = secOf(n), b = $('#pages');
  const y = sec.offsetTop - b.offsetTop + (c.y + c.h / 2) * sec.firstChild.offsetHeight / pages[n].H - b.clientHeight / 2; b.scrollTo({ top: y, behavior: Math.abs(y - b.scrollTop) > 4000 || calm.matches ? 'auto' : 'smooth' });
  sec._d = 1; draw(sec); const el = tiles.get('w' + w.z); if (!el) return; $$('.c.hit').forEach(x => x.classList.remove('hit')); void el.offsetWidth; el.classList.add('hit'); clearTimeout(el._f); el._f = setTimeout(() => el.classList.remove('hit'), 4200);
}
function found(i) {
  const f = fnL[i]; if (!f) return; const [, off, ci, wi, w] = f, s = { ci, wi }; findShut(); if (document.body.dataset.view !== 'pages') setView('pages');
  if (off) { commit(() => { w.off = 0; doc.cats[ci].on = 1; }, '', true); panel(); toast(L(`«${mainT(w, doc)}» torna a sortir al llibre`, `«${mainT(w, doc)}» vuelve a salir en el libro`)); }
  if (av.on) { if (!avShow(s)) toast(L('Aquesta paraula no surt a cap tauler.', 'Esta palabra no sale en ningún tablero.')); return; }
  if (ci < 0) { if (curM() !== doc.monos[~ci]) goView('mono', doc.monos[~ci].id); } else if (mv.on) goView('book'); flash(locate(w));
}

/* ---------- documents ---------- */
const EXT = '.cace', NN = () => L('Sense nom', 'Sin nombre');
const FSA = () => !DL && !!self.showSaveFilePicker && self.top === self, TYPES = () => [{ description: L('Document del Generador CACE', 'Documento del Generador CACE'), accept: { 'application/x-cace': [EXT] } }];
const fileBlob = d => new Blob([JSON.stringify({ app: 'Generador CACE', ...pack(d) })], { type: 'application/x-cace' });
async function useDoc(d, o = {}) {
  if (saveT) await keep(); doc = mark(d); sel = null; const solo = d.solo; delete d.solo; Object.assign(mv, { id: solo && d.monos.length === 1 ? d.monos[0].id : '', tab: 'mono', ask: '', y: 0, f: '', nf: '' }); if (solo) { av.on = false; mv.on = true; avTabs(); } Object.assign(av, { id: 'home', back: [], bar: [], core: '' }); undoS = []; redoS = []; lastKey = ''; open.clear(); fileH = o.h || null; onDisk = !!o.disk; dirty = !!o.dirty;
  try { await prepare(doc); } catch (e) { console.warn(e); }
  $('#name').value = d.name; status(); refresh(); panel(); $('#pages').scrollTop = 0; if (av.on) avPrep();
}
async function saveDoc(as) {
  if (FSA()) {
    try {
      if (!fileH || as) fileH = await showSaveFilePicker({ suggestedName: fname(doc.name || NN()) + EXT, types: TYPES() });
      const w = await fileH.createWritable(); await w.write(fileBlob(doc)); await w.close(); named(fileH.name); return done_();
    } catch (e) { if (e.name === 'AbortError') return; console.warn(e); fileH = null; if (e.name === 'NotAllowedError') return toast(L('El navegador no ha donat permís per desar-hi.', 'El navegador no ha dado permiso para guardar ahí.')); }
  }
  if (!doc.name || as) { dialog('name', L('Desa el document', 'Guarda el documento'), `<label class="fld"><span>${L('Nom', 'Nombre')}</span><input id="sn" maxlength="70" autocomplete="off" value="${esc(doc.name)}"></label>`, `<button class="bt pri" data-act="savename">${L('Desa', 'Guarda')}</button>`); $('#sn').focus(); return; }
  if (await saveFile({ name: fname(doc.name) + EXT + (DL ? '.json' : ''), blob: fileBlob(doc) })) done_();
}
const named = n => { doc.name = n.replace(/\.(json)$/i, '').replace(/\.cace$/i, '').slice(0, 70); $('#name').value = doc.name; };
const done_ = () => { dirty = false; onDisk = true; status(); clearTimeout(saveT); keep(); toast(L(`S’ha desat «${doc.name}»`, `Se ha guardado «${doc.name}»`)); };
async function readDoc(f) { try { const d = clean(JSON.parse(await f.text())); d.name = d.name || f.name.replace(/\.(cace|json)/gi, ''); return d; } catch (e) { toast(L('Aquest fitxer no és un document del Generador CACE.', 'Este archivo no es un documento del Generador CACE.')); return null; } }
async function openFile(f, h) { const d = await readDoc(f); if (!d) return; d.id = uid(); d.name = f.name.replace(/\.json$/i, '').replace(/\.cace$/i, '').slice(0, 70); await useDoc(d, { h, disk: true }); hideResume(); if (dlg.open) dlg.close(); }
let onDoc = null;
async function askDoc(fn) {
  if (FSA() && self.showOpenFilePicker) { try { const [h] = await showOpenFilePicker({ types: [{ description: 'Generador CACE', accept: { 'application/x-cace': [EXT], 'application/json': ['.json'] } }] }); return fn(await h.getFile(), /\.cace$/i.test(h.name) ? h : null); } catch (e) { if (e.name === 'AbortError') return; } }
  onDoc = fn; $('#json').value = ''; $('#json').click();
}
let armed = '', impD = null;
const when = t => new Date(t).toLocaleString(UI, { dateStyle: 'medium', timeStyle: 'short' });
async function recents() {
  if (saveT) await keep(); const l = await allDocs();
  dialog('rec', L('Documents recents', 'Documentos recientes'), `<p class="mut">${L('L’app guarda aquí, en aquest navegador, els últims documents en què has treballat. Per tenir-los segurs, desa’ls com a fitxer .cace.', 'La app guarda aquí, en este navegador, los últimos documentos en los que has trabajado. Para tenerlos seguros, guárdalos como archivo .cace.')}</p><ul class="vl">${l.map(d => `<li class="${d.id === doc.id ? 'cur' : ''}"><div><b>${esc(d.name || NN())}</b><br><span class="mut">${d.set.cols}×${d.set.rows}${d.set.mode === 'escacs' ? L(' en escacs', ' en ajedrez') : ''}, ${when(d.at)}</span></div>${d.id === doc.id ? `<span class="mut">${L('Obert', 'Abierto')}</span>` : `<button class="bt sm" data-act="ro" data-v="${esc(d.id)}">${L('Obre', 'Abre')}</button>`}<button class="bt sm bad" data-act="rx" data-v="${esc(d.id)}">${armed === d.id ? L('Segur? Treu-lo', '¿Seguro? Quítalo') : L('Treu', 'Quita')}</button></li>`).join('') || `<li>${L('Encara no n’hi ha cap.', 'Aún no hay ninguno.')}</li>`}</ul>`);
}
const hideResume = () => { $('#resume').hidden = true; };

/* Exportació. xs diu què s'exporta: tot ('all'), només el llibre ('book'), només els monogràfics ('monos') o només el que hi ha obert ('one'). */
let xf = 'pdf', xs = 'all', xHow = 'add', xArial = 1, outFile = null;
const MIME = { pdf: 'application/pdf', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip: 'application/zip' };
const FMT = () => ({ pdf: ['PDF', L('El més fidel i el millor per imprimir.', 'El más fiel y el mejor para imprimir.')], pptx: ['PowerPoint', L('Una diapositiva per pàgina. Tot es pot moure i editar.', 'Una diapositiva por página. Todo se puede mover y editar.')], docx: ['Word', L('Editable, amb caselles que mai no canvien de mida.', 'Editable, con casillas que nunca cambian de tamaño.')], grd: ['Asterics AAC', L('Taulers per a un comunicador electrònic.', 'Tableros para un comunicador electrónico.')], zip: [L('Tots els formats, en un ZIP', 'Todos los formatos, en un ZIP'), L('PDF, PowerPoint, Word, Asterics AAC i el document .cace, organitzats en carpetes.', 'PDF, PowerPoint, Word, Asterics AAC y el documento .cace, organizados en carpetas.')] });
const openM = () => curM() || av.on && doc.monos.find(m => m.id === avBoard().mono) || null; // el monogràfic que es veu ara
function xScope() { const l = monoOrder(doc).map(m => m.id), m = xs === 'one' && openM(); return !l.length || xs === 'book' ? { book: 1, monos: [] } : m ? { book: 0, monos: [m.id] } : { book: xs === 'monos' ? 0 : 1, monos: l }; }
const docN = () => doc.name || bookTitle(doc), xName = sc => sc.book ? docN() : sc.monos.length === 1 ? monoN(doc.monos.find(m => m.id === sc.monos[0])) : (doc.name ? doc.name + ' - ' : '') + L('Monogràfics', 'Monográficos');
function exportDlg() {
  outFile = null; const s = doc.set, sc = xScope(), n = s.l2 && s.l2 !== s.l1 ? nLack(sc) : 0, m = openM(), sw = (k, l, on, act) => `<div class="row"><span id="x-${k}">${l}</span><button class="sws" role="switch" aria-labelledby="x-${k}" aria-checked="${!!on}" data-act="${act}" data-k="${k}"></button></div>`;
  const now = sc.monos.length && !sc.book ? sc.monos.length === 1 && m && xs === 'one' ? 'one' : 'monos' : sc.monos.length ? 'all' : 'book', opts = [['all', L('Tot', 'Todo')], ['book', L('Només el llibre', 'Solo el libro')], ['monos', L('Només els monogràfics', 'Solo los monográficos')], ...(m ? [['one', L('Només', 'Solo') + ' «' + esc(monoN(m)) + '»']] : [])];
  const pgs = sc.monos.length && (sc.book || sc.monos.length > 1) && xf === 'pptx' && new Set([...(sc.book ? [s] : []), ...sc.monos.map(id => mset(doc, doc.monos.find(m => m.id === id)))].map(S => S.size + S.ori)).size > 1;
  dialog('exp', L('Exporta', 'Exporta'), `${doc.monos.length ? `<div class="seg wr" role="group" aria-label="${L('Què s’exporta', 'Qué se exporta')}">${opts.map(([v, t]) => `<button data-act="xs" data-v="${v}" aria-pressed="${now === v}">${t}</button>`).join('')}</div>` : ''}<div class="fmt" role="group" aria-label="${L('Format del fitxer', 'Formato del archivo')}">${Object.entries(FMT()).map(([k, [n, d]]) => `<button data-act="xf" data-v="${k}" aria-pressed="${xf === k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
    ${xf === 'grd' ? astExp(sc) : `${xf === 'zip' ? zipTree(sc) : ''}${n ? `<p class="mut">${L(`Falten ${n} traduccions: aquestes caselles sortiran només en ${langName(s.l1).toLowerCase()}.`, `Faltan ${n} traducciones: esas casillas saldrán solo en ${langName(s.l1).toLowerCase()}.`)}</p>` : ''}
    ${xf === 'pdf' && sc.book ? `<h3>${L('Pàgines per full', 'Páginas por hoja')}</h3>${seg('impose', [[1, L('Una', 'Una')], [2, L('Dues de costat', 'Dos en paralelo')], [3, L('Llibret per plegar', 'Librito para plegar')]], L('Pàgines per full', 'Páginas por hoja'))}${s.impose === 3 ? `<p class="mut">${L('Imprimeix a doble cara, girant pel costat curt. Després plega els fulls pel mig i grapa’ls.', 'Imprime a doble cara, girando por el lado corto. Después pliega las hojas por la mitad y grápalas.')}</p>` : ''}${s.impose > 1 && sc.monos.length ? `<p class="mut">${L('Els monogràfics van al final, cadascun en un full.', 'Los monográficos van al final, cada uno en una hoja.')}</p>` : ''}` : xf === 'pdf' ? '' : sw('arial', xf === 'zip' ? L('Al PowerPoint i al Word, lletra Arial, que és a tots els ordinadors', 'En PowerPoint y Word, letra Arial, que está en todos los ordenadores') : L('Fes servir la lletra Arial, que és a tots els ordinadors', 'Usa la letra Arial, que está en todos los ordenadores'), xArial, 'xar')}
    ${pgs ? `<p class="mut">${L('Un PowerPoint només pot tenir una mida de diapositiva: les pàgines d’una altra mida hi surten centrades. Per tenir cada monogràfic a la seva mida, exporta’l sol o tria el ZIP.', 'Un PowerPoint solo puede tener un tamaño de diapositiva: las páginas de otro tamaño salen centradas. Para tener cada monográfico a su tamaño, expórtalo solo o elige el ZIP.')}</p>` : ''}
    ${sw('hd', L('Baixa els pictogrames d’ARASAAC en alta resolució', 'Descarga los pictogramas de ARASAAC en alta resolución'), s.hd, 'xhd')}<p class="mut">${L('Cal connexió a internet. Si no n’hi ha, es fan servir els de la llibreria de l’app, que tenen 192 píxels.', 'Hace falta conexión a internet. Si no hay, se usan los de la librería de la app, que tienen 192 píxeles.')}</p><div id="xp" role="status"></div>`}`,
    `<button class="bt pri" data-act="xgo">${L('Crea el fitxer', 'Crea el archivo')} ${xf === 'zip' ? 'ZIP' : FMT()[xf][0]}</button>`);
}
const xFile = (f, sc, d, st, sg) => ({ pdf: makePDF, pptx: makePPTX, docx: makeDOCX }[f])(d, scopePages(d, sc, { out: 1, arial: f !== 'pdf' && xArial }), st, sg);
async function runExport() {
  const go = $('[data-act=xgo]'), box = $('#xp'); go.disabled = true; $$('.fmt button,.seg button,.sws', dlg).forEach(b => b.disabled = true);
  ctl = new AbortController(); const sg = ctl.signal, sc = xScope(); hdOK = hdOK || null;
  box.innerHTML = `<progress max="1" value="0" aria-label="${L('Progrés', 'Progreso')}"></progress><p id="xs">${L('Preparant les imatges…', 'Preparando las imágenes…')}</p>`; let t = 0;
  const st = (d, n) => { const now = Date.now(); if (now - t > 80 || d === n) { t = now; $('progress', box).value = d / n; $('#xs').textContent = d < n ? L(`Preparant les imatges: ${d} de ${n}`, `Preparando las imágenes: ${d} de ${n}`) : L('Muntant el fitxer…', 'Montando el archivo…'); } };
  const part = (d, n, name) => { $('progress', box).value = d / n; $('#xs').textContent = L(`Fitxer ${d + 1} de ${n}: ${name}`, `Archivo ${d + 1} de ${n}: ${name}`); };
  try {
    await prepare(doc); const d = { ...doc, name: xName(sc) };
    const r = xf === 'zip' ? await makeZip(sc, part, sg) : xf === 'grd' ? await toGrd(doc, st, sg, sc, sc.book ? doc.set.aHow : xHow) : await xFile(xf, sc, d, st, sg); if (!r || sg.aborted) return;
    outFile = { name: fname(d.name) + (xf === 'grd' ? (doc.set.ast === 'stg' ? ' ST-G' : '') + (DL ? '.grd.txt' : '.grd') : '.' + xf), blob: new Blob([r.data], { type: MIME[xf] || (DL ? 'text/plain' : 'application/octet-stream') }) };
    const mb = (outFile.blob.size / 1048576).toLocaleString(UI, { maximumFractionDigits: 1 }), one = r.sheets === 1, un = xf === 'zip' ? (one ? L('fitxer', 'archivo') : L('fitxers', 'archivos')) : xf === 'grd' ? (one ? L('tauler', 'tablero') : L('taulers', 'tableros')) : xf === 'pptx' ? (one ? L('diapositiva', 'diapositiva') : L('diapositives', 'diapositivas')) : xf === 'pdf' && doc.set.impose > 1 && sc.book ? L('fulls', 'hojas') : one ? L('pàgina', 'página') : L('pàgines', 'páginas');
    box.innerHTML = `<p><b>${L('El fitxer és a punt.', 'El archivo está listo.')}</b> ${r.sheets} ${un}, ${mb} MB.</p>${r.low && doc.set.hd ? `<p class="mut">${r.hd ? r.low + L(' pictogrames no s’han pogut baixar i van', ' pictogramas no se han podido descargar y van') : L('No s’ha pogut arribar a arasaac.org: els pictogrames van', 'No se ha podido llegar a arasaac.org: los pictogramas van')} ${L('en resolució normal', 'en resolución normal')}.</p>` : ''}${r.lost ? `<p class="mut">${L(`Falten ${r.lost} imatges que no s’han pogut carregar.`, `Faltan ${r.lost} imágenes que no se han podido cargar.`)}</p>` : ''}`;
    go.outerHTML = `<button class="bt pri" data-act="xsave">${L('Desa el fitxer', 'Guarda el archivo')}</button>`; $('[data-act=xsave]').focus(); if (!self.claude) saveFile(outFile);
  } catch (e) { if (!sg.aborted) { console.error(e); box.innerHTML = `<p>${L('No s’ha pogut crear el fitxer. Torna-ho a provar.', 'No se ha podido crear el archivo. Vuelve a probar.')}</p>`; go.disabled = false; } }
  finally { ctl = null; pages = viewPages(); $$('.fmt button,.seg button,.sws', dlg).forEach(b => b.disabled = false); }
}
/* El ZIP: el document, el llibre, un joc de fitxers per a cada monogràfic, dins de la seva carpeta, i els taulers d'Asterics en els dos formats. Dona la llista de [camí, com es crea]. */
function zipPlan(sc) {
  const top = fname(xName(sc)), used = new Set(), uniq = p => { let q = p, n = 2; while (used.has(q.toLowerCase())) q = `${p} (${n++})`; used.add(q.toLowerCase()); return q; }, l = [], ms = sc.monos.map(id => doc.monos.find(m => m.id === id)), solo = !sc.book && ms.length === 1;
  const add = (p, f, s, name) => l.push([p + '.' + f, (st, sg) => xFile(f, s, { ...doc, name }, st, sg)]), cace = (p, d) => l.push([p + EXT, async () => ({ data: new Uint8Array(await fileBlob(d()).arrayBuffer()) })]), grd = (p, ast, s, how) => l.push([p + '.grd', (st, sg) => toGrd({ ...doc, set: { ...doc.set, ast } }, st, sg, s, how)]);
  cace(`${top}/${top}`, () => sc.book ? sc.monos.length ? doc : { ...doc, monos: [], folds: [] } : soloDoc(doc, ms));
  if (sc.book) for (const f of ['pdf', 'pptx', 'docx']) add(`${top}/${L('Llibre', 'Libro')}/${top}`, f, { book: 1, monos: [] }, docN());
  const M = solo ? top : `${top}/${L('Monogràfics', 'Monográficos')}`, dirs = new Map(doc.folds.map(f => [f.id, null]));
  if (ms.length > 1) add(uniq(`${M}/${L('Tots els monogràfics', 'Todos los monográficos')}`), 'pdf', { book: 0, monos: sc.monos }, xName(sc));
  for (const m of ms) {
    const f = !solo && m.f && doc.folds.find(f => f.id === m.f); if (f && !dirs.get(f.id)) dirs.set(f.id, uniq(`${M}/${fname(foldN(f))}`)); const p = solo ? `${top}/${top}` : uniq(`${f ? dirs.get(f.id) : M}/${fname(monoN(m))}`), one = { book: 0, monos: [m.id] };
    for (const f of ['pdf', 'pptx', 'docx']) add(p, f, one, monoN(m)); grd(p, doc.set.ast, one, 'add'); if (!solo) cace(p, () => soloDoc(doc, [m]));
  }
  if (!solo) for (const [ast, n] of [['normal', 'CACE'], ['stg', 'CACE ST-G']]) grd(`${top}/Asterics AAC/${top} (${n})`, ast, sc, sc.book ? doc.set.aHow : 'add');
  return l;
}
const zipTree = sc => { const l = zipPlan(sc).map(x => x[0].split('/').slice(1)), m = new Map(); for (const p of l) { const d = p.slice(0, -1).join(' / '), [n, x] = [p[p.length - 1].replace(/\.\w+$/, ''), p[p.length - 1].split('.').pop()]; if (!m.has(d)) m.set(d, new Map()); const f = m.get(d); f.set(n, [...(f.get(n) || []), x]); } return `<details class="tree"><summary>${L(`${l.length + 1} fitxers, en carpetes`, `${l.length + 1} archivos, en carpetas`)}</summary><ul>${[...m].map(([d, f]) => `<li>${d ? `<b>${esc(d)}</b>` : ''}<ul>${[...f].map(([n, x]) => `<li>${esc(n)} <span class="mut">${x.join(', ')}</span></li>`).join('')}</ul></li>`).join('')}</ul></details>`; };
async function makeZip(sc, part, sg) {
  const l = zipPlan(sc), top = l[0][0].split('/')[0], files = [], r = { hd: 0, low: 0, lost: 0 };
  for (const [i, [p, make]] of l.entries()) {
    part(i, l.length, p.split('/').slice(1).join('/')); await new Promise(ok => setTimeout(ok)); const x = await make(() => {}, sg); if (!x || sg.aborted) return null;
    files.push([p, x.data instanceof Blob ? new Uint8Array(await x.data.arrayBuffer()) : typeof x.data === 'string' || x.data instanceof Uint8Array ? x.data : new Uint8Array(x.data)]); for (const k in r) r[k] = Math.max(r[k], x[k] || 0);
  }
  files.push([`${top}/${L('LLEGEIX-ME', 'LEEME')}.txt`, zipNote(l.map(x => x[0]))]); const t = new Date(); return { data: await zip(files, t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate(), t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1), sheets: files.length, ...r };
}
const zipNote = l => { const add = doc.set.aHow === 'add'; return ['Generador CACE', APP, '', L('Què hi ha en aquesta carpeta', 'Qué hay en esta carpeta'), ...l.map(p => '- ' + p.split('/').slice(1).join('/')), '',
  L('.cace: document per obrir-lo o importar-lo amb el Generador CACE.', '.cace: documento para abrirlo o importarlo con el Generador CACE.'), L('.grd: taulers per a Asterics AAC.', '.grd: tableros para Asterics AAC.'), ...(l.some(p => /\/Asterics AAC\//.test(p)) ? ['', `${L('Els fitxers de la carpeta «Asterics AAC» són per', 'Los archivos de la carpeta «Asterics AAC» son para')} ${l.some(p => /\/(Llibre|Libro)\//.test(p)) && !add ? L('a un comunicador nou. Restaurar-los esborra tot el que hi hagi en aquell usuari.', 'un comunicador nuevo. Restaurarlos borra todo lo que haya en ese usuario.') : L('afegir-los a un comunicador que ja existeix («Importar dades personalitzades»).', 'añadirlos a un comunicador que ya existe («Importar tablero/s»).')}`] : []), ...(l.some(p => /\.grd$/.test(p) && !/\/Asterics AAC\//.test(p)) ? [L('Els .grd de cada monogràfic són per afegir-los a un comunicador que ja existeix («Importar dades personalitzades»).', 'Los .grd de cada monográfico son para añadirlos a un comunicador que ya existe («Importar tablero/s»).')] : []), '', tx(doc).cite, ''].join('\r\n'); };
const fname = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'CACE';
const DL = self.claude && claude.use ? claude.use('downloads').catch(() => null) : null; // dins de Claude, els fitxers es desen amb el seu permís
async function saveFile({ name, blob }) { // diu si s'ha desat
  if (DL) {
    const d = await DL; if (!d) { toast(L('Aquí no es poden desar fitxers. Fes servir l’app des de la carpeta baixada.', 'Aquí no se pueden guardar archivos. Usa la app desde la carpeta descargada.')); return false; }
    try { await d.save({ filename: name, data: blob }); return true; } catch (e) { if (!/declin|cancel/i.test(`${e && (e.code || e.name)} ${e && e.message}`)) toast(L('No s’ha pogut desar el fitxer. Torna-ho a provar.', 'No se ha podido guardar el archivo. Vuelve a probar.')); return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}

/* ---------- accions ---------- */
const lim = { cols: [1, 10], rows: [1, 12], ...ALIM }, num = v => v !== '' && !isNaN(v) ? +v : v;
const setLang = async (k, v) => { try { await loadLang(k === 'l2' ? v : 'es'); const t = { ...doc, set: { ...doc.set, [k]: v } }; await prepare(t); } catch (e) { return toast(L('No s’ha pogut carregar l’idioma.', 'No se ha podido cargar el idioma.')); } commit(() => { doc.set[k] = v; if (doc.set.l2 === doc.set.l1) doc.set.l2 = ''; }); if (av.on) avPrep(); panel(); fillSoon(); };
const orderCats = fn => { const s = sel && word(sel); commit(fn); if (s) sel = locate(s); };
const ACT = {
  undo: () => travel(undoS, redoS), redo: () => travel(redoS, undoS), menu: () => menu($('#menu').hidden),
  view: d => setView(d.v), tab: d => { if (mv.on) mv.tab = d.v; else tab = d.v; sel = null; av.core = ''; if (av.on) avDraw(); markSel(); panel(); $('#panel').scrollTop = 0; setView('edit'); },
  zoom: d => { if (curM()) { mv.z = Math.max(.4, Math.min(3, mv.z * (d.d > 0 ? 1.25 : .8))); return mvZoom(); } zoom = Math.max(220, Math.min(1500, zoom * (d.d > 0 ? 1.25 : .8))); setZoom(); },
  info: () => dialog('info', 'Sobre el Generador CACE', infoHTML()),
  theme: () => { setTheme(tema() === 'fosc' ? 'clar' : 'fosc'); head(); status(); $('[data-act=theme]').focus(); },
  ui: d => { UI = d.v; ls.set('gcace-ui', UI); head(); avTabs(); mvDraw(); resumeBar(); novaBar(); status(); panel(); if (!dirty && !onDisk && doc.set.l1 !== UI) { doc.set.l1 = UI; } secs.forEach(s => { s._d = 1; }); refresh(); panel(); $(`[data-act=ui][data-v=${UI}]`).focus(); },
  sw: d => { commit(() => { const S = SS(d.k); S[d.k] = S[d.k] ? 0 : 1; }); panel(); },
  set: d => { if (d.k === 'l1') return setLang('l1', d.v); commit(() => { SS(d.k)[d.k] = num(d.v); }); dKind === 'exp' ? exportDlg() : panel(); },
  step: d => { commit(() => { if (d.k[0] === 'x') { const c = doc.cats[+d.k.slice(1)]; c.extra = Math.max(0, Math.min(20, (c.extra || 0) + +d.d)); } else if (SS(d.k) !== doc.set) regrid(curM(), d.k, curM().set[d.k] + +d.d); else doc.set[d.k] = Math.max(lim[d.k][0], Math.min(lim[d.k][1], doc.set[d.k] + +d.d)); }); panel(); },
  tpl: d => { commit(() => Object.assign(doc.set, TPL()[d.v])); panel(); }, review: () => { rvAll = false; review(); }, rvf: d => { rvAll = !!+d.v; review(); },
  cats: d => { commit(() => doc.cats.forEach(c => { c.on = +d.v; })); panel(); }, caton: d => { commit(() => { doc.cats[d.ci].on ^= 1; }); panel(); },
  org: d => { const s = sel && word(sel), had = av.on && av.id; commit(() => regroup(doc, +d.v)); if (s) sel = locate(s); if (had && !av.B.some(b => b.id === had)) avGo('home', true); panel(); markSel(); },
  noves: addNoves,
  resetord: () => { flipCats(() => { orderCats(() => { doc.cats = doc.cats.map((c, i) => [c, baseOrd(c), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); }); panel(); }); },
  all: d => { commit(() => doc.cats[d.ci].w.forEach(w => { if (+d.v) w.off = 1; else delete w.off; })); panel(); },
  bw: d => { commit(() => bwAll(doc, +d.v)); panel(); }, cbw: d => { commit(() => bwCatTo(doc, doc.cats[d.ci], +d.v)); panel(); },
  hid: d => { commit(() => doc.cats[d.ci].w.forEach(w => { if (+d.v) w.h = 1; else delete w.h; })); panel(); },
  newcat: () => { const id = uid(); filter = ''; commit(() => doc.cats.push({ id, tr: { [doc.set.l1]: doc.set.l1 === 'es' ? 'Categoría nueva' : 'Categoria nova' }, p: 6892, c0: '#A8DDD0', c1: '#A8DDD0', on: 1, a: 1, w: [] })); open.add(id); panel(); const i = $(`[data-in=catn][data-ci="${doc.cats.length - 1}"]`); i.scrollIntoView({ block: 'center' }); i.focus(); i.select(); goPage(pages.findIndex(p => p.ci === doc.cats.length - 1)); },
  delcat: d => { commit(() => { const c = doc.cats[d.ci]; for (const m of doc.monos) for (const w of m.w) if (w.c === c.id) { delete w.c; if (w.col === undefined && m.set.key === 'llibre') w.col = catColor(doc, c); } doc.cats.splice(+d.ci, 1); }); panel(); toast(L('S’ha eliminat la categoria. Ho pots desfer.', 'Se ha eliminado la categoría. Lo puedes deshacer.')); }, nocol: d => { commit(() => { delete doc.cats[d.ci].col; }); panel(); },
  add: d => picker({ ci: +d.ci }), word: d => { const s = { ci: +d.ci, wi: +d.wi }; av.core = ''; if (av.on) { select(s); avShow(s); } else select(s, true); },
  ...AACT, ...IACT, ...MACT, picoff: () => { commit(() => { delete iconFor(pk.icon).p; }); dlg.close(); panel(); }, unsel: () => { av.core = ''; select(null); if (av.on) avDraw(); }, chg: () => picker({ ...sel }), up: () => { const s = { ...sel }; askFiles(false, f => takeFiles(f, s)); },
  wsw: d => { commit(() => { const w = word(sel), c = bag(doc, sel.ci), S = setOf(sel.ci); if (d.k === 'bw') setBw(w, bwOf(S, c, w) ? 0 : 1, bwCat(S, c)); else if (w[d.k]) delete w[d.k]; else w[d.k] = 1; }, '', d.k === 'g' || d.k === 'np'); panel(); }, mv: d => { const at = nextTo(d.d), n = pageOf(sel); if (!at) return; move({ ...sel }, sel.ci, at); if (av.on) { if (avBoard().q !== at[0]) avShow(sel); } else if (pageOf(sel) !== n) goPage(pageOf(sel)); },
  use2: () => { const w = word(sel); commit(() => setT(w, doc.set.l2, tr(doc.set.l2, idxOf(w)))); panel(); },
  addafter: () => picker({ ci: sel.ci, after: word(sel) }), blankafter: () => { commit(() => bag(doc, sel.ci).w.splice(sel.wi + 1, 0, { ...hole(gridOf(sel.ci)), b: 2 }), '', true); panel(); },
  reset: () => { commit(() => { const w = word(sel), { t, ...b } = baseOf(w); setSrc(w, b); delete w.off; delete w.tr; delete w.au; }); panel(); },
  rm: () => { const w = word(sel); commit(() => { if (w.k && sel.ci >= 0) offOn(doc.cats[sel.ci], w, 1); else leave(sel.ci, w); sel = null; }, '', true); panel(); toast(L('S’ha tret la casella. Ho pots desfer.', 'Se ha quitado la casilla. Lo puedes deshacer.')); },
  rmkeep: () => { const w = word(sel), c = bag(doc, sel.ci), S = gridOf(sel.ci); commit(() => { if (w.k && sel.ci >= 0) { w.off = 1; c.w.splice(sel.wi + 1, 0, hole(S)); } else trade(c.w, sel.wi, hole(S)); tidy(c, S); sel = null; }, '', true); panel(); toast(L('S’ha tret la casella i el lloc ha quedat en blanc. Ho pots desfer.', 'Se ha quitado la casilla y el hueco ha quedado en blanco. Lo puedes deshacer.')); },
  unhole: () => { const { ci, hole: i } = pk; dlg.close(); commit(() => { pluck(bag(doc, ci).w, i); tidy(bag(doc, ci), gridOf(ci)); }, '', true); panel(); },
  noholes: d => { commit(() => { const l = doc.cats[d.ci].w; for (let i = l.length - 1; i >= 0; i--) if (l[i].b) pluck(l, i); }, '', true); panel(); },
  photo: () => askFiles(false, f => takeFiles(f, { photo: 1 })), nophoto: () => { commit(() => { delete doc.pers.photo; }); panel(); },
  close: () => dlg.close(), export: () => { xs = mv.on ? curM() ? 'one' : 'monos' : 'all'; exportDlg(); },
  pp: d => { const id = +d.v; putWord(labelNow(id), { p: id }); }, pmore: () => { pkN += 60; const y = $('.db', dlg).scrollTop; results(''); $('.db', dlg).scrollTop = y; },
  ptxt: () => { const t = ($('#pl').value || $('#pq').value).trim(); if (!t) return $('#pl').focus(); putWord(t, { x: 1 }); },
  pup: () => askFiles(pk.wi === undefined, async f => { if (await takeFiles(f, pk) && pk.wi !== undefined) dlg.close(); }),
  pnet: async (d, b) => {
    const q = $('#pq').value.trim(), l = doc.set.l1; if (!q) return $('#pq').focus(); b.disabled = true;
    try { await loadIndex(l); const ids = await searchOnline(q, l); pkIds = [...new Set([...ids, ...search(q, l)])]; pkN = 60; results(L(`ARASAAC no té cap pictograma per a «${esc(q)}».`, `ARASAAC no tiene ningún pictograma para «${esc(q)}».`)); } catch (e) { toast(L('Ara mateix no es pot arribar a arasaac.org.', 'Ahora mismo no se puede llegar a arasaac.org.')); } b.disabled = false;
  },
  new: async () => { const was = dirty; await useDoc(newDoc()); hideResume(); if (was) toast(L('El document anterior és a «Documents recents».', 'El documento anterior está en «Documentos recientes».')); },
  open: () => askDoc(openFile), save: () => saveDoc(false), saveas: () => saveDoc(true), savename: () => { const v = $('#sn').value.trim(); if (!v) return $('#sn').focus(); doc.name = v; $('#name').value = v; dlg.close(); saveFile({ name: fname(v) + EXT + (DL ? '.json' : ''), blob: fileBlob(doc) }).then(ok => { if (ok) done_(); }); },
  found: d => found(+d.v), findadd: () => { const q = $('#find').value.trim(); findShut(); const p = pages[+$('#goto').value] || {}, ci = curM() ? ~doc.monos.indexOf(curM()) : p.kind === 'cat' ? p.ci : doc.cats.length - 1; picker({ ci }).then(() => { const i = $('#pq'); i.value = q; $('#pl').value = q; runSearch(); }); },
  recent: () => { armed = ''; recents(); }, ro: async d => { const x = await getDoc(d.v); if (x) { await useDoc(clean(x), { dirty: true }); hideResume(); dlg.close(); } },
  rx: async d => { if (armed !== d.v) { armed = d.v; return recents(); } armed = ''; await delDoc(d.v); recents(); },
  resume: async d => { hideResume(); const x = await getDoc(d.v); if (x) useDoc(clean(x), { dirty: true }); }, noresume: hideResume,
  import: () => askDoc(async f => {
    const d = await readDoc(f); if (!d) return; await loadLang(d.set.l2).catch(() => {}); impD = d;
    dialog('imp', L('Importa categories', 'Importa categorías'), `<p class="mut">${L(`S’afegiran al final del document que tens obert, amb les seves paraules i imatges.`, `Se añadirán al final del documento que tienes abierto, con sus palabras e imágenes.`)}</p><ul class="wl">${d.cats.map((c, i) => `<li><input type="checkbox" id="im${i}" value="${i}"${c.a ? ' checked' : ''}><span class="dot" style="background:${catColor(d, c)}"></span><label for="im${i}">${esc(catName(c, d))}</label><span class="mut">${c.w.filter(w => !w.off && !w.b).length}</span></li>`).join('')}</ul>`, `<button class="bt pri" data-act="impgo">${L('Importa les marcades', 'Importa las marcadas')}</button>`);
  }),
  impgo: () => {
    const l = $$('.db input:checked', dlg).map(i => impD.cats[+i.value]); if (!l.length) return; Object.assign(doc.imgs, impD.imgs);
    commit(() => l.forEach(c => { const o = JSON.parse(JSON.stringify(c)), t = o.tr || {}; for (const k of ['ca', 'es', doc.set.l2]) { const x = k && catT(c, k); if (x) t[k] = x; } setBw(o, bwCat(impD.set, c), doc.set.bw); doc.cats.push({ ...o, id: uid(), tr: t, a: 1, on: 1, w: o.w.map(w => ({ ...w, z: zN++ })) }); }));
    dlg.close(); tab = 'vocab'; panel(); toast(l.length === 1 ? L('S’ha importat 1 categoria', 'Se ha importado 1 categoría') : L(`S’han importat ${l.length} categories`, `Se han importado ${l.length} categorías`)); goPage(pages.findIndex(p => p.ci === doc.cats.length - l.length));
  },
  xf: d => { xf = d.v; exportDlg(); }, xs: d => { xs = d.v; exportDlg(); }, xhow: d => { xHow = d.v; exportDlg(); }, xar: () => { xArial ^= 1; exportDlg(); }, xhd: () => { doc.set.hd ^= 1; later(); exportDlg(); }, xgo: runExport, xsave: () => outFile && saveFile(outFile),
};
let mute = 0; // després d'arrossegar, el clic que fa el navegador no compta
document.addEventListener('click', e => {
  if (Date.now() < mute) { e.preventDefault(); e.stopPropagation(); return; }
  if (e.target.closest('.grip')) { e.preventDefault(); return; }
  const b = e.target.closest('[data-act]'); if (b) { if (b.closest('summary')) e.preventDefault(); if (b.closest('#menu')) menu(false); if (!b.disabled) ACT[b.dataset.act](b.dataset, b); return; }
  const c = e.target.closest('.c'); if (c && !c.classList.contains('dead')) hitCell(c);
}, true);
const spotOf = c => ({ ci: +c.dataset.ci, at: c.dataset.at.split(',').map(Number), ...(c.dataset.hole === undefined ? {} : { hole: +c.dataset.hole }) });
function hitCell(c) { c.dataset.wi !== undefined ? select({ ci: +c.dataset.ci, wi: +c.dataset.wi }) : picker(spotOf(c)); }
const INP = {
  ...AINP, ...IINP, ...MINP,
  set: (d, v, i) => { commit(() => { SS(d.k)[d.k] = d.k === 'size' || d.k === 'font' ? v : +v; }, d.k); const o = i.nextElementSibling; if (o && o.className === 'un') o.textContent = unit(d.k, +v); }, l2: (d, v) => setLang('l2', v),
  flt: (d, v) => { filter = v; $('#cl').innerHTML = catList(); hydrate($('#cl')); },
  pers: (d, v) => commit(() => { doc.pers[d.k] = v; }, 'p' + d.k), catn: (d, v, i) => { const c = doc.cats[d.ci], l = doc.set.l1; commit(() => { setT(c, l, v, catBase(c, l)); }, 'cn' + d.ci); i.closest('details').querySelector('b').textContent = v; },
  catn2: (d, v) => { const c = doc.cats[d.ci], l = doc.set.l2; commit(() => { setT(c, l, v, catBase(c, l)); }, 'c2' + d.ci); },
  catc: (d, v, i) => { commit(() => { doc.cats[d.ci].col = v; }, 'cc' + d.ci); i.closest('details').querySelector('.dot').style.background = v; },
  won: (d, v, i) => { const c = doc.cats[d.ci], w = c.w[d.wi], b = c.w.some(x => x.b); commit(() => offOn(c, w, !i.checked), '', true); if (b) { panel(); return $(`[data-in=won][data-ci="${d.ci}"][data-wi="${c.w.indexOf(w)}"]`)?.focus({ preventScroll: true }); } i.closest('details').querySelector('summary .mut').textContent = doc.cats[d.ci].w.filter(w => !w.off && !w.b).length; },
  wt: (d, v) => { const w = word(sel), l = doc.set.l1; commit(() => setT(w, l, v, tr(l, idxOf(w))), 'wt' + w.z); const i = $('#wt2'); if (i) { i.value = secT(w, doc); $('#h2').innerHTML = hint2(w); } if (sel.ci < 0) $('#bn').innerHTML = bookNote(doc.monos[~sel.ci], w); fillSoon(); },
  wt2: (d, v) => { const w = word(sel), l = doc.set.l2; commit(() => setT(w, l, v, tr(l, idxOf(w))), 'w2' + w.z); $('#h2').innerHTML = ''; }, rv: (d, v) => { const w = word(d), l = doc.set.l2; commit(() => setT(w, l, v, tr(l, idxOf(w))), 'rv' + w.z); },
  wc: (d, v) => move({ ...sel }, +v),
  pq: (d, v) => { if ($('#pl') && !lbTouched) $('#pl').value = v; clearTimeout(pkT); pkT = setTimeout(async () => { await loadIndex(doc.set.l1); if (dKind === 'pick') runSearch(); }, 180); }, pl: (d, v) => { lbTouched = !!v; }, pc: (d, v) => { pk = { ci: +v }; $('[data-act=unhole]')?.remove(); },
};
document.addEventListener('input', e => { const k = e.target.dataset.in; if (k) INP[k](e.target.dataset, e.target.value, e.target); else if (e.target.id === 'find') findNow(); else if (e.target.id === 'name') { commit(() => { doc.name = e.target.value.trim(); }, 'name'); status(); } });
document.addEventListener('toggle', e => { const d = e.target; if (!d.classList || !d.classList.contains('cat') || filter) return; const id = d.dataset.id, was = open.has(id); d.open ? open.add(id) : open.delete(id); if (d.open && !was) panel(); }, true);
$('#file').onchange = e => { const f = [...e.target.files]; if (f.length && onFiles) onFiles(f); };
if (matchMedia('(pointer:coarse)').matches) $('#json').removeAttribute('accept'); // als mòbils, el filtre pot deixar els .cace en gris; readDoc ja comprova el fitxer
$('#json').onchange = e => { const f = e.target.files[0]; if (f && onDoc) onDoc(f, null); };
$('#goto').onchange = e => goPage(+e.target.value);
$('#pages').addEventListener('scroll', () => { let n = 0; const y = $('#pages').scrollTop + 120, o = $('#pages').offsetTop; for (const s of $('#pages').children) if (s.offsetTop - o <= y) n = s._n; else break; const g = $('#goto'); for (const x of g.options) if (+x.value <= n) g.value = x.value; }, { passive: true });
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), cm = e.ctrlKey || e.metaKey, t = e.target;
  if (e.key === 'Escape' && drag) { e.preventDefault(); return drop(true); }
  if (cm && k === 's') { e.preventDefault(); if (!dlg.open) saveDoc(e.shiftKey); return; }
  if (cm && k === 'f' && !dlg.open) { e.preventDefault(); setView('pages'); $('#find').focus(); $('#find').select(); return; }
  if (t.id === 'find') {
    const n = fnL.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); $('#fr').hidden = false; findPick((fnI + (e.key === 'ArrowDown' ? 1 : -1) + n) % n); }
    if (e.key === 'Enter' && n) { e.preventDefault(); if (fnI < 0 && fnL[0][1]) findPick(0); else found(Math.max(0, fnI)); }
    if (e.key === 'Escape') findShut();
    if (!cm) return;
  }
  if (cm && k === 'o' && !dlg.open) { e.preventDefault(); return ACT.open(); }
  if (!$('#menu').hidden) { const b = $$('#menu button'), i = b.indexOf(document.activeElement); if (e.key === 'Escape') { menu(false); $('#fm').focus(); } if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); } return; }
  const gr = t.closest && t.closest('.grip'); if (gr && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const i = +gr.dataset.grip, j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= doc.cats.length) return; flipCats(() => { orderCats(() => { const [c] = doc.cats.splice(i, 1); doc.cats.splice(j, 0, c); }); panel(); }); $(`[data-grip="${j}"]`).focus(); return; }
  const c = t.closest && t.closest('.c'); if (c && !c.classList.contains('dead') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return hitCell(c); }
  if (c && e.key === 'Delete' && c.dataset.wi !== undefined) { sel = { ci: +c.dataset.ci, wi: +c.dataset.wi }; return ACT.rm(); }
  if (cm && !dlg.open && !(t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && !/^(checkbox|range|color)$/.test(t.type))) { if (k === 'z') { e.preventDefault(); e.shiftKey ? ACT.redo() : ACT.undo(); } if (k === 'y') { e.preventDefault(); ACT.redo(); } }
  if (e.key === 'Enter' && t.id === 'pq') { e.preventDefault(); (pk.ci >= 0 && $('#pr [data-act=pp]') || $('#pr button'))?.focus(); }
  if (e.key === 'Enter' && t.id === 'sn') { e.preventDefault(); ACT.savename(); }
  if (e.key === 'Enter' && t.id === 'fnn') { e.preventDefault(); ACT.ans({ v: 'ok' }); }
  if (e.key === 'Escape' && (sel || av.core) && !dlg.open && !askD.open) ACT.unsel();
});

/* ---------- moure caselles: cadascuna es queda on es deixa, i si el lloc és ocupat les altres es van fent lloc mentre s'arrossega ---------- */
let drag = null, pre = null;
document.addEventListener('pointerdown', e => {
  if (e.button || drag || dlg.open || askD.open || !e.isPrimary) return;
  const g = e.target.closest('.grip'); if (g) { e.preventDefault(); g.focus(); return catDown(e, g); }
  const c = e.target.closest('.c'); if (!c || c.dataset.wi === undefined) return;
  pre = { c, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' };
  if (pre.touch) pre.t = setTimeout(() => { if (pre) { const p = pre; pre = null; if (navigator.vibrate) navigator.vibrate(12); lift(p); } }, 330);
});
addEventListener('pointermove', e => {
  if (pre && e.pointerId === pre.id) { const d = Math.hypot(e.clientX - pre.x, e.clientY - pre.y); if (pre.touch ? d > 9 : d > 5) { clearTimeout(pre.t); const p = pre; pre = null; if (!p.touch) { lift(p); if (drag) { drag.x = e.clientX; drag.y = e.clientY; } } } }
  if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; }
});
const end = e => { if (pre) { clearTimeout(pre.t); pre = null; } if (drag && e.pointerId === drag.id) drop(e.type === 'pointercancel'); };
addEventListener('pointerup', end); addEventListener('pointercancel', end);
addEventListener('touchmove', e => { if (drag || catD) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (drag || pre && pre.touch) e.preventDefault(); });
function lift(p) {
  const ci = +p.c.dataset.ci, wi = +p.c.dataset.wi, w = word({ ci, wi }); if (!w) return;
  const r = p.c.getBoundingClientRect(), fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = `<div>${p.c.firstChild.outerHTML}</div>`; fly.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(fly);
  const flags = new Map(); for (const c of bags(doc)) for (const x of c.w) if (x.g || x.np) flags.set(x, [x.g, x.np]);
  drag = { w, id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, r, fly, from: { ci, wi }, snap: snap(), base: bags(doc).map(c => c.w), flags, s: word(sel), slot: slotKey(ci, w) }; drag.home = drag.slot;
  p.c.classList.add('gh'); document.body.classList.add('dragging'); fly.offsetWidth; fly.classList.add('up'); drag.raf = requestAnimationFrame(follow);
}
const slotKey = (ci, w) => { for (const p of pages) if (p.ci === ci) for (const c of p.cells) if (c.it === w) return ci + ':' + c.at; return ''; };
/* Casella que hi ha sota el punter, segons la maquetació (no segons on es vegin les que encara es mouen). */
function hit(x, y) {
  for (const s of vis) {
    const p = pages[s._n]; if (!p || p.kind !== 'cat' && p.kind !== 'mono') continue; const r = s.firstChild.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    const k = p.W / r.width, mx = (x - r.left) * k, my = (y - r.top) * k, g = setOf(p.ci).gap / 2 + .5;
    return p.cells.find(c => !c.dead && mx >= c.x - g && mx <= c.x + c.w + g && my >= c.y - g && my <= c.y + c.h + g) || null;
  }
  return null;
}
function follow() {
  if (!drag) return; const d = drag; d.fly.style.transform = `translate3d(${d.x - d.x0}px,${d.y - d.y0}px,0)`;
  const b = $('#pages'), r = b.getBoundingClientRect(), z = 84, up = r.top + z - d.y, dn = d.y - (r.bottom - z); // a prop de la vora, la llista es desplaça sola
  const v = up > 0 ? -Math.min(1, up / z) : dn > 0 ? Math.min(1, dn / z) : 0; if (v) b.scrollTop += Math.sign(v) * Math.max(1, 20 * v * v);
  const c = hit(d.x, d.y), k = c ? c.ci + ':' + c.at : d.slot;
  if (k !== d.next) { d.next = k; d.t = performance.now(); d.cell = c; }
  if (d.next !== d.slot && performance.now() - d.t > 65) aim(); // una mica de calma: si el punter només hi passa, no es mou res
  d.raf = requestAnimationFrame(follow);
}
function restore() { bags(doc).forEach((c, i) => { c.w = drag.base[i].slice(); }); for (const c of bags(doc)) for (const x of c.w) { const f = drag.flags.get(x); if (x.g || x.np || f) { delete x.g; delete x.np; if (f) { if (f[0]) x.g = 1; if (f[1]) x.np = 1; } } } }
/* Posa la casella al lloc que hi ha sota el punter, sigui buit o ocupat. */
function aim() {
  const d = drag, c = d.cell; d.slot = d.next; if (!c) return; restore();
  if (d.slot !== d.home) { const b = bag(doc, c.ci), S = setOf(c.ci); if (c.ci === d.from.ci) moveTo(b, d.w, c.at, S); else { leave(d.from.ci, d.w); putAt(b, c.at, d.w, S); } if (c.ci < 0) fitMono(b); }
  refresh(true);
}
function drop(cancel) {
  const d = drag; cancelAnimationFrame(d.raf); if (cancel) { restore(); d.slot = d.home; refresh(true); } else if (d.next && d.next !== d.slot) aim();
  mute = Date.now() + 350; document.body.classList.remove('dragging');
  const el = tiles.get('w' + d.w.z), moved = d.slot !== d.home, stop = () => { d.fly.remove(); if (el) el.classList.remove('gh'); };
  drag = null; sel = d.s ? locate(d.s) : null;
  if (moved) { pushUndo(d.snap); lastKey = ''; later(); refresh(); } if (el) el.classList.add('gh'); if (sel) panel(); markSel(); if (el) el.classList.add('gh');
  if (!el || !el.isConnected || calm.matches) return stop();
  const a = el._a, q = (() => { const s = el.closest('.pg'), p = pages[s._n], c = p.cells.find(c => c.it === d.w), r = s.firstChild.getBoundingClientRect(), k = r.width / p.W; return c ? { left: r.left + c.x * k, top: r.top + c.y * k, width: c.w * k } : el.getBoundingClientRect(); })();
  if (a) a.finish(); d.fly.classList.remove('up');
  d.fly.animate([{ transform: d.fly.style.transform || 'none' }, { transform: `translate3d(${q.left - d.r.left}px,${q.top - d.r.top}px,0) scale(${q.width / d.r.width})` }], { duration: 260, easing: EASE, fill: 'forwards' }).onfinish = stop;
}

/* ---------- moure categories ---------- */
let catD = null;
function catDown(e, g) {
  if (open.size) { const y = g.getBoundingClientRect().top, i = g.dataset.grip; open.clear(); panel(); g = $(`[data-grip="${i}"]`); $('#panel').scrollTop += g.getBoundingClientRect().top - y; } // obertes ocupen massa per moure-les bé
  const list = $$('#cl details'), i = +g.dataset.grip, el = list[i], p = $('#panel'), h = el.offsetHeight + 7, tops = list.map(x => x.offsetTop);
  const d = catD = { i, j: i, y0: e.clientY, y: e.clientY, s0: p.scrollTop }; el.classList.add('held'); $('#cl').classList.add('sorting');
  const mv = ev => { if (ev.pointerId === e.pointerId) d.y = ev.clientY; };
  const step = () => {
    if (!catD) return; const r = p.getBoundingClientRect(), z = 54, v = d.y < r.top + z ? -(r.top + z - d.y) / z : d.y > r.bottom - z ? (d.y - r.bottom + z) / z : 0; if (v) p.scrollTop += Math.max(-1, Math.min(1, v)) * 11;
    const dy = Math.max(tops[0] - tops[i], Math.min(tops[tops.length - 1] - tops[i], d.y - d.y0 + p.scrollTop - d.s0)), at = tops[i] + dy;
    el.style.transform = `translateY(${dy}px)`; let j = i; tops.forEach((t, q) => { if (q > i && at + h / 2 > t) j = q; if (q < i && at < t + h / 2 - 7 && q < j) j = q; });
    if (j !== d.j) { d.j = j; list.forEach((x, q) => { if (q !== i) x.style.transform = q > i && q <= j ? `translateY(${-h}px)` : q < i && q >= j ? `translateY(${h}px)` : ''; }); }
    d.raf = requestAnimationFrame(step);
  };
  const up = ev => {
    if (ev.type === 'keydown' ? ev.key !== 'Escape' : ev.pointerId !== e.pointerId) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', up, true); cancelAnimationFrame(d.raf); catD = null; mute = Date.now() + 350;
    const j = ev.type === 'pointerup' ? d.j : i; if (j === i) list.forEach(x => { if (x !== el) x.style.transform = ''; });
    el.classList.add('land'); el.style.transform = `translateY(${tops[j] - tops[i]}px)`;
    setTimeout(() => { if (j !== i) orderCats(() => { const [c] = doc.cats.splice(i, 1); doc.cats.splice(j, 0, c); }); const y = p.scrollTop; panel(); p.scrollTop = y; }, calm.matches ? 0 : 230);
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', up, true); d.raf = requestAnimationFrame(step);
}
function flipCats(fn) { // la llista llisca quan es reordena amb un botó o amb el teclat
  const was = new Map($$('#cl details').map(x => [x.dataset.id, x.getBoundingClientRect().top])); fn(); if (calm.matches) return;
  $$('#cl details').forEach(x => { const o = was.get(x.dataset.id), y = o === undefined ? 0 : o - x.getBoundingClientRect().top; if (Math.abs(y) > .5) x.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: DUR, easing: EASE }); });
}

/* ---------- fitxers arrossegats des de l'ordinador ---------- */
const clr = () => $$('.over,.drop').forEach(x => x.classList.remove('over', 'drop')), hasF = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('dragover', e => { if (!hasF(e)) return; e.preventDefault(); clr(); const c = e.target.closest('.c:not(.dead),.hot'), r = dKind === 'pick' && $('#pr'); if (r) r.classList.add('drop'); else if (c && !dlg.open) c.classList.add('over'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) clr(); });
document.addEventListener('drop', e => {
  if (!hasF(e)) return; e.preventDefault(); clr(); const fs = [...e.dataTransfer.files], dc = fs.find(f => /\.(cace|json)$/i.test(f.name)), c = e.target.closest('.c:not(.dead)');
  if (dc && !dlg.open) return mv.on ? dropDoc(dc) : openFile(dc, null);
  if (dKind === 'pick') { takeFiles(fs, pk).then(ok => { if (ok && pk.wi !== undefined) dlg.close(); }); return; }
  if (dlg.open) return; if (e.target.closest('.hot')) return takeFiles(fs, { photo: 1 }); if (!c) return;
  const s = { ci: +c.dataset.ci, wi: +c.dataset.wi }; takeFiles(fs, c.dataset.wi === undefined ? spotOf(c) : fs.length > 1 ? { ci: s.ci, after: word(s) } : s);
});

/* ---------- inici ---------- */
function setTheme(t) { document.documentElement.dataset.tema = t; ls.set('gcace-tema', t); }
let zoom = 520, lastD = null; const setZoom = () => $('#pages').style.setProperty('--z', zoom + 'px');
(async () => {
  if (ls.get('gcace-ui') === 'es') UI = 'es'; document.documentElement.dataset.tema = ls.get('gcace-tema') === 'fosc' ? 'fosc' : 'clar'; document.body.dataset.view = 'pages'; head(); avInit(); mvInit();
  $('#pages').innerHTML = `<p class="load">${L('S’està carregant el vocabulari…', 'Se está cargando el vocabulario…')}</p>`;
  try { await Promise.all([loadFonts(), openDB(), loadLang('es'), ...['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'own', 'logo'].map(loadPack)]); } catch (e) { console.error(e); $('#pages').innerHTML = `<p class="load">${L('No s’ha pogut carregar l’app. Comprova que la carpeta estigui sencera i torna a obrir la pàgina.', 'No se ha podido cargar la app. Comprueba que la carpeta esté entera y vuelve a abrir la página.')}</p>`; return; }
  const w = $('#pages').clientWidth; zoom = w > 1100 ? Math.floor((w - 80) / 2) : Math.min(620, w - 24); zoom = Math.min(zoom, 620); setZoom(); await useDoc(newDoc());
  const last = (await allDocs().catch(() => []))[0]; // sempre s'obre un document nou; l'últim es pot continuar amb un clic
  if (last && last.id === backTo()) await ACT.resume({ v: last.id }); else if (last) { lastD = last; resumeBar(); $('#resume').hidden = false; }
  startOff();
})();
function resumeBar() { const r = $('#resume'), last = lastD; if (last) r.innerHTML = `<span>${L('Últim document:', 'Último documento:')} <b>${esc(last.name || NN())}</b> <span class="mut">${when(last.at)}</span></span><button class="bt sm" data-act="resume" data-v="${esc(last.id)}">${L('Continua’l', 'Continúalo')}</button><button class="ic s" data-act="noresume" aria-label="${L('Amaga', 'Oculta')}">${IC('M6 6l12 12M18 6 6 18')}</button>`; }
