/* Exportació a PowerPoint (.pptx) i Word (.docx) a partir de la mateixa maquetació que el PDF.
   Cada casella és una forma de mida fixa (sense ajust automàtic) agrupada amb el seu pictograma. */
'use strict';
const CRCT = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
const crc32 = u => { let c = -1; for (let i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; };
async function zip(files, day = 0x5A21, hour = 0) { // [nom, text | Uint8Array]; data i hora en el format del ZIP
  const out = [], dir = []; let pos = 0; const te = new TextEncoder();
  const head = (sig, nm, m, c, z, n, extra) => { const b = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const w2 = v => { b.setUint16(o, v, true); o += 2; }, w4 = v => { b.setUint32(o, v, true); o += 4; };
    w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(m); w2(hour); w2(day); w4(c); w4(z); w4(n); w2(nm.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(extra.pos); } return new Uint8Array(b.buffer); };
  for (const [name, data] of files) {
    const nm = te.encode(name), raw = typeof data === 'string' ? te.encode(data) : data, c = crc32(raw); let body = raw, m = 0;
    if (typeof data === 'string') { body = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); m = 8; }
    out.push(head(0x04034b50, nm, m, c, body.length, raw.length), nm, body); dir.push(head(0x02014b50, nm, m, c, body.length, raw.length, { pos }), nm); pos += 30 + nm.length + body.length;
  }
  const dl = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, pos, true);
  return new Blob([...out, ...dir, new Uint8Array(e.buffer)]);
}

const EMU = v => Math.round(v * 36000), HX = c => c.slice(1).toUpperCase();
const NSA = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"', NSR = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';

/* Ajunta els elements de cada casella i les línies seguides d'un mateix text. */
function blocks(pg) {
  const out = []; let last = null;
  for (const e of pg.els) {
    if (e.g) { if (last && last.g === e.g) { last.els.push(e); continue; } out.push(last = { g: e.g, alt: e.alt, els: [e] }); continue; }
    if (e.k === 't') {
      const q = last && last.lines, p = q && q[q.length - 1], dy = p && e.y - p.y;
      if (q && p.x === e.x && p.font === e.font && Math.abs(p.s - e.s) < .001 && p.c === e.c && p.a === e.a && p.w === e.w && dy > e.s * .9 && dy < e.s * 1.6 && (q.length < 2 || Math.abs(dy - last.dy) < .02)) { q.push(e); last.dy = dy; continue; }
      out.push(last = { lines: [e] }); continue;
    }
    out.push(last = { el: e });
  }
  return out;
}
/* Rectangle de text equivalent a unes línies amb la línia base coneguda. */
function textBox(ls) {
  const a = ls[0], lh = ls.length > 1 ? ls[1].y - a.y : a.s * 1.2, w = Math.max(...ls.map(l => textW(l.t, l.font, l.w) * l.s)) * 1.04 + 1;
  const F = FONTS[a.font];
  return { lh, x: a.a === 'l' ? a.x : a.a === 'c' ? a.x - w / 2 : a.x - w, y: a.y - (F.cx ? lh * .72 : lh * .8), w, h: lh * ls.length };
}
/* Al Word, un quadre que no ajusta les línies (wrap="none") no respecta l'alineació: desplaça el text i, si té dues línies centrades, el treu fora de la casella.
   Per això hi van quadres que sí que les ajusten, com els de les caselles, amb prou marge perquè cap línia no es parteixi: tot l'ample del fons on són, o una mica més que el text. */
function wideBox(ls, pg) {
  const t = textBox(ls), a = ls[0].a, my = t.y + t.h / 2, ax = a === 'l' ? t.x : a === 'r' ? t.x + t.w : t.x + t.w / 2, need = t.w * 1.15 + 2;
  const f = pg.els.filter(e => e.k === 'r' && e.h > t.h && e.x <= ax + .01 && e.x + e.w >= ax - .01 && e.y <= my && e.y + e.h >= my).sort((p, q) => p.w * p.h - q.w * q.h)[0] || { x: 0, w: pg.W };
  const L = ax - f.x, R = f.x + f.w - ax, w = a === 'c' ? Math.min(2 * Math.min(ax, pg.W - ax), Math.max(need, 2 * Math.min(L, R))) : Math.min(a === 'l' ? pg.W - ax : ax, Math.max(need, Math.min(a === 'l' ? R : L, t.w * 1.5 + 5)));
  return { ...t, x: a === 'l' ? ax : a === 'r' ? ax - w : ax - w / 2, w, h: t.h + .5 };
}
const geom = e => { const r = Math.min(e.r || 0, e.w / 2, e.h / 2); return r > .05 ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round(r / Math.min(e.w, e.h) * 100000)}"/></a:avLst></a:prstGeom>` : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'; };
const fillLn = e => `<a:solidFill><a:srgbClr val="${HX(e.f)}"/></a:solidFill>` + (e.s ? `<a:ln w="${EMU(e.sw)}"><a:solidFill><a:srgbClr val="${HX(e.s)}"/></a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>');
const xfrm = (e, tag = 'a:xfrm', flip = '') => `<${tag}${flip}><a:off x="${EMU(e.x)}" y="${EMU(e.y)}"/><a:ext cx="${EMU(e.w)}" cy="${EMU(e.h)}"/></${tag}>`;
const pt100 = mm => Math.round(mm * 72 / 25.4 * 100);

async function collect(doc, pages, onStep, signal) {
  const list = images(pages), media = [], by = new Map(); let done = 0, q = 0, hd = 0, low = 0, lost = 0;
  if (doc.set.hd && hdOK === null) { const f = list.find(([, v]) => v.src.p); if (f) await hdURL(f[1].src.p, 500); }
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (q < list.length && !signal.aborted) {
      const [k, v] = list[q++];
      try {
        const { u, isHD } = await pick(v.src, v.w, doc.set.hd, doc); if (!u) throw 0;
        const im = await loadImg(u), b = v.src.u ? await shrink(im, Math.max(v.w / 25.4 * 330, 400)) : await (await fetch(u)).blob(), jpg = b.type === 'image/jpeg';
        const file = srcKey(v.src); // la mateixa imatge girada comparteix fitxer
        let m = media.find(x => x.file === file); if (!m) { m = { file, name: `image${media.length + 1}.${jpg ? 'jpg' : 'png'}`, W: im.naturalWidth, H: im.naturalHeight }; media.push(m); m.data = new Uint8Array(await b.arrayBuffer()); }
        by.set(k, m); if (v.src.p) isHD ? hd++ : low++;
      } catch (e) { lost++; }
      onStep(++done, list.length);
    }
  }));
  if (signal.aborted) throw new DOMException('Aturat', 'AbortError');
  return { media, by, hd, low, lost };
}
/* Una imatge pròpia, reduïda a la mida en què surt al document (px és el costat curt). */
async function shrink(im, px) {
  const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, px / Math.min(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return lightBlob(c, 4e5);
}
function placeImg(e, m) { // caixa i retall
  let { x, y, w, h } = e, crop = ''; if (e.full) return { box: { x, y, w, h }, crop }; const W = m.W, H = m.H;
  if (e.src.fit) { const c = Math.round((1 - Math.min(W, H) / Math.max(W, H)) * 50000); if (c) crop = W > H ? `<a:srcRect l="${c}" r="${c}"/>` : `<a:srcRect t="${c}" b="${c}"/>`; }
  else if (W !== H) { const q = Math.max(W, H), nw = w * W / q, nh = h * H / q; x += (w - nw) / 2; y += (h - nh) / 2; w = nw; h = nh; }
  return { box: { x, y, w, h }, crop };
}
/* Textos d'una casella: un requadre per idioma, de tot l'ample i sense passar mai dels límits de la casella. */
function tileTexts(tile, els) {
  const out = [1, 2].map(q => els.filter(e => e.k === 't' && (e.q || 1) === q)).filter(l => l.length).map(ls => { const b = textBox(ls); return { ls, lh: b.lh, y: Math.max(tile.y, b.y) }; });
  out.forEach((t, i) => { const end = out[i + 1] ? out[i + 1].y : tile.y + tile.h; t.box = { x: tile.x, y: t.y, w: tile.w, h: Math.max(t.lh, end - t.y) }; });
  return out;
}
/* Propietats d'una línia segons l'escriptura: direcció, tipografia i idioma. */
const LG = l => LANGS[l] && LANGS[l].o;
const isRTL = l => RTL.test(l.t);

/* ---------- PowerPoint ---------- */
/* Un PowerPoint només pot tenir una mida de diapositiva: les pàgines d'una altra mida s'hi encaixen centrades. */
function fitPage(pg, W, H) {
  if (pg.W === W && pg.H === H) return pg; const k = Math.min(W / pg.W, H / pg.H), dx = (W - pg.W * k) / 2, dy = (H - pg.H * k) / 2, m = new Map();
  for (const e of pg.els) { const o = { ...e, x: dx + e.x * k, y: dy + e.y * k }; for (const q of ['w', 'h', 'r', 'sw', 's']) if (typeof o[q] === 'number' && !(e.k === 't' && q === 'w')) o[q] *= k; m.set(e, o); }
  return { ...pg, W, H, els: [...m.values()] };
}
async function makePPTX(doc, pages, onStep, signal) {
  const { W, H } = pages[0], files = []; pages = pages.map(p => fitPage(p, W, H)); const M = await collect(doc, pages, onStep, signal);
  const DL_ = LG(doc.set.l1), run = l => { const n = FONTS[l.font].n; return `<a:rPr lang="${LG(l.lang) || DL_}" sz="${pt100(l.s)}" b="${l.w >= 700 ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${HX(l.c)}"/></a:solidFill><a:latin typeface="${n}"/><a:ea typeface="${n}"/><a:cs typeface="${n}"/></a:rPr>`; };
  const para = (ls, lh) => `<a:p><a:pPr algn="${{ l: 'l', c: 'ctr', r: 'r' }[ls[0].a]}"${isRTL(ls[0]) ? ' rtl="1"' : ''}><a:lnSpc><a:spcPts val="${pt100(lh)}"/></a:lnSpc></a:pPr>${ls.map((l, i) => (i ? `<a:br>${run(l)}</a:br>` : '') + `<a:r>${run(l)}<a:t>${esc(l.t)}</a:t></a:r>`).join('')}</a:p>`;
  const body = (anchor, l, t, wrap, p) => `<p:txBody><a:bodyPr wrap="${wrap}" lIns="${l}" tIns="${t}" rIns="${l}" bIns="0" anchor="${anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${p}</p:txBody>`;
  const EMPTY = body('ctr', 36000, 0, 'square', `<a:p><a:pPr algn="ctr"/><a:endParaRPr lang="${DL_}" sz="1400"><a:solidFill><a:srgbClr val="${HX(INK)}"/></a:solidFill><a:latin typeface="${FONTS[HF].n}"/></a:endParaRPr></a:p>`);
  const PLAIN = body('ctr', 0, 0, 'square', `<a:p><a:endParaRPr lang="${DL_}"/></a:p>`);
  const CS = doc.set.l1 === 'es' ? 'Casilla' : 'Casella', EB = CS + (doc.set.l1 === 'es' ? ' vacía' : ' buida');
  for (const pg of pages) {
    let id = 1; const rels = [], rid = new Map();
    const relOf = m => { if (!rid.has(m)) { rid.set(m, 'rId' + (rels.length + 2)); rels.push(`<Relationship Id="${rid.get(m)}" Type="${REL}/image" Target="../media/${m.name}"/>`); } return rid.get(m); };
    const sp = (e, name, tx) => `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="${esc(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(e)}${geom(e)}${fillLn(e)}</p:spPr>${tx}</p:sp>`;
    const pic = (e, alt) => { const m = M.by.get(JSON.stringify(e.src)); if (!m) return ''; const { box, crop } = placeImg(e, m); return `<p:pic><p:nvPicPr><p:cNvPr id="${++id}" name="Pictograma ${id}" descr="${esc(alt || '')}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${relOf(m)}"/>${crop}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(box, 'a:xfrm', e.src.fl ? ' flipH="1"' : '')}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`; };
    const o = blocks(pg).map(b => {
      if (b.lines) { const t = textBox(b.lines); return `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(t)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>${body('t', 0, 0, 'none', para(b.lines, t.lh))}</p:sp>`; }
      if (b.el) return b.el.k === 'i' ? pic(b.el, b.el.alt) : sp(b.el, b.el.slot ? EB : 'Fons', b.el.slot ? EMPTY : PLAIN);
      const tile = b.els[0], ts = tileTexts(tile, b.els);
      const inner = sp(tile, CS + ' ' + b.alt, ts.length ? PLAIN : EMPTY) + b.els.slice(1).filter(e => e.k === 'r').map(e => sp(e, 'Fons', PLAIN)).join('') + ts.map(t => `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(t.box)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>${body('t', 9000, 0, 'square', para(t.ls, t.lh))}</p:sp>`).join('') + b.els.filter(e => e.k === 'i').map(e => pic(e, b.alt)).join('');
      const g = `<a:off x="${EMU(tile.x)}" y="${EMU(tile.y)}"/><a:ext cx="${EMU(tile.w)}" cy="${EMU(tile.h)}"/>`;
      return `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${++id}" name="${esc(b.alt)}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>${g}${g.replace('a:off', 'a:chOff').replace('a:ext', 'a:chExt')}</a:xfrm></p:grpSpPr>${inner}</p:grpSp>`;
    }).join('');
    files.push([`ppt/slides/slide${pg.n + 1}.xml`, `${XML}<p:sld ${NSA} ${NSR} xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${o}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`]);
    files.push([`ppt/slides/_rels/slide${pg.n + 1}.xml.rels`, `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${rels.join('')}</Relationships>`]);
  }
  const P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"', CT = 'application/vnd.openxmlformats-officedocument.presentationml.', tree = '<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>';
  const ps = pages.map(p => p.n + 1);
  files.unshift(
    ['[Content_Types].xml', `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="${CT}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${ps.map(n => `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="${CT}slide+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="${PKG}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', core(doc)],
    ['ppt/presentation.xml', `${XML}<p:presentation ${NSA} ${NSR} ${P}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${ps.map(n => `<p:sldId id="${255 + n}" r:id="rId${n + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${EMU(W)}" cy="${EMU(H)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="theme/theme1.xml"/>${ps.map(n => `<Relationship Id="rId${n + 2}" Type="${REL}/slide" Target="slides/slide${n}.xml"/>`).join('')}</Relationships>`],
    ['ppt/slideMasters/slideMaster1.xml', `${XML}<p:sldMaster ${NSA} ${NSR} ${P}>${tree}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="../theme/theme1.xml"/></Relationships>`],
    ['ppt/slideLayouts/slideLayout1.xml', `${XML}<p:sldLayout ${NSA} ${NSR} ${P} type="blank" preserve="1">${tree.replace(/<p:bg>.*<\/p:bg>/, '').replace('<p:cSld>', '<p:cSld name="En blanc">')}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`],
    ['ppt/theme/theme1.xml', theme(doc)]);
  for (const m of M.media) files.push(['ppt/media/' + m.name, m.data]);
  return { data: await zip(files), sheets: pages.length, ...M };
}
const core = doc => `${XML}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(doc.name || bookTitle(doc))}</dc:title><dc:creator>Generador CACE</dc:creator><dc:description>${esc(tx(doc).cite)}</dc:description><dc:language>${doc.set.l1}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`;
function theme(doc) {
  const ac = doc.cats.slice(0, 6).map(c => HX(catColor(doc, c))); while (ac.length < 6) ac.push('94BDE6');
  const c = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`, f = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', ln = `<a:ln w="9525">${f}</a:ln>`, ef = '<a:effectStyle><a:effectLst/></a:effectStyle>', ft = `<a:latin typeface="${FONTS[HF].n}"/><a:ea typeface=""/><a:cs typeface=""/>`;
  return `${XML}<a:theme ${NSA} name="Generador CACE"><a:themeElements><a:clrScheme name="CACE">${c('dk1', '16181D')}${c('lt1', 'FFFFFF')}${c('dk2', '163C46')}${c('lt2', 'E3EFEB')}${ac.map((v, i) => c('accent' + (i + 1), v)).join('')}${c('hlink', '17676B')}${c('folHlink', '4E6863')}</a:clrScheme><a:fontScheme name="CACE"><a:majorFont>${ft}</a:majorFont><a:minorFont>${ft}</a:minorFont></a:fontScheme><a:fmtScheme name="CACE"><a:fillStyleLst>${f}${f}${f}</a:fillStyleLst><a:lnStyleLst>${ln}${ln}${ln}</a:lnStyleLst><a:effectStyleLst>${ef}${ef}${ef}</a:effectStyleLst><a:bgFillStyleLst>${f}${f}${f}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

/* ---------- Word ---------- */
async function makeDOCX(doc, pages, onStep, signal) {
  const M = await collect(doc, pages, onStep, signal), tw = mm => Math.round(mm / 25.4 * 1440); let id = 0, z = 1;
  const rel = new Map(M.media.map((m, i) => [m, 'rId' + (i + 10)]));
  const DL_ = LG(doc.set.l1), CS = doc.set.l1 === 'es' ? 'Casilla' : 'Casella', EB = CS + (doc.set.l1 === 'es' ? ' vacía' : ' buida');
  const rpr = l => { const n = FONTS[l.font].n, z = Math.max(2, Math.round(l.s * 72 / 25.4 * 2)), g = LG(l.lang) || DL_, r = isRTL(l), cs = r || FONTS[l.font].cx, bo = l.w >= 700; return `<w:rPr><w:rFonts${l.font === 'hans' ? ' w:hint="eastAsia"' : ''} w:ascii="${n}" w:hAnsi="${n}" w:eastAsia="${n}" w:cs="${n}"/>${bo ? '<w:b/><w:bCs/>' : ''}<w:color w:val="${HX(l.c)}"/><w:sz w:val="${z}"/><w:szCs w:val="${z}"/>${r ? '<w:rtl/>' : ''}${cs && !r ? '<w:cs/>' : ''}<w:lang w:val="${g}"${l.font === 'hans' ? ` w:eastAsia="${g}"` : ''}${cs ? ` w:bidi="${g}"` : ''}/></w:rPr>`; };
  const para = (ls, lh) => { const r = isRTL(ls[0]); return `<w:p><w:pPr>${r ? '<w:bidi/>' : ''}<w:spacing w:before="0" w:after="0" w:line="${tw(lh)}" w:lineRule="exact"/><w:jc w:val="${(r ? { l: 'right', c: 'center', r: 'left' } : { l: 'left', c: 'center', r: 'right' })[ls[0].a]}"/></w:pPr>${ls.map((l, i) => `<w:r>${rpr(l)}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(l.t)}</w:t></w:r>`).join('')}</w:p>`; };
  const EMPTY = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="${FONTS[HF].n}" w:hAnsi="${FONTS[HF].n}"/><w:sz w:val="28"/></w:rPr></w:pPr></w:p>`;
  // noAutofit: la forma no canvia mai de mida, encara que el contingut no hi càpiga
  const box = (p, l, t, anchor) => `<wps:txbx><w:txbxContent>${p}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="${l}" tIns="${t}" rIns="${l}" bIns="0" anchor="${anchor}" anchorCtr="0" vertOverflow="clip" horzOverflow="clip"><a:noAutofit/></wps:bodyPr>`;
  const rect = (e, x, y) => ({ ...e, x: e.x - x, y: e.y - y });
  const wsp = (e, inner, tx, nv) => `<wps:wsp>${nv ? `<wps:cNvPr id="${++id}" name="${esc(nv)}"/>` : ''}<wps:cNvSpPr/><wps:spPr>${xfrm(e)}${inner}</wps:spPr>${tx}</wps:wsp>`;
  const pic = (e, alt) => { const m = M.by.get(JSON.stringify(e.src)); if (!m) return null; const { box: b, crop } = placeImg(e, m); return { b, xml: (x, y) => `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${++id}" name="Pictograma ${id}" descr="${esc(alt || '')}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel.get(m)}"/>${crop}<a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr>${xfrm(rect(b, x, y), 'a:xfrm', e.src.fl ? ' flipH="1"' : '')}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>` }; };
  const anchor = (b, name, uri, inner, alt) => {
    const d = `<w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${++z * 1024}" behindDoc="0" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${EMU(b.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${EMU(b.y)}</wp:posOffset></wp:positionV><wp:extent cx="${EMU(b.w)}" cy="${EMU(b.h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${++id}" name="${esc(name)}"${alt ? ` descr="${esc(alt)}"` : ''}/><wp:cNvGraphicFramePr/><a:graphic ${NSA}><a:graphicData uri="${uri}">${inner}</a:graphicData></a:graphic></wp:anchor></w:drawing>`;
    const need = uri.endsWith('Shape') ? 'wps' : uri.endsWith('Group') ? 'wpg' : '';
    return `<w:r><w:rPr><w:noProof/></w:rPr>${need ? `<mc:AlternateContent><mc:Choice Requires="${need}">${d}</mc:Choice></mc:AlternateContent>` : d}</w:r>`;
  };
  const SH = 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape', GR = 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup', PC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  const plain = '<wps:bodyPr/>';
  const mg = tw(Math.max(8, doc.set.margin)), sect = ({ W, H }) => `<w:sectPr><w:pgSz w:w="${tw(W)}" w:h="${tw(H)}"${W > H ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mg}" w:right="${mg}" w:bottom="${mg}" w:left="${mg}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
  const bodyX = pages.map((pg, n) => {
    const o = blocks(pg).map(b => {
      if (b.lines) { const t = wideBox(b.lines, pg); return anchor(t, 'Text', SH, wsp({ ...t, x: 0, y: 0 }, '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>', box(para(b.lines, t.lh), 0, 0, 't')).replace('<wps:cNvSpPr/>', '<wps:cNvSpPr txBox="1"/>')); }
      if (b.el && b.el.k === 'i') { const p = pic(b.el, b.el.alt); return p ? anchor(p.b, b.el.alt || 'Imatge', PC, p.xml(p.b.x, p.b.y)) : ''; }
      if (b.el) { const e = b.el; return anchor(e, e.slot ? EB : 'Fons', SH, wsp({ ...e, x: 0, y: 0 }, geom(e) + fillLn(e), e.slot ? box(EMPTY, 36000, 36000, 'ctr') : plain)); }
      const tile = b.els[0], ts = tileTexts(tile, b.els), { x, y } = tile;
      const pics = b.els.filter(e => e.k === 'i').map(e => pic(e, b.alt)).filter(Boolean).map(p => p.xml(x, y)).join('');
      const g = `<a:off x="0" y="0"/><a:ext cx="${EMU(tile.w)}" cy="${EMU(tile.h)}"/>`;
      return anchor(tile, b.alt, GR, `<wpg:wgp><wpg:cNvGrpSpPr/><wpg:grpSpPr><a:xfrm>${g}${g.replace('a:off', 'a:chOff').replace('a:ext', 'a:chExt')}</a:xfrm></wpg:grpSpPr>${wsp(rect(tile, x, y), geom(tile) + fillLn(tile), ts.length ? plain : box(EMPTY, 36000, 36000, 'ctr'), CS + ' ' + b.alt)}${b.els.slice(1).filter(e => e.k === 'r').map(e => wsp(rect(e, x, y), geom(e) + fillLn(e), plain, 'Fons')).join('')}${ts.map(t => wsp(rect(t.box, x, y), '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>', box(para(t.ls, t.lh), 9000, 0, 't'), 'Text ' + b.alt).replace('<wps:cNvSpPr/>', '<wps:cNvSpPr txBox="1"/>')).join('')}${pics}</wpg:wgp>`, b.alt);
    }).join('');
    const q = pages[n + 1], p = pages[n - 1], cut = q && (q.W !== pg.W || q.H !== pg.H), start = p && (p.W !== pg.W || p.H !== pg.H); // en canviar de mida comença una secció nova, que ja porta el salt de pàgina
    return `<w:p><w:pPr>${n && !start ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr>${cut ? sect(pg) : ''}</w:pPr>${o}</w:p>`;
  }).join('');
  const WT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  const files = [
    ['[Content_Types].xml', `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="${WT}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${WT}styles+xml"/><Override PartName="/word/settings.xml" ContentType="${WT}settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${PKG}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', core(doc)],
    ['word/styles.xml', `${XML}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONTS[HF].n}" w:hAnsi="${FONTS[HF].n}" w:cs="${FONTS[HF].n}"/><w:sz w:val="22"/><w:lang w:val="${DL_}"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`],
    ['word/settings.xml', `${XML}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:zoom w:val="fullPage" w:percent="80"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/_rels/document.xml.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/settings" Target="settings.xml"/>${M.media.map(m => `<Relationship Id="${rel.get(m)}" Type="${REL}/image" Target="media/${m.name}"/>`).join('')}</Relationships>`],
    ['word/document.xml', `${XML}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ${NSR} ${NSA} xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="${SH}" xmlns:wpg="${GR}"><w:body>${bodyX}${sect(pages[pages.length - 1])}</w:body></w:document>`],
    ...M.media.map(m => ['word/media/' + m.name, m.data])];
  return { data: await zip(files), sheets: pages.length, ...M };
}
