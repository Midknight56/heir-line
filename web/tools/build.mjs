// Make web/dist: the page, the Relate WebAssembly files, the seed script and the query files. No bundler.
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const web = path.resolve(here, '..');
const root = path.resolve(web, '..');
const dist = path.join(web, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'wasm'), { recursive: true });
fs.mkdirSync(path.join(dist, 'queries'), { recursive: true });
for (const f of fs.readdirSync(path.join(web, 'src'))) fs.copyFileSync(path.join(web, 'src', f), path.join(dist, f));
const wasm = path.join(web, 'node_modules', '@relate', 'relate-wasm');
for (const f of ['relate.js', 'relate_bg.wasm', 'opfs.js', 'trap.js', 'LICENSE']) {
  if (fs.existsSync(path.join(wasm, f))) fs.copyFileSync(path.join(wasm, f), path.join(dist, 'wasm', f));
}
fs.cpSync(path.join(wasm, 'snippets'), path.join(dist, 'wasm', 'snippets'), { recursive: true });
fs.copyFileSync(path.join(web, 'public', 'seed.cypher'), path.join(dist, 'seed.cypher'));
const qs = fs.readdirSync(path.join(root, 'queries')).filter((f) => f.endsWith('.cypher')).sort();
for (const f of qs) fs.copyFileSync(path.join(root, 'queries', f), path.join(dist, 'queries', f));
fs.writeFileSync(path.join(dist, 'queries', 'index.json'), JSON.stringify(qs));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`web/dist: ${fs.readdirSync(dist).length} entries, ${qs.length} queries`);
