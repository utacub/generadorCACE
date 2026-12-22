/* Generador CACE sense connexió. eines/munta.mjs hi posa la llista de fitxers i en fa el sw.js que es publica.
   Cada fitxer es desa amb la seva versió (un tros de la seva empremta) a l'adreça. Així, una versió nova de l'app
   només baixa el que ha canviat, i la que està en marxa no barreja mai fitxers de dues versions. */
'use strict';
const FITXERS = __FITXERS__; // [camí, bytes, versió, empremta sha256, grup]; grups: a = app, c = biblioteca en color, n = biblioteca en línia negra
const CAU = 'generador-cace', OPC = { ignoreVary: true }; // la memòria cau d'altres apps del mateix web no es toca
const BASE = self.registration.scope, adr = f => new URL(`${f[0]}?v=${f[2]}`, BASE).href;
const PER = new Map(FITXERS.map(f => [new URL(f[0], BASE).pathname, f]));
PER.set(new URL(BASE).pathname, PER.get(new URL('index.html', BASE).pathname));
/* L'empremta assegura que el fitxer és el d'aquesta versió, i no un d'antic que encara servís la xarxa. */
async function baixa(f) { const r = await fetch(new URL(f[0], BASE), { cache: 'no-cache', integrity: f[3] }); if (!r.ok) throw new Error(f[0] + ' ' + r.status); return r; }

/* La versió només s'instal·la si l'app hi és sencera. Si la baixada es talla, el navegador hi torna més tard i aprofita el que ja té. */
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CAU), todo = FITXERS.filter(f => f[4] === 'a');
  const work = async () => { for (let f; (f = todo.shift());) if (!await c.match(adr(f), OPC)) await c.put(adr(f), await baixa(f)); };
  await Promise.all([work(), work(), work(), work()]);
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CAU), ok = new Set(FITXERS.map(adr));
  for (const r of await c.keys()) if (!ok.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
/* L'app demana la llista de fitxers (js/install.js en baixa la biblioteca) o que la versió nova comenci ja. */
self.addEventListener('message', e => {
  if (e.data === 'fitxers' && e.ports[0]) e.ports[0].postMessage(FITXERS);
  if (e.data === 'ara') self.skipWaiting();
});
/* Primer, el que hi ha al dispositiu. El que encara no hi és es baixa i es desa el primer cop que es fa servir. */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), f = e.request.method === 'GET' && u.origin === self.location.origin && PER.get(u.pathname);
  if (!f || e.request.integrity) return; // amb empremta, és js/install.js, que ja ho desa
  e.respondWith((async () => {
    const c = await caches.open(CAU), hit = await c.match(adr(f), OPC); if (hit) return hit;
    try { const r = await baixa(f), copy = r.clone(); e.waitUntil(c.put(adr(f), copy).catch(() => {})); return r; } catch (x) { return fetch(e.request); }
  })());
});
