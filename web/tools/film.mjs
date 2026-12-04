// Records the demo film of the built page: headless, muted, 1920x1080. Writes <out>/raw.webm and <out>/captions.json.
// usage: node tools/film.mjs <out folder>
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const readme = fs.readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
const block = (cmd) => { const i = readme.indexOf('```bash\n' + cmd + '\n```'); const j = readme.indexOf('```text\n', i) + 8; return readme.slice(j, readme.indexOf('```', j)); };
const port = 5900 + Math.floor(Math.random() * 90);
const srv = spawn(process.execPath, ['tools/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: out, size: { width: 1920, height: 1080 } } });
const t0 = Date.now();
const caps = [];
let open = null;
const say = (text) => { const t = (Date.now() - t0) / 1000; if (open) { open.end = t; caps.push(open); } open = text ? { start: t, text } : null; };
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
try {
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.addStyleTag({ content: '#fc{position:fixed;z-index:99;width:22px;height:22px;border-radius:50%;background:rgba(23,38,26,.55);border:2px solid #fff;pointer-events:none;transform:translate(-50%,-50%);transition:left .6s ease,top .6s ease} #fc.down{background:rgba(47,122,74,.85)} header.top,main,footer{zoom:1.4} #term{position:fixed;inset:0;z-index:98;background:#14211a;color:#e8f1e3;font:14px/1.35 Consolas,monospace;padding:40px 40px;white-space:pre-wrap;overflow:hidden} #term b{color:#9fd3a8;font-weight:400}' });
  await page.evaluate(() => dispatchEvent(new Event('resize'))); await wait(300);
  await page.evaluate(() => { const c = document.createElement('div'); c.id = 'fc'; c.style.left = '960px'; c.style.top = '700px'; document.body.append(c); });
  const point = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await page.evaluate(([x, y]) => { const c = document.getElementById('fc'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [b.x + b.width / 2, b.y + b.height / 2]);
    await wait(700);
  };
  const click = async (sel) => { await point(sel); await page.evaluate(() => document.getElementById('fc').classList.add('down')); await page.click(sel); await wait(150); await page.evaluate(() => document.getElementById('fc').classList.remove('down')); };
  const year = (y) => page.$eval('#year', (el, v) => { el.value = v; el.dispatchEvent(new Event('input')); }, String(y));

  // 1. the land splits, year by year (product working from the first second)
  say('Family land in Jamaica. The owner died in 2015 with no will.');
  await year(2014); await wait(3500);
  say('Year by year, each death splits the land again.');
  await point('#year');
  for (let y = 2015; y <= 2026; y++) { await year(y); await wait(y === 2015 || y === 2022 || y === 2023 ? 1100 : 550); }
  say('As of 1 December 2026, 12 people hold modeled shares, each worked out from the law.');
  await wait(3200);
  say('Not all are settled. One waits on a will. Six depend on one Court order. The bar marks them.');
  await point('.seg.conditional'); await wait(3600);
  // 2. why one share
  say('Tap a person to see why they hold their share.');
  await click('.whochip[data-holder="sonia-reid"]'); await wait(2600);
  say('Each step is a death, the share it made, and the words of the Act.');
  await point('#tab-why .steps li'); await wait(3000);
  await page.$eval('.panel', (p) => p.scrollTo({ top: 520, behavior: 'smooth' })); await wait(2400);
  say('Sonia lived with Lloyd for 12 years, not married. Her share needs a Court order.');
  await page.$eval('.panel', (p) => p.scrollTo({ top: 0, behavior: 'smooth' })); await point('#tab-why .chip.warn'); await wait(4200);
  say('In the family tree, the arrows show where her share came from.');
  await page.$eval('.tree-card', (e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' })); await wait(1200);
  await point('#tree [data-person="sonia-reid"]'); await wait(3000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await wait(900);
  // 3. papers
  say('Papers: 3 are missing. Together they hold up 6 shares.');
  await click('.tabs button[data-tab="papers"]'); await wait(3800);
  say('One missing death certificate blocks 6 people at once. The striped part of the bar is what it holds up.');
  await point('#tab-papers li:last-child'); await wait(4200);
  // 4. what if
  say('What if Pearl Shaw dies on 1 December 2026, with no will?');
  await click('.tabs button[data-tab="whatif"]'); await wait(800);
  await point('#who'); await page.selectOption('#who', 'pearl-shaw'); await wait(3400);
  say('12 holders become 14. Tap the adopted son: the Why tab follows his new share.');
  await click('.seg[data-holder="dane-shaw"]'); await wait(2600);
  await page.$eval('.panel', (p) => p.scrollTo({ top: 900, behavior: 'smooth' })); await wait(2200);
  say('An adopted child counts as a child. The Act says so, and the rule is quoted.');
  await wait(3200);
  await click('.seg[data-holder="dane-shaw"]'); await wait(300);
  say('Andre is 14. A child who dies under 18 is not handled, so nothing is guessed.');
  await click('.tabs button[data-tab="whatif"]'); await wait(500);
  await point('#who'); await page.selectOption('#who', 'andre-ellery'); await wait(3800);
  await page.selectOption('#who', ''); await wait(600);
  // 5. holders
  say('Holders: who holds what, and the smallest group that holds more than half.');
  await click('.tabs button[data-tab="holders"]'); await wait(4200);
  say('Three holders are under 18. One share follows a will. Each one is marked.');
  await page.$eval('.panel', (p) => p.scrollTo({ top: 260, behavior: 'smooth' })); await wait(4000);
  // 5b. your own family land
  say('Your own family land: type it in. It stays in your browser.');
  await page.$eval('#mine', (e) => e.scrollIntoView({ behavior: 'smooth', block: 'start' })); await wait(1800);
  await click('#mine-example'); await wait(1200);
  await page.$eval('#mine-out', (e) => e.scrollIntoView({ behavior: 'smooth', block: 'start' })); await wait(1500);
  say('Dated shares, each with the death and the section of the Act behind it.');
  await point('#mine-out .shares tbody tr'); await wait(3600);
  say('Then the papers: what to bring, what to get first, what to check. Print it.');
  await page.$eval('#mine-papers', (e) => e.scrollIntoView({ behavior: 'smooth', block: 'start' })); await wait(1500);
  await point('#mine-papers h4:nth-of-type(2)'); await wait(3600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await wait(900);
  // 6. the same graph from the command line
  const cmd = 'relate query -d store/family.rl --read-only --mode table < queries/01-holders-today.cypher';
  await page.evaluate(([c, o]) => { const t = document.createElement('div'); t.id = 'term'; t.innerHTML = '<b>$ </b>' + c + '\n\n' + o.replace(/&/g, '&amp;').replace(/</g, '&lt;'); document.body.append(t); }, [cmd, block(cmd)]);
  say('The same graph, from the relate command. The store is in the repo.');
  await wait(5200);
  const cmd2 = 'python -m heir_line why sonia-reid';
  await page.evaluate(([c, o]) => { document.getElementById('term').innerHTML = '<b>$ </b>' + c + '\n\n' + o.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }, [cmd2, block(cmd2)]);
  say('Each share made by a death links to the share it came from, the death and each rule.');
  await wait(5200);
  await page.evaluate(() => document.getElementById('term').remove());
  // 7. close
  say('Heir Line. Information to help you prepare. Not legal advice.');
  await year(2014); await wait(600); await year(2026); await wait(3500);
  say(null);
} finally {
  await page.close();
  const video = await page.video().path();
  await ctx.close(); await browser.close(); srv.kill();
  fs.renameSync(video, path.join(out, 'raw.webm'));
  fs.writeFileSync(path.join(out, 'captions.json'), JSON.stringify(caps, null, 1));
  console.log(JSON.stringify({ seconds: (Date.now() - t0) / 1000, captions: caps.length }));
}
