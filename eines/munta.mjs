// Prepara la web que es publica: copia l'app a una carpeta i hi escriu el sw.js, amb la llista de fitxers.
//   node eines/munta.mjs [carpeta]        (per defecte, _site)
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url))), out = resolve(process.argv[2] || join(root, '_site'));
const APP = ['index.html', 'manifest.webmanifest', 'app.css', 'asterics.css', 'monos.css', 'js', 'lib', 'fonts', 'data', 'img'], DOCS = ['LICENSE', 'LLEGEIX-ME.txt'];
if ((root + '/').startsWith(out + '/')) throw new Error('Tria una carpeta buida, que no contingui l’app: ' + out);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const f of [...APP, ...DOCS]) cpSync(join(root, f), join(out, f), { recursive: true });

const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const skip = new Set([...DOCS, 'img/portada-social.png']); // no calen per fer servir l'app
const group = f => /^data\/p\d+\.js$/.test(f) ? 'c' : /^data\/bp\d+\.js$/.test(f) ? 'n' : 'a';
const files = walk(out).map(p => relative(out, p).split('\\').join('/')).filter(f => !skip.has(f)).sort().map(f => {
  const b = readFileSync(join(out, f)), h = createHash('sha256').update(b).digest();
  return [f, b.length, h.toString('hex').slice(0, 10), 'sha256-' + h.toString('base64'), group(f)];
});
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'eines/sw.js'), 'utf8').replace('__FITXERS__', () => JSON.stringify(files)));
const mb = g => (files.filter(f => f[4] === g).reduce((n, f) => n + f[1], 0) / 1e6).toFixed(1) + ' MB';
console.log(`${out}: ${files.length} fitxers. App ${mb('a')}, biblioteca en color ${mb('c')}, en línia negra ${mb('n')}.`);
