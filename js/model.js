/* Generador CACE: model de dades, text i maquetació.
   Tota la maquetació és en mil·límetres i dona una llista d'elements per pàgina
   que tant la previsualització (SVG) com el PDF, el PowerPoint i el Word dibuixen igual. */
'use strict';
const SIZES = { A3: [297, 420], A4: [210, 297], A5: [148, 210], Carta: [216, 279] };
const FONTS = {
  manrope: { n: 'Manrope', w: [500, 700] },
  andika: { n: 'Andika', w: [400, 700] },
  arial: { n: 'Arial', css: 'CACE Arial', w: [400, 700] },
  atkinson: { n: 'Atkinson Hyperlegible', w: [400, 700] },
};
const PICKABLE = Object.keys(FONTS);
/* Lletres per a altres escriptures: n és la tipografia que ja porten el Word i el PowerPoint; lh i as, l'interlineat i l'alçada de la línia; k, l'augment perquè es vegin igual de grans que les llatines. */
Object.assign(FONTS, {
  noto: { n: 'Arial', css: 'CACE Noto', w: [500, 700], x: 1 },
  arab: { n: 'Arial', css: 'CACE Arab', w: [500, 700], x: 1, lh: 1.5, as: 1.06, cx: 1, k: 1.16 },
  deva: { n: 'Nirmala UI', css: 'CACE Deva', w: [500, 700], x: 1, lh: 1.42, as: 1.04, cx: 1, k: 1.1 },
  guru: { n: 'Nirmala UI', css: 'CACE Guru', w: [500, 700], x: 1, lh: 1.4, as: 1.02, cx: 1, k: 1.1 },
  beng: { n: 'Nirmala UI', css: 'CACE Beng', w: [500, 700], x: 1, lh: 1.38, as: 1, cx: 1, k: 1.1 },
  geor: { n: 'Sylfaen', css: 'CACE Geor', w: [500, 700], x: 1, lh: 1.24, as: .92 },
  armn: { n: 'Sylfaen', css: 'CACE Armn', w: [500, 700], x: 1, lh: 1.2, as: .9 },
  hans: { n: 'Microsoft YaHei', css: 'CACE Hans', w: [500, 700], x: 1, lh: 1.2, as: .95, k: 1.08 },
});
let HF = 'manrope'; // tipografia dels títols (Arial als fitxers de Word i PowerPoint, si es demana)
const wt = (font, w) => FONTS[font].x ? (w >= 700 ? 700 : 500) : font === 'arial' ? (w >= 700 ? 700 : 400) : w;
const cssFont = f => FONTS[f].css || FONTS[f].n;
const DEFAULTS = {
  size: 'A4', ori: 'p', cols: 4, rows: 5, mode: 'ple', start: 0, chessBlank: 0, endBlank: 1, groups: 1,
  margin: 10, bind: 0, duplex: 0, gap: 3, radius: 2.5, style: 'camp', pal: 'c1',
  l1: 'ca', l2: '', font: 'manrope', upper: 1, bold: 0, lab: 'top', labScale: 1, picScale: 1,
  tabs: 1, tabW: 44, gest: 0, gestEnd: 0, foot: 1, cover: 1, personal: 1, index: 1, impose: 1, hd: 1, org: 20, bw: 0,
};
const LAB = { min: 1.7, max: 11 };
const INK = '#16181d';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function newDoc(name = '') {
  const cats = CACE_BASE.cats.map(c => ({ id: c.id, p: c.p, c0: c.c0, c1: c.c1, on: 1, w: c.w.map(({ t, ...w }, i) => ({ ...w, k: c.id + '.' + i })) }));
  return { v: 2, base: CACE_BASE.v, id: uid(), name, at: Date.now(), set: { ...DEFAULTS, l1: UI }, cats, monos: [], folds: [], imgs: {}, pers: {} };
}

/* ---------- les dues organitzacions del CACE: 20 i 15 categories ---------- */
/* Les paraules són les mateixes i conserven la clau; només canvia a quina categoria van. Cada organització és una llista de { id, p, c0, c1, w: claus } («*» davant d'una clau: comença fila).
   La de 15 (CACE_BASE.org15) ajunta categories senceres de la de 20, una darrere l'altra i en fila nova, sense barrejar-ne les paraules. L'única que es parteix és «Jocs i esports»,
   com al Word de 15 categories de la UTAC (2018): els jocs van a Objectes i els esports a Activitats i festes. «id:0-21,29» vol dir només aquestes paraules de la categoria. */
const keyOf = r => r.replace(/^\*/, '');
const ORGS = { 20: CACE_BASE.cats.map(c => ({ id: c.id, p: c.p, c0: c.c0, c1: c.c1, w: c.w.map((w, i) => (w.g ? '*' : '') + c.id + '.' + i) })) };
ORGS[15] = CACE_BASE.org15.map(({ id, m }) => { const l = m.map(x => { const [k, r] = x.split(':'), c = ORGS[20].find(c => c.id === k); return r ? { ...c, w: r.split(',').flatMap(q => { const [a, b = a] = q.split('-').map(Number); return c.w.slice(a, b + 1); }) } : c; }); return { ...l[0], id, w: l.flatMap((c, n) => n ? ['*' + keyOf(c.w[0]), ...c.w.slice(1)] : c.w) }; });
const orgOf = doc => ORGS[doc.set.org] || ORGS[20];
const wordId = w => w.k || '#' + (w.id = w.id || uid());
/* Passa el document a l'altra organització. La primera vegada segueix la llista oficial; després recupera l'ordre, els noms i els colors que hi havia (doc.alt).
   Les categories creades per la persona no es toquen. Les paraules afegides o mogudes a mà van darrere de la mateixa paraula que tenien davant. */
function regroup(doc, to) {
  const from = doc.set.org; if (from === to || !ORGS[to]) return; const seen = new Map(doc.cats.flatMap(c => c.w.map(w => [w, bwOf(doc.set, c, w)])));
  const base = new Set(ORGS[from].map(c => c.id)), mine = c => !base.has(c.id), home = new Map(ORGS[from].flatMap(c => c.w.map(r => [keyOf(r), c.id]))), src = new Map(), pool = new Map(), own = new Map();
  const alt = { org: from, cats: doc.cats.map(({ w, bw, ...c }) => ({ ...c, w: mine({ ...c }) ? [] : w.map(x => (x.g ? '*' : '') + wordId(x)) })) }, back = doc.alt && doc.alt.org === to ? doc.alt.cats : null;
  for (const c of doc.cats) { if (mine(c)) { own.set(c.id, c); continue; } for (const w of c.w) { src.set(w, { c, off: !c.on || w.off && w.co }); let r = wordId(w); if (pool.has(r)) r = '#' + (w.id = uid()); pool.set(r, w); } }
  /* Categoria idèntica a les dues organitzacions: en mana l'estat actual (nom, color, ordre i paraules que s'hi han posat o tret). */
  const off0 = new Map(ORGS[from].map(c => [c.id, c.w])), key = l => l.map(keyOf).sort().join(), same = id => { const a = off0.get(id), b = ORGS[to].find(c => c.id === id); return a && b && key(a) === key(b.w) ? doc.cats.find(c => c.id === id) : null; };
  const ref = c => c.w.map(w => (w.g ? '*' : '') + wordId(w)), placed = new Set(), out = [], owner = new Map(), plan = (back || ORGS[to]).filter(p => own.has(p.id) || ORGS[to].some(c => c.id === p.id)).map(p => {
    if (own.has(p.id)) return { own: p.id }; const s = same(p.id), { w, tr, col, extra, ...m } = p, r = s && (back || ref(s).join() !== off0.get(p.id).join()) ? ref(s) : w, t = s || p; if (r !== w) r.forEach(k => owner.set(keyOf(k), p.id));
    return { c: { ...m, on: 1, ...(t.tr ? { tr: t.tr } : {}), ...(t.col ? { col: t.col } : {}), ...(t.extra ? { extra: t.extra } : {}), w: [] }, r };
  });
  for (const { own: id, c, r } of plan) {
    if (id) { out.push(own.get(id)); own.delete(id); continue; }
    for (const x of r) { const k = keyOf(x), w = pool.get(k), o = owner.get(k); if (!w || placed.has(w) || o && o !== c.id || !o && !back && home.has(k) && src.get(w).c.id !== home.get(k)) continue; if (x[0] === '*') w.g = 1; else delete w.g; c.w.push(w); placed.add(w); } out.push(c);
  }
  out.push(...own.values());
  for (const c of doc.cats) if (!mine(c)) c.w.forEach((w, i) => { // les que no són a la llista
    if (placed.has(w)) return; const at = x => { for (const o of out) { const j = o.w.indexOf(x); if (j >= 0) return [o, j]; } }; let q = null, d = 1;
    for (let j = i - 1; j >= 0 && !q; j--) if (placed.has(c.w[j])) q = at(c.w[j]); if (!q) { d = 0; for (let j = i + 1; j < c.w.length && !q; j++) if (placed.has(c.w[j])) q = at(c.w[j]); }
    if (!q) { const t = out.find(o => o.id === c.id) || out.find(o => ORGS[to].some(x => x.id === o.id && x.w.some(r => home.get(keyOf(r)) === c.id))) || out[0]; q = [t, t.w.length]; d = 0; } q[0].w.splice(q[1] + d, 0, w); placed.add(w);
  });
  for (const c of out) if (c.w.length && ORGS[to].some(x => x.id === c.id)) { // categories apagades: si s'ajunten amb d'altres d'enceses, se'n desmarquen les paraules
    const off = w => src.get(w) && src.get(w).off; c.on = c.w.every(off) ? 0 : 1; for (const w of c.w) if (c.on && off(w)) { if (!w.off) w.off = w.co = 1; } else if (w.co) { delete w.off; delete w.co; }
  }
  doc.cats = out; doc.alt = alt; doc.set.org = to; bwKeep(doc, seen);
}

/* ---------- pictogrames en color o només amb la línia negra ---------- */
/* bw (1, línia negra; 0, color) val per a tot el document; una categoria o una paraula només en porten si es va triar a part. */
/* Els noms dels colors: a ARASAAC el dibuix sense color queda buit, i per això es veuen sempre en color. */
const NOLINE = new Set([2648, 2739, 2807, 2808, 2827, 2886, 2888, 2907, 2923, 2940, 3340, 3355, 4869, 4886, 4887, 5968, 9093, 9094, 9095, 9096, 9097, 25074, 25744, 25748, 25749, 34483, 37375]), noLine = it => !!it.wr || !it.u && NOLINE.has(it.i || it.p);
const bwCat = (S, c) => c.bw ?? S.bw, bwOf = (S, c, w) => w.bw ?? bwCat(S, c);
const setBw = (o, v, from) => { if (v === from) delete o.bw; else o.bw = v; };
/* Aplica v a tot el vocabulari, a una categoria o a una paraula: el que hi ha a dins deixa d'anar a part. */
function bwAll(doc, v) { doc.set.bw = v; for (const c of doc.cats) { delete c.bw; for (const w of c.w) delete w.bw; } }
function bwCatTo(doc, c, v) { setBw(c, v, doc.set.bw); for (const w of c.w) delete w.bw; }
const bwDiff = (l, S, c, v) => l.filter(w => !w.b && !w.off && !w.x && srcOf(w) && !noLine(w) && bwOf(S, c, w) !== v).length;
/* En canviar l'agrupació, cada paraula conserva com es veu; la categoria pren l'opció de la majoria. */
function bwKeep(doc, seen) {
  for (const c of doc.cats) {
    if (!c.w.some(w => seen.has(w))) continue; const n = [0, 0]; for (const w of c.w) if (!w.b) n[seen.get(w)]++;
    setBw(c, n[1] > n[0] ? 1 : n[0] > n[1] ? 0 : doc.set.bw, doc.set.bw); const b = bwCat(doc.set, c); for (const w of c.w) setBw(w, w.b ? b : seen.get(w), b);
  }
}

/* ---------- colors ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
/* El mateix to, però molt clar i poc saturat, perquè el pictograma destaqui sobre el color de la categoria (espai OKLCH). */
function soft(c, L = .955, C = .042) {
  const [r, g, b] = rgb(c).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), k = [.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b].map(Math.cbrt);
  let A = 1.9779984951 * k[0] - 2.428592205 * k[1] + .4505937099 * k[2], B = .0259040371 * k[0] + .7827717662 * k[1] - .808675766 * k[2]; const h = Math.hypot(A, B), f = Math.min(1, C / (h || 1)); A *= f; B *= f;
  const [l, m, s] = [L + .3963377774 * A + .2158037573 * B, L - .1055613458 * A - .0638541728 * B, L - .0894841775 * A - 1.291485548 * B].map(v => v ** 3);
  return hex([4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => 255 * (v <= .0031308 ? 12.92 * Math.max(0, v) : 1.055 * v ** (1 / 2.4) - .055)));
}
const catColor = (doc, c) => c.col || (doc.set.pal === 'c0' ? c.c0 : c.c1) || '#D5DCE2';
const inkOf = c => mix(c, '#10141c', .8);
const lineOf = c => mix(c, '#10141c', .3);

/* ---------- text ---------- */
const COV = {}, HAVE = new Set(), WANT = new Set(); // caràcters de cada tipografia; tipografies carregades; tipografies que falten
const has = (font, cp) => { const r = COV[font]; if (!r) return false; let a = 0, b = r.length / 2 - 1; while (a <= b) { const m = (a + b) >> 1; if (cp < r[2 * m]) b = m - 1; else if (cp > r[2 * m + 1]) a = m + 1; else return true; } return false; };
const covers = (font, t) => { for (const c of t) if (!has(font, c.codePointAt(0)) && !/\s/.test(c)) return false; return true; };
const scriptOf = t => /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/.test(t) ? 'arab' : /[\u0900-\u097f]/.test(t) ? 'deva' : /[\u0a00-\u0a7f]/.test(t) ? 'guru' : /[\u0980-\u09ff]/.test(t) ? 'beng' : /[\u10a0-\u10ff\u1c90-\u1cbf]/.test(t) ? 'geor' : /[\u0530-\u058f]/.test(t) ? 'armn' : /[\u2e80-\u9fff\uff00-\uffef]/.test(t) ? 'hans' : 'noto';
const langF = new Map();
/* Tipografia d'un text: la triada si té tots els caràcters de l'idioma (així tot el llibre és igual); si no, la de la seva escriptura. */
function pickFont(t, font, lang) {
  let f = font;
  if (lang && lang !== 'ca' && lang !== 'es' && DICT[lang]) {
    const k = font + lang; let v = langF.get(k);
    if (!v) { const all = [...new Set(DICT[lang].join('') + (LANGS[lang].nc ? '' : DICT[lang].join('').toUpperCase()))].join(''); langF.set(k, v = covers(font, all) ? font : LANGS[lang].s || 'noto'); }
    f = v;
  }
  if (!HAVE.has(f)) { if (FONTS[f].x) WANT.add(f); return f; }
  if (covers(f, t)) return f;
  if (f !== font && covers(font, t)) return font;
  const s = scriptOf(t); if (!HAVE.has(s)) WANT.add(s); return s;
}
const measurer = document.createElement('canvas').getContext('2d');
const widths = new Map();
function textW(t, font, weight) { // amplada per a una mida d'1 mm
  weight = wt(font, weight); const k = font + weight + '|' + t; let v = widths.get(k);
  if (v === undefined) {
    measurer.font = `${weight} 100px "${cssFont(font)}"`; measurer.fontKerning = 'none';
    v = measurer.measureText(t).width / 100; if (widths.size > 30000) widths.clear(); widths.set(k, v);
  }
  return v;
}
const HAN = /[\u3040-\u9fff\uff00-\uffef]/;
const pieces = t => HAN.test(t) ? t.match(/[\u3040-\u9fff][，。？！、…：）]*|[^\s\u3040-\u9fff]+|\s+/g).map(x => /^\s+$/.test(x) ? ' ' : x) : null; // el xinès es parteix entre caràcters
function wrap(t, font, weight, size, maxW) {
  const out = []; let cur = ''; const han = pieces(t);
  for (const w of han || t.split(/\s+/)) {
    const n = han ? cur + w : cur ? cur + ' ' + w : w;
    if (cur && textW(n.trim(), font, weight) * size > maxW) { out.push(cur.trim()); cur = w.trim(); } else cur = n;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/* Mida igual a tot el document; només es redueix quan una paraula no hi cap. */
function fitLabel(t, font, weight, size, maxW, maxLines, lang) {
  const f = pickFont(t, font, lang), F = FONTS[f], K = F.lh || 1.14;
  size *= F.k || 1; const longest = Math.max(...(pieces(t) || t.split(/\s+/)).map(w => textW(w, f, weight)), .01);
  let s = Math.min(size, maxW / longest), l = wrap(t, f, weight, s, maxW);
  while (l.length > maxLines && s > 1.3) { s *= .93; l = wrap(t, f, weight, s, maxW); }
  return { s, l, f, w: weight, lh: s * K, as: s * (F.as || .87), h: l.length * s * K, lang };
}

/* ---------- pàgines ---------- */
const R = (x, y, w, h, f, o) => ({ k: 'r', x, y, w, h, f, r: 0, ...o });
const T = (x, y, s, t, o) => { const e = { k: 't', x, y, s, t, c: INK, a: 'l', font: HF, w: 700, ...o }; if (!o || !o.fit) e.font = pickFont(t, e.font, e.lang); delete e.fit; e.w = wt(e.font, e.w); return e; };
/* Línies d'una etiqueta ja mesurada, amb y a dalt de tot. */
const put_ = (E, l, x, y, o) => l.l.forEach((ln, i) => E.push(T(x, y + l.as + i * l.lh, l.s, ln, { font: l.f, w: l.w, lang: l.lang, fit: 1, ...o })));
const iconOf = c => c.a ? (c.w.find(w => w.p && !w.off) || c).p : c.p;
/* wr: el símbol és la mateixa paraula escrita («i», «però»), que omple l'espai del pictograma. El dibuix es fa a pictos.js amb l'idioma principal, i amb les lletres del llibre (o del monogràfic: vegeu written). */
const srcOf = (it, bw) => it.wr ? { wr: 1, ...(it.k ? { k: it.k } : {}), ...(it.tr ? { tr: it.tr } : {}), ...(it.au ? { au: it.au } : {}) } : bw && noLine(it) ? srcOf(it) : it.u ? { u: it.u, fit: it.fit || 0, ...(bw ? { bw: 1 } : {}) } : it.i ? { i: it.i, ...(bw ? { bw: 1 } : {}) } : it.p ? { p: it.p, ...(it.fl ? { fl: 1 } : {}), ...(bw ? { bw: 1 } : {}) } : null;
const written = (src, S) => src && src.wr ? { ...src, up: S.upper, f: S.font } : src;
const iconSrc = (S, c) => srcOf({ p: iconOf(c) }, bwCat(S, c));
const LOGO = 640 / 367, LOGOG = 1240 / 379; // UTAC i Generador CACE
const logo = (E, x, y, w) => E.push({ k: 'i', x, y, w, h: w / LOGO, src: { i: 'utac' }, full: 1, alt: 'UTAC' });
const bookTitle = doc => doc.pers.title || tx(doc).title;

/* Repartiment de les paraules d'una categoria a la graella: full, fila i columna de cadascuna. */
function place(cat, S) {
  const vis = []; let g = 0, np = 0; // el salt d'una paraula amagada passa a la següent que es veu
  cat.w.forEach((it, wi) => { g |= it.g || 0; np |= it.np || 0; if (!it.off && (S.scr ? S.sees(it) : !it.s)) { vis.push({ it, wi, g, np }); g = np = 0; } });
  while (vis.length && vis[vis.length - 1].it.b) vis.pop(); // al final de la categoria, un blanc és un lloc buit com els altres
  const ok = S.ok || ((r, c) => S.mode !== 'escacs' || (r + c + (S.cols * S.rows === 1 ? 0 : S.start)) % 2 === 0);
  const slots = []; let pgI = 0, r = 0, c = -1;
  const next = () => { do { if (++c >= S.cols) { c = 0; if (++r >= S.rows) { r = 0; pgI++; } } } while (!ok(r, c)); };
  let used = null; // última fila amb contingut, com a [pàgina, fila]
  for (const o of vis) {
    const brk = breaks(o, S);
    if (brk && used) {
      if (brk === 2) { pgI = used[0] + 1; r = 0; c = -1; } else { pgI = used[0]; r = used[1]; c = S.cols - 1; }
    }
    next(); used = [pgI, r]; o.at = [pgI, r, c]; (slots[pgI] = slots[pgI] || {})[r + ',' + c] = o;
  }
  return { slots, ok, vis, n: Math.max(1, slots.length) + (S.scr ? 0 : cat.extra || 0) };
}
const breaks = (o, S) => o.np && !S.scr ? 2 : (o.g || o.np) && S.groups ? 1 : 0; // comença una pàgina (2) o una fila (1)

/* ---------- posar, moure i treure caselles ----------
   Les paraules omplen la graella en l'ordre de la llista, i un lloc en blanc és una casella { b: 1 } més. Aquestes funcions fan que una
   paraula vagi exactament al lloc que se li demana i que les altres es moguin com menys millor: el primer blanc que troben fa de coixí i
   atura el desplaçament. Els blancs { b: 1, s: 1 } són els dels taulers d'Asterics (S.scr, vegeu astGrid) i al paper no compten.
   Un lloc és [pàgina, fila, columna]; una tirada, les caselles que hi ha entre dos salts de fila o de pàgina. */
let zN = 1; // número de cada casella mentre l'app és oberta
const JUMP = ['g', 'np'], hole = S => ({ b: 1, ...(S.scr ? { s: 1 } : {}), a: 1, z: zN++ });
const seat = (at, S) => (at[0] * S.rows + at[1]) * S.cols + at[2], spot = (n, S) => [Math.floor(n / S.cols / S.rows), Math.floor(n / S.cols) % S.rows, n % S.cols];
const atSpot = (P, at) => (P.slots[at[0]] || {})[at[1] + ',' + at[2]];
function pluck(l, i) { const [x] = l.splice(i, 1), n = l[i]; for (const f of JUMP) if (x[f]) { if (n) n[f] = 1; delete x[f]; } return x; } // el salt passa a la següent
function trade(l, i, x) { const o = l[i]; for (const f of JUMP) { if (o[f]) x[f] = 1; else delete x[f]; delete o[f]; } l[i] = x; } // el salt es queda al lloc
function before(l, i, x) { const o = l[i]; for (const f of JUMP) if (o[f]) { x[f] = 1; delete o[f]; } l.splice(i, 0, x); } // x passa a ser la primera de la fila
function nextHole(cat, x, S) { const v = place(cat, S).vis; for (let i = v.findIndex(o => o.it === x) + 1; i && i < v.length && !breaks(v[i], S); i++) if (v[i].it.b) return v[i].wi; return -1; }
/* x acaba d'entrar a la llista: les següents es desplacen fins al primer blanc de la tirada. */
function absorb(cat, x, S) { const i = nextHole(cat, x, S); if (i >= 0) pluck(cat.w, i); }
/* x està a punt de sortir de la llista: les següents avancen fins al primer blanc de la tirada, i a partir d'allà no es mou res. */
function release(cat, x, S) { const i = nextHole(cat, x, S); if (i >= 0) cat.w.splice(i + 1, 0, hole(S)); }
/* Treu els blancs que tanquen la categoria o una tirada, si no fan cap diferència. */
function tidy(cat, S) {
  const l = cat.w; for (let i = l.length - 1; i >= 0 && (l[i].off || l[i].b); i--) if (l[i].b) pluck(l, i);
  for (;;) {
    const v = place(cat, S).vis, o = v.find((o, i) => {
      if (!o.it.b || S.scr && !o.it.s) return false; const p = v[i - 1], b = breaks(v[i + 1], S); return b && p && !breaks(o, S) && p.at[0] === o.at[0] && (b === 2 || p.at[1] === o.at[1]);
    });
    if (!o) return; pluck(l, o.wi);
  }
}
function putAt(cat, at, x, S) {
  const l = cat.w, P = place(cat, S), o = atSpot(P, at);
  if (o) { if (o.it.b) trade(l, o.wi, x); else { before(l, o.wi, x); absorb(cat, x, S); } return; }
  const to = seat(at, S), v = P.vis.filter(o => seat(o.at, S) < to).pop(), pad = [];
  for (let n = v ? seat(v.at, S) + 1 : 0; n < to; n++) { const [, r, c] = spot(n, S); if (P.ok(r, c)) pad.push(hole(S)); }
  l.splice(v ? v.wi + 1 : 0, 0, ...pad, x);
}
/* Mou x dins la categoria. Cap a un lloc buit, no es mou res més; cap a un d'ocupat, es desplacen les que hi ha entremig. */
function moveTo(cat, x, at, S) {
  const l = cat.w, P = place(cat, S), v = P.vis, i = v.findIndex(o => o.it === x), t = atSpot(P, at), j = v.indexOf(t), d = j < i ? 1 : -1; if (i < 0 || i === j) return;
  if (t && !t.it.b && !v.slice(Math.min(i, j) + 1, Math.max(i, j) + 1).some(o => breaks(o, S))) {
    let h = null; for (let k = j + d; k !== i && !h; k += d) if (v[k].it.b) h = v[k].it;
    if (h) { trade(l, v[i].wi, hole(S)); pluck(l, l.indexOf(h)); } else pluck(l, v[i].wi);
    const k = l.indexOf(t.it); if (d > 0) before(l, k, x); else l.splice(k + 1, 0, x);
  } else { trade(l, v[i].wi, hole(S)); putAt(cat, at, x, S); }
  tidy(cat, S);
}
/* Lloc del costat de x: d és el nombre de caselles que cal saltar (1 i -1, dreta i esquerra; cols i -cols, avall i amunt). */
function beside(cat, x, d, S) {
  const P = place(cat, S), o = P.vis.find(o => o.it === x); if (!o) return null;
  for (let n = seat(o.at, S) + d; n >= 0 && n < P.n * S.rows * S.cols; n += d) { const at = spot(n, S); if (P.ok(at[1], at[2])) return at; } return null;
}

/* Mida del text d'una casella de tw × th. */
const baseLab = (tw, th, S) => Math.max(LAB.min, Math.min(LAB.max, Math.min(tw * .1, th * .095))) * S.labScale;
/* ---------- caselles d'una pàgina ----------
   La fan servir el llibre i els monogràfics. o: doc, cat (llista de caselles), ci, S (opcions), q (pàgina), slots i ok (vegeu place), x, y, w, h (la zona de la graella), u, out (és per exportar),
   empty (aspecte dels llocs buits) i look(casella) → { f: fons, s i sw: vora (sw 0, segons l'amplada), ink: text, box: 1 si el dibuix va sobre un requadre blanc }. */
function grid(pg, { doc, cat, ci, S, q, slots, ok, x: gx, y: gy, w: gw, h: gh, u, out: hide, empty, look }) {
  const E = pg.els, l1 = S.l1, l2 = S.l2 && S.l2 !== l1 ? S.l2 : '', F = FONTS[S.font], lw = F.w[S.bold ? 1 : 0], gap = Math.min(S.gap, gw / S.cols * .6, gh / S.rows * .6);
  const tw = (gw - gap * (S.cols - 1)) / S.cols, th = (gh - gap * (S.rows - 1)) / S.rows;
  const ip = Math.min(1.6 * u, tw * .05), size = baseLab(tw, th, S), rr = Math.min(S.radius, tw / 3, th / 3);
  pg.tile = [tw, th];
  const arc = d => d >= rr ? 0 : rr - Math.sqrt(rr * rr - (rr - d) ** 2); // el que la cantonada es menja a una distància d de la vora
  const labX = Math.max(ip, arc(ip + size * .15) + .4), out = (a, b) => a < rr && b < rr && (rr - a) ** 2 + (rr - b) ** 2 > (rr - .3) ** 2;
  const L1 = w => mainT(w, doc), L2 = w => l2 ? secT(w, doc) : '';
  const fit1 = o => { const t = L1(o.it); return t ? fitLabel(show(t, S.upper, l1), S.font, lw, size, tw - 2 * labX, 3, l1) : null; };
  const fit2 = o => { const t = L2(o.it); return t ? fitLabel(show(t, S.upper, l2), S.font, lw, size * .94, tw - 2 * labX, 3, l2) : null; };
  for (let rI = 0; rI < S.rows; rI++) {
    const row = [];
    for (let cI = 0; cI < S.cols; cI++) row.push(slots[rI + ',' + cI]);
    const lab = o => o && !(o.it.h && hide) && !o.it.b && !o.it.x && srcOf(o.it);
    const a = row.map(o => lab(o) ? fit1(o) : null), b = row.map(o => lab(o) && l2 ? fit2(o) : null);
    const zone = l => { const h = Math.max(0, ...l.map(x => x ? x.h : 0)); return h ? h + size * .32 : 0; };
    const h1 = Math.max(size * 1.46, zone(a)), h2 = zone(b), up = S.lab === 'top', hT = up ? h1 : h2, hB = up ? h2 : h1;
    row.forEach((o, cI) => {
      const x = gx + cI * (tw + gap), y = gy + rI * (th + gap), here = ok(rI, cI), at = [q, rI, cI];
      if (o && o.it.h && hide) return; // oculta: conserva el lloc, però no surt al fitxer
      const cell = { x, y, w: tw, h: th, ci, at, els: [] }, e0 = E.length;
      if (!o || o.it.b) {
        if (here ? S.endBlank : S.chessBlank) E.push(R(x, y, tw, th, empty.f, { r: rr, s: empty.s, sw: empty.sw, slot: 1 }));
      } else {
        const it = o.it, src = written(srcOf(it, bwOf(S, cat, it)), S), img = src && !it.x, K = look(it), tc = K.ink === INK ? {} : { c: K.ink };
        E.push(R(x, y, tw, th, K.f, { r: rr, s: K.s, sw: K.sw || Math.min(1.1, tw * .03) }));
        if (img) {
          const ah = th - 2 * ip - hT - hB, aw = tw - 2 * ip; let sd = Math.max(1, Math.min(aw, ah)) * S.picScale;
          if (K.box) E.push(R(x + ip, y + ip + hT, aw, ah, '#ffffff', { r: Math.max(.3, rr - ip * .7) }));
          while (sd > 2 && out((tw - sd) / 2, ip + (ah - sd) / 2)) sd *= .985;
          E.push({ k: 'i', x: x + (tw - sd) / 2, y: y + ip + hT + (ah - sd) / 2, w: sd, h: sd, src });
          const putAt = (l, top, q_) => { if (!l) return; const zh = top ? hT : hB, y0 = top ? y + ip * .9 : y + th - ip * .9 - zh; put_(E, l, x + tw / 2, y0 + Math.max(0, (zh - l.h) / 2), { a: 'c', q: q_, ...tc }); };
          putAt(up ? a[cI] : b[cI], true, 1); putAt(up ? b[cI] : a[cI], false, 2);
        } else {
          const t1 = L1(it), t2 = L2(it), big = size * 1.7;
          const p = t1 && fitLabel(show(t1, S.upper, l1), S.font, F.w[1], big, tw - 3 * ip, 4, l1), s = t2 && fitLabel(show(t2, S.upper, l2), S.font, lw, big * .8, tw - 3 * ip, 3, l2);
          const list = (S.lab === 'bottom' ? [s, p] : [p, s]).filter(Boolean), sum = list.reduce((z, l) => z + l.h, 0) + (list.length - 1) * size * .7;
          let y0 = y + (th - sum) / 2; list.forEach((l, i) => { put_(E, l, x + tw / 2, y0, { a: 'c', q: i + 1, ...tc }); y0 += l.h + size * .7; });
        }
        for (let z = e0; z < E.length; z++) { E[z].g = ci + '-' + o.wi; E[z].alt = L1(it); }
      }
      for (let z = e0; z < E.length; z++) { E[z].tl = 1; cell.els.push(E[z]); }
      if (o) { cell.wi = o.wi; cell.it = o.it; pg.cells.push(cell); }
      else if (here) pg.cells.push(cell);
      else if (cell.els.length) { cell.dead = 1; pg.cells.push(cell); }
    });
  }
}

function layout(doc, opt = {}) {
  HF = opt.arial ? 'arial' : 'manrope';
  const S = opt.arial ? { ...doc.set, font: 'arial' } : doc.set, pages = [], X = tx(doc);
  const l1 = S.l1, l2 = S.l2 && S.l2 !== l1 ? S.l2 : '';
  let [W, H] = SIZES[S.size]; if (S.ori === 'l') [W, H] = [H, W];
  const u = Math.max(.68, Math.min(1.35, Math.min(W, H) / 210)), m = S.margin;
  const cats = doc.cats.filter(c => c.on);
  const F = FONTS[S.font], lw = F.w[S.bold ? 1 : 0];
  const add = (kind, extra) => {
    const n = pages.length, right = S.duplex && n % 2 === 1; // cares parelles: l'enquadernació és a la dreta
    const pg = { W, H, kind, key: kind, els: [], cells: [], links: [], hot: [], n, x: m + (right ? 0 : S.bind), w: W - 2 * m - S.bind, y: m, h: H - 2 * m, flip: right, ...extra };
    pages.push(pg); return pg;
  };
  const who = bookTitle(doc) + (doc.pers.name ? ' · ' + doc.pers.name : '');
  const footer = pg => {
    const y = H - m, s = 2.05 * u, cs = Math.min(Math.max(1.76, s * .9), pg.w / textW(X.cite, HF, 500)); // el crèdit d'ARASAAC, mai per sota de 5 punts si hi cap
    if (S.foot && !pg.loose) {
      const side = pg.w / 2 - textW(X.cite, HF, 500) * cs / 2 - 4, nw = textW(String(pg.n + 1), HF, 700) * s * 1.25;
      pg.els.push(T(pg.x + pg.w, y, s * 1.25, String(pg.n + 1), { c: '#3c434c', a: 'r' }));
      if (side >= 16) { const t = fitLabel(who, HF, 500, s, side, 1); if (t.l.length > 1) t.l = [t.l[0] + '…']; pg.els.push(T(pg.x, y, t.s, t.l[0], { c: '#5f6771', w: 500, font: t.f, fit: 1 })); }
      else { pg.els.push(T(pg.x, y, Math.min(cs, (pg.w - nw - 3) / textW(X.cite, HF, 500)), X.cite, { c: '#5f6771', w: 500 })); return 5 * u; } // no hi cap el títol: passa davant el crèdit
    }
    pg.els.push(T(pg.x + pg.w / 2, y, cs, X.cite, { c: '#5f6771', w: 500, a: 'c' }));
    return 5 * u;
  };

  if (S.cover) cover(add('cover'), doc, cats, u);
  if (S.personal) { const pg = add('personal'); pg.h -= footer(pg); personal(pg, doc, u); }
  let idx = null;
  if (S.index && cats.length) { idx = add('index'); idx.h -= footer(idx); }

  cats.forEach(cat => {
    const ci = doc.cats.indexOf(cat), col = catColor(doc, cat), first = pages.length;
    const { slots, ok, n: nPg } = place(cat, S);
    for (let q = 0; q < nPg; q++) {
      const pg = add('cat', { ci, first: q === 0, q, key: cat.id + '/' + q }), E = pg.els;
      pg.h -= footer(pg);
      if (S.gest) { const gh = gestH(pg.w, H, u); gestio(pg, pg.x, pg.y + pg.h - gh, pg.w, gh, u, S); pg.h -= gh + 2.5 * u; }
      const px = pg.x, pw = pg.w, py = pg.y, ph = pg.h;
      const camp = S.style === 'vora' ? null : S.style === 'suau' ? mix(col, '#ffffff', .62) : col;
      const line = lineOf(col), rad = Math.min(S.radius * 1.5, 6);
      if (camp) E.push(R(px, py, pw, ph, camp, { r: rad }));
      const pad = camp ? 3.5 * u : 0, hh = 10 * u;
      if (!camp) E.push(R(px, py, pw, hh - 1.2 * u, col, { r: Math.min(rad, 3) }));
      const ink = inkOf(col), hs = 5.2 * u, hy = py + (camp ? hh * .5 + pad * .42 : (hh - 1.2 * u) / 2) + hs * .36, hx = px + (camp ? pad + .8 : 3 * u);
      const hfit = fitLabel(show(catName(cat, doc), S.upper, l1), HF, 800, hs, pw * (l2 ? .52 : .8), 1);
      E.push(T(hx, hy, hfit.s, hfit.l.join(' '), { c: ink, w: 800, font: hfit.f, fit: 1 }));
      const n2_ = l2 && show(catT(cat, l2), S.upper, l2);
      if (n2_) { const f2 = fitLabel(n2_, HF, 500, hs * .82, pw * .34, 1, l2); E.push(T(hx + textW(hfit.l.join(' '), hfit.f, 800) * hfit.s + 4 * u, hy, f2.s, f2.l.join(' '), { c: ink, w: 500, font: f2.f, lang: l2, fit: 1 })); }
      if (nPg > 1) E.push(T(px + pw - (hx - px), hy, hs * .62, `${q + 1} ${X.of} ${nPg}`, { c: ink, a: 'r', w: 500 }));
      const gx = px + pad, gy = py + hh + (camp ? pad * .35 : 1.5 * u);
      const base = { f: '#ffffff', s: camp ? line : col, sw: camp ? .25 : 0, ink: INK };
      grid(pg, { doc, cat, ci, S, q, slots: slots[q] || {}, ok, x: gx, y: gy, w: pw - 2 * pad, h: ph - (gy - py) - pad, u, out: opt.out, empty: { f: '#ffffff', s: camp ? line : col, sw: camp ? .25 : .7 }, look: () => base });
    }
    cat._first = first;
  });

  if (idx) indexPage(idx, doc, cats, u, l2);
  const cr = add('credits'); credits(cr, doc, u);
  if (S.tabs && cats.length || S.gestEnd) tabPages(doc, cats, u, () => { const pg = add('tabs', { loose: 1, flip: 0, x: m, w: W - 2 * m }); pg.key = 'tabs/' + pg.n; pg.h -= footer(pg); return pg; }, S, l2, H);
  return pages;
}

/* ---------- línia de gestió: caselles gairebé quadrades ---------- */
const gestH = (w, H, u) => { const cw = (w - 1.5 * u * (CACE_BASE.gest.length + 1)) / CACE_BASE.gest.length; return Math.min(cw * 1.02, H * .125) + 3 * u; };
function gestio(pg, x, y, w, h, u, S, cut) {
  if (cut) pg.els.push(R(x, y, w, h + 2.8 * u, '#FBCF97', { r: 2 * u, s: lineOf('#FBCF97'), sw: .25 }), T(x + w / 2, y + h + 1.5 * u, Math.min(1.76, 2 * u), tx({ set: S }).cite, { c: '#4a4238', w: 500, a: 'c' })); // tira solta: porta el seu propi crèdit
  const g = CACE_BASE.gest, gap = 1.5 * u, col = '#FBCF97', cw = (w - gap * (g.length + 1)) / g.length, ch = h - 2 * gap, l1 = S.l1, l2 = S.l2 && S.l2 !== l1 ? S.l2 : '';
  if (!cut) pg.els.push(R(x, y, w, h, col, { r: 2 * u }));
  const s = Math.min(2.15 * u, cw * .1), W0 = FONTS[S.font].w[0], fit = (l, k) => l ? g.map((_, i) => { const t = tr(l, GESTI + i); return t ? fitLabel(show(t, S.upper, l), S.font, W0, s * k, cw - 1.4 * u, 2, l) : null; }) : [];
  const a = fit(l1, 1), b = fit(l2, .95), zone = l => Math.max(0, ...l.map(q => q ? q.h : 0)) + (l.length ? .9 * u : 0);
  const up = S.lab !== 'bottom', hT = zone(up ? a : b), hB = zone(up ? b : a);
  g.forEach((it, i) => {
    const e0 = pg.els.length, cx = x + gap + i * (cw + gap), cy = y + gap;
    pg.els.push(R(cx, cy, cw, ch, '#ffffff', { r: 1.2 * u, s: lineOf(col), sw: .2 }));
    const at = (l, top, q) => { if (l) { const zh = top ? hT : hB; put_(pg.els, l, cx + cw / 2, (top ? cy + .3 * u : cy + ch - zh - .3 * u) + (zh - l.h) / 2, { a: 'c', q }); } };
    at((up ? a : b)[i], true, 1); at((up ? b : a)[i], false, 2);
    const ah = ch - hT - hB - 1.2 * u, sd = Math.min(cw - 1.6 * u, ah);
    pg.els.push({ k: 'i', x: cx + (cw - sd) / 2, y: cy + hT + .6 * u + (ah - sd) / 2, w: sd, h: sd, src: srcOf({ p: it.p }, S.bw) });
    for (let z = e0; z < pg.els.length; z++) { pg.els[z].g = 'gest' + i; pg.els[z].alt = tr(l1, GESTI + i); }
  });
}

/* ---------- pestanyes per retallar, com les del final del llibret original però més grans ---------- */
function tabPages(doc, cats, u, page, S, l2, H) {
  const X = tx(doc), gap = 4; let pg = page(), y = pg.y;
  const head = (t, n) => {
    pg.els.push(T(pg.x, y + 5.2 * u, 6 * u, t, { w: 800 })); y += 10.5 * u;
    const s = 3.1 * u; wrap(n, HF, 500, s, pg.w).forEach(l => { pg.els.push(T(pg.x, y, s, l, { w: 500, c: '#5a626c' })); y += s * 1.4; }); y += 3 * u;
  };
  if (S.tabs && cats.length) {
    head(X.tabs, X.tabsN);
    const cols = Math.max(1, Math.floor((pg.w + gap + .01) / (S.tabW + gap))), w = Math.min(S.tabW, pg.w), h = w * (l2 ? .76 : .62), pad = w * .035;
    const fits = cats.map(c => [[catName(c, doc), S.l1, 700, 1], ...(l2 && catT(c, l2) ? [[catT(c, l2), l2, 500, .92]] : [])].map(([t, l, wg, k]) => fitLabel(show(t, S.upper, l), HF, wg, w * .082 * k, w - 2.6 * pad, 2, l)));
    const z1 = Math.max(...fits.map(f => f[0].h)) + pad * 1.1, z2 = l2 ? Math.max(0, ...fits.map(f => f[1] ? f[1].h : 0)) + pad * 1.1 : pad;
    const up = S.lab !== 'bottom';
    cats.forEach((c, i) => {
      if (i && i % cols === 0) { y += h + gap; if (y + h > pg.y + pg.h) { pg = page(); y = pg.y; } }
      const x = pg.x + (i % cols) * (w + gap), col = catColor(doc, c), e0 = pg.els.length, E = pg.els, zt = up ? z1 : z2, zb = up ? z2 : z1;
      E.push(R(x, y, w, h, col, { s: lineOf(col), sw: .25, r: Math.min(S.radius, 3) }));
      const at = (l, top, q) => { if (l) { const zh = top ? zt : zb; put_(E, l, x + w / 2, (top ? y : y + h - zh) + (zh - l.h) / 2, { a: 'c', c: inkOf(col), q }); } };
      at(fits[i][0], up, up ? 1 : 2); at(fits[i][1], !up, up ? 2 : 1);
      const sd = Math.min(h - zt - zb, w * .6), bx = x + (w - sd) / 2, by = y + zt + (h - zt - zb - sd) / 2;
      E.push(R(bx, by, sd, sd, '#ffffff', { r: Math.min(S.radius * .7, sd / 6) }), { k: 'i', x: bx + sd * .05, y: by + sd * .05, w: sd * .9, h: sd * .9, src: iconSrc(S, c) });
      for (let z = e0; z < E.length; z++) { E[z].g = 'tab' + i; E[z].alt = catName(c, doc); }
    });
    y += h + 9 * u;
  }
  if (S.gestEnd) {
    const gh = gestH(pg.w, H, u); if (y + gh + 21 * u > pg.y + pg.h) { pg = page(); y = pg.y; }
    head(X.gest, X.gestN); gestio(pg, pg.x, y, pg.w, gh, u, S, 1);
  }
}

function mosaic(pg, cats, doc, x, y, w, h, cols, gap, names, u, l2, tall = l2 ? 1.42 : 1.3) {
  const rows = Math.ceil(cats.length / cols), cw = (w - gap * (cols - 1)) / cols, ch = Math.min((h - gap * (rows - 1)) / rows, cw * tall), out = [];
  cats.forEach((c, i) => {
    const cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap), col = catColor(doc, c);
    pg.els.push(R(cx, cy, cw, ch, col, { r: Math.min(2.6 * u, cw / 4) }));
    let nh = 0;
    if (names) {
      const s = Math.min(3.7 * u, cw * .1), l = fitLabel(show(catName(c, doc), doc.set.upper, doc.set.l1), HF, 700, s, cw - 4 * u, 2), b = l2 && catT(c, l2) ? fitLabel(show(catT(c, l2), doc.set.upper, l2), HF, 500, s * .9, cw - 4 * u, 2, l2) : null;
      nh = s * 1.16 * 2 + 2.6 * u + (l2 ? s * 2.1 : 0);
      const tot = l.h + (b ? b.h + .5 * u : 0), y0 = cy + 1.2 * u + (nh - 1.2 * u - tot) / 2;
      put_(pg.els, l, cx + cw / 2, y0, { a: 'c', c: inkOf(col) }); if (b) put_(pg.els, b, cx + cw / 2, y0 + l.h + .5 * u, { a: 'c', c: inkOf(col) });
    }
    const sd = Math.min(cw, ch - nh) - 5 * u, bx = cx + (cw - sd) / 2, by = cy + nh + (ch - nh - sd) / 2 - (names ? 1 * u : 0);
    pg.els.push(R(bx, by, sd, sd, '#ffffff', { r: Math.min(2 * u, sd / 5) }), { k: 'i', x: bx + sd * .07, y: by + sd * .07, w: sd * .86, h: sd * .86, src: iconSrc(doc.set, c) });
    out.push([cx, cy, cw, ch]);
  });
  return out;
}

function cover(pg, doc, cats, u) {
  const { x, y, w, h } = pg, P = doc.pers, X = tx(doc), land = pg.W > pg.H;
  const t = fitLabel(bookTitle(doc), HF, 800, 12.5 * u, w, 2), lg = 25 * u, gap = 2.4 * u, n = Math.max(1, cats.length);
  const text = t.s * (.5 + (t.l.length - 1) * 1.08) + 21.5 * u + (P.name ? 1.2 * u : 0), base = h * (land ? .62 : .7), max = Math.max(base, h - text - 8 * u); // el títol, el nom i els crèdits sempre hi han de cabre
  /* Caselles quadrades, amb el mateix marc prim a tots quatre costats, sigui quin sigui el nombre de categories (com en Marc va triar per a la portada de 15). */
  const quad = c => { const r = Math.ceil(n / c); return r * (w - gap * (c - 1)) / c + gap * (r - 1); };
  let cols = Math.min(land ? 7 : 4, n), end = y; while (cols < n && quad(cols) > max + .5) cols++;
  if (cats.length) { const b = mosaic(pg, cats, doc, x, y, w, Math.max(base, Math.min(max, quad(cols))), cols, gap, false, u, 0, 1.06).pop(); end = b[1] + b[3]; }
  let by = end + Math.min((h - base) * .24, y + h - end - text) + t.s * .5;
  t.l.forEach((ln, i) => pg.els.push(T(x, by + i * t.s * 1.08, t.s, ln, { w: 800, font: t.f, fit: 1 })));
  by += (t.l.length - 1) * t.s * 1.08 + 9 * u;
  const sb = fitLabel(P.name || X.sub, HF, 500, P.name ? 6.6 * u : 4.8 * u, w - lg - 6 * u, 1); pg.els.push(T(x, by + (P.name ? 1.2 * u : 0), sb.s, sb.l.join(' '), { w: 500, c: '#434a54', font: sb.f, fit: 1 }));
  const ct = fitLabel(X.cite, HF, 500, Math.max(1.76, 2.1 * u), w - lg - 5 * u, 2); ct.l.forEach((ln, i) => pg.els.push(T(x, y + h - (ct.l.length - 1 - i) * ct.lh, ct.s, ln, { w: 500, c: '#5f6771', font: ct.f, fit: 1 })));
  logo(pg.els, x + w - lg, y + h - lg / LOGO, lg);
}

function personal(pg, doc, u) {
  const P = doc.pers, X = tx(doc), { x, y, w, h } = pg, E = pg.els, col = mix('#B7A8D8', '#ffffff', .72), dark = '#3d3558';
  const ph = Math.min(w * .3, h * .24), g = 5 * u, lg = 19 * u;
  E.push(R(x, y, w, ph + 2 * g, col, { r: 4 * u }));
  E.push(R(x + g, y + g, ph, ph, '#ffffff', { r: 2.5 * u, s: '#a79fc4', sw: .3 }));
  pg.hot.push({ x: x + g, y: y + g, w: ph, h: ph, act: 'photo' });
  if (P.photo) E.push({ k: 'i', x: x + g + 1, y: y + g + 1, w: ph - 2, h: ph - 2, src: { u: P.photo, fit: 1 } });
  else E.push(T(x + g + ph / 2, y + g + ph / 2 + 1, 3.2 * u, X.photo, { a: 'c', w: 500, c: '#8a83a3' }));
  const tX = x + 2 * g + ph, tw = w - ph - 3 * g; let ty = y + g + 7 * u;
  logo(E, x + w - g - lg, y + g * .8, lg);
  const nm = fitLabel(bookTitle(doc), HF, 800, 8 * u, tw - lg - 4 * u, 1); E.push(T(tX, ty, nm.s, nm.l.join(' '), { w: 800, c: dark, font: nm.f, fit: 1 })); ty += 9.5 * u;
  const intro = P.intro || X.intro, iF = pickFont(intro, HF); let is = 4.3 * u, il = wrap(intro, iF, 500, is, tw);
  while (il.length * is * 1.38 > ph - 13 * u && is > 1.9) { is *= .95; il = wrap(intro, iF, 500, is, tw); }
  il.forEach((l, i) => E.push(T(tX, ty + i * is * 1.38, is, l, { w: 500 })));
  let cy = y + ph + 2 * g + g;
  const vals = [P.name, P.age && P.age + (/^\d+$/.test(P.age) ? X.years : ''), P.lives, P.goes, P.phone], rh = 10.5 * u;
  X.rows.forEach((k, i) => {
    const by = cy + i * rh + 6.6 * u, v = vals[i];
    E.push(T(x + 1, by, 3.7 * u, k, { c: dark }), R(x + 38 * u, by + 1.5 * u, w - 38 * u - 1, .25, '#a9afb8'));
    if (v) { const f = fitLabel(v, HF, 500, 4.2 * u, w - 42 * u, 1); E.push(T(x + 39 * u, by, f.s, f.l.join(' '), { w: 500, font: f.f, fit: 1 })); }
  });
  cy += X.rows.length * rh + 4 * u;
  const cards = [[X.int, P.interests, '#CDF0B5'], [X.like, P.likes, '#FFEE93'], [X.dis, P.dislikes, '#FAC3F2']], cw = (w - 2 * g) / 3, chh = y + h - cy;
  cards.forEach(([t, v, c], i) => {
    const cx = x + i * (cw + g); E.push(R(cx, cy, cw, chh, mix(c, '#ffffff', .5), { r: 3 * u }));
    const tf = fitLabel(t, HF, 700, 4 * u, cw - 7 * u, 1); E.push(T(cx + 3.5 * u, cy + 7 * u, tf.s, tf.l[0], { c: inkOf(c) }));
    let yy = cy + 14.5 * u, s = 3.7 * u;
    const ls = String(v || '').split(/\n/).filter(a => a.trim());
    for (const a of ls) for (const l of wrap(a, pickFont(a, HF), 500, s, cw - 7 * u)) { if (yy < cy + chh - 2) E.push(T(cx + 3.5 * u, yy, s, l, { w: 500 })); yy += s * 1.4; }
    if (!ls.length) for (; yy < cy + chh - 4 * u; yy += 9 * u) E.push(R(cx + 3.5 * u, yy, cw - 7 * u, .25, mix(c, '#5a6068', .45)));
  });
}

function indexPage(pg, doc, cats, u, l2) {
  const land = pg.W > pg.H, cols = Math.min(cats.length, land ? 6 : 4), hh = 11 * u;
  pg.els.push(T(pg.x, pg.y + 7 * u, 7 * u, show(tx(doc).index, doc.set.upper, doc.set.l1), { w: 800 }));
  mosaic(pg, cats, doc, pg.x, pg.y + hh, pg.w, pg.h - hh, cols, 3 * u, true, u, l2).forEach((r, i) => pg.links.push({ r, to: cats[i]._first }));
}

function credits(pg, doc, u) {
  const X = tx(doc), used = { pdf: 0, own: 0, fl: 0 }, land = pg.W > pg.H;
  for (const c of doc.cats) if (c.on) for (const w of c.w) if (!w.off && !w.h) { if (w.u) used.own++; else if (w.i) used.pdf++; else if (w.p && w.fl) used.fl++; }
  if (doc.set.personal && doc.pers.photo) used.own++;
  const [[t0, b0], ...rest] = X.b, blocks = [[t0, used.fl ? b0 + ' ' + X.bf : b0], ...rest];
  if (doc.set.l2 && doc.set.l2 !== doc.set.l1) blocks.push(X.bt); if (used.pdf) blocks.push(X.bp); if (used.own) blocks.push(X.bo);
  const E = pg.els, w = Math.min(pg.w, (land ? 200 : 150) * u), lg = 20 * u, end = pg.y + pg.h; let k = 1, L, y;
  for (; ; k *= .95) { // els crèdits han de sortir sencers a qualsevol mida de pàgina
    L = []; y = pg.y + 22 * u;
    for (const [t, b] of blocks) {
      L.push(T(pg.x, y, 3.9 * u * k, t, { w: 700 })); y += 5.6 * u * k;
      for (const l of wrap(b, HF, 500, 3.4 * u * k, w)) { L.push(T(pg.x, y, 3.4 * u * k, l, { w: 500, c: '#30363e' })); y += 4.9 * u * k; }
      y += 4.5 * u * k;
    }
    if (y - 6 * u * k < end - 4 * u || k < .5) break;
  }
  // a dalt a la dreta, el logotip de la UTAC i el del Generador, tots dos amb la mateixa alçada
  const lh = lg / LOGO, gw = lh * LOGOG, gx = pg.x + pg.w - gw;
  logo(E, gx - 5 * u - lg, pg.y, lg); E.push({ k: 'i', x: gx, y: pg.y, w: gw, h: lh, src: { i: 'gcace' }, full: 1, alt: 'Generador CACE' });
  E.push(T(pg.x, pg.y + 8 * u, 7 * u, X.cred, { w: 800 }), ...L, T(pg.x, end, 2.3 * u, X.made, { w: 500, c: '#5f6771' }));
}
