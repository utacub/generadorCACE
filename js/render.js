/* Dibuix de les pàgines: SVG per a la pantalla i PDF per a la impremta. */
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const n2 = v => +v.toFixed(3);
/* Un element en SVG, amb les coordenades relatives a (ox, oy). Les imatges que encara no són aquí van a miss. */
function elSVG(e, doc, miss, ox = 0, oy = 0) {
  const x = e.x - ox, y = e.y - oy;
  if (e.k === 'r') return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(e.w)}" height="${n2(e.h)}" rx="${n2(Math.min(e.r, e.w / 2, e.h / 2))}" fill="${e.f}"${e.s ? ` stroke="${e.s}" stroke-width="${n2(e.sw)}"` : ''}/>`;
  if (e.k === 't') {
    const rtl = RTL.test(e.t), an = rtl ? { l: 'end', c: 'middle', r: 'start' } : { l: 'start', c: 'middle', r: 'end' };
    return `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(e.s)}" font-family="${cssFont(e.font)}" font-weight="${e.w}" fill="${e.c}" text-anchor="${an[e.a]}"${rtl ? ' direction="rtl"' : ''}${e.lang ? ` lang="${e.lang}"` : ''}>${esc(e.t)}</text>`;
  }
  let u = urlOf(e.src, doc); if (!u && e.src.bw) { miss.push(e.src); u = urlOf({ ...e.src, bw: 0 }, doc); } // mentre no arriba el dibuix sense color, es veu l'altre
  if (u) return `<image x="${n2(x)}" y="${n2(y)}" width="${n2(e.w)}" height="${n2(e.h)}" href="${esc(u)}" preserveAspectRatio="xMidYMid ${e.src.fit ? 'slice' : 'meet'}"${e.src.fl ? ` transform="matrix(-1 0 0 1 ${n2(2 * x + e.w)} 0)"` : ''}/>`;
  if (!e.src.u && !e.src.bw) miss.push(e.src);
  return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(e.w)}" height="${n2(e.h)}" fill="#eef1f3"/>`;
}
/* Fons de la pàgina (tot menys les caselles, que a la pantalla van a banda perquè es puguin moure). */
function svgPage(pg, doc) {
  const miss = [], o = pg.els.filter(e => !e.tl).map(e => elSVG(e, doc, miss)).join('');
  return { miss, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pg.W} ${pg.H}" aria-hidden="true">${o}</svg>` };
}

const loadImg = u => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('imatge')); i.src = u; });
/* Imatge lleugera a partir d'un canvas: PNG si és un dibuix de pocs colors; si no, JPEG amb la qualitat que calgui perquè pesi poc. */
async function lightBlob(c, max) {
  const B = (t, q) => new Promise(ok => c.toBlob(ok, t, q)), png = await B('image/png'); let j = await B('image/jpeg', .86);
  if (png.size <= Math.max(j.size * 1.1, 50000) && png.size <= max) return png;
  for (const q of [.8, .73, .66]) { if (j.size <= max) break; j = await B('image/jpeg', q); }
  return j;
}
async function deflate(u8) {
  const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer());
}
const rrPath = (w, h, r) => { r = Math.min(r, w / 2, h / 2); if (r < .01) return `M0 0H${w}V${h}H0Z`; const k = r * .4477; return `M${r} 0L${w - r} 0C${w - k} 0 ${w} ${k} ${w} ${r}L${w} ${h - r}C${w} ${h - k} ${w - k} ${h} ${w - r} ${h}L${r} ${h}C${k} ${h} 0 ${h - k} 0 ${h - r}L0 ${r}C0 ${k} ${k} 0 ${r} 0Z`; };

/* Ordre de les pàgines als fulls: 1, 2 (dues de costat) o 3 (llibret plegat i grapat) */
function sheets(n, mode) {
  if (mode === 1) return [...Array(n).keys()].map(i => [i]);
  if (mode === 2) return Array.from({ length: Math.ceil(n / 2) }, (_, i) => [2 * i, 2 * i + 1 < n ? 2 * i + 1 : null]);
  const t = Math.ceil(n / 4) * 4, g = i => i < n ? i : null, out = [];
  for (let i = 0; i < t / 2; i++) out.push(i % 2 ? [g(i), g(t - 1 - i)] : [g(t - 1 - i), g(i)]);
  return out;
}

/* La millor imatge disponible: ARASAAC en alta resolució si s'hi pot arribar; si no, la llibreria local. */
const isLogo = src => src.i === 'utac' || src.i === 'gcace';
async function pick(src, w, wantHD, doc) {
  if (isLogo(src)) return { u: urlOf(src, doc), isHD: false };
  const big = src.p && src.bw && await loadIndex().then(() => /^b\d/.test(bwPack[src.p]), () => false); // la línia negra del CACE ja és a l'app a 500 píxels
  if (src.p && wantHD && !(big && w <= 62)) { const t = src.bw ? 'nocolor_' : '', u = (w > 62 && await hdURL(src.p, t + 2500)) || await hdURL(src.p, t + 500); if (u) return { u, isHD: true }; }
  try { await ensure(src, doc); } catch (e) { return { u: null }; }
  return { u: urlOf(src, doc), isHD: !!big };
}
function images(pages) {
  const need = new Map();
  for (const p of pages) for (const e of p.els) if (e.k === 'i') { const k = JSON.stringify(e.src), v = need.get(k); if (!v || v.w < e.w) need.set(k, { src: e.src, w: e.w }); }
  return [...need];
}

async function makePDF(doc, pages, onStep, signal) {
  if (!self.PDFLib) { await addScript('lib/pdf-lib.min.js'); await addScript('lib/regenerator-runtime.js'); await addScript('lib/fontkit.umd.min.js'); }
  const { PDFDocument, PDFName, PDFRawStream, PDFHexString, PDFOperator, PDFNumber, rgb: RGB, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } = PDFLib;
  const K = 72 / 25.4, S = doc.set, X = tx(doc), pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  pdf.setTitle(doc.name || bookTitle(doc), { showInWindowTitleBar: true }); pdf.setLanguage(S.l1); pdf.setCreator('Generador CACE'); pdf.setProducer('Generador CACE');
  pdf.setSubject(X.subj + ' ' + X.cite); pdf.setKeywords(['CACE', 'CAA', 'ARASAAC', 'CC BY-NC-SA']);
  const col = h => { const [r, g, b] = rgb(h); return RGB(r / 255, g / 255, b / 255); };
  await loadFonts();
  const fonts = {}, font = async (f, w) => fonts[f + w] || (fonts[f + w] = await pdf.embedFont(fontData[f + w], { subset: false }));
  // 1. imatges: cadascuna s'incrusta un sol cop, a la mida més gran en què surt
  const refs = new Map(), list = images(pages), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let done = 0, hd = 0, low = 0, lost = 0;
  if (S.hd && hdOK === null) { const f = list.find(([, v]) => v.src.p); if (f) await hdURL(f[1].src.p, 500); }
  const embed = async ([k, v]) => {
    const { src, w } = v, { u, isHD } = await pick(src, w, S.hd, doc);
    if (!u) { lost++; return; }
    let im; try { im = await loadImg(u); } catch (e) { lost++; return; }
    if (src.p) isHD ? hd++ : low++;
    if (signal.aborted) return;
    if (isLogo(src)) { refs.set(k, { ref: (await pdf.embedPng(B64[src.i])).ref, box: [0, 0, 1, 1] }); return; } // els logotips conserven la transparència
    let W = im.naturalWidth, H = im.naturalHeight, sx = 0, sy = 0, sw = W, sh = H, box = [0, 0, 1, 1];
    if (src.fit) { sw = sh = Math.min(W, H); sx = (W - sw) / 2; sy = (H - sh) / 2; } else if (W !== H) { const q = Math.max(W, H); box = [(1 - W / q) / 2, (1 - H / q) / 2, W / q, H / q]; }
    const cap = Math.round(w / 25.4 * 400), f = Math.min(1, Math.max(cap, 300) / Math.max(sw, sh)), tw = Math.max(1, Math.round(sw * f)), th = Math.max(1, Math.round(sh * f));
    // des d'aquí fins a getImageData no hi ha cap espera: el canvas és compartit
    cv.width = tw; cv.height = th; cx.fillStyle = '#fff'; cx.fillRect(0, 0, tw, th); cx.imageSmoothingQuality = 'high'; if (src.fl) { cx.translate(tw, 0); cx.scale(-1, 1); }
    cx.drawImage(im, sx, sy, sw, sh, 0, 0, tw, th); cx.setTransform(1, 0, 0, 1, 0, 0);
    if (src.u) { const d = cv.toDataURL('image/jpeg', .92); refs.set(k, { ref: (await pdf.embedJpg(d)).ref, box }); return; }
    const px = cx.getImageData(0, 0, tw, th).data, n = tw * th, idx = new Uint8Array(n), pal = new Map(); let raw = null;
    for (let i = 0; i < n; i++) { const c = px[4 * i] << 16 | px[4 * i + 1] << 8 | px[4 * i + 2]; let q = pal.get(c); if (q === undefined) { if (pal.size === 256) { raw = new Uint8Array(3 * n); break; } pal.set(c, q = pal.size); } idx[i] = q; }
    let space = PDFName.of('DeviceRGB');
    if (raw) for (let i = 0; i < n; i++) { raw[3 * i] = px[4 * i]; raw[3 * i + 1] = px[4 * i + 1]; raw[3 * i + 2] = px[4 * i + 2]; }
    else { raw = idx; space = pdf.context.obj([PDFName.of('Indexed'), PDFName.of('DeviceRGB'), pal.size - 1, PDFHexString.of([...pal.keys()].map(c => c.toString(16).padStart(6, '0')).join(''))]); }
    const z = await deflate(raw), dict = pdf.context.obj({ Type: 'XObject', Subtype: 'Image', Width: tw, Height: th, BitsPerComponent: 8, Filter: 'FlateDecode', Length: z.length });
    dict.set(PDFName.of('ColorSpace'), space);
    refs.set(k, { ref: pdf.context.register(PDFRawStream.of(dict, z)), box });
  };
  let q = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (q < list.length && !signal.aborted) { await embed(list[q++]); onStep(++done, list.length); } }));
  if (signal.aborted) throw new DOMException('Aturat', 'AbortError');
  // 2. pàgines
  /* Escriptures que canvien de forma o de direcció (àrab, devanagari...): cada signe es col·loca on toca i s'hi desa el text original. */
  const ruler = document.createElement('canvas').getContext('2d');
  const shaped = (P, e, f, x, y) => {
    const F = f.embedder.font, k = e.s * K / F.unitsPerEm, rtl = RTL.test(e.t);
    let runs = rtl ? (e.t.match(/[A-Za-z0-9À-ɏ][A-Za-z0-9À-ɏ.,:/-]*|[^A-Za-z0-9À-ɏ]+/g) || []).reverse() : [e.t];
    runs = runs.map(t => F.layout(t)); const tw = runs.reduce((a, r) => a + r.positions.reduce((b, p) => b + p.xAdvance, 0), 0) * k;
    /* Si el navegador, que compon bé totes les escriptures, hi dona una altra amplada, el motor del PDF s'ha equivocat (passa en alguns grups del bengalí). */
    ruler.font = `${e.w} 100px "${cssFont(e.font)}"`; if (Math.abs(ruler.measureText(e.t).width * e.s * K / 100 - tw) > .03 * e.s * K) throw new Error('forma dubtosa');
    let cx = x - (e.a === 'c' ? tw / 2 : e.a === 'r' ? tw : 0); const key = P.node.newFontDictionary('F', f.ref), [r, g, b] = rgb(e.c), num = v => PDFNumber.of(+v.toFixed(3)), op = (n, ...a) => PDFOperator.of(n, a);
    const o = [op('q'), op('BDC', PDFName.of('Span'), pdf.context.obj({ ActualText: PDFHexString.fromText(e.t) })), op('BT'), op('rg', num(r / 255), num(g / 255), num(b / 255)), op('Tf', key, num(e.s * K))];
    for (const run of runs) run.glyphs.forEach((gl, i) => { const p = run.positions[i]; o.push(op('Tm', num(1), num(0), num(0), num(1), num(cx + p.xOffset * k), num(y + p.yOffset * k)), op('Tj', PDFHexString.of(gl.id.toString(16).padStart(4, '0')))); cx += p.xAdvance * k; });
    P.pushOperators(...o, op('ET'), op('EMC'), op('Q'));
  };
  /* Caràcters que no té cap de les tipografies (emojis, altres alfabets): es dibuixen com a imatge. */
  const raster = async (P, e, x, y) => {
    const c = document.createElement('canvas'), q = c.getContext('2d'), z = 24 * e.s, fo = `${e.w} ${z}px "${cssFont(e.font)}",system-ui,sans-serif`; q.font = fo; const tw = q.measureText(e.t).width;
    c.width = Math.ceil(tw) + 4; c.height = Math.ceil(z * 1.6); q.font = fo; q.fillStyle = e.c; q.fillText(e.t, 2, z * 1.15);
    const im = await pdf.embedPng(c.toDataURL('image/png')), s = K / 24, w = c.width * s; P.drawImage(im, { x: x - (e.a === 'c' ? w / 2 : e.a === 'r' ? w : 0), y: y - (c.height - z * 1.15) * s, width: w, height: c.height * s });
  };
  const text = async (P, e, X, Y) => {
    if (!covers(e.font, e.t)) return raster(P, e, X, Y);
    const f = await font(e.font, e.w); if (FONTS[e.font].cx) { try { return shaped(P, e, f, X, Y); } catch (x) { if (self.debugText) console.warn('text com a imatge:', e.t); return raster(P, e, X, Y); } }
    const tw = f.widthOfTextAtSize(e.t, e.s * K); P.drawText(e.t, { x: X - (e.a === 'c' ? tw / 2 : e.a === 'r' ? tw : 0), y: Y, size: e.s * K, font: f, color: col(e.c) });
  };
  const book = pages.filter(p => !p.loose), loose = pages.filter(p => p.loose).map(p => p.n); // les pestanyes van en fulls a banda, també als llibrets
  const outs = [], sh = [...sheets(book.length, S.impose), ...loose.map(n => [n])];
  for (const group of sh) {
    const { W, H, loose: one } = pages[group.find(n => n !== null)], P = pdf.addPage([W * K * (S.impose === 1 || one ? 1 : 2), H * K]); // cada monogràfic té la seva mida
    for (let g = 0; g < group.length; g++) {
      if (group[g] === null) continue;
      const pg = pages[group[g]], ox = g * W; outs[group[g]] = P; const names = new Map();
      for (const e of pg.els) {
        const X = (ox + e.x) * K, Y = (H - e.y) * K;
        if (e.k === 'r') P.drawSvgPath(rrPath(e.w, e.h, e.r), { x: X, y: Y, scale: K, color: col(e.f), ...(e.s ? { borderColor: col(e.s), borderWidth: e.sw } : {}) });
        else if (e.k === 't') await text(P, e, X, Y);
        else {
          const k = JSON.stringify(e.src), r = refs.get(k); if (!r) continue;
          if (!names.has(k)) names.set(k, P.node.newXObject('Im', r.ref));
          const [bx, by, bw, bh] = r.box;
          P.pushOperators(pushGraphicsState(), concatTransformationMatrix(e.w * bw * K, 0, 0, e.h * bh * K, X + e.w * bx * K, Y - e.h * (by + bh) * K), drawObject(names.get(k)), popGraphicsState());
        }
      }
    }
  }
  // 3. enllaços de l'índex i marcadors
  if (S.impose === 1) {
    for (const pg of pages) for (const l of pg.links) {
      const [x, y, w, h] = l.r, t = outs[l.to]; if (!t) continue;
      outs[pg.n].node.addAnnot(pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x * K, (pg.H - y - h) * K, (x + w) * K, (pg.H - y) * K], Border: [0, 0, 0], Dest: [t.ref, 'Fit'] })));
    }
  }
  const heads = pages.filter((p, i) => p.kind === 'cat' ? p.first : p.kind !== 'tabs' || pages[i - 1].kind !== 'tabs'), title = p => p.kind === 'mono' ? monoN(doc.monos[~p.ci]) : p.kind === 'cat' ? catName(doc.cats[p.ci], doc) : { cover: X.cover, personal: X.pers, index: X.index, credits: X.cred, tabs: S.tabs ? X.tabs : X.gest }[p.kind];
  const root = pdf.context.nextRef(), rr = heads.map(() => pdf.context.nextRef());
  heads.forEach((p, i) => pdf.context.assign(rr[i], pdf.context.obj({ Title: PDFHexString.fromText(title(p)), Parent: root, Dest: [outs[p.n].ref, 'Fit'], ...(i ? { Prev: rr[i - 1] } : {}), ...(i < rr.length - 1 ? { Next: rr[i + 1] } : {}) })));
  pdf.context.assign(root, pdf.context.obj({ Type: 'Outlines', First: rr[0], Last: rr[rr.length - 1], Count: rr.length }));
  pdf.catalog.set(PDFName.of('Outlines'), root);
  return { data: await pdf.save({ useObjectStreams: true }), sheets: sh.length, hd, low, lost };
}

/* Tipografies: les mateixes per a la pantalla i el PDF (també quan s'obre com a fitxer). Les d'altres escriptures es carreguen quan fan falta. */
const fontData = {}, fontP = {}; let fontsP = null;
const useFont = async (f, w, b64) => { const b = bytes(b64); fontData[f + w] = b; const ff = new FontFace(cssFont(f), b, { weight: String(w) }); document.fonts.add(await ff.load()); };
function loadFonts() {
  return fontsP || (fontsP = (async () => {
    await addScript('fonts/fonts.js'); Object.assign(COV, CACE_COV);
    await Promise.all([['manrope', 500], ['manrope', 700], ['manrope', 800], ['arial', 400], ['arial', 700], ['andika', 400], ['andika', 700], ['atkinson', 400], ['atkinson', 700]].map(([f, w]) => useFont(f, w, CACE_FONTS[f[0].toUpperCase() + f.slice(1) + '-' + w])));
    PICKABLE.forEach(f => HAVE.add(f)); widths.clear();
  })());
}
const extraF = {}; self.CACE_FONT = (k, data, cov) => { extraF[k] = data; COV[k] = cov; };
const loadFont = f => fontP[f] || (fontP[f] = addScript(`fonts/f-${f}.js`).then(() => Promise.all(Object.entries(extraF[f]).map(([w, d]) => useFont(f, +w, d)))).then(() => { delete extraF[f]; HAVE.add(f); widths.clear(); langF.clear(); }).catch(e => { delete fontP[f]; throw e; }));
const loadLang = l => !l || DICT[l] ? Promise.resolve() : addScript(`data/l-${l}.js`);
/* Tot el que necessita un document abans de maquetar-lo: els idiomes i les seves lletres. */
async function prepare(doc) {
  await Promise.all([loadLang('es'), loadLang(doc.set.l2)]); // el castellà sempre hi és: serveix per trobar traduccions
  for (let i = 0; i < 4; i++) { WANT.clear(); const sc = allScope(doc); scopePages(doc, sc); scopePages(doc, sc, { arial: 1 }); if (!WANT.size) break; await Promise.all([...WANT].map(loadFont)); }
  WANT.clear();
}
