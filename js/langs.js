/* Idiomes: de l'app (català i castellà) i del llibre (aquests dos i 30 més). */
'use strict';
let UI = 'ca';
const L = (ca, es) => UI === 'es' ? es : ca;
/* s: escriptura amb tipografia pròpia · o: codi per a Word i PowerPoint · d: esborrany amb buits · nc: sense majúscules */
const LANGS = {
  ca: { ca: 'Català', es: 'Catalán', e: 'Català', o: 'ca-ES' }, es: { ca: 'Castellà', es: 'Castellano', e: 'Castellano', o: 'es-ES' },
  sq: { ca: 'Albanès', es: 'Albanés', e: 'Shqip', o: 'sq-AL' }, de: { ca: 'Alemany', es: 'Alemán', e: 'Deutsch', o: 'de-DE' },
  ber: { ca: 'Amazic (tarifit)', es: 'Amazig (tarifit)', e: 'Tarifit', o: 'tzm-Latn-DZ', d: 1 }, en: { ca: 'Anglès', es: 'Inglés', e: 'English', o: 'en-GB' },
  ar: { ca: 'Àrab', es: 'Árabe', e: 'العربية', o: 'ar-MA', s: 'arab' }, hy: { ca: 'Armeni', es: 'Armenio', e: 'Հայերեն', o: 'hy-AM', s: 'armn' },
  bn: { ca: 'Bengalí', es: 'Bengalí', e: 'বাংলা', o: 'bn-BD', s: 'beng' }, bg: { ca: 'Búlgar', es: 'Búlgaro', e: 'Български', o: 'bg-BG' },
  fr: { ca: 'Francès', es: 'Francés', e: 'Français', o: 'fr-FR' }, ff: { ca: 'Fula', es: 'Fula', e: 'Pulaar', o: 'ff-Latn-SN', d: 1 },
  gl: { ca: 'Gallec', es: 'Gallego', e: 'Galego', o: 'gl-ES' }, ka: { ca: 'Georgià', es: 'Georgiano', e: 'ქართული', o: 'ka-GE', s: 'geor', nc: 1 },
  gn: { ca: 'Guaraní', es: 'Guaraní', e: 'Avañe’ẽ', o: 'gn-PY', d: 1 }, hi: { ca: 'Hindi', es: 'Hindi', e: 'हिन्दी', o: 'hi-IN', s: 'deva' },
  it: { ca: 'Italià', es: 'Italiano', e: 'Italiano', o: 'it-IT' }, mnk: { ca: 'Mandinga', es: 'Mandinga', e: 'Mandinka', o: 'en-GB', d: 1 },
  nl: { ca: 'Neerlandès', es: 'Neerlandés', e: 'Nederlands', o: 'nl-NL' }, ne: { ca: 'Nepalès', es: 'Nepalí', e: 'नेपाली', o: 'ne-NP', s: 'deva' },
  pa: { ca: 'Panjabi', es: 'Panyabí', e: 'ਪੰਜਾਬੀ', o: 'pa-IN', s: 'guru' }, pl: { ca: 'Polonès', es: 'Polaco', e: 'Polski', o: 'pl-PL' },
  pt: { ca: 'Portuguès', es: 'Portugués', e: 'Português', o: 'pt-PT' }, qu: { ca: 'Quítxua', es: 'Quechua', e: 'Runasimi', o: 'quz-PE', d: 1 },
  ro: { ca: 'Romanès', es: 'Rumano', e: 'Română', o: 'ro-RO' }, ru: { ca: 'Rus', es: 'Ruso', e: 'Русский', o: 'ru-RU' },
  tl: { ca: 'Tagal', es: 'Tagalo', e: 'Tagalog', o: 'fil-PH' }, tr: { ca: 'Turc', es: 'Turco', e: 'Türkçe', o: 'tr-TR' },
  uk: { ca: 'Ucraïnès', es: 'Ucraniano', e: 'Українська', o: 'uk-UA' }, ur: { ca: 'Urdú', es: 'Urdu', e: 'اردو', o: 'ur-PK', s: 'arab' },
  wo: { ca: 'Wòlof', es: 'Wólof', e: 'Wolof', o: 'wo-SN', d: 1 }, zh: { ca: 'Xinès (mandarí)', es: 'Chino (mandarín)', e: '中文', o: 'zh-CN', s: 'hans' },
};
const langName = k => LANGS[k][UI];
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

/* ---------- vocabulari traduït: 874 paraules, 20 categories i 8 elements de gestió, sempre en el mateix ordre ---------- */
const DICT = {}, OFF = {}, CATI = {}; let GESTI = 0;
self.CACE_LANG = (k, a) => { DICT[k] = a; };
(() => {
  const a = DICT.ca = []; for (const c of CACE_BASE.cats) { OFF[c.id] = a.length; for (const w of c.w) a.push(w.t); }
  for (const c of CACE_BASE.cats) { CATI[c.id] = a.length; a.push(c.n); }
  GESTI = a.length; for (const g of CACE_BASE.gest) a.push(g.t);
})();
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[’`´]/g, "'").toLowerCase().replace(/[¿?¡!….]/g, '').trim();
const tr = (lang, i) => i >= 0 && DICT[lang] && DICT[lang][i] || '';
const keyIdx = k => { const j = k.lastIndexOf('.'), o = OFF[k.slice(0, j)]; return o === undefined ? -1 : o + +k.slice(j + 1); };
const REV = {};
function lookup(lang, t) { // posició al vocabulari d'un text escrit per la persona
  if (!DICT[lang]) return -1;
  if (!REV[lang]) { REV[lang] = new Map(); DICT[lang].forEach((x, i) => { const p = plain(x); if (p && !REV[lang].has(p)) REV[lang].set(p, i); const e = '=' + x.toLowerCase(); if (!REV[lang].has(e)) REV[lang].set(e, i); }); }
  const x = REV[lang].get('=' + t.trim().toLowerCase()); if (x !== undefined) return x; // «si» i «sí» només es distingeixen per l'accent
  const i = REV[lang].get(plain(t)); return i === undefined ? -1 : i;
}
/* Text d'una casella (o nom d'una categoria) en un idioma. Només es desa el que la persona ha canviat (tr) i
   les traduccions trobades a ARASAAC per a paraules noves (au); la resta surt del vocabulari. */
function textIn(o, lang, i) {
  const t = o.tr || {}; if (t[lang] !== undefined) return t[lang];
  const own = ['ca', 'es'].filter(l => l !== lang && t[l]);
  if (!own.length) return tr(lang, i);
  for (const l of own) { const x = tr(lang, lookup(l, t[l])); if (x) return x; }
  return o.au && o.au[lang] || '';
}
const idxOf = w => w.k ? keyIdx(w.k) : -1;
const wordT = (w, lang) => textIn(w, lang, idxOf(w));
/* Les categories que només té l'organització de 15 porten el nom a CACE_BASE.org15. */
const catBase = (c, lang) => { const o = CATI[c.id] === undefined && CACE_BASE.org15.find(x => x.id === c.id); return o ? o.n[lang] || '' : tr(lang, CATI[c.id] === undefined ? -1 : CATI[c.id]); };
const catT = (c, lang) => textIn(c, lang, CATI[c.id] === undefined ? -1 : CATI[c.id]) || (c.tr && (c.tr.ca || c.tr.es || c.tr[lang] !== undefined) ? '' : catBase(c, lang));
const anyT = (f, o, l1) => f(o, l1) || f(o, l1 === 'ca' ? 'es' : 'ca') || Object.values(o.tr || {}).find(Boolean) || '';
const mainT = (w, doc) => anyT(wordT, w, doc.set.l1);
const catName = (c, doc) => anyT(catT, c, doc.set.l1) || L('Categoria', 'Categoría');
const secT = (w, doc) => doc.set.l2 && doc.set.l2 !== doc.set.l1 ? wordT(w, doc.set.l2) : '';
const lacks = (w, doc) => !w.off && !w.b && doc.set.l2 && !!mainT(w, doc) && !secT(w, doc);
const setT = (o, lang, t, base) => { o.tr = o.tr || {}; if (t === base) delete o.tr[lang]; else o.tr[lang] = t; if (lang === 'ca' || lang === 'es') delete o.au; if (!Object.keys(o.tr).length) delete o.tr; };

/* Majúscules: 1 · minúscules: 0 · tal com s'ha escrit: 2 */
function show(t, upper, lang) {
  if (upper === 2 || LANGS[lang] && LANGS[lang].nc) return t;
  try { return upper ? t.toLocaleUpperCase(lang) : t.toLocaleLowerCase(lang); } catch (e) { return upper ? t.toUpperCase() : t.toLowerCase(); }
}

/* Text d'una paraula que fa de símbol: la «i» sola va sempre en minúscula, perquè el punt la fa més clara (una I majúscula sembla un pal). */
const showSym = (t, upper, lang) => /^i$/i.test(t) ? 'i' : show(t, upper, lang);

/* ---------- textos fixos del llibre ---------- */
const TX = {
  ca: {
    title: 'El meu llibre de comunicació', sub: 'Vocabulari CACE', photo: 'Foto', rows: ['Em dic', 'Tinc', 'Visc a', 'Vaig a', 'Telèfon o correu'], years: ' anys',
    int: 'Els meus interessos', like: 'M’agrada', dis: 'No m’agrada', index: 'Índex', of: 'de', cred: 'Crèdits i llicència', cover: 'Portada', pers: 'Pàgina personal',
    intro: 'Aquest llibre m’ajuda a entendre millor i a comunicar-me. Assenyalo les pictografies per dir-te coses. Quan em parlis, assenyala-les tu també: aprendré a comunicar-me millor i a comprendre de què em parles.',
    tabs: 'Pestanyes', tabsN: 'Retalla les pestanyes i enganxa cadascuna a la primera pàgina de la seva categoria, de manera que sobresurti del llibre.', gest: 'Línia de gestió', gestN: 'Retalla la tira i enganxa-la on convingui, o plastifica-la per tenir-la sempre a mà.',
    made: 'Fet amb Generador CACE', cite: 'Pictogrames: Sergio Palao · ARASAAC (arasaac.org) · Govern d’Aragó · CC BY-NC-SA', subj: 'Llibre de comunicació amb vocabulari CACE.',
    b: [['Pictogrames', 'Autor dels pictogrames: Sergio Palao. Origen: ARASAAC (https://arasaac.org). Llicència: CC (BY-NC-SA), https://creativecommons.org/licenses/by-nc-sa/4.0/. Propietat: Govern d’Aragó (Espanya).'],
      ['Vocabulari', 'Vocabulari CACE, UTAC (Unitat de Tècniques Augmentatives de Comunicació), www.utac.cat. Selecció basada en l’exemple genèric de llibret de comunicació amb vocabulari CACE, versió 210218, fet a partir de la plantilla creada per Pilar Borràs (CREDA Tarragona).'],
      ['Condicions d’ús', 'Aquest document es pot copiar, adaptar i compartir sense finalitat comercial, citant-ne els autors i mantenint la mateixa llicència: Creative Commons Reconeixement-NoComercial-CompartirIgual (CC BY-NC-SA).']],
    bt: ['Traducció', 'Les traduccions del vocabulari s’han generat automàticament i poden contenir errors. Convé que les revisi algú que parli l’idioma.'],
    bf: 'En aquest llibre, alguns pictogrames s’han girat horitzontalment.',
    bp: ['Altres imatges', 'Algunes caselles porten imatges de versions anteriors del vocabulari CACE. Hi pot haver pictogrames d’ARASAAC antics o adaptats, amb la mateixa autoria i llicència. Els noms i logotips comercials que hi surten són marques dels seus titulars.'],
    bo: ['Imatges pròpies', 'Les fotografies i imatges afegides per qui ha fet aquesta versió no formen part d’ARASAAC i en conserven els drets els seus autors.'],
  },
  es: {
    title: 'Mi libro de comunicación', sub: 'Vocabulario CACE', photo: 'Foto', rows: ['Me llamo', 'Tengo', 'Vivo en', 'Voy a', 'Teléfono o correo'], years: ' años',
    int: 'Mis intereses', like: 'Me gusta', dis: 'No me gusta', index: 'Índice', of: 'de', cred: 'Créditos y licencia', cover: 'Portada', pers: 'Página personal',
    intro: 'Este libro me ayuda a entender mejor y a comunicarme. Señalo los pictogramas para decirte cosas. Cuando me hables, señálalos tú también: aprenderé a comunicarme mejor y a comprender de qué me hablas.',
    tabs: 'Pestañas', tabsN: 'Recorta las pestañas y pega cada una en la primera página de su categoría, de manera que sobresalga del libro.', gest: 'Línea de gestión', gestN: 'Recorta la tira y pégala donde convenga, o plastifícala para tenerla siempre a mano.',
    made: 'Hecho con Generador CACE', cite: 'Pictogramas: Sergio Palao · ARASAAC (arasaac.org) · Gobierno de Aragón · CC BY-NC-SA', subj: 'Libro de comunicación con vocabulario CACE.',
    b: [['Pictogramas', 'Autor de los pictogramas: Sergio Palao. Origen: ARASAAC (https://arasaac.org). Licencia: CC (BY-NC-SA), https://creativecommons.org/licenses/by-nc-sa/4.0/. Propiedad: Gobierno de Aragón (España).'],
      ['Vocabulario', 'Vocabulario CACE, UTAC (Unitat de Tècniques Augmentatives de Comunicació), www.utac.cat. Selección basada en el ejemplo genérico de libro de comunicación con vocabulario CACE, versión 210218, hecho a partir de la plantilla creada por Pilar Borràs (CREDA Tarragona).'],
      ['Condiciones de uso', 'Este documento se puede copiar, adaptar y compartir sin finalidad comercial, citando a sus autores y manteniendo la misma licencia: Creative Commons Reconocimiento-NoComercial-CompartirIgual (CC BY-NC-SA).']],
    bt: ['Traducción', 'Las traducciones del vocabulario se han generado automáticamente y pueden contener errores. Conviene que las revise alguien que hable el idioma.'],
    bf: 'En este libro, algunos pictogramas se han girado horizontalmente.',
    bp: ['Otras imágenes', 'Algunas casillas llevan imágenes de versiones anteriores del vocabulario CACE. Puede haber pictogramas de ARASAAC antiguos o adaptados, con la misma autoría y licencia. Los nombres y logotipos comerciales que aparecen son marcas de sus titulares.'],
    bo: ['Imágenes propias', 'Las fotografías e imágenes añadidas por quien ha hecho esta versión no forman parte de ARASAAC y sus derechos son de sus autores.'],
  },
};
const tx = doc => TX[doc.set.l1];
