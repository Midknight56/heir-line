// Headless pictures of the built page. usage: node tools/shoot.mjs <out.png> [width] [height] [query] [action]
// action: none | select:<person> | tab:<name> | year:<yyyy> | whatif:<person> | scroll:<css> | click:<css>, several joined by commas
// env SHOT_ROOT and SHOT_PREFIX serve another folder under a sub path (as GitHub Pages does)
// env SHOT_FULL=0 keeps only the screen (no full page); SHOT_SCALE sets the pixel ratio
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const [out, w = '1366', h = '900', query = '', action = 'none'] = process.argv.slice(2);
const port = 5200 + Math.floor(Math.random() * 300);
const srv = spawn(process.execPath, ['tools/serve.mjs', process.env.SHOT_ROOT || 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.SHOT_SCALE || 1) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${port}${process.env.SHOT_PREFIX || ''}/index.html${query}`);
  await page.waitForSelector('body[data-ready]', { timeout: 30000 });
  for (const step of action.split(',')) {
    const i = step.indexOf(':'), kind = i < 0 ? step : step.slice(0, i), arg = step.slice(i + 1);
    if (kind === 'select') await page.click(`.whochip[data-holder="${arg}"], #tree [data-person="${arg}"]`);
    if (kind === 'tab') await page.click(`.tabs button[data-tab="${arg}"]`);
    if (kind === 'year') await page.$eval('#year', (el, v) => { el.value = v; el.dispatchEvent(new Event('input')); }, arg);
    if (kind === 'whatif') { await page.click('.tabs button[data-tab="whatif"]'); await page.selectOption('#who', arg); }
    if (kind === 'scroll') await page.$eval(arg, (el) => el.scrollIntoView({ block: 'start' }));
    if (kind === 'click') { await page.click(arg); await page.waitForTimeout(1200); }
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: out, fullPage: process.env.SHOT_FULL !== '0' });
  const ready = await page.$eval('body', (b) => b.dataset.ready);
  const head = await page.$eval('#headline', (e) => e.textContent);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(JSON.stringify({ ready, head, overflow, errors }));
} finally { await browser.close(); srv.kill(); }
