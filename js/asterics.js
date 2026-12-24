/* Exportació a Asterics AAC (.grd): taulers del CACE i del CACE ST-G a partir del vocabulari del document.
   boards(doc) dona els taulers casella per casella; la vista els dibuixa i toGrd els escriu, de manera que sempre coincideixen. */
'use strict';
/* ast: format · n…: CACE · g…: CACE ST-G (gK, columnes del nucli) · …M i …S: escacs · aGr: grups i blancs del llibre · aKb, aMo: teclat i monogràfics · aOwn: imatges pròpies · aT: tots els idiomes traduïts · aL: els triats, si no hi van tots (en un document nou, català, castellà i anglès) */
Object.assign(DEFAULTS, { ast: 'normal', nC: 8, nR: 4, nM: 'ple', nS: 0, gC: 9, gR: 6, gK: 5, gM: 'ple', gS: 0, aGr: 0, aKb: 1, aMo: 1, aOwn: 1, aT: 0, aL: 'ca es en', aHow: 'new' });
const ALIM = { nC: [3, 12], nR: [2, 10], gC: [4, 14], gR: [3, 10], gK: [1, 8] };
/* Asterics AAC treballa amb una llista tancada d'idiomes: el tarifit i el mandinga no hi són. */
const NOAST = ['ber', 'mnk'];

/* ---------- ST-G: nucli i colors per classe de paraula ---------- */
const CORE = {
  '0,0': 'persones.1', '0,1': 'verbs.1', '0,2': 'verbs.2', '0,3': 'verbs.3', '0,4': 'verbs.4',
  '1,0': 'persones.2', '1,1': 'verbs.5', '1,2': 'verbs.6', '1,3': 'verbs.7', '1,4': 'verbs.8',
  '2,0': 'persones.3', '2,1': 'verbs.9', '2,2': 'verbs.11', '2,3': 'verbs.14', '2,4': '>verbs',
  '3,0': 'persones.4', '3,1': 'particules.13', '3,2': 'colors.35', '3,3': 'expressions.35', '3,4': 'temps.16',
  '4,0': 'persones.5', '4,1': 'expressions.19', '4,2': 'expressions.31', '4,3': 'particules.15', '4,4': '>particules',
  '5,0': '>persones', '5,1': 'atributs.10', '5,2': 'atributs.11', '5,3': 'atributs.29', '5,4': '>atributs',
};
const OWNB = ['persones', 'verbs', 'atributs', 'particules'], SOCIAL = ['expressions', 'personal']; // categories amb tauler propi, sense nucli
const GORD = ['animals', 'cos', 'roba', 'aliments', 'mobles', 'transports', 'espai', 'objectes', 'jocs', 'activitats', 'sensacions', 'colors', 'temps', 'llocs'];
const CCX = { 'particules.13': 'IMPORTANT', 'colors.35': 'IMPORTANT', 'expressions.35': 'IMPORTANT', 'temps.16': 'IMPORTANT', 'expressions.19': 'IMPORTANT', 'expressions.31': 'IMPORTANT' }; // al nucli
const CCC = { persones: 'PRONOUN_PERSON_NAME', verbs: 'VERB', atributs: 'DESCRIPTOR', particules: 'IMPORTANT', expressions: 'SOCIAL_EXPRESSIONS', personal: 'SOCIAL_EXPRESSIONS' };
/* Colors de l'esquema «Modified Fitzgerald Key (light)», el que Asterics AAC porta per defecte. */
const CCH = { PRONOUN_PERSON_NAME: '#fdfd96', NOUN: '#ffda89', VERB: '#c7f3c7', DESCRIPTOR: '#84b6f4', SOCIAL_EXPRESSIONS: '#fdcae1', MISC: '#ffffff', IMPORTANT: '#ff9688', OTHERS: '#bdbfbf' };
/* Paper d'una categoria a l'ST-G. A l'organització de 15, una categoria que n'ajunta d'altres fa el paper de la que hi aporta més paraules; cada paraula conserva el color de la seva classe. */
const homeOf = w => w.k ? w.k.slice(0, w.k.lastIndexOf('.')) : '';
const roleOf = c => { if (c.a || CATI[c.id] !== undefined) return c.id; const n = {}; let r = c.id; for (const w of c.w) { const h = homeOf(w); if (h) { n[h] = (n[h] || 0) + 1; if (n[h] > (n[r] || 0)) r = h; } } return r; };
const ccOf = c => CCC[roleOf(c)] || 'NOUN', ccW = (w, c) => w.k && !c.a && CATI[c.id] === undefined ? CCC[homeOf(w)] || 'NOUN' : ccOf(c);
/* Paraules que només té l'ST-G: articles i preposicions. On un idioma no en té, la casella queda en blanc. */
const EXTRA = {
  ca: 'el|la|els|les;un|una|uns|unes;a|per|de|i|o|al|del|?', es: 'el|la|los|las;un|una|unos|unas;a|por|de|y|o|al|del|?', en: 'the|the|the|the;a|a|some|some;to|for|of|and|or|to the|of the|?',
  fr: 'le|la|les|les;un|une|des|des;à|pour|de|et|ou|au|du|?', gl: 'o|a|os|as;un|unha|uns|unhas;a|por|de|e|ou|ao|do|?', it: 'il|la|i|le;un|una|dei|delle;a|per|di|e|o|al|del|?', pt: 'o|a|os|as;um|uma|uns|umas;a|por|de|e|ou|ao|do|?',
  ro: '|||;un|o|niște|niște;la|pentru|de|și|sau|||?', de: 'der|die|die|die;ein|eine|einige|einige;zu|für|von|und|oder|zum|vom|?', nl: 'de|de|de|de;een|een|enkele|enkele;naar|voor|van|en|of|naar de|van de|?',
  sq: '|||;një|një|disa|disa;te|për|nga|dhe|ose|||?', ar: '|||;|||;إلى|من أجل|من|و|أو|||؟', hy: '|||;|||;դեպի|համար||և|կամ|||՞', bn: '|||;|||;কাছে|জন্য|এর|এবং|অথবা|||?', bg: '|||;един|една|едни|едни;на|за|от|и|или|||?',
  ka: '|||;|||;|||და|ან|||?', hi: '|||;|||;को|के लिए|का|और|या|||?', ne: '|||;|||;लाई|को लागि|को|र|वा|||?', pa: '|||;|||;ਨੂੰ|ਲਈ|ਦਾ|ਅਤੇ|ਜਾਂ|||?', pl: '|||;|||;do|dla|od|i|lub|||?', ru: '|||;|||;к|для|от|и|или|||?', uk: '|||;|||;до|для|від|і|або|||?',
  tl: 'ang|ang|ang mga|ang mga;isang|isang|ilang|ilang;sa|para sa|ng|at|o|||?', tr: '|||;bir|bir|bazı|bazı;|için||ve|veya|||?', ur: '|||;|||;کو|کے لیے|کا|اور|یا|||؟', zh: '|||;|||;到|为了|的|和|或|||？', gn: '|||;|||;|||ha|térã|||?', qu: '|||;|||;|||||||?', wo: '|||;|||;ci|ngir||ak|walla|||?', ff: '|||;|||;|||e|walla|||?',
};
const extraT = (r, i) => l => EXTRA[l] ? EXTRA[l].split(';')[r].split('|')[i] || ' ' : '';

/* ---------- textos i icones dels taulers ---------- */
const AT = {
  home: { ca: 'Inici', es: 'Inicio', en: 'Home', ar: 'الصفحة الرئيسية', zh: '开始' }, key: { ca: 'Teclat', es: 'Teclado', en: 'Keyboard', fr: 'Clavier', gl: 'Teclado', it: 'Tastiera', pt: 'Teclado', de: 'Tastatur' },
  mono: { ca: 'Monogràfics', es: 'Monográficos', en: 'Topics' }, mon: { ca: 'Monogràfic', es: 'Monográfico', en: 'Topic' }, lang: { ca: 'Idiomes', es: 'Idiomas', en: 'Languages', fr: 'Langues', gl: 'Linguas', it: 'Lingue', pt: 'Línguas', de: 'Sprachen' },
  '>verbs': { ca: 'Més verbs', es: 'Más verbos', en: 'More verbs' }, '>persones': { ca: 'Més persones', es: 'Más personas', en: 'More people' }, '>particules': { ca: 'Més partícules', es: 'Más partículas', en: 'More particles' }, '>atributs': { ca: 'Més adjectius', es: 'Más adjetivos', en: 'More adjectives' },
  expressions: { ca: 'Conversa ràpida', es: 'Conversación rápida', en: 'Quick chat' }, personal: { ca: 'Sobre mi i sobre tu', es: 'Sobre mí y sobre ti', en: 'About me and you' }, pres: { ca: 'Present', es: 'Presente', en: 'Present', fr: 'Présent', gl: 'Presente', it: 'Presente', pt: 'Presente', de: 'Gegenwart' }, glob: { ca: 'Tauler global', es: 'Tablero global', en: 'Global grid' },
};
/* Textos dels taulers en els altres idiomes, en l'ordre de ATK; el que falta surt en l'idioma principal. */
const ATK = ['home', 'key', 'mono', 'mon', 'lang', '>verbs', '>persones', '>particules', '>atributs', 'expressions', 'personal', 'pres'];
const ATX = {
  sq: 'Fillimi|Tastiera|Temat|Tema|Gjuhët|Më shumë folje|Më shumë persona|Më shumë fjalëza|Më shumë mbiemra|Bisedë e shpejtë|Për mua dhe për ty|E tashmja',
  de: 'Start|Tastatur|Themen|Thema|Sprachen|Mehr Verben|Mehr Personen|Mehr Partikeln|Mehr Adjektive|Kurzgespräch|Über mich und dich|Gegenwart',
  ar: 'الصفحة الرئيسية|لوحة المفاتيح|مواضيع|موضوع|اللغات|المزيد من الأفعال|المزيد من الأشخاص|المزيد من الأدوات|المزيد من الصفات|محادثة سريعة|عني وعنك|الحاضر',
  hy: 'Սկիզբ|Ստեղնաշար|Թեմաներ|Թեմա|Լեզուներ|Այլ բայեր|Այլ մարդիկ|Այլ բառիկներ|Այլ ածականներ|Արագ զրույց|Իմ և քո մասին|Ներկա',
  bn: 'শুরু|কীবোর্ড|বিষয়সমূহ|বিষয়|ভাষা|আরও ক্রিয়া|আরও মানুষ|আরও ছোট শব্দ|আরও বিশেষণ|দ্রুত আলাপ|আমার ও তোমার কথা|বর্তমান',
  bg: 'Начало|Клавиатура|Теми|Тема|Езици|Още глаголи|Още хора|Още частици|Още прилагателни|Бърз разговор|За мен и за теб|Сегашно време',
  fr: 'Accueil|Clavier|Thèmes|Thème|Langues|Plus de verbes|Plus de personnes|Plus de particules|Plus d’adjectifs|Conversation rapide|Sur moi et sur toi|Présent',
  ff: '||||Ɗemɗe', gn: 'Ñepyrũ||||Ñe’ẽnguéra', qu: 'Qallariy||||Simikuna', wo: '||||Làmmiñ yi',
  gl: 'Inicio|Teclado|Monográficos|Monográfico|Linguas|Máis verbos|Máis persoas|Máis partículas|Máis adxectivos|Conversa rápida|Sobre min e sobre ti|Presente',
  ka: 'მთავარი|კლავიატურა|თემები|თემა|ენები|მეტი ზმნა|მეტი ადამიანი|მეტი ნაწილაკი|მეტი ზედსართავი|სწრაფი საუბარი|ჩემ და შენ შესახებ|აწმყო',
  hi: 'मुख्य पृष्ठ|कीबोर्ड|विषय|विषय|भाषाएँ|और क्रियाएँ|और लोग|और छोटे शब्द|और विशेषण|झटपट बातचीत|मेरे और तुम्हारे बारे में|वर्तमान',
  it: 'Inizio|Tastiera|Argomenti|Argomento|Lingue|Altri verbi|Altre persone|Altre particelle|Altri aggettivi|Conversazione rapida|Su di me e su di te|Presente',
  nl: 'Start|Toetsenbord|Thema’s|Thema|Talen|Meer werkwoorden|Meer personen|Meer kleine woorden|Meer bijvoeglijke naamwoorden|Snel gesprek|Over mij en jou|Tegenwoordige tijd',
  ne: 'सुरु|किबोर्ड|विषयहरू|विषय|भाषाहरू|थप क्रिया|थप मानिस|थप साना शब्द|थप विशेषण|छिटो कुराकानी|मेरो र तिम्रो बारेमा|वर्तमान',
  pa: 'ਸ਼ੁਰੂ|ਕੀਬੋਰਡ|ਵਿਸ਼ੇ|ਵਿਸ਼ਾ|ਭਾਸ਼ਾਵਾਂ|ਹੋਰ ਕਿਰਿਆਵਾਂ|ਹੋਰ ਲੋਕ|ਹੋਰ ਛੋਟੇ ਸ਼ਬਦ|ਹੋਰ ਵਿਸ਼ੇਸ਼ਣ|ਛੇਤੀ ਗੱਲਬਾਤ|ਮੇਰੇ ਅਤੇ ਤੇਰੇ ਬਾਰੇ|ਵਰਤਮਾਨ',
  pl: 'Start|Klawiatura|Tematy|Temat|Języki|Więcej czasowników|Więcej osób|Więcej partykuł|Więcej przymiotników|Szybka rozmowa|O mnie i o tobie|Teraźniejszość',
  pt: 'Início|Teclado|Temas|Tema|Línguas|Mais verbos|Mais pessoas|Mais partículas|Mais adjetivos|Conversa rápida|Sobre mim e sobre ti|Presente',
  ro: 'Început|Tastatură|Teme|Temă|Limbi|Mai multe verbe|Mai multe persoane|Mai multe particule|Mai multe adjective|Conversație rapidă|Despre mine și despre tine|Prezent',
  ru: 'Начало|Клавиатура|Темы|Тема|Языки|Ещё глаголы|Ещё люди|Ещё частицы|Ещё прилагательные|Быстрый разговор|Обо мне и о тебе|Настоящее',
  tl: 'Simula|Keyboard|Mga paksa|Paksa|Mga wika|Iba pang pandiwa|Iba pang tao|Iba pang kataga|Iba pang pang-uri|Mabilis na usapan|Tungkol sa akin at sa iyo|Kasalukuyan',
  tr: 'Ana sayfa|Klavye|Konular|Konu|Diller|Daha fazla fiil|Daha fazla kişi|Daha fazla edat|Daha fazla sıfat|Hızlı sohbet|Benim ve senin hakkında|Şimdiki zaman',
  uk: 'Початок|Клавіатура|Теми|Тема|Мови|Більше дієслів|Більше людей|Більше часток|Більше прикметників|Швидка розмова|Про мене і про тебе|Теперішнє',
  ur: 'آغاز|کی بورڈ|موضوعات|موضوع|زبانیں|مزید افعال|مزید لوگ|مزید چھوٹے الفاظ|مزید صفات|فوری گفتگو|میرے اور تمہارے بارے میں|حال',
  zh: '首页|键盘|主题|主题|语言|更多动词|更多人物|更多虚词|更多形容词|快捷聊天|关于我和你|现在',
};
for (const l in ATX) ATX[l].split('|').forEach((t, i) => { if (t) AT[ATK[i]][l] = t; });
/* Pictograma de cada idioma, com als taulers de la UTAC: la bandera d'un país on es parla. */
const FLAG = { ca: 8069, es: 8108, en: 8206, ar: 8159, zh: 8074, sq: 29585, de: 8011, hy: 26669, bg: 17185, fr: 8121, gl: 8123, ka: 26872, gn: 8181, hi: 25165, it: 8143, nl: 19547, ne: 28062, pl: 22051, pt: 8196, qu: 8185, ro: 8214, ru: 8215, tl: 27761, tr: 22161, uk: 27313, ur: 25288, wo: 8221 };
const ring = d => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400"><circle cx="50" cy="50" r="45" fill="#fff" stroke="#000" stroke-width="5"/>${d}</svg>`);
const AIC = {
  arrow: ring('<path d="M18 40h36V25l28 25-28 25V60H18z" stroke="#000" stroke-width="4" stroke-linejoin="round"/>'),
  home: ring('<path d="M50 17 23 43v36h20V57h14v22h20V43z"/>'),
  back: ring('<path d="M50 30a21 21 0 1 1-20 27" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round"/><path d="M52 14v32L26 30z"/>'),
  play: ring('<path d="M35 24v52l42-26z"/>'),
  del: ring('<path d="M16 50 35 32h47v36H35z"/><path d="m50 41 18 18m0-18L50 59" stroke="#fff" stroke-width="6"/>'),
  clear: ring('<path d="M31 34h38l-4 46H35z" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="M27 28h46M43 22h14M43 42l1 30M50 42v30M57 42l-1 30" stroke="#000" stroke-width="5" stroke-linecap="round"/>'),
  copy: ring('<path d="M30 26h28v38H30z" fill="#fff" stroke="#000" stroke-width="5"/><path d="M42 38h28v38H42z" fill="#fff" stroke="#000" stroke-width="5"/>'),
};

/* ---------- ajuts ---------- */
const FIVE = ['ca', 'es', 'en', 'ar', 'zh'], ALLA = [...FIVE, ...Object.keys(LANGS).filter(l => !FIVE.includes(l) && !NOAST.includes(l))]; // primer els cinc dels taulers de la UTAC
const astLangs = doc => { const S = doc.set, on = S.aT ? ALLA : S.aL.split(' '); return [...new Set([S.l1, S.l2, ...ALLA])].filter(l => l && (l === S.l1 || on.includes(l))); }; // el principal hi va sempre
const cfg = S => S.ast === 'stg' ? { st: 1, C: S.gC, R: S.gR, K: Math.min(S.gK, S.gC - 2), mode: S.gM, start: S.gS } : { st: 0, C: S.nC, R: S.nR, K: 0, mode: S.nM, start: S.nS };
const refOf = w => w.k || (w.id ? '#' + w.id : '');
const coreOf = doc => doc.core || CORE;
const wordRef = (doc, ref) => { for (let ci = 0; ci < doc.cats.length; ci++) { const wi = doc.cats[ci].w.findIndex(w => refOf(w) === ref); if (wi >= 0) return { ci, wi, it: doc.cats[ci].w[wi] }; } return null; };
const baseWord = i => l => tr(l, i);
const fixT = o => l => o[l] || '';
/* Text d'una casella en un idioma, amb les majúscules del document. En l'idioma principal sempre n'hi ha. */
const cellT = (doc, c, l) => { const t = c.it ? (l === doc.set.l1 ? mainT(c.it, doc) : wordT(c.it, l)) : c.t ? c.t(l) || (l === doc.set.l1 ? c.t('ca') : '') : ''; return t ? c.raw ? t : (c.it && c.it.wr ? showSym : show)(t, c.up ?? doc.set.upper, l) : ''; };
/* El que surt a la pantalla: si una paraula no és traduïda, la de l'idioma principal (si no, Asterics posaria l'anglesa). */
const astT = (doc, c, l) => cellT(doc, c, l) || (l === doc.set.l1 ? '' : cellT(doc, c, doc.set.l1));
/* «ell/a» es llegeix «ell»; els punts suspensius no es llegeixen. */
const sayT = t => t.length > 2 && /[^\s/]\/[^\s/]/.test(t) ? t.replace(/\s*\/.*$/, '') : t.replace(/\s*…\s*$/, '');

/* ---------- taulers ---------- */
/* sc diu què s'exporta (vegeu scopePages); sense res, tot el document. */
function boards(doc, sc = allScope(doc)) {
  const S = doc.set, MM = sc.monos.map(id => doc.monos.find(m => m.id === id)).filter(Boolean), skel = !MM.length, G = cfg(S), { C, R, K, st } = G, out = [], lost = [], cats = doc.cats.map((c, ci) => ({ c, ci })).filter(o => o.c.on && o.c.w.some(w => !w.off));
  const ok = (x, y) => G.mode !== 'escacs' || (x + y + G.start) % 2 === 0, zone = x0 => { const z = []; for (let y = 0; y < R; y++) for (let x = x0; x < C; x++) if (ok(x - x0, y)) z.push([x, y]); return z; };
  const full = zone(0), topic = zone(K), byId = id => cats.find(o => roleOf(o.c) === id), nm = c => l => l === S.l1 ? catName(c, doc) : catT(c, l), allHid = c => c.w.every(w => w.off || w.b || w.h) ? { hid: 1 } : {}, tint = c => st ? { cc: ccOf(c) } : { col: catColor(doc, c) }, pale = c => st ? tint(c) : { col: soft(catColor(doc, c)) };
  /* Una paraula escrita com a símbol hi va sense imatge: Asterics hi posa el text ben gros, i així canvia amb l'idioma. */
  const src = (w, c) => w.x || w.wr || w.u && !S.aOwn ? null : srcOf(w, bwOf(S, c, w)), wcell = (o, wi, x) => { const it = o.c.w[wi], pic = src(it, o.c); return { k: 'w', it, ci: o.ci, wi, src: pic, hid: it.h ? 1 : 0, ...(st ? { cc: ccW(it, o.c) } : pic && pic.bw ? { col: '#ffffff' } : pale(o.c)), ...x }; };
  const nav = (to, t, x) => ({ k: 'nav', to, t, ...x }), MORE = to => nav(to, baseWord(keyIdx('colors.35')), { ic: 'arrow', more: 1 });
  const folder = (o, x) => nav(o.c.id, nm(o.c), { src: iconSrc(S, o.c), ...tint(o.c), ...allHid(o.c), fci: o.ci, ...x }), own = id => { const o = byId(id); return o ? nav(o.c.id, fixT(AT[id]), { src: iconSrc(S, o.c), cc: 'SOCIAL_EXPRESSIONS', ...allHid(o.c), fci: o.ci }) : null; };
  const KEY = S.aKb ? nav('key', fixT(AT.key), { src: srcOf({ p: 2793 }, S.bw), cc: st ? 'OTHERS' : undefined }) : null, MONO = S.aMo ? nav('mono', fixT(AT.mono), { src: srcOf({ p: 31882 }, S.bw) }) : null, LG = astLangs(doc), LANG = LG.length > 1 ? nav('lang', fixT(AT.lang), { src: { p: 39433 } }) : null;

  // nucli de l'ST-G
  const core = [], shown = new Set(), reach = new Set();
  if (st) for (const [at, ref] of Object.entries(coreOf(doc))) {
    if (!ref) continue; const [y, x] = at.split(',').map(Number); let c = null;
    if (ref[0] === '>') { const o = byId(ref.slice(1)); if (o) c = nav(o.c.id, l => fixT(AT[ref] || {})(l) || nm(o.c)(l), { ic: 'arrow', ...tint(o.c), ...allHid(o.c), fci: o.ci }); }
    else { const f = wordRef(doc, ref); if (f) c = wcell({ c: doc.cats[f.ci], ci: f.ci }, f.wi, { cc: CCX[ref] || ccW(doc.cats[f.ci].w[f.wi], doc.cats[f.ci]) }); }
    if (!c) continue;
    if (y >= R || x >= K) { lost.push({ at, c }); continue; }
    core.push({ ...c, x, y, core: at }); if (c.k === 'w') shown.add(c.it); else reach.add(c.to);
  }
  const corePlus = () => { if (!st) return []; const has = new Set(core.map(c => c.core)), e = []; for (let y = 0; y < R; y++) for (let x = 0; x < K; x++) if (!has.has(y + ',' + x)) e.push({ k: 'e', x, y, core: y + ',' + x }); return [...core, ...e]; };

  /* Reparteix una llista de caselles en tants taulers com calgui. Les de tail ocupen sempre les últimes posicions, i «Més» la d'abans.
     Si n'hi ha més d'un, tots porten «Més»: el de l'últim torna al primer, de manera que sempre es pot donar la volta. */
  function flow(id, name, items, z, tail, x) {
    tail = tail.filter(Boolean); while (tail.length && z.length - tail.length < 3) { const c = tail.shift(); if (x.keep && c.k === 'nav') items = [...items, c]; } // si no hi caben fixes, a l’inici van amb les carpetes
    const lim = z.length - tail.length, fill = (from, max) => { let i = from, at = 0; const cells = []; for (; i < items.length; i++) { const it = items[i]; if (it.brk && at && at < max && z[at][1] === z[at - 1][1]) while (at < max && z[at][1] === z[at - 1][1]) at++; if (at >= max) break; if (it.k !== 'b') cells.push({ ...it, x: z[at][0], y: z[at][1] }); at++; } return { i, at, cells }; };
    let i = 0, q = 0; do {
      let p = fill(i, lim), last = p.i >= items.length; const more = q > 0 || !last; if (more) { p = fill(i, lim - 1); last = p.i >= items.length; } i = Math.max(p.i, i + 1);
      const b = { id: id + (q ? '~' + (q + 1) : ''), name, q, C, R, room: z.slice(0, more ? lim - 1 : lim), cells: p.cells, n: p.cells.filter(c => c.k === 'w').length, ...x }; if (more) b.cells.push({ ...MORE(last ? id : id + '~' + (q + 2)), ...(x.tint || {}), x: z[lim - 1][0], y: z[lim - 1][1] });
      tail.forEach((c, n) => b.cells.push({ ...c, x: z[lim + n][0], y: z[lim + n][1], tail: 1 }));
      if (x.core) b.cells.push(...corePlus()); const used = new Set(b.cells.map(c => c.x + ',' + c.y)); for (const [a, e] of z) if (!used.has(a + ',' + e)) b.cells.push({ k: 'e', x: a, y: e }); // posicions lliures
      out.push(b); q++; if (last) break;
    } while (i < items.length);
  }
  const words = (o, skip) => { const r = []; let g = 0; o.c.w.forEach((w, wi) => { if (w.g || w.np) g = 1; if (w.off || skip && shown.has(w) || w.b && !w.s && !S.aGr) return; const x = S.aGr && g ? { brk: 1 } : {}; r.push(w.b ? { k: 'b', ...x } : wcell(o, wi, x)); g = 0; }); while (r.length && r[r.length - 1].k === 'b') r.pop(); return r; };

  // inici
  // una categoria que n'ajunta d'altres (Atributs i sensacions) hi surt encara que el nucli ja hi porti: també hi ha els colors i les sensacions
  const wide = c => !c.a && CATI[c.id] === undefined, gord = c => { const i = GORD.indexOf(roleOf(c)); return i >= 0 || !wide(c) ? i : Math.min(99, ...c.w.map(w => GORD.indexOf(homeOf(w))).filter(n => n >= 0)); };
  let tops = cats.filter(o => !st || wide(o.c) || !OWNB.includes(roleOf(o.c)) && !SOCIAL.includes(roleOf(o.c)));
  if (st && ordered_(doc)) tops = tops.map(o => [o, gord(o.c)]).sort((a, b) => (a[1] < 0 ? 99 : a[1]) - (b[1] < 0 ? 99 : b[1])).map(a => a[0]);
  const CONV = st ? own('expressions') : null, pq = byId('particules');
  if (st) {
    const miss = OWNB.map(byId).filter(o => o && !reach.has(o.c.id) && !tops.includes(o)), ask = pq ? [7, 4, 11, 0].map(i => pq.c.w.findIndex(w => w.k === 'particules.' + i && !w.off)).filter(wi => wi >= 0).map(wi => wcell(pq, wi, { cc: 'MISC' })) : [];
    flow('home', fixT(AT.home), [...miss, ...tops].map(o => folder(o)), topic, [LANG, MONO, CONV || own('personal'), KEY, ...ask], { core: 1, keep: 1 });
  } else flow('home', fixT(AT.home), tops.map(o => folder(o)), full, [LANG, MONO, KEY], { keep: 1 });

  // categories
  for (const o of cats) {
    const id = o.c.id, role = roleOf(o.c), x = { ci: o.ci, tint: pale(o.c) };
    if (!st) flow(id, nm(o.c), words(o), full, [], x);
    else if (role === 'expressions') flow(id, fixT(AT.expressions), words(o), full, [own('personal'), KEY], { ...x, keep: 1 });
    else if (role === 'personal') flow(id, fixT(AT.personal), words(o), full, [CONV, KEY], x);
    else if (OWNB.includes(role)) {
      const it = words(o, role !== 'persones'); let t = [];
      if (role === 'verbs') { const g = n => CACE_BASE.gest.findIndex(q => q.t === n), T = (n, p, t) => ({ k: 'x', t, src: srcOf({ p }, S.bw), col: '#37e655' }); t = [T('', CACE_BASE.gest[g('futur')].p, baseWord(GESTI + g('futur'))), T('', CACE_BASE.gest[g('passat')].p, baseWord(GESTI + g('passat'))), T('', 9848, fixT(AT.pres))]; }
      const hasI = o.c.w.some(w => w.k === 'particules.20' && !w.off); // «i» ja és al vocabulari
      if (role === 'particules') [4, 4, 8].forEach((n, r) => { for (let i = 0; i < n; i++) if (r !== 2 || i !== 3 || !hasI) it.push({ k: 'x', t: extraT(r, i), cc: 'MISC', brk: !i }); });
      flow(id, nm(o.c), it, full, [...t, CONV, KEY], x);
    } else flow(id, nm(o.c), words(o), topic, [CONV, KEY], { ...x, core: 1 });
  }
  // eines
  const util = (id, name, items, x = {}) => flow(id, name, items, full, [], { ...x, util: 1 });
  if (LANG) util('lang', fixT(AT.lang), LG.map(l => ({ k: 'act', act: 'lang', v: l, t: () => show(LANGS[l].e, S.upper, l), raw: 1, src: FLAG[l] ? { p: FLAG[l] } : null })));
  if (MONO && skel) { const n = st ? 9 : 8, one = i => l => AT.mon[l] ? AT.mon[l] + ' ' + i : ''; util('mono', fixT(AT.mono), Array.from({ length: n }, (_, i) => nav('mono' + (i + 1), one(i + 1)))); for (let i = 1; i <= n; i++) out.push({ id: 'mono' + i, name: one(i), q: 0, C, R, n: 0, util: 1, cells: full.map(([x, y]) => ({ k: 'blank', x, y })) }); }
  else if (!skel && (MONO || !sc.book)) monoBoards(doc, MM, { out, util, nav, LANG: sc.book ? null : LANG, st, cats, top: o => SOCIAL.includes(roleOf(o.c)) && st && own(roleOf(o.c)) || folder(o) });
  if (KEY) {
    const rows = ['1234567890?!', 'QWERTYUIOP¿¡', 'ASDFGHJKLÇ#-', "'ZXCVBNMÑ,.@"], cells = rows.flatMap((r, y) => [...r].map((ch, i) => ({ k: 'key', t: () => ch, raw: 1, x: i * 2, y, w: 2 })));
    cells.push({ k: 'act', act: 'copy', ic: 'copy', x: 0, y: 4, w: 2 }, { k: 'key', t: () => ' ', raw: 1, x: 2, y: 4, w: 20 }, { k: 'act', act: 'char', ic: 'del', x: 22, y: 4, w: 2 }); out.push({ id: 'key', name: fixT(AT.key), q: 0, C: 24, R: 5, n: 0, util: 1, cells });
  }
  out.lost = lost; return sc.book ? out : onlyMonos(doc, out, MM);
}
/* Els taulers dels monogràfics: la carpeta «Monogràfics», amb les mateixes carpetes que a l'app, i un tauler per a cadascun, amb la seva graella.
   Amb «Categories relacionades visibles», a sota s'hi afegeixen les files que calguin amb accessos a les categories del llibre, amb el mateix aspecte que a l'inici. */
function monoBoards(doc, MM, { out, util, nav, LANG, st, cats, top }) {
  const S = doc.set, F = doc.folds.filter(f => MM.some(m => m.f === f.id)), n = x => () => x, ic = x => x && !(x.u && !S.aOwn) ? { src: x } : {}, go = m => nav('mo:' + m.id, n(monoN(m)), ic(coverOf(doc, m))), inn = f => MM.filter(m => (m.f || '') === f);
  util('mono', fixT(AT.mono), [...F.map(f => nav('mf:' + f.id, n(foldN(f)), { fold: 1, ...ic(coverIn(doc, f, inn(f.id))) })), ...inn('').map(go), ...(LANG ? [LANG] : [])]);
  for (const f of F) util('mf:' + f.id, n(foldN(f)), inn(f.id).map(go));
  for (const m of MM) {
    const s = mset(doc, m), P = place(m, s), ci = ~doc.monos.indexOf(m), cells = []; let R = s.rows;
    for (let y = 0; y < R; y++) for (let x = 0; x < s.cols; x++) {
      const o = (P.slots[0] || {})[y + ',' + x]; if (!o || o.it.b) { if (P.ok(y, x)) cells.push({ k: 'e', x, y }); continue; }
      const it = o.it, c = it.col === undefined && s.key === 'llibre' ? styleCat(doc, it) : null, src = it.x || it.wr || it.u && !S.aOwn ? null : srcOf(it, bwOf(s, m, it)), col = monoCol(doc, m, it);
      cells.push({ k: 'w', it, ci, wi: o.wi, x, y, up: s.upper, src, hid: it.h ? 1 : 0, ...(c && st ? { cc: ccW(it.k ? it : (bookOf(doc, it)[0] || { w: it }).w, c) } : { col: c ? src && src.bw ? '#ffffff' : soft(col) : col || '#ffffff' }) });
    }
    const rel = s.rel ? relCats(doc, m).map(i => cats.find(o => o.ci === i)).filter(Boolean) : [];
    rel.forEach((o, i) => cells.push({ ...top(o), x: i % s.cols, y: R + Math.floor(i / s.cols), rel: 1 })); R += Math.ceil(rel.length / s.cols);
    out.push({ id: 'mo:' + m.id, name: n(monoN(m)), q: 0, C: s.cols, R, ci, mono: m.id, cells, n: cells.filter(c => c.k === 'w').length });
  }
}
/* Fitxer només amb monogràfics: hi van ells i els taulers de les categories que hi són visibles. El primer tauler fa d'inici. */
function onlyMonos(doc, B, MM) {
  const keep = B.filter(b => b.mono || MM.length > 1 && /^(mono|lang)(~|$)|^mf:/.test(b.id)).sort((a, b) => (a.id === 'lang') - (b.id === 'lang')), add = b => { if (!keep.includes(b)) keep.push(b); };
  for (const b of [...keep]) for (const c of b.cells) if (c.rel) for (const x of B) if (x.id === c.to || x.id.startsWith(c.to + '~')) add(x);
  const on = new Set(keep.map(b => b.id)), out = keep.map(b => ({ ...b, cells: b.cells.map(c => c.k === 'nav' && !on.has(c.to) ? { k: 'e', x: c.x, y: c.y } : c) })); out.lost = []; return out;
}
/* La graella dels taulers d'una categoria, amb la mateixa forma que doc.set, perquè les caselles s'hi moguin com a les pàgines del llibre. */
function astGrid(doc, B, ci) {
  const l = B.filter(b => b.ci === ci); if (!l.length) return doc.set;
  const on = new Set(l.flatMap(b => b.cells.map(c => c.core || c.tail ? null : c.it))), skip = new Set(doc.cats[ci].w.filter(w => !w.off && !w.b && !on.has(w))), free = new Set(l[0].room.map(([x, y]) => y + ',' + x));
  return { scr: 1, cols: l[0].C, rows: l[0].R, groups: doc.set.aGr, ok: (r, c) => free.has(r + ',' + c), sees: it => it.b ? it.s || doc.set.aGr : !skip.has(it) };
}
const ordered_ = doc => { const p = doc.cats.map(c => orgOf(doc).findIndex(b => b.id === c.id)).map(i => i < 0 ? 999 : i); return p.every((v, i) => !i || p[i - 1] <= v); };
const boardT = (doc, b, l) => { const t = b.name(l) || b.name(doc.set.l1) || b.name('ca'); return t ? show(t, doc.set.upper, l) + (b.q ? ' ' + (b.q + 1) : '') : ''; };

/* Avisos: què convé mirar abans d'exportar. */
function astWarn(doc, B) {
  const S = doc.set, W = [], used = new Map(); for (const b of B) for (const c of b.cells) if (c.k === 'w') used.set(c.it, b.id); const ws = [...used.keys()], names = l => l.map(o => `«${cellT(doc, o.c, S.l1)}»`).join(', ');
  const lw = B.lost.filter(o => o.c.k === 'w'), ln = B.lost.filter(o => o.c.k === 'nav');
  if (lw.length) W.push([L(`Fora del nucli, perquè la graella és més petita: ${names(lw)}. Les trobaràs a la seva categoria.`, `Fuera del núcleo, porque la cuadrícula es más pequeña: ${names(lw)}. Las encontrarás en su categoría.`)]);
  if (ln.length) W.push([L(`Aquestes carpetes no caben al nucli i són a l’inici: ${names(ln)}.`, `Estas carpetas no caben en el núcleo y están en el inicio: ${names(ln)}.`), 'home']);
  const no = ws.filter(w => !w.x && !srcOf(w)); if (no.length) W.push([no.length === 1 ? L('1 paraula sense imatge.', '1 palabra sin imagen.') : L(`${no.length} paraules sense imatge.`, `${no.length} palabras sin imagen.`), used.get(no[0])]);
  const few = B.filter(b => b.q && b.ci !== undefined && b.n < 4); if (few.length) W.push([L(`Taulers amb menys de 4 paraules: ${few.length}.`, `Tableros con menos de 4 palabras: ${few.length}.`), few[0].id]);
  const M = langName(S.l1).toLowerCase(), LG = astLangs(doc).filter(l => l !== S.l1 && DICT[l]), base = ws.filter(w => w.k && !w.tr), gap = LG.map(l => [l, base.filter(w => !wordT(w, l)).length]).filter(x => x[1]), own = LG.length ? ws.filter(w => (!w.k || w.tr) && LG.some(l => !wordT(w, l))) : [];
  if (gap.length) W.push([L(`Traducció incompleta. En aquests idiomes, les paraules que falten surten en ${M}: ${gap.map(([l, n]) => `${langName(l).toLowerCase()} (${n})`).join(', ')}.`, `Traducción incompleta. En estos idiomas, las palabras que faltan salen en ${M}: ${gap.map(([l, n]) => `${langName(l).toLowerCase()} (${n})`).join(', ')}.`)]);
  if (own.length) W.push([own.length === 1 ? L(`1 paraula que has escrit tu no té traducció en algun idioma: hi surt en ${M}.`, `1 palabra que has escrito tú no tiene traducción en algún idioma: sale en ${M}.`) : L(`${own.length} paraules que has escrit tu no tenen traducció en algun idioma: hi surten en ${M}.`, `${own.length} palabras que has escrito tú no tienen traducción en algún idioma: salen en ${M}.`), used.get(own[0])]);
  const x = NOAST.includes(S.l2) ? [S.l2] : []; if (x.length) W.push([L(`Asterics AAC no té ${langName(x[0]).toLowerCase()}: aquest idioma no s’hi exporta.`, `Asterics AAC no tiene ${langName(x[0]).toLowerCase()}: este idioma no se exporta.`)]);
  return W;
}

/* ---------- fitxer .grd ---------- */
/* Dibuixos que ARASAAC no té en línia negra, o que hi conserven algun color: a Asterics hi van incrustats, no enllaçats. */
const NOLINK = new Set([5586, 8081, 11588, 23909, 25716, 25718, 29167, 30116, 30836, 30837, 30838, 30839, 30845, 30846, 30847, 30848, 30905, 30906, 30907, 30908, 30913, 30919, 30920, 30921, 31730, 31951, 35757, 36365, 37177, 37525, 37848, 37919, 38016, 38076, 38086, 38088, 38304, 38545, 38764, 38767, 38787, 38814, 38823, 38824, 38825, 38826, 38827, 38828, 38829, 38830, 38831, 38832, 38833, 38834, 38835, 38836, 38837, 38838, 38839, 38840, 38841, 38842, 38843, 38844, 38847, 38848, 38849, 38850, 38851, 38852, 38855, 38856, 38866, 38978, 39006, 39042, 39417, 39739, 39831, 39910, 39945, 39968]);
const AV7 = '{"major": 7, "minor": 0, "patch": 0}';
/* Imatge incrustada: com a molt 400 px, que és el que cal per a una casella de pantalla. */
async function astImg(s, doc) {
  await ensure(s, doc); const u = urlOf(s, doc); if (!u) throw new Error('imatge'); const im = await loadImg(u), W = im.naturalWidth || 400, H = im.naturalHeight || 400, k = Math.min(1, 400 / Math.max(W, H));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; if (s.u) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } if (s.fl) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, c.width, c.height);
  if (s.bw && !s.u) { const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { p[i + 3] = 255 - p[i]; p[i] = p[i + 1] = p[i + 2] = 0; } x.putImageData(d, 0, 0); } // la línia sola, sense el blanc, com la dona ARASAAC
  const b = s.u ? await lightBlob(c, 9e4) : await new Promise(ok => c.toBlob(ok, 'image/png')); return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
}
async function toGrd(doc, onStep = () => {}, signal = {}, sc = allScope(doc), how = doc.set.aHow) {
  const S = doc.set, LG = astLangs(doc); for (const l of LG) await loadLang(l);
  const B = boards(doc, sc), first = B[0].id, t0 = Date.now(); let n = 1e5, lostImg = 0; /* ids de la mateixa llargada: en importar, Asterics els substitueix com a text i «-5» toparia amb «-50» */ const id = p => `${p}-${t0}-${++n}`, gid = new Map(B.map(b => [b.id, id('grid-data')])), glob = id('grid-data');
  const need = new Map(); for (const b of B) for (const c of b.cells) if (c.src && (!c.src.p || c.src.fl || c.src.bw && NOLINK.has(c.src.p))) need.set(JSON.stringify(c.src), c.src);
  const emb = new Map(); let d = 0; for (const [k, s] of need) { if (signal.aborted) return null; try { emb.set(k, await astImg(s, doc)); } catch (e) { lostImg++; } onStep(++d, need.size); }
  const act = (m, o) => ({ id: id('grid-action'), modelName: m, modelVersion: AV7, ...o }), say = () => act('GridActionSpeak'), go = (to, more) => act('GridActionNavigate', to === first && !more ? { navType: 'navigateToHomeGrid' } : to === 'back' ? { navType: 'navigateToLastOpenedGrid' } : { navType: 'navigateToGrid', toGridId: gid.get(to) }), col = a => act('GridActionCollectElement', { action: 'COLLECT_ACTION_' + a });
  const image = c => {
    if (c.ic) return { data: AIC[c.ic], author: null, authorURL: null }; const s = c.src; if (!s) return { author: null, authorURL: null }; const by = s.p ? { author: 'ARASAAC - CC (BY-NC-SA)', authorURL: 'https://arasaac.org/terms-of-use' } : { author: null, authorURL: null };
    const e = emb.get(JSON.stringify(s)); return e ? { data: e, ...by } : s.p ? { url: `https://api.arasaac.org/api/pictograms/${s.p}?download=false&plural=false&color=${!s.bw}`, ...by, searchProviderName: 'ARASAAC' } : { author: null, authorURL: null };
  };
  const el = (c, o) => {
    const label = {}, pronunciation = {}; for (const l of LG) { const t = astT(doc, c, l); if (t) { label[l] = t; const p = sayT(t); if (p !== t && !c.raw) pronunciation[l] = p; } }
    return { id: id('grid-element'), modelName: 'GridElement', modelVersion: AV7, type: 'ELEMENT_TYPE_NORMAL', x: c.x, y: c.y, width: c.w || 1, height: c.h || 1, label, pronunciation, wordForms: [], image: image(c), hidden: !!c.hid, ...(c.cc ? { colorCategory: 'CC_' + c.cc } : {}), ...(c.col || c.cc ? { backgroundColor: c.col || CCH[c.cc] } : {}), actions: [], vocabularyLevel: null, additionalProps: {}, ...o };
  };
  const acts = c => c.k === 'nav' ? [go(c.to, c.more)] : c.k === 'act' ? [c.act === 'lang' ? act('GridActionChangeLang', { language: c.v }) : col(c.act === 'copy' ? 'COPY_CLIPBOARD' : 'REMOVE_CHAR')] : [say()];
  const grid = (gId, label, R, C, gridElements) => ({ id: gId, modelName: 'GridData', modelVersion: AV7, isShortVersion: false, label, rowCount: R, minColumnCount: C, gridElements, additionalFiles: [], webRadios: [], showGlobalGrid: true, globalGridId: null, keyboardMode: null });
  const grids = B.map(b => grid(gid.get(b.id), Object.fromEntries(LG.map(l => [l, boardT(doc, b, l)]).filter(x => x[1])), b.R, b.C, b.cells.filter(c => c.k !== 'e').map(c => el(c, { actions: acts(c) }))));
  // tauler global: inici, enrere, barra de frase, parlar, esborrar l'última i esborrar-ho tot; a sota, el tauler obert
  const ic = (x, ic, a) => el({ x, y: 0, ic }, { actions: [a] });
  grids.push(grid(glob, Object.fromEntries(LG.filter(l => AT.glob[l]).map(l => [l, AT.glob[l]])), 6, 15, [ic(0, 'home', go(first)), ic(1, 'back', go('back')),
    el({ x: 2, y: 0, w: 10 }, { type: 'ELEMENT_TYPE_COLLECT', mode: 'MODE_AUTO', showLabels: true, imageHeightPercentage: 85, actions: [col('SPEAK_CONTINUOUS')] }), ic(12, 'play', col('SPEAK_CONTINUOUS')), ic(13, 'del', col('REMOVE_WORD')), ic(14, 'clear', col('CLEAR')),
    el({ x: 0, y: 1, w: 15, h: 5 }, { type: 'ELEMENT_TYPE_DYNAMIC_GRID_PLACEHOLDER' })]));
  const home = gid.get(first), metadata = { homeGridId: home, lastOpenedGridId: home, globalGridId: glob, globalGridActive: true };
  if (how === 'new') { // un comunicador nou també porta l'aspecte; si s'afegeix a un que ja existeix, no se'n toca la configuració
    metadata.colorConfig = { modelName: 'ColorConfig', modelVersion: AV7, colorSchemesActivated: true, activeColorScheme: 'CS_MODIFIED_FITZGERALD_KEY_LIGHT', additionalColorSchemes: [], elementBackgroundColor: '#ffffff', elementBorderColor: '#808080', gridBackgroundColor: '#e8e8e8', borderWidth: .1, elementMargin: .15, borderRadius: .4, colorMode: 'COLOR_MODE_BACKGROUND' };
    metadata.textConfig = { modelName: 'TextConfig', modelVersion: AV7, convertMode: null, fontFamily: 'Arial', fontSizePct: 15, lineHeight: 1.5, maxLines: 1, textPosition: S.lab === 'bottom' ? 'BELOW' : 'ABOVE', onlyTextFontSizePct: 35, onlyTextLineHeight: 1.5, fittingMode: 'AUTO', autoSizeKeyboardLetters: true, fontColor: '#000000' };
  }
  return { data: JSON.stringify({ grids, dictionaries: [], metadata }), sheets: B.length, lost: lostImg };
}

/* ---------- document ---------- */
/* Valida la part d'Asterics d'un document obert (o, ja net; d, tal com venia). */
function astClean(o, d) {
  const S = o.set; for (const k in ALIM) S[k] = Math.max(ALIM[k][0], Math.min(ALIM[k][1], S[k] | 0 || DEFAULTS[k])); S.gK = Math.min(S.gK, S.gC - 2);
  for (const [k, v] of [['ast', ['normal', 'stg']], ['nM', ['ple', 'escacs']], ['gM', ['ple', 'escacs']], ['aHow', ['new', 'add']]]) if (!v.includes(S[k])) S[k] = DEFAULTS[k];
  for (const k of ['nS', 'gS', 'aGr', 'aKb', 'aMo', 'aOwn', 'aT']) S[k] = S[k] ? 1 : 0; S.aL = ALLA.filter(l => S.aL.split(' ').includes(l)).join(' ');
  if (d.core && typeof d.core === 'object') { o.core = {}; for (const [k, v] of Object.entries(d.core)) if (/^\d,\d$/.test(k) && typeof v === 'string' && /^$|^[>#]?[\w-]{1,40}(\.\d+)?$/.test(v)) o.core[k] = v; }
}
