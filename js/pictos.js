/* Pictogrames: paquets locals, cerca en català o castellà i baixada d'ARASAAC en alta resolució. */
'use strict';
const B64 = {}, URLS = {}, packs = {}, packOf = {}, bwPack = {};
self.CACE_PACK = o => { for (const k in o) B64[k] = B64[k] || o[k]; }; // els paquets del CACE es carreguen primer i són a més resolució
const addScript = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('No carrega: ' + src)); document.head.append(s); });
const loadPack = n => packs[n] || (packs[n] = addScript(`data/${n}.js`).catch(e => { delete packs[n]; throw e; }));
/* Paraules clau d'ARASAAC per idioma (ca, es, en, fr i gl) i, a l'inrevés, el nom de cada pictograma. */
const KWS = {}, KW = {}, NAME = {}, kwReady = {}; let indexReady = null;
self.CACE_KWL = (l, o) => { KWS[l] = o; };
const HASKW = ['ca', 'es', 'en', 'fr', 'gl'];
function loadIndex(lang = 'ca') {
  indexReady = indexReady || addScript('data/index.js').then(() => { KWS.ca = CACE_KW; CACE_PACKS.p.forEach((a, n) => a.forEach(i => { packOf[i] = 'p' + n; bwPack[i] = 'bp' + n; })); CACE_PACKS.b.forEach((a, n) => a.forEach(i => { bwPack[i] = 'b' + n; })); }).catch(e => { indexReady = null; throw e; });
  return kwReady[lang] || (kwReady[lang] = indexReady.then(() => lang === 'ca' ? 0 : addScript(`data/kw-${lang}.js`)).then(() => {
    const N = NAME[lang] = {}; KW[lang] = Object.keys(KWS[lang]).map(w => [plain(w), w, KWS[lang][w]]);
    for (const [, w, ids] of KW[lang]) ids.forEach((i, q) => { if (!(i in N) || q === 0 && !N[i][1]) N[i] = [w, q === 0]; });
  }).catch(e => { delete kwReady[lang]; throw e; }));
}
const picName = (i, lang = 'ca') => ((NAME[lang] || {})[i] || [''])[0];
const isName = (t, id, lang) => !!KWS[lang] && (KW[lang] || []).some(([p, , ids]) => p === plain(t) && ids.includes(id)); // el text és una paraula clau d'aquest pictograma?
/* Paraula sencera de cada pictograma quan q és a mig escriure («rino» → «rinoceront»): el seu nom, si és el que s'escrivia, o la paraula clau més curta que hi lliga. No hi surten els que ja tenen q com a paraula clau ni els que no hi tenen res a veure. */
function fullWords(q, ids, lang = 'ca') {
  q = plain(q); const on = new Set(ids), out = new Map(), done = new Set(); if (!q) return out;
  for (const [p, w, l] of KW[lang] || []) {
    const same = p === q; if (!same && !p.startsWith(q) && !p.includes(' ' + q) && !p.includes("'" + q)) continue;
    for (const id of l) if (on.has(id)) { if (same) done.add(id); const r = w === picName(id, lang) ? 0 : p.startsWith(q) ? 1 : 2, b = out.get(id); if (!b || r < b[0] || r === b[0] && w.length < b[1].length) out.set(id, [r, w]); }
  }
  done.forEach(id => out.delete(id)); return new Map([...out].map(([id, b]) => [id, b[1]]));
}

function search(q, lang = 'ca') {
  q = plain(q); if (!q || !KW[lang]) return [];
  const hit = [];
  for (const [p, , ids] of KW[lang]) {
    const w = p; let r = -1;
    if (w === q) r = 0; else if (w.startsWith(q + ' ')) r = 1; else if (w.startsWith(q)) r = 2; else if (w.includes(' ' + q) || w.includes("'" + q)) r = 3; else if (q.length > 3 && q.startsWith(w) && w.length > 3) r = 4;
    if (r >= 0) ids.forEach((id, i) => hit.push([r, r === 0 ? 0 : w.length, i, id]));
  }
  if (!hit.length && q.includes(' ')) return [...new Set(q.split(/[\s']+/).filter(w => w.length > 2).flatMap(w => search(w, lang).slice(0, 20)))];
  hit.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return [...new Set(hit.map(h => h[3]))];
}
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
/* Clau d'una imatge. La versió sense color d'un dibuix (bw) es desa a part, amb una b al davant. */
const srcKey = s => s.wr ? 'wr' + JSON.stringify(s) : s.bw ? 'b' + (s.u ? ':' + s.u : s.i || s.p) : s.u || s.i || s.p;
/* Adreça local (blob:) d'una imatge, o null si encara no és aquí. */
function urlOf(src, doc) {
  if (src.wr) return wordURL(src, doc);
  if (src.u && !src.bw) return doc.imgs[src.u] || null;
  const k = srcKey(src);
  if (URLS[k]) return URLS[k];
  if (B64[k]) return URLS[k] = URL.createObjectURL(new Blob([bytes(B64[k])], { type: 'image/png' }));
  return null;
}
/* La paraula escrita com a símbol: tan grossa com hi càpiga, sense que les curtes («I») passin de l'alçada d'un pictograma. */
function wordURL(src, doc) {
  const l = doc.set.l1, t = showSym(mainT(src, doc), src.up ?? doc.set.upper, l); if (!t) return null;
  const f = pickFont(t, src.f || doc.set.font, l), k = 'wr|' + f + '|' + l + '|' + t; if (URLS[k]) return URLS[k];
  const N = 600, c = document.createElement('canvas'), x = c.getContext('2d'), font = z => { x.font = `${wt(f, 700)} ${z}px "${cssFont(f)}"`; return x.measureText(t); }; c.width = c.height = N;
  const m = font(100), W = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, H = Math.max(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, x.measureText('H').actualBoundingBoxAscent); font(100 * Math.min(N * .94 / W, N * .72 / H));
  const b = x.measureText(t); x.fillStyle = '#000'; x.fillText(t, (N - b.actualBoundingBoxRight + b.actualBoundingBoxLeft) / 2, (N + b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
  const u = URL.createObjectURL(new Blob([bytes(c.toDataURL('image/png').split(',')[1])], { type: 'image/png' })); if (HAVE.has(f)) URLS[k] = u; return u;
}
async function ensure(src, doc) {
  if (src.wr) return;
  const k = srcKey(src); if (src.u && !src.bw || URLS[k] || B64[k]) return;
  if (src.bw) { if (!making.has(k)) making.set(k, noColor(src, doc, k).finally(() => making.delete(k))); return making.get(k); }
  await loadIndex();
  if (packOf[k]) await loadPack(packOf[k]);
  if (!B64[k]) { // pictograma més nou que la llibreria
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 8000);
    try {
      const r = await fetch(`https://static.arasaac.org/pictograms/${k}/${k}_500.png`, { signal: c.signal }); if (!r.ok) throw new Error('ARASAAC ' + r.status);
      URLS[k] = URL.createObjectURL(await r.blob());
    } finally { clearTimeout(tm); }
  }
}
/* Versió sense color: el dibuix de línia d'ARASAAC (paquets locals o la web); si no n'hi ha, es treu del dibuix en color. Una imatge pròpia passa a grisos. */
const making = new Map(); let lineNet = true;
async function noColor(src, doc, k) {
  const { bw, fl, ...own } = src;
  if (src.p) {
    await loadIndex(); if (bwPack[src.p]) await loadPack(bwPack[src.p]).catch(() => {}); if (B64[k]) return;
    if (lineNet) {
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 8000);
      try { const r = await fetch(`https://static.arasaac.org/pictograms/${src.p}/${src.p}_nocolor_500.png`, { signal: c.signal }); if (r.ok) { URLS[k] = await repaint(URL.createObjectURL(await r.blob())); return; } }
      catch (e) { lineNet = false; } finally { clearTimeout(tm); }
    }
  }
  await ensure(own, doc); const u = urlOf(own, doc); if (!u) throw new Error('imatge'); URLS[k] = await repaint(u, src.u ? 'grisos' : MARK.has(src.i) ? 'marca' : 'línia');
}
/* Torna a pintar una imatge sobre fons blanc: tal com és, en grisos o només amb la línia fosca i els límits entre colors. En alguns dibuixos el vermell marca el que importa (quin dels tres rellotges, el signe d'admiració): hi queda gris, com fa ARASAAC. */
const MARK = new Set(['o4_2_0', 'o4_3_2', 'o15_0_1']);
async function repaint(u, how) {
  const im = await loadImg(u), W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0);
  if (how) {
    const d = x.getImageData(0, 0, W, H), p = d.data, n = W * H, o = new Uint8ClampedArray(n);
    if (how === 'grisos') for (let i = 0, j = 0; i < n; i++, j += 4) o[i] = .299 * p[j] + .587 * p[j + 1] + .114 * p[j + 2];
    else {
      const s = Math.max(1, Math.round(Math.max(W, H) / 200)), far = (a, b) => Math.max(Math.abs(p[a] - p[b]), Math.abs(p[a + 1] - p[b + 1]), Math.abs(p[a + 2] - p[b + 2]));
      for (let y = 0, i = 0; y < H; y++) for (let q = 0; q < W; q++, i++) {
        const j = 4 * i, ink = (Math.max(p[j], p[j + 1], p[j + 2]) - 60) / 55; let e = 0; // la línia dels pictogrames és gairebé negra
        if (ink > 0) { if (q >= s) e = far(j, j - 4 * s); if (y >= s) e = Math.max(e, far(j, j - 4 * s * W)); }
        const red = how === 'marca' ? Math.min(1, Math.max(0, (p[j] - Math.max(p[j + 1], p[j + 2]) - 60) / 60)) : 0;
        o[i] = red > .5 ? 100 : 255 * Math.min(1 - .6 * red, Math.max(0, ink), Math.max(0, 1 - (e - 60) / 50));
      }
    }
    for (let i = 0, j = 0; i < n; i++, j += 4) { p[j] = p[j + 1] = p[j + 2] = o[i]; p[j + 3] = 255; } x.putImageData(d, 0, 0);
  }
  return URL.createObjectURL(await new Promise(ok => c.toBlob(ok, how === 'grisos' && W * H > 25e4 ? 'image/jpeg' : 'image/png', .9)));
}
let hdOK = null; const HD = new Map();
async function hdURL(id, px) {
  if (hdOK === false) return null;
  const k = id + '_' + px; if (HD.has(k)) return HD.get(k);
  for (let t = 0; t < 2; t++) {
    try {
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 15000);
      const r = await fetch(`https://static.arasaac.org/pictograms/${id}/${id}_${px}.png`, { signal: c.signal }); clearTimeout(tm);
      if (r.status === 404) return null;
      if (r.ok) { const u = URL.createObjectURL(await r.blob()); hdOK = true; HD.set(k, u); return u; }
    } catch (e) { if (hdOK === null) { hdOK = false; return null; } }
  }
  return null;
}
async function searchOnline(q, lang = 'ca') {
  const r = await fetch(`https://api.arasaac.org/api/pictograms/${lang}/search/` + encodeURIComponent(q)); if (r.status === 404) return []; if (!r.ok) throw new Error(r.status);
  return (await r.json()).filter(p => !p.sex && !p.violence).map(p => p._id);
}
/* Paraula d'ARASAAC per a un pictograma en un altre idioma (per a caselles noves); '' si no n'hi ha. */
let trOff = false;
addEventListener('online', () => { lineNet = true; trOff = false; }); // quan torna la connexió, es torna a provar
async function nameIn(id, lang) {
  if (HASKW.includes(lang)) { await loadIndex(lang); return picName(id, lang); }
  if (trOff) return '';
  try {
    const r = await fetch(`https://api.arasaac.org/api/pictograms/${lang}/${id}`); if (!r.ok) return '';
    const k = ((await r.json()).keywords || [])[0]; return k && typeof k.keyword === 'string' ? k.keyword.slice(0, 60) : '';
  } catch (e) { trOff = true; return ''; }
}
