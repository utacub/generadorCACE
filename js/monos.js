/* Monogràfics: plafons d'una sola pàgina amb el vocabulari d'una activitat. Aquí hi ha les dades, els colors i la maquetació; la pestanya és a monos-view.js.
   doc.monos és la llista de monogràfics, { id, n: nom, f: carpeta, p: dibuix de la portada, set: opcions pròpies, w: caselles }, i doc.folds la de carpetes, { id, n, p }.
   Les caselles són com les del llibre. A més, poden portar c (la categoria del llibre de què prenen l'aspecte), cl (la classe de paraula, per a les claus de color) i col (un color triat a mà; '' vol dir sense color).
   A la interfície, el monogràfic número i es tracta com una categoria amb l'índex ~i (-1, -2…), i així comparteix amb el llibre tot el que fa moure i editar caselles. */
'use strict';
const MDEF = { size: 'A4', ori: 'l', cols: 6, rows: 4, mode: 'ple', start: 0, chessBlank: 0, endBlank: 0, margin: 10, gap: 3, radius: 2.5, style: 'camp', font: 'manrope', upper: 1, bold: 0, lab: 'top', labScale: 1, picScale: 1, bw: 0, head: 1, key: 'llibre', rel: 0 };
const MMAX = { cols: 10, rows: 12 };
const mset = (doc, m) => ({ ...doc.set, ...m.set, l1: doc.set.l1, l2: doc.set.l2, groups: 0, scr: 0 }); // l'idioma és el de tot el document
const bag = (doc, ci) => ci < 0 ? doc.monos[~ci] : doc.cats[ci];
const bags = doc => [...doc.cats, ...doc.monos];
const monoN = m => m.n || L('Monogràfic sense nom', 'Monográfico sin nombre'), foldN = f => f.n || L('Carpeta sense nom', 'Carpeta sin nombre');
const monosIn = (doc, f) => doc.monos.filter(m => (m.f || '') === f);
/* Els monogràfics en l'ordre en què es veuen: primer les carpetes i després els que no en tenen. */
const monoOrder = doc => [...doc.folds.flatMap(f => monosIn(doc, f.id)), ...monosIn(doc, '')];
const nWords = m => m.w.reduce((n, w) => n + !w.b, 0);

/* ---------- una sola pàgina ---------- */
const capOf = S => { let n = 0; for (let r = 0; r < S.rows; r++) for (let c = 0; c < S.cols; c++) if (S.mode !== 'escacs' || (r + c + (S.cols * S.rows === 1 ? 0 : S.start)) % 2 === 0) n++; return n; };
/* Fa que tot hi càpiga: primer treu blancs, començant pel final; si no n'hi ha prou, afegeix files i, després, columnes. Diu si ha hagut de canviar la graella. */
function fitMono(m) {
  const l = m.w, S = m.set; let grown = false; while (l.length && l[l.length - 1].b) l.pop();
  while (l.length > capOf(S)) { let i = l.length - 1; while (i >= 0 && !l[i].b) i--; if (i < 0) break; l.splice(i, 1); }
  while (l.length > capOf(S)) { if (S.rows < MMAX.rows) S.rows++; else if (S.cols < MMAX.cols) S.cols++; else { S.mode = 'ple'; if (l.length > capOf(S)) { l.length = capOf(S); break; } } grown = true; }
  return grown;
}
/* Canviar les files fa créixer les columnes, i a l'inrevés, quan cal per encabir-hi totes les paraules. minOf és el mínim que ho permet. */
const OTHER = { cols: 'rows', rows: 'cols' };
const minOf = (m, k) => { let v = MMAX[k]; while (v > 1 && capOf({ ...m.set, ...MMAX, [k]: v - 1 }) >= nWords(m)) v--; return v; };
function regrid(m, k, v) { const S = m.set, o = OTHER[k]; S[k] = Math.max(minOf(m, k), Math.min(MMAX[k], v)); while (capOf(S) < nWords(m) && S[o] < MMAX[o]) S[o]++; }
const isFull = m => nWords(m) >= Math.max(capOf(m.set), capOf({ ...m.set, ...MMAX }));

/* ---------- paraules que ja són al llibre ---------- */
/* «ell/a» també es troba com a «ell» i «gras/grassa», com a «gras» o «grassa». */
const variants = t => { const p = plain(t), [a, b] = p.split('/'); return p ? [...new Set([p, a, ...(b && b.length >= a.length - 1 && b.length > 2 ? [b] : [])])] : []; };
let bkC = null; const bookStale = () => { bkC = null; };
function bookIdx(doc) { // text i clau → caselles del llibre que es veuen
  if (bkC && bkC.doc === doc) return bkC; const t = new Map(), k = new Map(), put = (M, x, e) => { const l = M.get(x); if (l) l.push(e); else M.set(x, [e]); };
  doc.cats.forEach((c, ci) => { if (c.on) c.w.forEach((w, wi) => { if (w.b || w.off) return; const e = { c, ci, w, wi }; for (const v of variants(mainT(w, doc))) put(t, v, e); const r = w.k || w.id && '#' + w.id; if (r) put(k, r, e); }); });
  return bkC = { doc, t, k };
}
const inBook = (doc, text) => { const p = plain(text || ''); return p ? [...bookIdx(doc).t.get(p) || []].sort((a, b) => (plain(mainT(b.w, doc)) === p) - (plain(mainT(a.w, doc)) === p)) : []; };
/* Les caselles del llibre que corresponen a una de monogràfic; la primera és la bona. Una paraula amb dos sentits (taronja, llengua) es distingeix per la clau o per la categoria. */
function bookOf(doc, w) {
  if (w.b) return []; const l = inBook(doc, mainT(w, doc)), k = w.k || w.bk; return k ? [...l].sort((a, b) => (b.w.k === k || '#' + b.w.id === k) - (a.w.k === k || '#' + a.w.id === k)) : w.c ? [...l].sort((a, b) => (b.c.id === w.c) - (a.c.id === w.c)) : l;
}
/* Casella de monogràfic igual que la del llibre: text, dibuix i color de la seva categoria. */
function fromBook(doc, e, bw) {
  const { g, np, off, co, h, z, s, id, bw: _, ...w } = JSON.parse(JSON.stringify(e.w)); w.c = e.c.id; if (!w.k && id) w.bk = '#' + id; setBw(w, bwOf(doc.set, e.c, e.w), bw); return w;
}
const lookOf = w => ['p', 'i', 'u', 'fl', 'fit', 'x', 'wr'].map(k => w[k] || 0).join(); // el dibuix
const likeBook = (doc, m, w, e) => lookOf(w) === lookOf(e.w) && w.col === undefined && (m.set.key === 'llibre' ? styleCat(doc, w) === e.c : true) && bwOf(m.set, {}, w) === bwOf(doc.set, e.c, e.w);
/* Categories del llibre que surten en un monogràfic, en l'ordre del llibre. */
const relCats = (doc, m) => { const s = new Set(); for (const w of m.w) { const e = !w.h && bookOf(doc, w)[0]; if (e) s.add(e.ci); } return [...s].sort((a, b) => a - b); };

/* ---------- colors ----------
   Classes de paraula i, per a cada clau, els seus colors amb els tons de la paleta de l'app. Fonts:
   · Clau Fitzgerald modificada: la llista de PrAACtical AAC, amb els noms de persones al groc dels pronoms, com fan Asterics AAC i el CACE ST-G.
   · Goossens, Crain i Elder: la llista dels mateixos autors (Engineering the Preschool Environment), en cinc grups. */
const KEYS = {
  fitz: [
    { cl: ['pron', 'pers'], f: '#FFEE93', ca: 'Pronoms i persones', es: 'Pronombres y personas' }, { cl: ['verb'], f: '#84DE6A', ca: 'Verbs', es: 'Verbos' }, { cl: ['adj'], f: '#94BDE6', ca: 'Adjectius', es: 'Adjetivos' },
    { cl: ['noun'], f: '#F9B15E', ca: 'Noms', es: 'Nombres' }, { cl: ['soc', 'prep'], f: '#FAC3F2', ca: 'Expressions i preposicions', es: 'Expresiones y preposiciones' }, { cl: ['q'], f: '#B7A8D8', ca: 'Preguntes', es: 'Preguntas' },
    { cl: ['adv'], f: '#C8A78A', ca: 'Adverbis', es: 'Adverbios' }, { cl: ['neg'], f: '#EF7F78', ca: 'Negació i urgències', es: 'Negación y urgencias' }, { cl: ['det'], f: '#C3CAD0', ca: 'Determinants', es: 'Determinantes' }, { cl: ['conj'], f: '#FFFFFF', ca: 'Conjuncions', es: 'Conjunciones' }],
  gce: [
    { cl: ['verb'], f: '#FAC3F2', ca: 'Verbs', es: 'Verbos' }, { cl: ['adj', 'adv'], f: '#94BDE6', ca: 'Descriptors', es: 'Descriptores' }, { cl: ['prep'], f: '#84DE6A', ca: 'Preposicions', es: 'Preposiciones' },
    { cl: ['noun', 'pers'], f: '#FFEE93', ca: 'Noms', es: 'Nombres' }, { cl: ['q', 'neg', 'pron', 'soc', 'det', 'conj'], f: '#F9B15E', ca: 'Preguntes, negació, pronoms i altres', es: 'Preguntas, negación, pronombres y otras' }],
};
const keyN = k => ({ llibre: L('Mateix que al llibre', 'El mismo que en el libro'), fitz: L('Clau Fitzgerald (modificada)', 'Clave Fitzgerald (modificada)'), gce: L('Goossens, Crain i Elder', 'Goossens, Crain y Elder') })[k];
/* Classe de cada paraula del CACE: la de la seva categoria i, a part, les excepcions. */
const CLCATS = { persones: 'pers', verbs: 'verb', atributs: 'adj', sensacions: 'adj', colors: 'adj', particules: 'q', expressions: 'soc', personal: 'soc', espai: 'prep' };
const CLX = {}; for (const [id, l] of Object.entries({
  persones: { pron: '1-6' }, atributs: { adv: '10-11', noun: '35-39' }, sensacions: { noun: '0,3,11,15,17', verb: '16' }, colors: { noun: '0,13-16,21-28', adv: '29-30,35-38' },
  particules: { soc: '12', neg: '13', conj: '14,20-21', adv: '15', prep: '16', det: '17-19' }, expressions: { neg: '19,22,26,29,36-37', det: '33' }, personal: { q: '18-35' }, espai: { adv: '0-5', adj: '14-17' }, temps: { adv: '11-16,40-41' },
})) for (const [cl, r] of Object.entries(l)) for (const q of r.split(',')) { const [a, b = a] = q.split('-').map(Number); for (let i = a; i <= b; i++) CLX[id + '.' + i] = cl; }
const CLCAT = { verb: 'verbs', adj: 'atributs', adv: 'atributs', pron: 'persones', pers: 'persones', soc: 'expressions', q: 'particules', neg: 'particules', prep: 'particules', conj: 'particules', det: 'particules' }; // i a l'inrevés, per tornar als colors del llibre
const clKey = k => CLX[k] || CLCATS[k.slice(0, k.lastIndexOf('.'))] || 'noun';
/* La categoria del llibre amb un identificador, encara que sigui de l'altra organització (20 o 15 categories). */
function catOfId(doc, id) {
  const c = doc.cats.find(c => c.id === id); if (c || !id) return c || null;
  const o = CACE_BASE.org15.find(o => o.id === id), k = (o ? o.m[0].split(':')[0] : id) + '.0'; return doc.cats.find(c => c.w.some(w => w.k === k)) || null;
}
const styleCat = (doc, w) => catOfId(doc, w.c || CLCAT[w.cl]);
function classOf(doc, w) {
  if (w.cl) return w.cl; if (w.k) return clKey(w.k); const e = bookOf(doc, w)[0]; if (e && e.w.k) return clKey(e.w.k);
  const c = w.c ? catOfId(doc, w.c) : e && e.c; return c && !c.a ? CLCATS[roleOf(c)] || 'noun' : null;
}
const swOf = (key, cl) => cl && KEYS[key].find(s => s.cl.includes(cl)) || null;
/* Color d'una casella, o null si no en té. */
function monoCol(doc, m, w) {
  if (w.col !== undefined) return w.col || null; const k = m.set.key;
  if (k !== 'llibre') { const s = swOf(k, classOf(doc, w)); return s ? s.f : null; } const c = styleCat(doc, w); return c ? catColor(doc, c) : null;
}
const pale_ = c => Math.min(...rgb(c)) > 225; // gairebé blanc: necessita una vora que es vegi
function monoLook(col, style) {
  if (!col) return { f: '#ffffff', s: '#8f9ba3', sw: .3, ink: INK }; const line = pale_(col) ? '#8f9ba3' : lineOf(col);
  return style === 'vora' ? { f: '#ffffff', s: pale_(col) ? line : col, sw: 1.3, ink: INK } : style === 'suau' ? { f: mix(col, '#ffffff', .6), s: line, sw: .25, ink: INK, box: 1 } : { f: col, s: line, sw: .25, ink: inkOf(col), box: 1 };
}

/* Dibuix de la casella que porta a un monogràfic o a una carpeta: el triat; si no, el de la paraula que li dona nom («El berenar», berenar) o, si no n'hi ha cap, el del primer nom. */
function byName(doc, n, l = []) {
  const t = plain(n).replace(/^(el|la|els|les|en|na|los|las|un|una)\s+|^l['’]/, ''), hit = w => !w.b && !w.x && !w.wr && srcOf(w) && variants(mainT(w, doc)).includes(t); if (!t) return null;
  const w = l.find(hit), e = !w && inBook(doc, t).find(e => !e.w.x && !e.w.wr && srcOf(e.w)); return w ? srcOf(w) : e ? srcOf(e.w) : null;
}
const coverOf = (doc, m) => { const l = m.w.filter(w => !w.b && !w.h && !w.x && !w.wr && srcOf(w)); return m.p || byName(doc, m.n, l) || srcOf(l.find(w => classOf(doc, w) === 'noun') || l[0] || {}); };
const coverIn = (doc, f, l) => f.p || byName(doc, f.n) || (l.length ? coverOf(doc, l[0]) : null);

/* ---------- pàgina ---------- */
function monoPage(doc, m, opt = {}, n = 0) {
  HF = opt.arial ? 'arial' : 'manrope'; const S = mset(doc, m); if (opt.arial) S.font = 'arial'; let [W, H] = SIZES[S.size]; if (S.ori === 'l') [W, H] = [H, W];
  const u = Math.max(.68, Math.min(1.35, Math.min(W, H) / 210)), g = S.margin, cite = tx(doc).cite, w = W - 2 * g, ci = ~doc.monos.indexOf(m);
  const pg = { W, H, kind: 'mono', key: 'mono/' + m.id, id: m.id, ci, els: [], cells: [], links: [], hot: [], n, loose: 1, first: 1, x: g, y: g, w, h: H - 2 * g }, E = pg.els;
  E.push(T(W / 2, H - g, Math.min(Math.max(1.76, 1.85 * u), w / textW(cite, HF, 500)), cite, { c: '#5f6771', w: 500, a: 'c' })); // el crèdit d'ARASAAC hi és sempre
  let y = g; const end = H - g - 5 * u;
  if (S.head && m.n) { const t = fitLabel(show(m.n, S.upper, S.l1), HF, 800, 7.4 * u, w, 1), s = t.l.length > 1 ? t.s * w / (textW(t.l.join(' '), t.f, 800) * t.s) : t.s; E.push(T(W / 2, y + 6 * u, s, t.l.join(' '), { w: 800, font: t.f, fit: 1, a: 'c' })); y += 10.5 * u; }
  const P = place(m, S), lk = new Map(), look = it => { const c = monoCol(doc, m, it); let l = lk.get(c); if (!l) lk.set(c, l = monoLook(c, S.style)); return l; };
  grid(pg, { doc, cat: m, ci, S, q: 0, slots: P.slots[0] || {}, ok: P.ok, x: g, y, w, h: end - y, u, out: opt.out, empty: { f: '#ffffff', s: '#a9b4ba', sw: .25 }, look });
  return pg;
}
/* Què s'exporta: { book: 1 o 0, monos: [ids] }. Els monogràfics van al final, cadascun al seu full. */
const allScope = doc => ({ book: 1, monos: monoOrder(doc).map(m => m.id) });
function scopePages(doc, sc, opt = {}) {
  const l = sc.book ? layout(doc, opt) : []; for (const id of sc.monos) { const m = doc.monos.find(m => m.id === id); if (m) l.push(monoPage(doc, m, opt, l.length)); } return l;
}

/* ---------- document ---------- */
const newMono = (doc, n = '', f = '') => { const last = doc.monos[doc.monos.length - 1], s = doc.set; return { id: uid(), n, ...(f ? { f } : {}), set: { ...MDEF, ...(last ? { ...last.set } : { size: s.size, font: s.font, upper: s.upper, bold: s.bold, lab: s.lab, style: s.style, radius: s.radius, bw: s.bw }) }, w: [] }; };
/* Valida els monogràfics d'un document obert (o, ja net; d, tal com venia). word neteja una casella. */
function monosClean(o, d, word) {
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', id = v => /^\w{1,40}$/.test(v) ? v : uid(), pic = p => { const x = p && typeof p === 'object' ? word(p) : null; return x && (x.p || x.i || x.u) ? { p: srcOf(x) } : {}; };
  const seen = new Set(), one = x => { let v = id(x); if (seen.has(v)) v = uid(); seen.add(v); return v; };
  o.folds = (Array.isArray(d.folds) ? d.folds : []).slice(0, 200).filter(f => f && typeof f === 'object').map(f => ({ id: one(f.id), n: str(f.n, 60), ...pic(f.p) }));
  o.monos = (Array.isArray(d.monos) ? d.monos : []).slice(0, 1000).filter(m => m && typeof m === 'object').map(m => {
    const s = m.set || {}, S = { ...MDEF }; for (const k in MDEF) if (typeof s[k] === typeof MDEF[k]) S[k] = s[k];
    const clamp = (k, a, b) => { S[k] = Math.max(a, Math.min(b, Number.isFinite(S[k]) ? S[k] : MDEF[k])); }, oneOf = (k, l) => { if (!l.includes(S[k])) S[k] = MDEF[k]; };
    clamp('cols', 1, MMAX.cols); clamp('rows', 1, MMAX.rows); S.cols |= 0; S.rows |= 0; clamp('margin', 4, 25); clamp('gap', 0, 12); clamp('radius', 0, 12); clamp('labScale', .5, 2); clamp('picScale', .5, 1);
    oneOf('size', Object.keys(SIZES)); oneOf('ori', ['p', 'l']); oneOf('mode', ['ple', 'escacs']); oneOf('style', ['camp', 'suau', 'vora']); oneOf('font', PICKABLE); oneOf('lab', ['top', 'bottom']); oneOf('upper', [0, 1, 2]); oneOf('key', ['llibre', ...Object.keys(KEYS)]);
    for (const k of ['start', 'chessBlank', 'endBlank', 'bold', 'bw', 'head', 'rel']) S[k] = S[k] ? 1 : 0;
    const r = { id: one(m.id), n: str(m.n, 60), ...(o.folds.some(f => f.id === m.f) ? { f: m.f } : {}), ...pic(m.p), set: S, w: (Array.isArray(m.w) ? m.w : []).slice(0, 400).filter(w => w && typeof w === 'object').map(w => {
      const { g, np, off, co, s: _, ...x } = word(w); if (x.b) return { b: x.b }; if (/^[\w-]{1,40}$/.test(w.c)) x.c = w.c; if (KEYS.fitz.some(k => k.cl.includes(w.cl))) x.cl = w.cl; if (w.col === '' || /^#[0-9a-f]{6}$/i.test(w.col)) x.col = w.col; if (/^#\w{1,40}$/.test(w.bk)) x.bk = w.bk; return x;
    }) }; fitMono(r); return r;
  });
}
/* Document per desar un monogràfic sol: el llibre hi va sense paraules, només amb els noms i els colors de les categories que fan falta. */
function soloDoc(doc, l) {
  const base = new Set([...ORGS[20], ...ORGS[15]].map(c => c.id)), ms = JSON.parse(JSON.stringify(l)), f = new Set(ms.map(m => m.f)), monos = ms.map((m, i) => ({ ...m, w: m.w.map(({ z, ...w }) => { const c = w.c && w.col === undefined && !base.has(w.c) && catOfId(doc, w.c); if (c) { w.col = catColor(doc, c); delete w.c; } if (!w.b && !w.k && !w.cl && m.set.key !== 'llibre') { const cl = classOf(doc, w); if (cl) w.cl = cl; } return w; }) }));
  return { ...doc, id: uid(), name: l.length === 1 ? monoN(l[0]) : doc.name, solo: 1, core: null, alt: null, pers: {}, cats: doc.cats.filter(c => base.has(c.id)).map(({ _first, w, ...c }) => ({ ...c, w: [] })), monos, folds: doc.folds.filter(x => f.has(x.id)) };
}
/* Porta monogràfics d'un altre document. how: 'orig' (es veuen igual que a l'arxiu d'on venen) o 'book' (les paraules que ja són al llibre en prenen el dibuix i el color). Dona els nous. */
function bringMonos(doc, src, l, how) {
  const F = new Map(), out = []; Object.assign(doc.imgs, src.imgs);
  for (const m of l) {
    const n = JSON.parse(JSON.stringify(m)), sf = m.f && src.folds.find(f => f.id === m.f); n.id = uid(); delete n.f; if (doc.monos.some(x => x.n === n.n && n.n)) n.n = (n.n + ' (2)').slice(0, 60);
    if (sf) { let f = F.get(sf.id) || doc.folds.find(f => plain(f.n) === plain(sf.n)); if (!f) doc.folds.push(f = { ...sf, id: uid() }); F.set(sf.id, f); n.f = f.id; }
    const was = m.w.map(w => w.b ? null : monoCol(src, m, w)), key = n.set.key; if (how === 'book') n.set.key = 'llibre';
    n.w = n.w.map((w, i) => {
      if (w.b) return { ...w, z: zN++ }; const e = how === 'book' && bookOf(doc, w)[0]; if (e) return { ...fromBook(doc, e, n.set.bw), ...(w.h ? { h: 1 } : {}), z: zN++ };
      if (key !== 'llibre' && how !== 'book') { const cl = classOf(src, m.w[i]); if (cl) w.cl = cl; } if (monoCol(doc, n, w) !== was[i]) w.col = was[i] || ''; return { ...w, z: zN++ };
    });
    fitMono(n); doc.monos.push(n); out.push(n);
  }
  return out;
}
