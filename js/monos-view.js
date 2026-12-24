/* Pestanya «Monogràfics»: la biblioteca (carpetes i miniatures), l'editor d'un monogràfic i els seus panells. Les dades i la maquetació són a monos.js. */
'use strict';
const mv = { on: false, id: '', tab: 'mono', ask: '', z: 1, y: 0, open: new Set(), q: '', vw: 'fold', f: '', nf: '' }; // vw: vista de la biblioteca (carpetes o llista); f: carpeta oberta; nf: carpeta acabada de crear, que espera el nom; ask: què es fa amb les paraules que ja són al llibre, si s'ha demanat no tornar-ho a preguntar; y: on era el llibre
const curM = () => mv.on && doc.monos.find(m => m.id === mv.id) || null;
const curF = () => mv.on && !curM() && mv.vw === 'fold' && doc.folds.find(f => f.id === mv.f) || null;
const SS = k => { const m = curM(); return m && k in MDEF ? m.set : doc.set; }; // les opcions que toquen els botons: les del monogràfic obert o les del llibre
const setOf = ci => ci < 0 ? mset(doc, doc.monos[~ci]) : doc.set;
const bagN = ci => ci < 0 ? monoN(doc.monos[~ci]) : catName(doc.cats[ci], doc);
const vista = () => av.on ? 'ast' : mv.on ? 'mono' : 'book';
const PLUS = 'M12 5v14M5 12h14', FOLD = 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z', PAGE = 'M4 5h16v14H4zM4 10h16M10 10v9', LIST = 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01';

/* ---------- pestanyes i navegació ---------- */
function goView(v, id) {
  if (v === vista() && id === undefined) return; sel = null; av.core = ''; const b = av.on && avBoard(), box = $('#pages'); if (vista() === 'book') mv.y = box.scrollTop;
  av.on = v === 'ast'; mv.on = v === 'mono'; if (tab === 'extres' && av.on) tab = 'format';
  if (mv.on) mv.id = id !== undefined ? id : b && b.mono || mv.id;
  avTabs(); // a Asterics s'hi entra sempre per la pantalla inicial
  if (av.on) { mvBar(); mvDraw(); av.id = 'home'; av.back = []; avDraw(); avPrep(); } else { secs.forEach(s => { s._d = 1; }); refresh(); }
  markSel(); panel(); $('#panel').scrollTop = 0; box.scrollTop = v === 'book' ? mv.y : 0;
}
function goMono(id, name) { if (!mv.on) goView('mono', id); else { sel = null; mv.id = id; mv.tab = 'mono'; refresh(); panel(); $('#panel').scrollTop = 0; $('#pages').scrollTop = 0; } if (name) { setView('edit'); const i = $('#mn'); if (i) { i.focus(); i.select(); } } else if (id) setView('pages'); }
/* Mostra la biblioteca: totes les carpetes o, amb la vista de carpetes, el que hi ha dins d'una. El focus va a la targeta d'on se surt. */
function goFold(f) { const m = curM(), o = curF(); mv.f = f; goMono(''); (m ? $(`#mono .mc[data-id="${m.id}"]`) : o && o.id !== f ? $(`#mono .fc[data-f="${o.id}"]`) : $('#mbar [data-act=mall]'))?.focus(); }
/* Barra de dalt, comptador i mida de la pàgina oberta. */
function mvBar() {
  document.body.dataset.mo = mv.on ? curM() ? 'one' : 'list' : ''; if (!mv.on) { $('#mbar').innerHTML = ''; return; }
  const m = curM(), fo = curF(), by = mv.vw === 'fold', up = m && by && doc.folds.find(f => f.id === m.f), o = x => `<option value="${x.id}"${m === x ? ' selected' : ''}>${esc(monoN(x))}</option>`, grp = (t, l) => l.length ? `<optgroup label="${esc(t)}">${l.join('')}</optgroup>` : '';
  const back = m || fo ? `<button class="bt" data-act="mall" title="${up ? L('Torna a la carpeta', 'Vuelve a la carpeta') : L('Torna a tots els monogràfics', 'Vuelve a todos los monográficos')}">${IC('M15 6l-6 6 6 6')}<span>${up ? esc(foldN(up)) : L('Tots', 'Todos')}</span></button>` : '';
  const view = m ? '' : `<div class="seg" role="group" aria-label="${L('Vista', 'Vista')}">${[['fold', FOLD, L('Carpetes', 'Carpetas')], ['list', LIST, L('Llista', 'Lista')]].map(([v, i, t]) => `<button data-act="mview" data-v="${v}" aria-pressed="${mv.vw === v}">${IC(i)}${t}</button>`).join('')}</div>`;
  $('#mbar').innerHTML = !doc.monos.length && !doc.folds.length ? '' : `${back}<select id="mgo" aria-label="${L('Ves a un monogràfic', 'Ve a un monográfico')}"><option value="">${L('Tots els monogràfics', 'Todos los monográficos')}</option>${by ? grp(L('Carpetes', 'Carpetas'), doc.folds.map(f => `<option value="f:${f.id}"${fo === f ? ' selected' : ''}>${esc(foldN(f))}</option>`)) : ''}${doc.folds.map(f => grp(foldN(f), monosIn(doc, f.id).map(o))).join('')}${(l => by && doc.folds.length ? grp(L('Sense carpeta', 'Sin carpeta'), l) : l.join(''))(monosIn(doc, '').map(o))}</select>${view}`;
  const n = m ? nWords(m) : fo ? monosIn(doc, fo.id).length : doc.monos.length, f = fo ? 0 : doc.folds.length; $('#count').textContent = m ? `${n} ${n === 1 ? L('paraula', 'palabra') : L('paraules', 'palabras')}, ${L('hi caben', 'caben')} ${capOf(m.set)}` : !n && !f && !fo ? '' : nMonos(n) + (f ? `, ${f} ${f === 1 ? L('carpeta', 'carpeta') : L('carpetes', 'carpetas')}` : '');
  mvZoom();
}
function mvZoom() { const m = curM(); if (!m) return setZoom(); const b = $('#pages'), [w, h] = SIZES[m.set.size], k = m.set.ori === 'l' ? h / w : w / h; b.style.setProperty('--z', Math.max(220, Math.min(b.clientWidth - 40, (b.clientHeight - 84) * k) * mv.z) + 'px'); }

/* ---------- biblioteca ---------- */
const nMonos = n => `${n} ${n === 1 ? L('monogràfic', 'monográfico') : L('monogràfics', 'monográficos')}`;
const foldPic = f => (p => p ? thumb(p) : IC(FOLD))(coverIn(doc, f, monosIn(doc, f.id)));
const foldIn = f => `<input data-in="fn" data-f="${f.id}" value="${esc(f.n)}" maxlength="60" autocomplete="off" placeholder="${L('Carpeta sense nom', 'Carpeta sin nombre')}" aria-label="${L('Nom de la carpeta', 'Nombre de la carpeta')}">`;
/* Capçalera d'una carpeta; a la llista (amb i, el seu lloc) porta també les fletxes per moure-la. */
const foldHead = (f, i) => `<header>${foldPic(f)}${foldIn(f)}<button class="bt" data-act="ficon" data-f="${f.id}">${L('Imatge', 'Imagen')}</button>${i === undefined ? '' : `<button class="ic" data-act="fmove" data-f="${f.id}" data-d="-1"${i ? '' : ' disabled'} aria-label="${L('Mou la carpeta amunt', 'Mueve la carpeta arriba')}" title="${L('Amunt', 'Arriba')}">${IC('M12 19V5M6 11l6-6 6 6')}</button><button class="ic" data-act="fmove" data-f="${f.id}" data-d="1"${i < doc.folds.length - 1 ? '' : ' disabled'} aria-label="${L('Mou la carpeta avall', 'Mueve la carpeta abajo')}" title="${L('Avall', 'Abajo')}">${IC('M12 5v14M6 13l6 6 6-6')}</button>`}<button class="bt" data-act="fdel" data-f="${f.id}">${L('Treu la carpeta', 'Quita la carpeta')}</button></header>`;
/* Targeta amb forma de carpeta, per a la vista de carpetes. */
const foldCard = f => { const nou = mv.nf === f.id, n = monosIn(doc, f.id).length; return `<article class="fc" data-f="${f.id}"${nou ? '' : ` tabindex="0" role="button" aria-label="${L('Obre la carpeta', 'Abre la carpeta')} ${esc(foldN(f))}"`}><div class="fb"><div class="ft">${foldPic(f)}</div><div class="ml">${nou ? foldIn(f) : `<b>${esc(foldN(f))}</b>`}<span class="mut">${n ? nMonos(n) : L('Buida', 'Vacía')}</span></div></div></article>`; };
function thumbOf(m) { // miniatura: la pàgina sencera, dibuixada com a SVG
  const miss = [], p = monoPage(doc, m), s = `<svg viewBox="0 0 ${p.W} ${p.H}" aria-hidden="true">${p.els.map(e => elSVG(e, doc, miss)).join('')}</svg>`; if (WANT.size) { const f = [...WANT]; WANT.clear(); Promise.all(f.map(loadFont)).then(() => mvDraw()).catch(() => {}); }
  if (miss.length) Promise.allSettled(miss.map(x => ensure(x, doc))).then(r => { if (r.some(x => x.status === 'fulfilled') && mv.on && !curM()) { const e = $(`.mc[data-id="${m.id}"] .mt`); if (e && doc.monos.includes(m)) e.innerHTML = thumbOf(m); } }); return s;
}
function mvDraw() {
  const box = $('#mono'), a = document.activeElement; if (!mv.on || curM()) { box.innerHTML = ''; return; } if (a.dataset.in === 'fn' && box.contains(a)) return; // mentre s'escriu el nom d'una carpeta
  const card = m => `<article class="mc" data-id="${m.id}" tabindex="0" role="button" aria-label="${L('Obre', 'Abre')} ${esc(monoN(m))}"><div class="mt">${thumbOf(m)}</div><div class="ml"><b>${esc(monoN(m))}</b><span class="mut">${nWords(m)} ${nWords(m) === 1 ? L('paraula', 'palabra') : L('paraules', 'palabras')}</span></div></article>`;
  const add = f => `<button class="mc new" data-act="mnew" data-f="${f}">${IC(PLUS)}<span>${L('Monogràfic nou', 'Monográfico nuevo')}</span></button>`;
  const y = box.scrollTop; if (!doc.monos.length && !doc.folds.length) box.innerHTML = `<div class="mz"><h2>${L('Encara no hi ha cap monogràfic', 'Aún no hay ningún monográfico')}</h2><p>${L('Un monogràfic és un plafó d’una sola pàgina, o d’una sola pantalla, amb tot el vocabulari que cal per fer una activitat: berenar, anar al parc, jugar a cuines… El pots fer encara que no facis servir el llibre.', 'Un monográfico es un panel de una sola página, o de una sola pantalla, con todo el vocabulario necesario para hacer una actividad: merendar, ir al parque, jugar a las cocinitas… Lo puedes hacer aunque no uses el libro.')}</p><div class="chips"><button class="bt pri" data-act="mnew">${L('Crea el primer monogràfic', 'Crea el primer monográfico')}</button><button class="bt" data-act="mimport">${L('Importa’n d’un fitxer', 'Importa de un archivo')}</button><button class="bt" data-act="fnew">${L('Carpeta nova', 'Carpeta nueva')}</button></div></div>`;
  else {
    const free = monosIn(doc, '').map(card).join('') + add(''), sec = (f, head, body) => `<section class="mf" data-f="${f}">${head}<div class="mg">${body}</div></section>`, no = `<header><h3>${L('Sense carpeta', 'Sin carpeta')}</h3></header>`, nf = doc.folds.length, fo = curF();
    const list = f => monosIn(doc, f.id).map(card).join('') + add(f.id), newF = `<button class="fc new" data-act="fnew"><span class="fb">${IC(PLUS)}<span>${L('Carpeta nova', 'Carpeta nueva')}</span></span></button>`, all = doc.folds.map(foldCard).join('') + newF;
    box.innerHTML = fo ? sec(fo.id, foldHead(fo), list(fo))
      : mv.vw === 'list' ? `<div class="mtop"><button class="bt" data-act="fnew">${L('Carpeta nova', 'Carpeta nueva')}</button></div>` + doc.folds.map((f, i) => sec(f.id, foldHead(f, i), list(f))).join('') + sec('', nf ? no : '', free)
      : !nf ? sec('', '', free + newF) : monosIn(doc, '').length ? `<section class="mf fs"><div class="mg">${all}</div></section>` + sec('', no, free) : sec('', '', all + free);
  }
  box.scrollTop = y; hydrate(box);
}

/* ---------- panells ---------- */
const monoTabs = () => curM() ? [['mono', L('Monogràfic', 'Monográfico')], ['format', L('Format', 'Formato')], ['vocab', L('Vocabulari', 'Vocabulario')]] : [['mono', L('Monogràfics', 'Monográficos')]];
const monoBody = () => { const m = curM(); return !m ? libPanel() : mv.tab === 'format' ? monoFormat(m) : mv.tab === 'vocab' ? monoVocab(m) : monoPanel(m); };
function libPanel() {
  const li = m => `<li><button data-act="mopen" data-v="${m.id}">${esc(monoN(m))} <span class="mut">${nWords(m)}</span></button></li>`;
  return `<div class="sec"><div class="chips"><button class="bt pri" data-act="mnew" data-f="${curF()?.id || ''}">${L('Monogràfic nou', 'Monográfico nuevo')}</button><button class="bt" data-act="mimport">${L('Importa…', 'Importa…')}</button></div><p class="mut" style="margin-top:10px">${L('Cada monogràfic ocupa una sola pàgina. Arrossega les miniatures per ordenar-les o per posar-les en una carpeta. A Asterics AAC, dins de «Monogràfics», hi trobaràs les mateixes carpetes.', 'Cada monográfico ocupa una sola página. Arrastra las miniaturas para ordenarlas o para ponerlas en una carpeta. En Asterics AAC, dentro de «Monográficos», encontrarás las mismas carpetas.')}</p></div>
    ${doc.monos.length ? `<div class="sec">${doc.folds.map(f => `<h3>${esc(foldN(f))}</h3><ul class="wl" style="margin:0 0 10px">${monosIn(doc, f.id).map(li).join('') || `<li class="mut">${L('Buida', 'Vacía')}</li>`}</ul>`).join('')}${doc.folds.length && monosIn(doc, '').length ? `<h3>${L('Sense carpeta', 'Sin carpeta')}</h3>` : ''}<ul class="wl" style="margin:0">${monosIn(doc, '').map(li).join('')}</ul></div>` : ''}`;
}
const dotN = (c, n) => `<span class="kd"><i style="background:${c}"></i>${esc(n)}</span>`;
function monoPanel(m) {
  const key = m.set.key, own = m.w.filter(w => !w.b && w.col !== undefined).length, none = key !== 'llibre' ? m.w.filter(w => !w.b && w.col === undefined && !classOf(doc, w)).length : 0, rel = relCats(doc, m).map(i => doc.cats[i]), i = monosIn(doc, m.f || ''), at = i.indexOf(m), pic = coverOf(doc, m);
  return `<div class="sec"><label class="fld"><span>${L('Nom', 'Nombre')}</span><input id="mn" data-in="mn" value="${esc(m.n)}" maxlength="60" autocomplete="off" placeholder="${L('Per exemple: El berenar', 'Por ejemplo: La merienda')}"></label>
      <label class="fld"><span>${L('Carpeta', 'Carpeta')}</span><select data-in="mfold"><option value="">${L('Cap', 'Ninguna')}</option>${doc.folds.map(f => `<option value="${f.id}"${f.id === m.f ? ' selected' : ''}>${esc(foldN(f))}</option>`).join('')}<option value="+">${L('Carpeta nova…', 'Carpeta nueva…')}</option></select></label>
      ${S_('head', L('Mostra el nom a la pàgina', 'Muestra el nombre en la página'))}
      <button class="bt pri" style="width:100%;margin:4px 0 6px" data-act="add" data-ci="${~doc.monos.indexOf(m)}">${L('Afegeix paraules', 'Añade palabras')}</button></div>
    <div class="sec"><h3>${L('Colors', 'Colores')}</h3><select data-in="mkey" aria-label="${L('Criteri de color', 'Criterio de color')}">${['llibre', 'fitz', 'gce'].map(k => `<option value="${k}"${k === key ? ' selected' : ''}>${keyN(k)}</option>`).join('')}</select>
      ${key === 'llibre' ? `<p class="mut" style="margin-top:8px">${L('Cada paraula pot agafar el color de qualsevol categoria del llibre.', 'Cada palabra puede tomar el color de cualquier categoría del libro.')}</p>` : `<div class="kl">${KEYS[key].map(s => dotN(s.f, L(s.ca, s.es))).join('')}</div>`}
      <p class="mut">${L('Clica una casella per canviar-ne el color o posar-n’hi un de lliure.', 'Haz clic en una casilla para cambiar su color o ponerle uno libre.')}${none ? ' ' + (none === 1 ? L('Hi ha 1 paraula sense classe: tria-la tu.', 'Hay 1 palabra sin clase: elígela tú.') : L(`Hi ha ${none} paraules sense classe: tria-les tu.`, `Hay ${none} palabras sin clase: elígelas tú.`)) : ''}</p>
      ${own ? `<button class="bt sm" data-act="mrecol">${L(`Treu els colors posats a mà (${own})`, `Quita los colores puestos a mano (${own})`)}</button>` : ''}</div>
    <div class="sec"><h3>${L('A Asterics AAC', 'En Asterics AAC')}</h3>${S_('rel', L('Categories relacionades visibles', 'Categorías relacionadas visibles'))}<p class="mut">${L('Afegeix a sota els accessos a les categories del llibre on són aquestes paraules, per anar passant del monogràfic al llibre.', 'Añade debajo los accesos a las categorías del libro donde están estas palabras, para ir pasando del monográfico al libro.')}</p>${rel.length ? `<div class="kl">${rel.map(c => dotN(catColor(doc, c), catName(c, doc))).join('')}</div>` : `<p class="mut">${L('Ara no hi ha cap paraula que sigui al llibre.', 'Ahora no hay ninguna palabra que esté en el libro.')}</p>`}
      <div class="row"><span>${L('Imatge de la seva casella', 'Imagen de su casilla')}</span>${pic ? `<span class="tp">${thumb(pic)}</span>` : ''}<button class="bt sm" data-act="micon">${L('Canvia’l', 'Cámbialo')}</button></div></div>
    <div class="sec"><div class="chips"><button class="bt sm" data-act="mexp">${L('Exporta’l', 'Expórtalo')}</button><button class="bt sm" data-act="msave">${L('Desa’l en un fitxer a part', 'Guárdalo en un archivo aparte')}</button><button class="bt sm" data-act="mdup">${L('Duplica’l', 'Duplícalo')}</button><button class="bt sm bad" data-act="mdel">${L('Elimina’l', 'Elimínalo')}</button></div>
      <div class="row"><span>${L('Ordre', 'Orden')}</span><button class="bt sm mv" data-act="mmove" data-d="-1"${at > 0 ? '' : ' disabled'} aria-label="${L('Mou-lo abans', 'Muévelo antes')}">${IC('M19 12H5M11 6l-6 6 6 6')}</button><button class="bt sm mv" data-act="mmove" data-d="1"${at < i.length - 1 ? '' : ' disabled'} aria-label="${L('Mou-lo després', 'Muévelo después')}">${IC('M5 12h14M13 6l6 6-6 6')}</button></div></div>`;
}
const MTPL = () => ({ '3×3': { cols: 3, rows: 3 }, '4×3': { cols: 4, rows: 3 }, '5×4': { cols: 5, rows: 4 }, '6×4': { cols: 6, rows: 4 }, '8×5': { cols: 8, rows: 5 } });
function monoFormat(m) {
  const s = m.set, no = capOf(s), n = nWords(m), dif = m.w.filter(w => !w.b && !w.x && srcOf(w) && !noLine(w) && bwOf(s, m, w) !== s.bw).length;
  return `<div class="sec"><h3>${L('Graella', 'Cuadrícula')}</h3><div class="chips" style="margin-bottom:8px">${Object.entries(MTPL()).map(([k, t]) => `<button class="bt sm" data-act="mtpl" data-v="${k}"${capOf({ ...s, ...t }) < n ? ' disabled' : ''}>${k}</button>`).join('')}</div>${step('cols', L('Columnes', 'Columnas'), s.cols, minOf(m, 'cols'), MMAX.cols)}${step('rows', L('Files', 'Filas'), s.rows, minOf(m, 'rows'), MMAX.rows)}
      <div class="pick" role="group" aria-label="${L('Distribució', 'Distribución')}"><button data-act="set" data-k="mode" data-v="ple" aria-pressed="${s.mode === 'ple'}">${mini(0)}${L('Tot ple', 'Todo lleno')}</button><button data-act="set" data-k="mode" data-v="escacs" aria-pressed="${s.mode === 'escacs'}">${mini(1)}${L('Escacs', 'Ajedrez')}</button></div>
      ${s.mode === 'escacs' ? seg('start', [[0, L('Comença ple', 'Empieza lleno')], [1, L('Comença buit', 'Empieza vacío')]], L('Primera casella', 'Primera casilla')) : ''}
      <p class="mut">${L(`Hi caben ${no} ${no === 1 ? 'paraula' : 'paraules'} i n’hi ha ${n}. Si n’afegeixes més, la graella creix i tot continua en una sola pàgina.`, `Caben ${no} ${no === 1 ? 'palabra' : 'palabras'} y hay ${n}. Si añades más, la cuadrícula crece y todo sigue en una sola página.`)}</p>
      ${S_('endBlank', L('Mostra les caselles buides', 'Muestra las casillas vacías'))}${s.mode === 'escacs' ? S_('chessBlank', L('Mostra també les buides dels escacs', 'Muestra también las vacías del ajedrez')) : ''}${m.w.some(w => w.b) ? `<button class="bt sm" data-act="mholes">${L('Treu els blancs', 'Quita los huecos')}</button>` : ''}</div>
    <div class="sec"><h3>${L('Full', 'Hoja')}</h3><div class="row"><label for="s-size">${L('Mida', 'Tamaño')}</label><select id="s-size" data-in="set" data-k="size">${Object.keys(SIZES).map(k => `<option${k === s.size ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      ${seg('ori', [['p', 'Vertical'], ['l', L('Apaïsat', 'Apaisado')]], L('Orientació', 'Orientación'))}${rng('margin', L('Marges', 'Márgenes'), 4, 25, 1)}</div>
    <div class="sec"><h3>${L('Aspecte', 'Aspecto')}</h3>${seg('style', [['camp', L('Fons ple', 'Fondo lleno')], ['suau', L('Fons suau', 'Fondo suave')], ['vora', L('Només vora', 'Solo borde')]], L('Estil de les caselles', 'Estilo de las casillas'))}${rng('radius', L('Cantonades arrodonides', 'Esquinas redondeadas'), 0, 12, .5)}${rng('gap', L('Separació entre caselles', 'Separación entre casillas'), 0, 12, .5)}</div>
    <div class="sec"><h3>${L('Text', 'Texto')}</h3>${seg('upper', [[1, L('MAJÚSCULES', 'MAYÚSCULAS')], [0, L('minúscules', 'minúsculas')], [2, L('Com s’escriu', 'Como se escribe')]], L('Majúscules o minúscules', 'Mayúsculas o minúsculas'))}${seg('lab', [['top', L('A sobre', 'Encima')], ['bottom', L('A sota', 'Debajo')]], L('Posició del text', 'Posición del texto'))}
      <div class="row"><label for="s-font">${L('Lletra', 'Letra')}</label><select id="s-font" data-in="set" data-k="font">${PICKABLE.map(k => `<option value="${k}"${k === s.font ? ' selected' : ''}>${FONTS[k].n}</option>`).join('')}</select></div>
      ${S_('bold', L('Negreta', 'Negrita'))}${rng('labScale', L('Mida del text', 'Tamaño del texto'), .6, 1.8, .05)}${rng('picScale', L('Mida del pictograma', 'Tamaño del pictograma'), .6, 1, .02)}</div>
    <div class="sec"><h3>${L('Pictogrames', 'Pictogramas')}</h3><div class="seg" role="group" aria-label="${L('Color dels pictogrames', 'Color de los pictogramas')}">${bwBtns('mbw', s.bw)}</div>${dif ? `<p class="mut">${dif === 1 ? L('N’hi ha 1 que va a part.', 'Hay 1 que va aparte.') : L(`N’hi ha ${dif} que van a part.`, `Hay ${dif} que van aparte.`)} ${L('Si cliques una opció, s’aplicarà a tots.', 'Si haces clic en una opción, se aplicará a todos.')}</p>` : ''}</div>
    ${langSec(L('També canvien al llibre.', 'También cambian en el libro.'))}
    ${doc.monos.length > 1 ? `<button class="bt" style="width:100%" data-act="mfmtall">${L('Aplica aquest format a tots els monogràfics', 'Aplica este formato a todos los monográficos')}</button>` : ''}`;
}
/* Vocabulari del llibre: un clic afegeix la paraula amb el seu estil. */
function monoVocab() { return `<input type="search" id="mflt" data-in="mflt" placeholder="${L('Busca una paraula del llibre', 'Busca una palabra del libro')}" aria-label="${L('Busca una paraula del llibre', 'Busca una palabra del libro')}" value="${esc(mv.q)}"><p class="mut" style="margin:8px 0">${L('Clica una paraula per posar-la al monogràfic amb el mateix estil que al llibre.', 'Haz clic en una palabra para ponerla en el monográfico con el mismo estilo que en el libro.')}</p><div id="ml">${vocabList()}</div>`; }
function vocabList() {
  const m = curM(), q = plain(mv.q), has = new Set(m.w.flatMap(w => { const e = bookOf(doc, w)[0]; return e ? [e.w] : []; }));
  return doc.cats.map((c, ci) => { if (!c.on) return ''; const ws = c.w.map((w, wi) => [w, wi, mainT(w, doc)]).filter(([w, , t]) => !w.b && !w.off && (!q || plain(t).includes(q))); if (!ws.length) return ''; const op = q || mv.open.has(c.id);
    return `<details class="cat mv" data-id="${esc(c.id)}"${op ? ' open' : ''}><summary><span class="dot" style="background:${catColor(doc, c)}"></span><b>${esc(catName(c, doc))}</b><span class="mut">${ws.length}</span></summary>${op ? `<ul class="wl in">${ws.map(([w, wi, t]) => `<li>${srcOf(w) ? thumb(srcOf(w, bwOf(doc.set, c, w))) : ''}<button data-act="mbook" data-ci="${ci}" data-wi="${wi}">${esc(t)}</button>${has.has(w) ? `<span class="mut">${L('ja hi és', 'ya está')}</span>` : ''}</li>`).join('')}</ul>` : ''}</details>`; }).join('') || `<p class="mut">${L('El llibre no té cap paraula que hi coincideixi.', 'El libro no tiene ninguna palabra que coincida.')}</p>`;
}
/* Aspecte d'una casella de monogràfic: colors de la clau, sense color o un de lliure. */
function aspPanel(m, w) {
  const key = m.set.key, now = monoCol(doc, m, w), cat = w.col === undefined && key === 'llibre' ? styleCat(doc, w) : null, sw = w.col === undefined && key !== 'llibre' ? swOf(key, classOf(doc, w)) : null;
  const b = (v, f, n, on) => `<button class="kb" data-act="asp" data-v="${esc(v)}" aria-pressed="${!!on}"><i style="background:${f}"></i>${esc(n)}</button>`;
  return `<h3 style="margin-top:14px">${L('Aspecte', 'Aspecto')} <span class="mut" style="font-weight:500">· ${keyN(key)}</span></h3><div class="ks">${key === 'llibre' ? doc.cats.map(c => b('c:' + c.id, catColor(doc, c), catName(c, doc), c === cat)).join('') : KEYS[key].map((s, i) => b('k:' + i, s.f, L(s.ca, s.es), s === sw)).join('')}${b('-', '#fff', L('Sense color', 'Sin color'), !now)}</div>
    <div class="row"><label for="aspc">${L('Un altre color', 'Otro color')}</label><input type="color" id="aspc" data-in="aspc" value="${now || '#ffffff'}">${w.col !== undefined ? `<button class="bt sm" data-act="asp" data-v="auto">${L('Color de la clau', 'Color de la clave')}</button>` : ''}</div>`;
}
/* Avís dins del panell: la paraula és al llibre, però aquí té un altre aspecte. */
function bookNote(m, w) {
  const l = bookOf(doc, w); if (!l.length) return ''; const e = l[0], same = likeBook(doc, m, w, e), t = `«${esc(mainT(e.w, doc))}» ${L('ja és al llibre', 'ya está en el libro')} (${esc(catName(e.c, doc))}).`;
  return `<div class="bnote"><p>${t}${same ? ' ' + L('Aquí té el mateix estil.', 'Aquí tiene el mismo estilo.') : ''}</p>${same ? '' : l.slice(0, 3).map((x, i) => `<button class="bt sm" data-act="mstyle" data-v="${i}">${l.length > 1 ? L('Estil de', 'Estilo de') + ' «' + esc(catName(x.c, doc)) + '»' : L('Posa-hi l’estil del llibre', 'Pon el estilo del libro')}</button>`).join(' ')}</div>`;
}

/* ---------- afegir paraules ---------- */
const askD = document.querySelector('#ask'); let askR = null;
/* Pregunta amb botons per sobre del que hi hagi obert; dona el valor del botó o null si es tanca. */
function ask(title, body, btns, extra = '') {
  askD.innerHTML = `<div class="dh"><h2 id="at">${title}</h2></div><div class="db">${body}${extra}</div><div class="df">${btns.map(([v, t, p]) => `<button class="bt${p ? ' pri' : ''}" data-act="ans" data-v="${v}">${t}</button>`).join('')}</div>`; askD.showModal(); hydrate(askD); $('.bt.pri', askD)?.focus(); return new Promise(ok => { askR = ok; });
}
askD.addEventListener('close', () => { const r = askR; askR = null; if (r) r(null); });
const tileOf = (m, w) => tileBy(mset(doc, m), m, w, monoCol(doc, m, w)), bookTile = e => tileBy(doc.set, e.c, e.w, catColor(doc, e.c));
const tileBy = (s, c, w, col) => { const k = monoLook(col, s.style), src = !w.x && written(srcOf(w, bwOf(s, c, w)), s), t = show(mainT(w, doc), s.upper, s.l1); return `<span class="tl${src ? '' : ' tx'}${s.lab === 'bottom' ? ' bel' : ''}" style="background:${k.f};border:${k.sw > 1 ? 4 : 1}px solid ${k.s};color:${k.ink}"><b>${esc(t)}</b>${src ? `<i>${thumb(src)}</i>` : ''}</span>`; };
/* Si la paraula ja és al llibre, avisa i pregunta si n'ha de conservar l'estil. Dona la casella que s'ha d'afegir, o null si es cancel·la. */
async function settle(m, w) {
  const l = bookOf(doc, w); if (!l.length) return w; const f = e => ({ ...fromBook(doc, e, m.set.bw), z: w.z }), t = esc(mainT(l[0].w, doc)), where = [...new Set(l.map(e => catName(e.c, doc)))].map(x => `«${esc(x)}»`).join(L(' i ', ' y '));
  if (l.length === 1 && likeBook(doc, m, w, l[0]) || mv.ask === 'book') return f(l[0]); if (mv.ask === 'own') return w;
  const v = await ask(L('Aquesta paraula ja és al llibre', 'Esta palabra ya está en el libro'), `<p>${L(`«${t}» ja és al llibre, a ${where}. Vols que conservi el mateix estil?`, `«${t}» ya está en el libro, en ${where}. ¿Quieres que conserve el mismo estilo?`)}</p><div class="cmp">${l.slice(0, 3).map(e => `<figure>${tileOf(m, f(e))}<figcaption>${L('Com al llibre', 'Como en el libro')}${l.length > 1 ? `<br><span class="mut">${esc(catName(e.c, doc))}</span>` : ''}</figcaption></figure>`).join('')}<figure>${tileOf(m, w)}<figcaption>${L('Com l’has triada', 'Como la has elegido')}</figcaption></figure></div>`,
    [...l.slice(0, 3).map((e, i) => [i, l.length > 1 ? L('Estil de', 'Estilo de') + ' «' + esc(catName(e.c, doc)) + '»' : L('Sí, el mateix estil', 'Sí, el mismo estilo'), !i]), ['own', L('No, com l’he triada', 'No, como la he elegido')]], `<label class="chk"><input type="checkbox" id="askall"> ${L('Fes el mateix amb les pròximes paraules, sense preguntar', 'Haz lo mismo con las próximas palabras, sin preguntar')}</label>`);
  if (v === null) return null; if (askAll) mv.ask = v === 'own' ? 'own' : 'book'; return v === 'own' ? w : f(l[+v]);
}
let askAll = false;
const grewT = m => L(`La graella ha crescut a ${m.set.cols}×${m.set.rows} perquè hi càpiga tot.`, `La cuadrícula ha crecido a ${m.set.cols}×${m.set.rows} para que quepa todo.`);
/* Afegeix una paraula al monogràfic, al lloc triat o al final. */
async function addMono(t, w, quiet) {
  const m = doc.monos[~t.ci]; if (isFull(m)) { toast(L('En una sola pàgina no hi caben més paraules.', 'En una sola página no caben más palabras.')); return false; }
  w.z = zN++; if (!quiet) { const r = await settle(m, w); if (!r || !doc.monos.includes(m)) return false; w = r; }
  const c0 = m.set.cols * m.set.rows; t.ci = ~doc.monos.indexOf(m); addTo(t, w); fillSoon(); panel(); const e = bookOf(doc, w)[0], n = mainT(w, doc);
  toast((e && likeBook(doc, m, w, e) ? L(`S’ha afegit «${n}» amb l’estil del llibre`, `Se ha añadido «${n}» con el estilo del libro`) : L(`S’ha afegit «${n}»`, `Se ha añadido «${n}»`)) + (m.set.cols * m.set.rows > c0 ? '. ' + grewT(m) : '')); return true;
}
/* Abans de posar al llibre una paraula que ja hi és, demana si es vol duplicar. */
async function again(t) {
  const l = inBook(doc, t); if (!l.length) return true; const w = esc(mainT(l[0].w, doc)), n = [...new Set(l.map(e => catName(e.c, doc)))], where = n.map(x => `«${esc(x)}»`).join(L(' i ', ' y ')), one = n.length === 1;
  return await ask(L('Aquesta paraula ja és al llibre', 'Esta palabra ya está en el libro'), `<p>${L(`La paraula «${w}» ja existeix a ${one ? 'la categoria' : 'les categories'} ${where}, segur que la vols duplicar?`, `La palabra «${w}» ya existe en ${one ? 'la categoría' : 'las categorías'} ${where}, ¿seguro que la quieres duplicar?`)}</p><div class="cmp">${l.slice(0, 3).map(e => `<figure>${bookTile(e)}<figcaption>${esc(catName(e.c, doc))}</figcaption></figure>`).join('')}</div>`, [['si', L('Sí, duplica-la', 'Sí, duplícala'), 1], ['no', 'No']]) === 'si';
}
/* Còpia d'una casella del llibre per a una altra categoria: el text, la imatge i el color o la línia. No porta la clau del vocabulari, que és d'una sola casella: les traduccions surten del text i només es desen les que serien diferents. */
function twin(e, c) {
  const { p, i, u, fl, fit, x, au } = JSON.parse(JSON.stringify(e.w)), w = { tr: {}, a: 1 }; Object.entries({ p, i, u, fl, fit, x, au }).forEach(([k, v]) => { if (v) w[k] = v; });
  for (const l of new Set([doc.set.l1, 'ca', 'es', doc.set.l2])) { const t = l && wordT(e.w, l); if (t && t !== wordT(w, l)) w.tr[l] = t; } setBw(w, bwOf(doc.set, e.c, e.w), bwCat(doc.set, c)); return w;
}
/* Paraules del llibre al cercador: en un monogràfic, per agafar-les amb el seu estil; al llibre, per avisar que ja hi són. */
let pkB = [];
function bookHits(q) { q = plain(q); const l = []; if (q) doc.cats.forEach((c, ci) => { if (c.on) c.w.forEach((w, wi) => { if (w.b || w.off) return; const n = Math.min(...[mainT(w, doc), secT(w, doc)].filter(Boolean).map(t => { const p = plain(t); return variants(t).includes(q) ? 0 : p.startsWith(q) ? 1 : p.includes(' ' + q) || p.includes("'" + q) ? 2 : 9; }), 9); if (n < 9) l.push([n, { c, ci, w, wi }]); }); }); return pkB = l.sort((a, b) => a[0] - b[0]).slice(0, 10).map(x => x[1]); }
const bookRes = () => { const m = pk.ci < 0 && doc.monos[~pk.ci]; return pkB.length ? `<h3 class="rh">${m ? L('Al llibre, amb el seu estil', 'En el libro, con su estilo') : L('Paraules que ja són al llibre', 'Palabras que ya están en el libro')}</h3>${pkB.map((e, i) => `<button class="tb" data-act="pb" data-v="${i}">${m ? tileOf(m, fromBook(doc, e, m.set.bw)) : bookTile(e)}<span>${esc(catName(e.c, doc))}</span></button>`).join('')}<h3 class="rh">${L('A ARASAAC', 'En ARASAAC')}</h3>` : ''; };
const aspSel = m => `<option value="">${L('Automàtic', 'Automático')}</option>${m.set.key === 'llibre' ? doc.cats.map(c => `<option value="c:${esc(c.id)}">${esc(catName(c, doc))}</option>`).join('') : KEYS[m.set.key].map((s, i) => `<option value="k:${i}">${L(s.ca, s.es)}</option>`).join('')}<option value="-">${L('Sense color', 'Sin color')}</option>`;
function setAsp(m, w, v) { delete w.col; if (v === '-') w.col = ''; else if (v[0] === 'c') { w.c = v.slice(2); delete w.cl; } else if (v[0] === 'k') { const s = KEYS[m.set.key][+v.slice(2)]; if (!s.cl.includes(classOf(doc, w))) w.cl = s.cl[0]; } }

/* ---------- accions ---------- */
const mTouch = (fn, key) => { commit(fn, key); if (!key) panel(); };
const cutF = (f, m) => { doc.folds = doc.folds.filter(x => x !== f); for (const x of doc.monos) if (x.f === f.id) { if (m) x.f = m; else delete x.f; } };
let brD = null; // document d'on s'importen monogràfics
/* Un fitxer .cace deixat anar sobre la pestanya: es pot obrir o només prendre'n els monogràfics. */
async function dropDoc(f) {
  const d = await readDoc(f); if (!d) return; if (!d.monos.length) return openFile(f, null);
  const v = await ask(L('Què vols fer amb aquest fitxer?', '¿Qué quieres hacer con este archivo?'), `<p>${L(`«${esc(d.name)}» porta ${d.monos.length === 1 ? '1 monogràfic' : d.monos.length + ' monogràfics'}.`, `«${esc(d.name)}» lleva ${d.monos.length === 1 ? '1 monográfico' : d.monos.length + ' monográficos'}.`)}</p>`, [['in', L('Importa’ls a aquest document', 'Impórtalos a este documento'), 1], ['open', L('Obre el fitxer', 'Abre el archivo')]]);
  if (v === 'open') openFile(f, null); else if (v) { await loadLang(d.set.l2).catch(() => {}); pickMonos(d); }
}
function pickMonos(d) {
  brD = d; if (!d.monos.length) return toast(L('Aquest fitxer no té cap monogràfic.', 'Este archivo no tiene ningún monográfico.'));
  const one = d.monos.length === 1, li = m => `<li><input type="checkbox" id="bm${m.id}" value="${m.id}" checked><label for="bm${m.id}">${esc(monoN(m))}</label><span class="mut">${nWords(m)}</span></li>`, free = monosIn(d, '');
  dialog('bring', L('Importa monogràfics', 'Importa monográficos'), `${d.folds.map(f => { const l = monosIn(d, f.id); return l.length ? `<h3>${esc(foldN(f))}</h3><ul class="wl" style="margin-bottom:10px">${l.map(li).join('')}</ul>` : ''; }).join('')}<ul class="wl">${free.map(li).join('')}</ul><p style="margin-top:14px"><b>${one ? L('Vols que el monogràfic conservi els estils originals o que agafi els de les paraules ja presents al llibre?', '¿Quieres que el monográfico conserve los estilos originales o que tome los de las palabras ya presentes en el libro?') : L('Vols que els monogràfics conservin els estils originals o que agafin els de les paraules ja presents al llibre?', '¿Quieres que los monográficos conserven los estilos originales o que tomen los de las palabras ya presentes en el libro?')}</b></p>`,
    `<button class="bt pri" data-act="bring" data-v="orig">${L('Conserva els estils originals', 'Conserva los estilos originales')}</button><button class="bt" data-act="bring" data-v="book">${L('Agafa els del llibre', 'Toma los del libro')}</button>`);
}
const MACT = {
  mall: () => goFold(curM()?.f || ''), mview: d => { const f = curF(); if (mv.vw === d.v && !f) return; mv.vw = d.v; mv.f = ''; mvBar(); mvDraw(); panel(); $(`#mbar [data-act=mview][data-v=${d.v}]`).focus(); if (f && d.v === 'list') $(`#mono .mf[data-f="${f.id}"]`).scrollIntoView(); }, mopen: d => goMono(d.v), ans: d => { askAll = !!$('#askall')?.checked; const r = askR; askR = null; askD.close(); if (r) r(d.v); },
  mnew: d => { const m = newMono(doc, '', d.f || ''); commit(() => doc.monos.push(m)); goMono(m.id, true); },
  fnew: () => { const f = { id: uid(), n: '' }, l = mv.vw === 'list'; mv.f = ''; mv.nf = l ? '' : f.id; commit(() => l ? doc.folds.unshift(f) : doc.folds.push(f)); panel(); setView('pages'); const i = $(`#mono [data-in=fn][data-f="${f.id}"]`); i.focus(); i.scrollIntoView({ block: 'nearest' }); }, // surt al costat del botó: a la llista, la primera; amb les carpetes, l'última
  fmove: d => { const i = doc.folds.findIndex(f => f.id === d.f), j = i + +d.d; commit(() => { const [f] = doc.folds.splice(i, 1); doc.folds.splice(j, 0, f); }); panel(); $(`[data-act=fmove][data-f="${d.f}"][data-d="${d.d}"]`)?.focus(); },
  fdel: d => { const f = doc.folds.find(f => f.id === d.f), n = monosIn(doc, f.id).length; mv.f = ''; commit(() => cutF(f)); panel(); toast(n ? L('S’ha tret la carpeta. Els seus monogràfics han quedat sense carpeta.', 'Se ha quitado la carpeta. Sus monográficos han quedado sin carpeta.') : L('S’ha tret la carpeta. Ho pots desfer.', 'Se ha quitado la carpeta. Lo puedes deshacer.')); },
  ficon: d => picker({ icon: d.f }), micon: () => picker({ icon: curM().id }),
  mdup: () => { const m = curM(), n = JSON.parse(JSON.stringify(m)); n.id = uid(); n.n = m.n ? (m.n + L(' (còpia)', ' (copia)')).slice(0, 60) : ''; n.w.forEach(w => { w.z = zN++; }); commit(() => doc.monos.splice(doc.monos.indexOf(m) + 1, 0, n)); goMono(n.id, true); },
  mdel: () => { const m = curM(); mv.id = ''; mv.f = m.f || ''; sel = null; commit(() => doc.monos.splice(doc.monos.indexOf(m), 1)); panel(); toast(L(`S’ha eliminat «${monoN(m)}». Ho pots desfer.`, `Se ha eliminado «${monoN(m)}». Lo puedes deshacer.`)); },
  mmove: d => { const m = curM(), l = monosIn(doc, m.f || ''), o = l[l.indexOf(m) + +d.d]; if (!o) return; mTouch(() => { const i = doc.monos.indexOf(m), j = doc.monos.indexOf(o); doc.monos[i] = o; doc.monos[j] = m; }); },
  mtpl: d => mTouch(() => Object.assign(curM().set, MTPL()[d.v])), mbw: d => mTouch(() => { const m = curM(); m.set.bw = +d.v; for (const w of m.w) delete w.bw; }), mholes: () => mTouch(() => { const m = curM(); m.w = m.w.filter(w => !w.b); }),
  mrecol: () => mTouch(() => { for (const w of curM().w) delete w.col; }),
  mfmtall: () => { const s = curM().set, no = ['key', 'rel', 'head', 'cols', 'rows', 'mode', 'start']; commit(() => { for (const m of doc.monos) for (const k in s) if (!no.includes(k)) m.set[k] = s[k]; }); panel(); toast(L('El full, l’aspecte i el text ja són iguals a tots. Cadascun conserva la seva graella i els seus colors.', 'La hoja, el aspecto y el texto ya son iguales en todos. Cada uno conserva su cuadrícula y sus colores.')); },
  mbook: d => { const e = { c: doc.cats[d.ci], ci: +d.ci, w: doc.cats[d.ci].w[d.wi], wi: +d.wi }, m = curM(); addMono({ ci: ~doc.monos.indexOf(m) }, fromBook(doc, e, m.set.bw), true); },
  pb: async d => { const e = pkB[+d.v]; if (pk.ci >= 0) { const t = mainT(e.w, doc); if (await again(t)) toBook(twin(e, doc.cats[pk.ci]), t); return; } const m = doc.monos[~pk.ci]; addMono(pk, fromBook(doc, e, m.set.bw), true); },
  asp: d => { const m = doc.monos[~sel.ci], w = word(sel); commit(() => { if (d.v === 'auto') delete w.col; else setAsp(m, w, d.v); }); panel(); },
  mstyle: d => { const m = doc.monos[~sel.ci], w = word(sel), e = bookOf(doc, w)[+d.v]; if (!e) return; commit(() => { const n = { ...fromBook(doc, e, m.set.bw), z: w.z, ...(w.h ? { h: 1 } : {}) }; for (const k in w) delete w[k]; Object.assign(w, n); }); panel(); },
  mimport: () => askDoc(async f => { const d = await readDoc(f); if (d) { await loadLang(d.set.l2).catch(() => {}); pickMonos(d); } }),
  bring: d => { const on = new Set($$('.db input:checked', dlg).map(i => i.value)), l = brD.monos.filter(m => on.has(m.id)); if (!l.length) return; let out; commit(() => { out = bringMonos(doc, brD, l, d.v); }); dlg.close(); mv.f = ''; goView('mono', out.length === 1 ? out[0].id : ''); panel(); toast(out.length === 1 ? L(`S’ha importat «${monoN(out[0])}»`, `Se ha importado «${monoN(out[0])}»`) : L(`S’han importat ${out.length} monogràfics`, `Se han importado ${out.length} monográficos`)); },
  msave: async () => { const m = curM(); if (await saveFile({ name: fname(monoN(m)) + EXT + (DL ? '.json' : ''), blob: fileBlob(soloDoc(doc, [m])) })) toast(L(`S’ha desat «${monoN(m)}» en un fitxer a part`, `Se ha guardado «${monoN(m)}» en un archivo aparte`)); },
  mexp: () => { xs = 'one'; exportDlg(); }, avmono: d => goView('mono', d.v), avrel: d => { const m = doc.monos.find(m => m.id === d.v); commit(() => { m.set.rel ^= 1; }); panel(); }, avrelall: d => { commit(() => { for (const m of doc.monos) m.set.rel = +d.v; }); panel(); },
};
const MINP = {
  mn: (d, v) => { const m = curM(); mTouch(() => { m.n = v.trim(); }, 'mn' + m.id); }, fn: (d, v) => { const f = doc.folds.find(f => f.id === d.f); commit(() => { f.n = v.trim(); }, 'fn' + f.id); panel(); },
  mfold: (d, v) => { const m = curM(); if (v !== '+') return mTouch(() => { if (v) m.f = v; else delete m.f; }); const f = { id: uid(), n: '' }; mTouch(() => { doc.folds.push(f); m.f = f.id; }); ask(L('Carpeta nova', 'Carpeta nueva'), `<label class="fld"><span>${L('Nom de la carpeta', 'Nombre de la carpeta')}</span><input id="fnn" data-in="fn" data-f="${f.id}" maxlength="60" autocomplete="off"></label>`, [['ok', L('Fet', 'Hecho'), 1]]).then(() => panel()); $('#fnn').focus(); },
  mkey: (d, v) => mTouch(() => { curM().set.key = v; }), mflt: (d, v) => { mv.q = v; $('#ml').innerHTML = vocabList(); hydrate($('#ml')); },
  aspc: (d, v) => { const w = word(sel); commit(() => { w.col = v; }, 'ac' + w.z); $$('.kb').forEach(b => b.setAttribute('aria-pressed', 'false')); }, pa: (d, v) => { pk.asp = v; },
};

/* ---------- obrir i arrossegar targetes: per ordenar-les o canviar els monogràfics de carpeta ---------- */
function mvInit() {
  const box = $('#mono'), CARD = '.mc:not(.new),.fc:not(.new)', go = c => c.dataset.id ? goMono(c.dataset.id) : goFold(c.dataset.f); let d = null;
  box.addEventListener('click', e => { const c = e.target.closest(CARD); if (c && Date.now() >= mute && !e.target.closest('input')) go(c); });
  box.addEventListener('keydown', e => {
    const c = e.target.closest(CARD), k = e.key; if (e.target.dataset.in === 'fn') { if (k === 'Enter' || k === 'Escape') { e.preventDefault(); e.stopPropagation(); e.target.blur(); if (c) setTimeout(() => c.focus()); } return; }
    if (c && (k === 'Enter' || k === ' ')) { e.preventDefault(); go(c); }
  });
  box.addEventListener('focusout', e => { // en acabar d'escriure el nom d'una carpeta: la imatge pot canviar, i la targeta nova ja es pot obrir
    const i = e.target, f = i.dataset.in === 'fn' && doc.folds.find(f => f.id === i.dataset.f); if (!f) return;
    setTimeout(() => { if (!i.isConnected || i === document.activeElement) return; const c = i.closest('.fc'); if (!c) { i.previousElementSibling.outerHTML = foldPic(f); return hydrate(i.parentNode); } mv.nf = ''; const t = document.createElement('template'); t.innerHTML = foldCard(f); const n = t.content.firstChild; for (const a of n.attributes) c.setAttribute(a.name, a.value); $('.ft', c).innerHTML = foldPic(f); i.replaceWith($('b', n)); hydrate(c); });
  });
  $('#mbar').addEventListener('change', e => { const v = e.target.value; if (e.target.id === 'mgo') v && v.slice(0, 2) !== 'f:' ? goMono(v) : goFold(v.slice(2)); });
  new ResizeObserver(() => { if (curM()) mvZoom(); }).observe($('#pages'));
  document.addEventListener('toggle', e => { const x = e.target; if (!x.classList || !x.classList.contains('mv') || mv.q) return; const id = x.dataset.id, was = mv.open.has(id); x.open ? mv.open.add(id) : mv.open.delete(id); if (x.open && !was) { $('#ml').innerHTML = vocabList(); hydrate($('#ml')); } }, true);
  box.addEventListener('pointerdown', e => { const c = e.target.closest(CARD); if (c && !e.button && e.isPrimary && e.pointerType !== 'touch' && !e.target.closest('input')) d = { c, id: c.dataset.id, x: e.clientX, y: e.clientY, p: e.pointerId }; });
  const over = x => { $$('.over', box).concat($$('#mbar .over')).forEach(y => { if (y !== x) y.classList.remove('over'); }); if (x) x.classList.add('over'); };
  addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.p) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.f) { if (Math.hypot(dx, dy) < 6) return; const r = d.c.getBoundingClientRect(); d.f = d.c.cloneNode(true); d.f.classList.add('mfly'); d.f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(d.f); d.c.classList.add('gh'); document.body.classList.add('dragging'); }
    d.f.style.transform = `translate(${dx}px,${dy}px) rotate(1deg)`; const pt = document.elementsFromPoint(e.clientX, e.clientY), els = pt.filter(x => box.contains(x)), at = q => els.map(x => x.closest(q)).find(x => x && x !== d.c), put = o => { const r = o.getBoundingClientRect(); o.parentNode.insertBefore(d.c, o.classList.contains('new') || e.clientX < r.left + r.width / 2 ? o : o.nextSibling); };
    const fc = at('.fc'); if (!d.id) { if (fc) put(fc); return; } // una carpeta només s'ordena amb les altres
    const out = curF() && pt.map(x => x.closest('#mbar [data-act=mall]')).find(Boolean), to = fc && !fc.classList.contains('new') ? fc : out; d.in = to ? to.dataset.f || '' : null; if (to) return over(to); // a dins d'una carpeta, o a fora amb el botó de tornar
    const sc = at('.mf:not(.fs)'), o = at('.mc'); d.to = sc || null; over(sc); if (!sc) return;
    if (o) put(o); else if (d.c.closest('.mf') !== sc) $('.mg', sc).insertBefore(d.c, $('.new', sc));
  });
  const sortBy = (l, ids) => { const has = l.filter(x => ids.includes(x.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); l.forEach((x, i) => { if (ids.includes(x.id)) l[i] = has.shift(); }); }; // ordena només el que es veu; la resta es queda al seu lloc
  const up = e => {
    if (!d || e.pointerId !== d.p) return; const x = d; d = null; if (!x.f) return; x.f.remove(); over(); document.body.classList.remove('dragging'); mute = Date.now() + 350; const ok = e.type === 'pointerup';
    if (!x.id) { const ids = $$('.fc:not(.new)', box).map(c => c.dataset.f); if (!ok || ids.join() === doc.folds.map(f => f.id).join()) return mvDraw(); commit(() => sortBy(doc.folds, ids)); return panel(); }
    if (!ok || typeof x.in !== 'string' && !x.to) return mvDraw(); const m = doc.monos.find(m => m.id === x.id), set = f => { if (f) m.f = f; else delete m.f; };
    if (typeof x.in === 'string') { commit(() => { set(x.in); doc.monos.splice(doc.monos.indexOf(m), 1); doc.monos.push(m); }); const f = doc.folds.find(f => f.id === x.in); toast(f ? L(`«${monoN(m)}» ja és dins de «${foldN(f)}»`, `«${monoN(m)}» ya está dentro de «${foldN(f)}»`) : L(`«${monoN(m)}» ja no és a cap carpeta`, `«${monoN(m)}» ya no está en ninguna carpeta`)); return panel(); }
    const f = x.c.closest('.mf').dataset.f, ids = $$('.mc:not(.new)', box).map(c => c.dataset.id); commit(() => { set(f); sortBy(doc.monos, ids); }); panel();
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
