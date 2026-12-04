import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const SEED = `CREATE (:Person {name: 'ada', died: date('1990-05-06')});
CREATE (:Person {name: 'ben'});
CREATE (:Person {name: 'cy'});
CREATE (:Parcel {name: 'plot-1'});
CREATE (:Share {name: 's1', num: 1, den: 1});
CREATE (:Share {name: 's2', num: 1, den: 2});
CREATE (:Share {name: 's3', num: 1, den: 2});
MATCH (a:Share {name: 's2'}), (b:Share {name: 's1'}) CREATE (a)-[:CAME_FROM]->(b);
MATCH (a:Share {name: 's3'}), (b:Share {name: 's1'}) CREATE (a)-[:CAME_FROM]->(b);
MATCH (a:Share {name: 's2'}), (p:Person {name: 'ben'}) CREATE (a)-[:HELD_BY]->(p)`;
const srv = spawn(process.execPath, ['tools/serve.mjs', 'spike', '5191'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('pageerror', e.message));
try {
  await page.goto('http://127.0.0.1:5191/index.html');
  let t = Date.now();
  const r1 = await page.evaluate(async (seed) => {
    const b = await spike.boot({ seed });
    const a = await spike.ask({ q: "MATCH (s:Share {name: 's2'})-[:CAME_FROM*0..]->(up:Share) WITH DISTINCT up RETURN up.name AS name ORDER BY name" });
    return { b, rows: a.env.rows, ms: a.env.elapsed_ms };
  }, SEED);
  console.log('B1 seed+walk', JSON.stringify(r1), (Date.now() - t) + 'ms');
  t = Date.now();
  const r2 = await page.evaluate(async () => {
    const slow = await spike.ask({ q: 'UNWIND range(1, 100000) AS a UNWIND range(1, 100000) AS b WITH a WHERE a < 0 RETURN count(a) AS n' });
    const b = await spike.boot({});
    const after = await spike.ask({ q: 'RETURN 41 + 1 AS n' });
    return { slow, b, after: after.env.rows };
  });
  console.log('B2 watchdog', JSON.stringify(r2), (Date.now() - t) + 'ms');
} finally { await browser.close(); srv.kill(); }
