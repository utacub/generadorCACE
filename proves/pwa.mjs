// Prova la instal·lació, l'ús sense connexió i el pas a una versió nova amb la web muntada per eines/munta.mjs.
//   node proves/pwa.mjs        (cal playwright; CHROMIUM és el camí del navegador, si no és el de playwright)
import { spawnSync } from 'node:child_process';
import { appendFileSync, createReadStream, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), { chromium } = req(process.env.PLAYWRIGHT || 'playwright');
const root = dirname(dirname(fileURLToPath(import.meta.url))), tmp = mkdtempSync(join(tmpdir(), 'gcace-')), site = join(tmp, 'web'), shots = process.env.CAPTURES;
const munta = () => { const r = spawnSync(process.execPath, [join(root, 'eines/munta.mjs'), site], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); };
munta();

// Un web com el de GitHub Pages: tot dins d'una carpeta i sense res més.
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let asked = [], slow = 0, cut = false; const srv = createServer((q, r) => {
  let f = new URL(q.url, 'http://x').pathname; if (!f.startsWith('/generadorCACE/') || cut) { r.writeHead(cut ? 503 : 404); return r.end(); }
  f = f.slice(15) || 'index.html'; asked.push(f); const p = join(site, f); if (!existsSync(p) || !statSync(p).isFile()) { r.writeHead(404); return r.end(); }
  const go = () => { r.writeHead(200, { 'content-type': TYPE[extname(p)] || 'text/plain', 'cache-control': 'max-age=600', vary: 'Accept-Encoding' }); createReadStream(p).pipe(r); }; slow ? setTimeout(go, slow) : go();
}).listen(0, '127.0.0.1'); await new Promise(ok => srv.once('listening', ok));
const URL_ = `http://localhost:${srv.address().port}/generadorCACE/`;

let bad = 0; const ok = (c, t) => { console.log((c ? 'OK    ' : 'FALLA ') + t); if (!c) bad++; };
const opt = { executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox', '--host-resolver-rules=MAP *.arasaac.org ~NOTFOUND'] }, errs = [];
const watch = p => { p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 300))); return p; };
const ready = p => p.waitForSelector('.pg svg image, .pg svg text', { timeout: 20000 }), on = p => p.waitForFunction(() => reg && reg.active && navigator.serviceWorker.controller, null, { timeout: 40000 });
const seen = (p, s) => p.evaluate(s => { const b = document.querySelector(s); return !!b && b.offsetWidth > 0; }, s), txt = (p, s) => p.locator(s).textContent();
const shot = (p, n) => shots && p.screenshot({ path: join(shots, n + '.png') });
const offerIt = (p, how) => p.evaluate(how => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { self.prompted = (self.prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: how }); dispatchEvent(e); }, how);
const kept = p => p.evaluate(async () => { const s = await offState(); return { a: s.got.a === s.all.a, c: s.got.c === s.all.c, n: s.got.n === s.all.n, cn: s.got.c + s.got.n }; });

/* ---------- Chrome i Edge ---------- */
async function chrome() {
  const ctx = await chromium.launchPersistentContext(join(tmp, 'perfil'), { ...opt, viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  let p = watch(ctx.pages()[0]); await p.goto(URL_); await ready(p); await p.evaluate(() => caches.open('una-altra-app').then(c => c.put('/x', new Response('x')))); await on(p);
  const cdp = await ctx.newCDPSession(p), man = await cdp.send('Page.getAppManifest'), inst = await cdp.send('Page.getInstallabilityErrors');
  ok(!man.errors.length && !inst.installabilityErrors.length, 'el navegador la considera instal·lable ' + JSON.stringify([man.errors, inst.installabilityErrors.map(e => e.errorId)]));
  ok((await kept(p)).a, 'la primera visita ja desa tota l’app'); // L'oferta de debò arriba quan el navegador ho decideix, no sempre dins d'una prova: aquí se simula.
  await offerIt(p, 'dismissed'); ok(await seen(p, '.ins') && await txt(p, '.ins') === 'Instal·la', 'amb l’oferta, surt el botó «Instal·la»');
  await p.click('.ins'); await p.waitForFunction(() => /\d MB/.test(document.querySelector('#mb-t').textContent)); await p.waitForFunction(() => document.querySelector('#in-room').textContent); await shot(p, 'dialeg');
  const m = await p.evaluate(() => ['a', 't', 'c', 'n'].map(k => parseInt(document.querySelector('#mb-' + k).textContent.slice(2)))); ok(Math.abs(m[0] + m[2] + m[3] - m[1]) <= 2 && m[0] > 20 && m[0] < 45, 'mides: ' + m.join(', ') + ' MB. ' + await txt(p, '#in-room'));
  await p.click('[data-k=n]'); await p.click('[data-k=c]'); ok(await p.isChecked('[data-in=ino][value="0"]'), 'sense cap de les dues biblioteques queda «Només l’app»'); await p.click('[data-in=ino][value="1"]'); ok(await p.isChecked('[data-k=c]') && await p.isChecked('[data-k=n]'), 'i en tornar-hi es marquen totes dues');
  await p.click('[data-act=insgo]'); await p.waitForFunction(() => !document.querySelector('#dlg').open); ok(await p.evaluate(() => self.prompted === 1 && choice() === null) && !(await kept(p)).c, 'si es diu que no a la finestra del navegador, no es baixa ni es recorda res');
  await offerIt(p, 'accepted'); slow = 25; await p.click('.ins'); await p.click('[data-act=insgo]'); await p.waitForFunction(() => job && job.did > 45e6); await shot(p, 'baixant'); ok(/Baixant: \d+ de 1\d\d MB/.test(await txt(p, '#in-pc')), 'progrés: ' + await txt(p, '#in-pc'));
  cut = true; await p.waitForSelector('.in-warn', { timeout: 20000 }); const half = (await kept(p)).cn; ok(/Torna-ho a provar/.test(await txt(p, '[data-act=insgo]')), 'baixada tallada: ' + await txt(p, '#in-job')); cut = false; slow = 0; asked = [];
  await p.click('[data-act=insgo]'); await p.waitForSelector('.in-ok', { timeout: 60000 }); const k = await kept(p); ok(k.a && k.c && k.n && half > 0 && new Set(asked).size < 400, `en tornar-hi només baixa el que faltava (${new Set(asked).size} fitxers)`); await shot(p, 'fet');
  ok(!await seen(p, '.ins') && await p.evaluate(() => document.activeElement.dataset.act === 'close'), 'un cop instal·lada, el botó desapareix'); await p.click('[data-act=close]');
  await p.click('#fm'); await p.click('[data-act=offline]'); await p.waitForFunction(() => /tens tot/.test(document.querySelector('[data-act=insgo]').textContent)); await p.click('[data-k=n]'); const lib = await txt(p, '[data-act=insgo]'); await p.click('[data-act=insgo]'); await p.waitForFunction(async () => (await offState()).got.n === 0);
  ok(/Allibera 5\d MB/.test(lib) && (await kept(p)).c, 'Fitxer > Ús sense connexió: ' + lib); await p.click('[data-act=close]');

  // sense connexió: el servidor no respon i la xarxa està tallada
  cut = true; await ctx.setOffline(true); await p.close(); p = watch(await ctx.newPage()); await p.goto(URL_); await ready(p); ok(true, 's’obre sense connexió'); await p.fill('#name', 'Prova'); asked = [];
  await p.evaluate(async () => { await setLang('l2', 'zh'); }); await p.evaluate(() => picker({ ci: 3 })); await p.fill('#pq', 'astronauta'); await p.waitForFunction(() => [...document.querySelectorAll('#pr img')].some(i => i.naturalWidth > 100), null, { timeout: 15000 }); ok(true, 'busca i mostra pictogrames nous'); await p.click('#pr button'); await p.click('[data-act=close]');
  await p.evaluate(() => { doc.set.bw = 1; refresh(); }); await p.click('[data-act=export]');
  for (const f of ['pdf', 'pptx', 'docx', 'grd']) { await p.click(`.fmt [data-v=${f}]`); const d = p.waitForEvent('download', { timeout: 60000 }); await p.click('[data-act=xgo]'); const q = await d, s = statSync(await q.path()).size; ok(s > 2e5, `exporta ${q.suggestedFilename()} (${(s / 1e6).toFixed(1)} MB)`); }
  await p.click('[data-act=close]'); await p.waitForTimeout(900); ok(!asked.length, 'no demana res al servidor');

  // versió nova: només baixa el que ha canviat, avisa i, en acceptar-la, recupera el document
  cut = false; await ctx.setOffline(false); munta(); appendFileSync(join(site, 'js/info.js'), '\nself.NOVA = 1;\n'); { const { createHash } = await import('node:crypto'), { readFileSync, writeFileSync } = await import('node:fs'); const b = readFileSync(join(site, 'js/info.js')), h = createHash('sha256').update(b).digest(), s = join(site, 'sw.js'); writeFileSync(s, readFileSync(s, 'utf8').replace(/\["js\/info\.js",\d+,"\w+","[^"]+"/, () => `["js/info.js",${b.length},"${h.toString('hex').slice(0, 10)}","sha256-${h.toString('base64')}"`)); }
  asked = []; await p.evaluate(() => reg.update()); await p.waitForSelector('#nova:not([hidden])', { timeout: 20000 }); await shot(p, 'nova'); asked = [...new Set(asked)]; /* el navegador pot mirar sw.js dos cops */ ok(asked.sort().join() === 'js/info.js,sw.js' && await p.evaluate(() => !self.NOVA), 'versió nova: baixa ' + asked.join(' i ') + ', avisa i espera');
  await p.click('[data-act=nova]'); await p.waitForFunction(() => self.NOVA === 1, null, { timeout: 20000 }); await ready(p); await p.waitForFunction(() => document.querySelector('#name').value === 'Prova'); ok((await kept(p)).c && !await seen(p, '#nova') && !await seen(p, '#resume') && await p.evaluate(() => doc.set.l2 === 'zh'), 'en actualitzar, el document obert continua i la biblioteca no es torna a baixar');
  ok(await p.evaluate(async () => (await caches.keys()).includes('una-altra-app')), 'no toca la memòria cau d’altres apps');
  // un fitxer que no és el d'aquesta versió no es desa mai
  munta(); { const { readFileSync, writeFileSync } = await import('node:fs'), s = join(site, 'sw.js'); writeFileSync(s, readFileSync(s, 'utf8').replace(/\["js\/info\.js",\d+,"\w+","[^"]+"/, '["js/info.js",9,"0000000000","sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="')); }
  await p.evaluate(() => reg.update().catch(() => {})); await p.waitForFunction(() => !reg.installing, null, { timeout: 20000 }); ok(await p.evaluate(() => !reg.waiting && !!reg.active), 'una publicació a mig fer no s’instal·la'); munta(); await ctx.close();
}
/* ---------- iPad, iPhone, Safari del Mac i Firefox ---------- */
async function others() {
  const b = await chromium.launch(opt), SAF = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', touch = () => { Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); };
  const open = async (o, init) => { const c = await b.newContext(o); if (init) await c.addInitScript(init); const p = watch(await c.newPage()); await p.goto(URL_); await ready(p); await p.waitForFunction(() => reg); return p; };
  for (const [n, ua, init, t] of [['iPad', SAF, touch, 'Afegir a la pantalla d’inici'], ['Safari al Mac', SAF, null, 'Afegir al Dock']]) {
    const p = await open({ userAgent: ua, viewport: { width: 1180, height: 820 } }, init); ok(await seen(p, '.ins'), n + ': hi ha el botó'); await p.click('.ins'); await p.waitForFunction(() => /\d MB/.test(document.querySelector('#in-line').textContent)); await p.click('[data-act=insgo]'); const s = await txt(p, '.in-steps'); await shot(p, 'passos-' + n); await p.keyboard.press('Escape'); ok(s.includes(t), n + ': explica com fer-ho («' + t + '»)'); await p.context().close();
  }
  { const p = await open({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' }); await p.click('#fm'); ok(!await seen(p, '.ins') && await seen(p, '[data-act=offline]'), 'Firefox: no hi ha botó, però sí Fitxer > Ús sense connexió'); await p.context().close(); }
  { const p = await open({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, () => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await p.waitForSelector('#mb-a:not(:empty)', { timeout: 20000 }); await p.waitForFunction(() => document.querySelector('#in-room').textContent); await shot(p, 'iphone'); await p.click('[data-in=ino][value="0"]'); await p.click('[data-act=insgo]'); await p.waitForSelector('.in-ok', { timeout: 40000 }); ok(!await seen(p, '.ins') && await p.evaluate(() => choice().length === 0 && document.documentElement.scrollWidth <= innerWidth) && (await kept(p)).a, 'app instal·lada, el primer cop: pregunta què es vol sense connexió i ho baixa'); await p.context().close(); }
  await b.close();
}
try { await others(); await chrome(); } catch (e) { bad++; console.error(e); }
ok(!errs.length, 'cap error a la pàgina ' + JSON.stringify(errs)); srv.close(); rmSync(tmp, { recursive: true, force: true }); console.log(bad ? `${bad} errors` : 'Tot correcte'); process.exit(bad ? 1 : 0);
