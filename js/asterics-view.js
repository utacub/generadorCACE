/* Vista «Asterics AAC»: simula els taulers que s'exportaran. Es pot navegar, editar i provar la barra de frase. */
'use strict';
const av = { on: false, id: 'home', back: [], bar: [], test: false, lang: '', core: '', B: [], hit: '' };
const avBoard = () => av.B.find(b => b.id === av.id) || av.B[0];
const avLang = () => astLangs(doc).includes(av.lang) ? av.lang : doc.set.l1;
const avFont = (t, w, h) => Math.max(7, Math.min(h * .14, w * .93 / Math.max(.1, textW(t, 'arial', 400)), 30));

function avTabs() { // les tres pestanyes del document
  const now = vista(); $('#vt').innerHTML = [['book', L('Llibre', 'Libro')], ['mono', L('Monogràfics', 'Monográficos')], ['ast', 'Asterics AAC']].map(([v, t]) => `<button role="tab" data-act="avis" data-v="${v}" aria-selected="${now === v}">${t}</button>`).join('');
  $('#vt').setAttribute('aria-label', L('Vista del document', 'Vista del documento')); document.body.dataset.av = now;
}
function avGo(id, back) { const was = avBoard(); if (!back && id !== av.id) av.back.push(av.id); if (av.back.length > 60) av.back.shift(); av.id = av.B.some(b => b.id === id) ? id : 'home'; av.hit = ''; avDraw(); if (!sel && !av.core && was && (was.mono || avBoard().mono)) panel(); }
/* Es carreguen tots els idiomes d'entrada: marcar-ne un ha de ser immediat. */
async function avPrep() { await Promise.all(ALLA.map(l => loadLang(l).catch(() => {}))); if (av.on) { avDraw(); if (tab === 'format' && !sel && !$('#panel').contains(document.activeElement)) panel(); } }

const avPic = c => { if (c.ic) return `<img alt="" src="${AIC[c.ic]}">`; if (!c.src) return ''; const u = urlOf(c.src, doc); return `<img alt="" class="${c.src.fl ? 'fl ' : ''}${c.src.bw && !c.src.u ? 'nb' : ''}" ${u ? `src="${esc(u)}"` : `data-src="${esc(JSON.stringify(c.src))}"`}>`; };
function avDraw() {
  if (!av.on) return; av.B = boards(doc); const b = avBoard(), box = $('#ast'), l = avLang(), W0 = box.clientWidth - 24, H0 = box.clientHeight - 24; av.id = b.id; if (W0 < 50) return;
  const W = Math.min(W0, Math.max(260, H0) * 1.6), rowH = W / 1.6 / 6, H = rowH * 5, gap = Math.max(2, W * .004), tw = W / b.C, th = H / b.R, selW = word(sel), below = doc.set.lab === 'bottom';
  const tile = (c, i) => {
    const t = astT(doc, c, l), w = (c.w || 1) * tw - gap, h = th - gap, pos = `left:${c.x * tw + gap / 2}px;top:${c.y * th + gap / 2}px;width:${w}px;height:${h}px;`, col = c.col || CCH[c.cc] || '#fff', pic = avPic(c);
    if (c.k === 'e') { const can = !av.test && (c.core || b.ci !== undefined); return `<button class="at e" data-i="${i}" style="${pos}"${can ? '' : ' disabled'} aria-label="${can ? c.core ? L('Afegeix una paraula al nucli', 'Añade una palabra al núcleo') : L('Afegeix una paraula aquí', 'Añade una palabra aquí') : L('Casella lliure', 'Casilla libre')}"></button>`; }
    const fs = pic || c.k === 'key' ? avFont(t, w, h) : Math.min(avFont(t, w, h) * 1.9, w * .9 / Math.max(.1, textW(t, 'arial', 400)), h * .4), on = c.it && !c.core && c.it === selW || c.core && c.core === av.core, z = c.k === 'key' ? Math.min(h * .5, w * .5) : fs;
    return `<button class="at${c.k === 'nav' ? ' nav' : ''}${c.core ? ' core' : ''}${c.hid ? av.test ? ' h off' : ' h' : ''}${on ? ' on' : ''}${av.hit && c.it === av.hit ? ' hit' : ''}${below ? ' bel' : ''}" data-i="${i}" style="${pos}background:${col};font-size:${z.toFixed(1)}px" aria-label="${esc((c.k === 'nav' ? L('Obre ', 'Abre ') : '') + (t || c.act || L('en blanc', 'en blanco')) + (c.hid ? L(' (oculta)', ' (oculta)') : ''))}">${t ? `<span${l === 'ca' ? '' : ` lang="${l}"`}>${esc(t)}</span>` : ''}${pic ? `<i>${pic}</i>` : ''}</button>`;
  };
  const g = (act, ic, lab) => `<button class="ag" data-act="${act}" aria-label="${lab}" title="${lab}"><img alt="" src="${AIC[ic]}"></button>`;
  const html = `<div class="av" style="width:${W}px"><div class="agl" style="height:${rowH}px;--g:${gap}px">${g('avhome', 'home', L('Inici', 'Inicio'))}${g('avback', 'back', L('Enrere', 'Atrás'))}<div class="asb" aria-label="${L('Barra de frase', 'Barra de frase')}">${av.bar.map(x => `<span>${esc(x.t)}${x.p ? `<i>${x.p}</i>` : ''}</span>`).join('') || `<em>${av.test ? L('Clica paraules per fer una frase', 'Haz clic en palabras para hacer una frase') : L('Barra de frase', 'Barra de frase')}</em>`}</div>${g('avsay', 'play', L('Llegeix la frase', 'Lee la frase'))}${g('avdel', 'del', L('Esborra l’última', 'Borra la última'))}${g('avclr', 'clear', L('Esborra-ho tot', 'Bórralo todo'))}</div>
    <div class="agr" style="height:${H}px">${b.cells.map(tile).join('')}</div></div>`;
  const f = document.activeElement, fi = f && f.closest && f.closest('#ast') ? f.dataset.i !== undefined ? `[data-i="${f.dataset.i}"]` : f.dataset.act ? `[data-act=${f.dataset.act}]` : '' : ''; box.innerHTML = html; hydrate(box); if (fi) $(fi, box)?.focus({ preventScroll: true });
  // barra de dalt
  const LG = astLangs(doc), nw = new Set(av.B.flatMap(x => x.cells.filter(c => c.k === 'w').map(c => c.it))).size;
  const nh = new Set(av.B.flatMap(x => x.cells.filter(c => c.k === 'w' && c.hid).map(c => c.it))).size;
  $('#abar').innerHTML = `<select id="abd" aria-label="${L('Ves al tauler', 'Ve al tablero')}">${av.B.map(x => `<option value="${esc(x.id)}"${x === b ? ' selected' : ''}>${esc(boardT(doc, x, doc.set.l1))}</option>`).join('')}</select>
    <div class="seg ui" role="group" aria-label="${L('Què fa un clic', 'Qué hace un clic')}"><button data-act="avtest" data-v="0" aria-pressed="${!av.test}">${L('Edita', 'Edita')}</button><button data-act="avtest" data-v="1" aria-pressed="${av.test}">${L('Prova-ho', 'Pruébalo')}</button></div>
    ${LG.length > 1 ? `<select id="abl" aria-label="${L('Idioma que es mostra', 'Idioma que se muestra')}">${LG.map(k => `<option value="${k}"${k === l ? ' selected' : ''}>${esc(langName(k))}</option>`).join('')}</select>` : ''}
    <span class="mut">${av.B.length} ${L('taulers', 'tableros')}, ${nw} ${L('paraules', 'palabras')}${nh ? `, ${nh} ${nh === 1 ? L('oculta', 'oculta') : L('ocultes', 'ocultas')}` : ''}</span><span class="grow"></span>`;
}

/* ---------- clics ---------- */
let voices = null;
function avSay(list) { if (!self.speechSynthesis || !list.length) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(list.map(x => x.s).join(' ')); u.lang = LANGS[avLang()].o; const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').toLowerCase().startsWith(avLang())); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { console.warn(e); } }
function avClick(i) {
  const b = avBoard(), c = b.cells[i]; if (!c) return;
  if (c.k === 'act') { if (c.act === 'lang') { av.lang = c.v; av.bar = []; avDraw(); } else if (av.test && c.act === 'char') { const x = av.bar[av.bar.length - 1]; if (x) { x.t = x.s = x.t.slice(0, -1); if (!x.t) av.bar.pop(); avDraw(); } } return; }
  if (av.test) {
    if (c.hid) return; if (c.k === 'nav') return avGo(c.to); if (c.k === 'e' || c.k === 'blank') return; const t = astT(doc, c, avLang()), x = { t, s: c.k === 'key' ? t : sayT(t).toLowerCase(), p: avPic(c), key: c.k === 'key' }, last = av.bar[av.bar.length - 1];
    if (x.key && last && last.key && t !== ' ') { last.t += t; last.s += t; } else if (t !== ' ' || last) av.bar.push(t === ' ' ? { t: '', s: '', p: '', key: 1 } : x); avSay([x]); return avDraw();
  }
  if (c.core) { sel = null; av.core = c.core; avDraw(); panel(); $('#panel').scrollTop = 0; return setView('edit'); }
  if (c.k === 'nav') return avGo(c.to);
  if (c.k === 'w') { av.core = ''; av.hit = ''; select({ ci: c.ci, wi: c.wi }); return avDraw(); }
  if (c.k === 'e' && b.ci !== undefined) { const at = [b.q, c.y, c.x], o = atSpot(place(bag(doc, b.ci), gridOf(b.ci)), at); return picker({ ci: b.ci, at, ...(o && o.it.b ? { hole: o.wi } : {}) }); }
  if (b.util || c.k === 'x') toast(c.k === 'blank' ? L('Els monogràfics surten en blanc, per omplir-los a Asterics AAC.', 'Los monográficos salen en blanco, para rellenarlos en Asterics AAC.') : L('Aquesta casella és fixa del format.', 'Esta casilla es fija del formato.'));
}
/* Porta la vista fins al tauler on és una paraula. */
function avShow(ref) { const w = ref.it || word(ref); av.B = boards(doc); const b = av.B.find(x => x.cells.some(c => c.it === w && !c.core)) || av.B.find(x => x.cells.some(c => c.it === w)); if (!b) return false; if (b.id !== av.id) av.back.push(av.id); av.id = b.id; av.hit = w; avDraw(); setTimeout(() => { if (av.hit === w) { av.hit = ''; avDraw(); } }, 4200); return true; }

/* ---------- panells ---------- */
function astPanel() {
  const s = doc.set, st = s.ast === 'stg', p = st ? 'g' : 'n', cell = cfg(s), W = astWarn(doc, av.B), lab = k => `${s[p + 'R']}×${s[p + 'C']}`, on = astLangs(doc), coll = new Intl.Collator(UI), def = DEFAULTS.aL.split(' '), all = [...new Set([s.l1, ...def, ...[...ALLA].sort((a, b) => coll.compare(langName(a), langName(b)))])]; // primer els que ja surten marcats
  const zone = st ? (cell.C - cell.K) * cell.R : cell.C * cell.R, n = cell.mode === 'escacs' ? Math.floor((zone + (cell.start ? 0 : 1)) / 2) : zone, bl = L('Taulers', 'Tableros');
  const mo = doc.monos.find(m => m.id === avBoard().mono), rel = doc.monos.filter(m => m.set.rel).length;
  return `${mo ? `<div class="sec"><h3>${esc(monoN(mo))}</h3><div class="row"><span id="l-avr">${L('Categories relacionades visibles', 'Categorías relacionadas visibles')}</span><button class="sws" role="switch" aria-labelledby="l-avr" aria-checked="${!!mo.set.rel}" data-act="avrel" data-v="${mo.id}"></button></div><p class="mut">${L('Afegeix a sota els accessos a les categories del llibre on són aquestes paraules.', 'Añade debajo los accesos a las categorías del libro donde están estas palabras.')}</p>${doc.monos.length > 1 && rel !== (mo.set.rel ? doc.monos.length : 0) ? `<button class="bt sm" data-act="avrelall" data-v="${mo.set.rel}">${mo.set.rel ? L('Activa-ho a tots els monogràfics', 'Actívalo en todos los monográficos') : L('Desactiva-ho a tots els monogràfics', 'Desactívalo en todos los monográficos')}</button> ` : ''}<button class="bt sm" data-act="avmono" data-v="${mo.id}">${L('Edita’l a «Monogràfics»', 'Edítalo en «Monográficos»')}</button></div>` : ''}${orgSeg()}<div class="sec"><h3>${L('Format', 'Formato')}</h3><div class="pick" role="group" aria-label="${L('Format', 'Formato')}"><button data-act="set" data-k="ast" data-v="normal" aria-pressed="${!st}">CACE<span>${L('Una carpeta per categoria', 'Una carpeta por categoría')}</span></button><button data-act="set" data-k="ast" data-v="stg" aria-pressed="${st}">CACE ST-G<span>${L('Nucli de paraules sempre visible', 'Núcleo de palabras siempre visible')}</span></button></div></div>
    <div class="sec"><h3>${L('Graella', 'Cuadrícula')}</h3>${step(p + 'R', L('Files', 'Filas'), s[p + 'R'], ...ALIM[p + 'R'])}${step(p + 'C', L('Columnes', 'Columnas'), s[p + 'C'], ...ALIM[p + 'C'])}${st ? step('gK', L('Columnes del nucli', 'Columnas del núcleo'), cell.K, 1, Math.min(8, s.gC - 2)) : ''}
      <div class="pick" role="group" aria-label="${L('Distribució', 'Distribución')}"><button data-act="set" data-k="${p}M" data-v="ple" aria-pressed="${cell.mode === 'ple'}">${mini(0)}${L('Tot ple', 'Todo lleno')}</button><button data-act="set" data-k="${p}M" data-v="escacs" aria-pressed="${cell.mode === 'escacs'}">${mini(1)}${L('Escacs', 'Ajedrez')}</button></div>
      ${cell.mode === 'escacs' ? seg(p + 'S', [[0, L('Comença ple', 'Empieza lleno')], [1, L('Comença buit', 'Empieza vacío')]], L('Primera casella', 'Primera casilla')) : ''}
      <p class="mut">${st ? L(`El nucli queda ple i a la zona del tema hi ha ${n} caselles per tauler.`, `El núcleo queda lleno y en la zona del tema hay ${n} casillas por tablero.`) : L(`Hi ha ${n} caselles per tauler.`, `Hay ${n} casillas por tablero.`)}</p>
      ${S_('aGr', L('Respecta els grups i els blancs del llibre', 'Respeta los grupos y los blancos del libro'))}${lab() !== (st ? '6×9' : '4×8') || st && s.gK !== 5 || cell.mode !== 'ple' ? `<button class="bt sm" data-act="avgrid">${L('Torna a la graella inicial', 'Vuelve a la cuadrícula inicial')} (${st ? '6×9' : '4×8'})</button>` : ''}</div>
    ${st ? `<div class="sec"><h3>${L('Nucli', 'Núcleo')}</h3><p class="mut">${L('És igual a tots els taulers temàtics. Clica una casella del nucli per canviar-la: canviarà a tot arreu.', 'Es igual en todos los tableros temáticos. Haz clic en una casilla del núcleo para cambiarla: cambiará en todas partes.')}</p>${doc.core ? `<button class="bt sm" data-act="avcore0">${L('Torna al nucli original', 'Vuelve al núcleo original')}</button>` : ''}</div>` : ''}
    <div class="sec"><h3>${L(`Idiomes: ${on.length} de ${ALLA.length}`, `Idiomas: ${on.length} de ${ALLA.length}`)}</h3><p class="mut">${on.length > 1 ? L('Marca els que vols a la carpeta «Idiomes» de l’inici, que canvia l’idioma de tots els taulers.', 'Marca los que quieres en la carpeta «Idiomas» del inicio, que cambia el idioma de todos los tableros.') : L('Només amb l’idioma principal, l’inici no porta la carpeta «Idiomes».', 'Solo con el idioma principal, el inicio no lleva la carpeta «Idiomas».')}</p>
      <div class="chips"><button class="bt sm" data-act="avlall" data-v="1"${on.length === ALLA.length ? ' disabled' : ''}>${L('Marca’ls tots', 'Márcalos todos')}</button><button class="bt sm" data-act="avlall" data-v="0"${on.length === 1 ? ' disabled' : ''}>${L('Desmarca’ls tots', 'Desmárcalos todos')}</button></div>
      <div class="lgs" role="group" aria-label="${L('Idiomes que hi haurà a Asterics AAC', 'Idiomas que habrá en Asterics AAC')}">${all.map(k => `<label><input type="checkbox" id="al-${k}" data-in="alang" data-k="${k}"${on.includes(k) ? ' checked' : ''}${k === s.l1 ? ' disabled' : ''}><span>${esc(langName(k))}${k === s.l1 ? ` <i>${L('principal', 'principal')}</i>` : ''}</span></label>`).join('')}</div></div>
    <div class="sec"><h3>${bl}</h3>${S_('aKb', L('Teclat', 'Teclado'))}${S_('aMo', doc.monos.length ? L('Monogràfics', 'Monográficos') : L('Monogràfics en blanc', 'Monográficos en blanco'))}${S_('aOwn', L('Inclou les imatges pròpies', 'Incluye las imágenes propias'))}</div>
    <div class="sec"><h3>${L('Text', 'Texto')}</h3>${seg('upper', [[1, L('MAJÚSCULES', 'MAYÚSCULAS')], [0, L('minúscules', 'minúsculas')], [2, L('Com s’escriu', 'Como se escribe')]], L('Majúscules o minúscules', 'Mayúsculas o minúsculas'))}<p class="mut">${L('També canvia al llibre. Els monogràfics conserven el seu.', 'También cambia en el libro. Los monográficos conservan el suyo.')}</p></div>
    ${W.length ? `<div class="sec"><h3>${L('Avisos', 'Avisos')}</h3><ul class="aw">${W.map(([t, to]) => `<li>${esc(t)}${to ? ` <button class="bt sm" data-act="avto" data-v="${esc(to)}">${L('Mostra-ho', 'Muéstralo')}</button>` : ''}</li>`).join('')}</ul></div>` : ''}
    <button class="bt pri" style="width:100%" data-act="avexp">${L('Exporta a Asterics AAC', 'Exporta a Asterics AAC')}</button>`;
}
const coreMine = () => doc.core || (doc.core = { ...CORE });
function corePanel() {
  const ref = coreOf(doc)[av.core] || '', f = ref && ref[0] !== '>' ? wordRef(doc, ref) : null, l1 = doc.set.l1, t = f ? mainT(f.it, doc) : ref ? AT[ref] ? AT[ref][UI] : '' : L('Buida', 'Vacía');
  const nav = OWNB.filter(id => doc.cats.some(c => c.id === id));
  return `<div class="row" style="margin-top:0"><h2 style="flex:1">${L('Casella del nucli', 'Casilla del núcleo')}</h2><button class="bt sm" data-act="unsel">${L('Tanca', 'Cierra')}</button></div>
    <div class="big">${f && srcOf(f.it) ? thumb(srcOf(f.it, bwOf(doc.set, doc.cats[f.ci], f.it))) : ''}<div class="col"><b>${esc(show(t, doc.set.upper, l1))}</b>${f ? `<button class="bt sm" data-act="avword">${L('Edita la paraula', 'Edita la palabra')}</button>` : ''}${ref ? `<button class="bt sm" data-act="avput" data-v="">${L('Deixa-la buida', 'Déjala vacía')}</button>` : ''}</div></div>
    <label class="fld"><span>${L('Posa-hi una altra paraula del vocabulari', 'Pon otra palabra del vocabulario')}</span><input type="search" id="cq" data-in="cq" autocomplete="off" placeholder="${L('Busca una paraula', 'Busca una palabra')}"></label><div id="cr"></div>
    <h3>${L('O una carpeta', 'O una carpeta')}</h3><div class="chips">${nav.map(id => `<button class="bt sm" data-act="avput" data-v=">${id}"${ref === '>' + id ? ' disabled' : ''}>${esc(AT['>' + id][UI])}</button>`).join('')}</div>
    <p class="mut" style="margin-top:12px">${L('El canvi es fa a tots els taulers amb nucli.', 'El cambio se hace en todos los tableros con núcleo.')}</p>`;
}
function coreFind(v) {
  const q = plain(v), r = []; if (q) doc.cats.forEach((c, ci) => c.w.forEach((w, wi) => { if (w.b) return; const t = plain(mainT(w, doc)); if (t.includes(q)) r.push([t === q ? 0 : t.startsWith(q) ? 1 : 2, ci, wi, w]); }));
  r.sort((a, b) => a[0] - b[0]); $('#cr').innerHTML = q ? `<ul class="wl">${r.slice(0, 20).map(([, ci, wi, w]) => `<li>${srcOf(w) ? thumb(srcOf(w, bwOf(doc.set, doc.cats[ci], w))) : ''}<button data-act="avput" data-ci="${ci}" data-wi="${wi}">${esc(mainT(w, doc))} <span class="mut">${esc(catName(doc.cats[ci], doc))}</span></button></li>`).join('') || `<li class="mut">${L('No és al vocabulari. Primer afegeix-la a una categoria.', 'No está en el vocabulario. Primero añádela a una categoría.')}</li>`}</ul>` : ''; hydrate($('#cr'));
}

const AACT = {
  avis: d => { if (d.v === 'mono' && mv.on && (curM() || curF())) goFold(''); else goView(d.v); $(`[data-act=avis][data-v="${d.v}"]`).focus(); },
  avhome: () => avGo('home'), avback: () => { const b = av.back.pop(); if (b) avGo(b, true); }, avto: d => { avGo(d.v); setView('pages'); },
  avtest: d => { av.test = !!+d.v; if (av.test) { sel = null; av.core = ''; panel(); } else av.bar = []; avDraw(); $(`[data-act=avtest][data-v="${d.v}"]`).focus(); },
  avsay: () => avSay(av.bar), avdel: () => { av.bar.pop(); avDraw(); }, avclr: () => { av.bar = []; avDraw(); },
  avgrid: () => { const k = doc.set.ast === 'stg' ? ['gC', 'gR', 'gK', 'gM', 'gS'] : ['nC', 'nR', 'nM', 'nS']; commit(() => k.forEach(x => { doc.set[x] = DEFAULTS[x]; })); panel(); },
  avcore0: () => { commit(() => { doc.core = null; }); panel(); }, avword: () => { const f = wordRef(doc, coreOf(doc)[av.core]); av.core = ''; if (f) { select({ ci: f.ci, wi: f.wi }); avDraw(); } },
  avput: d => { const at = av.core; commit(() => { let v = d.v; if (d.ci !== undefined) { const w = doc.cats[d.ci].w[d.wi]; if (!refOf(w)) w.id = uid(); v = refOf(w); } coreMine()[at] = v; }); panel(); },
  avlall: d => { commit(() => { doc.set.aT = +d.v; doc.set.aL = ''; }); panel(); }, avexp: () => { xf = 'grd'; xs = 'all'; exportDlg(); },
};
const AINP = {
  alang: (d, v, el) => { const on = ALLA.filter(l => l === d.k ? el.checked : astLangs(doc).includes(l)); commit(() => { const S = doc.set; S.aT = +(on.length === ALLA.length); S.aL = S.aT ? '' : on.join(' '); }); panel(); }, cq: (d, v) => coreFind(v),
};

/* ---------- arrossegar una paraula fins a un altre lloc de la mateixa categoria, buit o ocupat ---------- */
function avInit() {
  avTabs(); const box = $('#ast'); let d = null;
  box.addEventListener('click', e => { const t = e.target.closest('.at'); if (t) avClick(+t.dataset.i); });
  $('#abar').addEventListener('change', e => { if (e.target.id === 'abd') avGo(e.target.value); if (e.target.id === 'abl') { av.lang = e.target.value; av.bar = []; avDraw(); } });
  new ResizeObserver(() => { if (av.on) avDraw(); }).observe(box);
  const cellAt = (x, y) => { const t = document.elementsFromPoint(x, y).find(n => n.classList && n.classList.contains('at') && !n.classList.contains('afl')); return t && box.contains(t) ? t : null; };
  box.addEventListener('pointerdown', e => { const t = e.target.closest('.at'), c = t && avBoard().cells[t.dataset.i]; if (e.button || av.test || !c || c.k !== 'w' || c.core || c.tail) return; d = { t, c, x: e.clientX, y: e.clientY, id: e.pointerId, ref: { ci: c.ci, wi: c.wi } }; });
  addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.f) { if (Math.hypot(dx, dy) < 6) return; if (e.pointerType === 'touch') { d = null; return; } const r = d.t.getBoundingClientRect(); d.f = d.t.cloneNode(true); d.f.classList.add('afl'); d.f.style.left = r.left + 'px'; d.f.style.top = r.top + 'px'; document.body.append(d.f); d.t.classList.add('gh'); }
    d.f.style.transform = `translate(${dx}px,${dy}px) scale(1.05)`; const o = cellAt(e.clientX, e.clientY), c = o && avBoard().cells[o.dataset.i]; $$('.at.over', box).forEach(x => x.classList.remove('over')); d.to = null; const b = avBoard(); if (c && c !== d.c && (c.k === 'w' || c.k === 'e') && !c.core && !c.tail && b.ci === d.ref.ci) { o.classList.add('over'); d.to = [b.q, c.y, c.x]; }
  });
  const up = e => { if (!d || e.pointerId !== d.id) return; const x = d; d = null; if (!x.f) return; x.f.remove(); mute = Date.now() + 350; if (e.type === 'pointerup' && x.to) move(x.ref, x.ref.ci, x.to); avDraw(); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/* Diàleg d'exportació */
const HOWTO = (add, at = 'INICI (1)', book = 1) => add ? L(['Obre Asterics AAC i ves a «Gestionar taulers».', 'Obre el menú «Més» i tria «Importar dades personalitzades».', 'Tria el fitxer .grd i importa’l. Els taulers que ja tenies es conserven i l’inici no canvia.', `${book ? 'Per entrar al CACE' : 'Per fer-lo servir'}, obre el tauler «${at}», o posa-hi un enllaç des del teu inici.`], ['Abre Asterics AAC y ve a «Gestionar tableros».', 'Abre el menú «Más» y elige «Importar tablero/s».', 'Elige el archivo .grd e impórtalo. Los tableros que ya tenías se conservan y el inicio no cambia.', `${book ? 'Para entrar en el CACE' : 'Para usarlo'}, abre el tablero «${at}», o pon un enlace desde tu inicio.`]) : L(['Obre Asterics AAC i ves a «Gestionar taulers».', 'Obre el menú «Més» i tria «Restaurar còpia de seguretat». Amb un usuari nou, l’opció surt directament.', 'Tria el fitxer .grd.'], ['Abre Asterics AAC y ve a «Gestionar tableros».', 'Abre el menú «Más» y elige «Restaurar copia de seguridad». Con un usuario nuevo, la opción sale directamente.', 'Elige el archivo .grd.']);
function astExp(sc) {
  const s = doc.set, B = boards(doc, sc), W = astWarn(doc, B), how = sc.book ? s.aHow : xHow, add = how === 'add', st = s.ast === 'stg', LG = astLangs(doc), rel = !sc.book && B.some(b => b.cells.some(c => c.rel));
  return `${seg('ast', [['normal', 'CACE'], ['stg', 'CACE ST-G']], L('Format', 'Formato'))}<p class="mut">${B.length} ${B.length === 1 ? L('tauler', 'tablero') : L('taulers', 'tableros')}, ${sc.book ? `${L('graella de', 'cuadrícula de')} ${s[st ? 'gR' : 'nR']}×${s[st ? 'gC' : 'nC']}${s[st ? 'gM' : 'nM'] === 'escacs' ? L(' en escacs', ' en ajedrez') : ''}, ` : ''}${LG.length} ${LG.length === 1 ? 'idioma' : L('idiomes', 'idiomas')}. ${L('Ho pots mirar i canviar a la pestanya «Asterics AAC».', 'Lo puedes ver y cambiar en la pestaña «Asterics AAC».')}${rel ? ' ' + L('També hi van els taulers de les categories relacionades que has fet visibles.', 'También van los tableros de las categorías relacionadas que has hecho visibles.') : ''}</p>
    <h3>${L('Per a què és?', '¿Para qué es?')}</h3><div class="seg" role="group" aria-label="${L('Per a què és?', '¿Para qué es?')}">${[['new', L('Un comunicador nou', 'Un comunicador nuevo')], ['add', L('Afegir a un que ja existeix', 'Añadir a uno que ya existe')]].map(([v, t]) => `<button data-act="${sc.book ? 'set' : 'xhow'}" data-k="aHow" data-v="${v}" aria-pressed="${how === v}">${t}</button>`).join('')}</div>
    ${add ? '' : `<p class="awb"><b>${L('Atenció:', 'Atención:')}</b> ${L('restaurar aquest fitxer esborra tot el que hi hagi en aquell usuari d’Asterics AAC. Si ja hi tens taulers, tria l’altra opció.', 'restaurar este archivo borra todo lo que haya en ese usuario de Asterics AAC. Si ya tienes tableros, elige la otra opción.')}</p>`}
    <ol class="how">${[...HOWTO(add, sc.book ? undefined : boardT(doc, B[0], s.l1), sc.book), ...(LG.length > 1 && sc.book ? [L('Per canviar d’idioma, obre la carpeta «Idiomes» de l’inici del CACE.', 'Para cambiar de idioma, abre la carpeta «Idiomas» del inicio del CACE.')] : [])].map(t => `<li>${esc(t)}</li>`).join('')}</ol>${W.length ? `<details><summary>${L('Avisos', 'Avisos')} (${W.length})</summary><ul class="aw">${W.map(w => `<li>${esc(w[0])}</li>`).join('')}</ul></details>` : ''}
    <p class="mut">${L('Els pictogrames d’ARASAAC s’enllacen i Asterics els baixa la primera vegada que els mostra: cal connexió.', 'Los pictogramas de ARASAAC se enlazan y Asterics los descarga la primera vez que los muestra: hace falta conexión.')}</p><div id="xp" role="status"></div>`;
}
