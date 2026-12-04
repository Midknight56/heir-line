// Heir Line try-it page. Every answer comes from a query file in queries/, run by Relate in a web worker.
// The demo family's shares were worked out by the Python engine and are in seed.cypher. The form for your own family
// (mine.js) works them out with engine.js, the same rules, tested against the Python engine on every worked case.
import { setupMine } from './mine.js';

const PARCEL = 'family-land';
const params = new URLSearchParams(location.search);
if (params.get('palette')) document.documentElement.dataset.palette = params.get('palette');

// ---------- Relate in a worker, with a 2 second watchdog ----------
let worker, seq = 0, waiting = {}, seedText = '', ready = null, mineSeed = null;
const texts = {};

function startWorker() {
  worker = new Worker('./worker.js', { type: 'module' });
  worker.onmessage = (e) => { const f = waiting[e.data.id]; delete waiting[e.data.id]; f && f(e.data); };
  ready = post({ op: 'init', seed: seedText }, 30000)
    .then((r) => (mineSeed ? post({ op: 'mine', seed: mineSeed }, 30000).then(() => r) : r));   // a fresh worker gets both graphs
  return ready;
}
async function send(msg, ms = 2000) {
  await ready;                                   // a fresh worker loads the seed before it takes a query
  return post(msg, ms);
}
function post(msg, ms) {
  return new Promise((resolve) => {
    const id = ++seq; waiting[id] = resolve;
    setTimeout(() => {
      if (!waiting[id]) return;
      delete waiting[id];
      worker.terminate();                       // no answer in time: end the worker, start a fresh one
      window.__restarts = (window.__restarts || 0) + 1;
      startWorker();
      resolve({ ok: false, timeout: true });
    }, ms);
    worker.postMessage({ id, ...msg });
  });
}
async function loadMine(seed) {
  mineSeed = seed;
  const r = await send({ op: 'mine', seed }, 10000);
  if (!r.ok) throw new Error(r.timeout ? 'no answer in 10 seconds' : r.error);
}
async function ask(file, p = null, graph = 'demo') {
  const r = await send({ op: 'q', q: texts[file], params: p, graph });
  if (!r.ok) throw new Error(r.timeout ? 'no answer in 2 seconds' : (r.error || JSON.stringify(r.env && r.env.error)));
  const { columns, rows } = r.env;
  return rows.map((row) => Array.isArray(row) ? Object.fromEntries(columns.map((c, i) => [c, val(row[i])])) : mapVals(row));
}
function mapVals(o) { const out = {}; for (const k in o) out[k] = val(o[k]); return out; }
function val(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if ('value' in v && Object.keys(v).length <= 2) return val(v.value);
    if ('$date' in v) return v.$date;
  }
  if (Array.isArray(v)) return v.map(val);
  return v;
}
window.heir = { ask, send, raw: (q) => send({ op: 'q', q }) };   // used by the page tests

// ---------- small helpers ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
function add(a, b) { const n = a[0] * b[1] + b[0] * a[1], d = a[1] * b[1], g = gcd(n, d); return [n / g, d / g]; }
const fr = (f) => (f[1] === 1 ? String(f[0]) : `${f[0]}/${f[1]}`);
const pct = (f) => { const p = (100 * f[0]) / f[1]; return (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)) + '%'; };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const nice = (d) => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-'); return `${+dd} ${MONTHS[+m - 1]} ${y}`; };
const yearOf = (d) => (d ? String(d).slice(0, 4) : '');

// ---------- state ----------
const S = { people: {}, tree: [], couples: [], today: [], papers: [], asOf: '', colors: {}, selected: null, scenario: null, view: [],
  when: { text: 'today', verb: 'holds' }, scenarios: {} };
const fullName = (n) => (S.people[n] ? `${S.people[n].given} ${S.people[n].family}` : n === 'the-crown' ? 'The Crown' : n);
const firstName = (n) => (S.people[n] ? S.people[n].given : fullName(n));

function holdersOf(rows) {
  const by = {};
  for (const r of rows) {
    if (r.parcel && r.parcel !== PARCEL) continue;
    const h = by[r.holder] || (by[r.holder] = { holder: r.holder, f: [0, 1], shares: [], parts: {}, marks: [] });
    h.f = add(h.f, [r.num, r.den]);
    if (r.share) { h.shares.push(r.share); h.parts[r.share] = [r.num, r.den]; }
    for (const m of r.marks || []) if (!h.marks.includes(m)) h.marks.push(m);
  }
  return Object.values(by).sort((a, b) => b.f[0] / b.f[1] - a.f[0] / a.f[1] || a.holder.localeCompare(b.holder));
}

// ---------- what a mark means ----------
// A share is "not settled" when a will must be read or nobody knows if the holder is alive, and "conditional" when it
// depends on a Court order. The engine writes these marks; the page only names them.
function flags(h) {
  const out = [];
  for (const m of h.marks || []) {
    if (/follows a will/.test(m)) out.push({ kind: 'unresolved', text: 'Not settled: a will must be read' });
    else if (/no known death date/.test(m)) out.push({ kind: 'unresolved', text: 'Not settled: nobody knows if this person is alive' });
    else if (/Court order/.test(m)) out.push({ kind: 'conditional', text: 'Depends on a Court order naming the surviving spouse' });
    else if (/under 18/.test(m)) out.push({ kind: 'trust', text: 'Under 18: held on trust until 18' });
    else out.push({ kind: 'other', text: m.replace(/ \(JM-[A-Z-]+\)/, '') });
  }
  return out;
}
const kindOf = (h) => { const k = flags(h).map((f) => f.kind); return k.includes('conditional') ? 'conditional' : k.includes('unresolved') ? 'unresolved' : ''; };
const SIGN = { conditional: '!', unresolved: '?' };

// ---------- the land bar ----------
// The part of a holder's land that a missing paper blocks: only the blocked shares, not the whole holding.
function blockedPart(h) {
  const ids = new Set(S.papers.flatMap((p) => p.blocked_shares));
  return h.shares.filter((s) => ids.has(s)).reduce((a, s) => add(a, h.parts[s]), [0, 1]);
}
function drawBar(list, opts = {}) {
  S.view = list;
  const px = $('#bar').clientWidth || 800;
  $('#bar').innerHTML = list.map((h) => {
    const w = h.f[0] / h.f[1];
    const k = kindOf(h);
    const b = blockedPart(h), bw = Math.min(100, (100 * (b[0] / b[1])) / w);
    const label = w * px > 58 ? `<span>${esc(firstName(h.holder))}${k ? ` ${SIGN[k]}` : ''}<small>${fr(h.f)}</small></span>` : '';
    const cls = ['seg', k, S.selected && S.selected !== h.holder ? 'dim' : '', S.selected === h.holder ? 'on' : '',
      (opts.fresh || []).includes(h.holder) ? 'new' : ''].join(' ');
    const stripe = opts.blocked && b[0] ? `<i class="blk" data-part="${fr(b)}" style="width:${bw.toFixed(2)}%"></i>` : '';
    const blockText = b[0] ? `. A missing paper blocks ${b[0] === h.f[0] && b[1] === h.f[1] ? 'all of it' : fr(b) + ' of the land'}` : '';
    return `<button class="${cls}" role="listitem" data-holder="${esc(h.holder)}" style="flex-grow:${w};background-color:${S.colors[h.holder] || 'var(--muted)'}"
      title="${esc(fullName(h.holder))}: ${fr(h.f)} (${pct(h.f)})${flags(h).map((f) => '. ' + f.text).join('')}${blockText}" aria-label="${esc(fullName(h.holder))} holds ${fr(h.f)}${flags(h).map((f) => '. ' + f.text).join('')}${blockText}">${stripe}${label}</button>`;
  }).join('');
  $('#who-key').innerHTML = list.map((h) => `<button class="whochip${S.selected === h.holder ? ' on' : ''}" data-holder="${esc(h.holder)}">
    <i style="background:${S.colors[h.holder] || 'var(--muted)'}"></i>${esc(fullName(h.holder))}${kindOf(h) ? ` <u class="${kindOf(h)}">${SIGN[kindOf(h)]}</u>` : ''} <b>${fr(h.f)}</b></button>`).join('');
  for (const b of document.querySelectorAll('.seg, .whochip')) b.onclick = () => select(b.dataset.holder);
}

// ---------- the family tree ----------
function layoutTree() {
  // Each blood relative heads a "unit": themselves plus partners and co-parents who have no parents in the record.
  // A unit's children sit under it, in order of birth. Leaves are placed left to right; a unit is centred over them.
  const names = Object.keys(S.people);
  const parents = {}, kids = {}, partner = {};
  for (const t of S.tree) { (parents[t.child] ||= []).push(t.parent); (kids[t.parent] ||= []).push(t.child); }
  const link = (a, b) => { (partner[a] ||= new Set()).add(b); (partner[b] ||= new Set()).add(a); };
  for (const c of S.couples) link(c.a, c.b);
  for (const ps of Object.values(parents)) if (ps.length === 2) link(ps[0], ps[1]);
  const born = (n) => String(S.people[n].born);
  const W = 90, H = 38, GX = 6, GY = 34, pos = {};
  const placed = new Set();
  const unitOf = (n) => {
    const out = [n], todo = [n];
    while (todo.length) {
      for (const q of partner[todo.pop()] || []) if (!parents[q] && !out.includes(q) && !placed.has(q)) { out.push(q); todo.push(q); }
    }
    return out;
  };
  let cursor = 30, depth = 0;
  const place = (n, level) => {
    const unit = unitOf(n);
    unit.forEach((u) => placed.add(u));
    depth = Math.max(depth, level);
    const children = [...new Set(unit.flatMap((u) => kids[u] || []))].filter((c) => !placed.has(c)).sort((a, b) => born(a).localeCompare(born(b)));
    const start = cursor;
    for (const c of children) if (!placed.has(c)) place(c, level + 1);
    const span = cursor - start;
    const need = unit.length * (W + GX);
    const left = span > need ? start + (span - need) / 2 : start;
    if (span < need) cursor = start + need;
    unit.forEach((u, i) => { pos[u] = { x: left + i * (W + GX), y: 12 + level * (H + GY) }; });
  };
  const roots = names.filter((n) => !parents[n]).sort((a, b) => born(a).localeCompare(born(b)));
  for (const r of roots) if (!placed.has(r) && !(partner[r] && [...partner[r]].some((q) => parents[q]))) place(r, 0);
  for (const n of names) if (!placed.has(n)) place(n, 0);
  const gens = [...new Set(Object.values(pos).map((p) => (p.y - 12) / (H + GY)))].sort((a, b) => a - b);
  return { pos, W, H, width: cursor + 10, height: 12 + (depth + 1) * (H + GY), gens, GY };
}

function drawTree(flows = []) {
  const L = S.layout, { pos, W, H } = L;
  const held = new Set(S.today.map((h) => h.holder));
  const lit = new Set(flows.flatMap((f) => [f.from, f.to]));
  const parts = [`<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--accent)"/></marker></defs>`];
  L.gens.forEach((k) => parts.push(`<text class="gen" x="4" y="${12 + k * (H + L.GY) + H / 2 + 4}">${k + 1}</text>`));
  for (const c of S.couples) {
    const a = pos[c.a], b = pos[c.b];
    if (a && b && a.y === b.y) parts.push(`<line class="wed" x1="${Math.min(a.x, b.x) + W}" y1="${a.y + H / 2}" x2="${Math.max(a.x, b.x)}" y2="${a.y + H / 2}"/>`);
  }
  for (const t of S.tree) {
    const c = pos[t.child], p = pos[t.parent];
    if (!c || !p) continue;
    const my = (p.y + H + c.y) / 2;
    parts.push(`<path class="kin" d="M${p.x + W / 2} ${p.y + H} V${my} H${c.x + W / 2} V${c.y}"/>`);
  }
  for (const [n, p] of Object.entries(pos)) {
    const person = S.people[n];
    const dead = !!person.died;
    const cls = ['box', dead ? 'dead' : '', held.has(n) ? 'held' : '', S.selected === n ? 'on' : '', flows.length && !lit.has(n) ? 'faded' : ''].join(' ');
    const life = dead ? `${yearOf(person.born)} to ${yearOf(person.died)}` : person.died_unknown ? `b. ${yearOf(person.born)}, not known` : `b. ${yearOf(person.born)}`;
    const stroke = held.has(n) ? `style="stroke:${S.colors[n]}"` : '';
    parts.push(`<g class="${cls}" data-person="${esc(n)}" transform="translate(${p.x},${p.y})"><title>${esc(person.body || fullName(n))}</title>
      <rect width="${W}" height="${H}" rx="7" ${stroke}/>${held.has(n) ? `<rect width="6" height="${H}" rx="3" style="fill:${S.colors[n]};stroke:none"/>` : ''}
      <text x="11" y="16">${esc(fullName(n))}</text><text class="d" x="11" y="30">${esc(life)}${person.will ? ', will' : ''}</text></g>`);
  }
  for (const f of flows) {
    const a = pos[f.from], b = pos[f.to];
    if (!a || !b) continue;
    const x1 = a.x + W / 2, y1 = a.y + H, x2 = b.x + W / 2, y2 = b.y;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 10;
    const lx = x1 + (x2 >= x1 ? 6 : -6), anchor = x2 >= x1 ? 'start' : 'end';
    parts.push(`<path class="flow" d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2 - 2}"/><text class="flowtxt" text-anchor="${anchor}" x="${lx}" y="${y1 + 13}">${esc(f.label)}</text>`);
  }
  const svg = $('#tree');
  svg.setAttribute('viewBox', `0 0 ${L.width} ${L.height}`);
  const room = $('.tree-scroll').clientWidth;
  const fit = room >= 0.78 * L.width;          // a little too wide: shrink to fit; much too wide (phones): scroll
  svg.setAttribute('width', fit ? Math.min(room, L.width) : L.width);
  svg.setAttribute('height', fit ? Math.round(L.height * Math.min(1, room / L.width)) : L.height);
  svg.innerHTML = parts.join('');
  for (const gEl of svg.querySelectorAll('.box')) gEl.onclick = () => select(gEl.dataset.person);
  S.lastFlows = flows;
}
addEventListener('resize', () => { if (S.layout) drawTree(S.lastFlows || []); });

// ---------- the panels ----------
// Plain words for each rule, said beside the Act's own words. The Act's words are what count.
const PLAIN = {
  'JM-SPOUSE-SUM': 'The spouse first takes J$10,000 or one tenth of the estate, whichever is more.',
  'JM-SPOUSE-RESIDUE': 'Then the spouse takes half of the rest when there is more than one child, or two thirds with one child.',
  'JM-ISSUE': 'Children share equally. A child who died first is replaced by their own children.',
  'JM-S4-5': 'A child who died first, but left children, still counts when the share of the spouse is worked out.',
  'JM-PARENTS': 'With no spouse and no children, the parents take, in equal shares.',
  'JM-OTHERS-A': 'With no spouse, children or parents: brothers and sisters who share both parents take first.',
  'JM-OTHERS-B': 'With no brother or sister who shares both parents: those who share one parent take.',
  'JM-OTHERS-C': 'With no brother or sister in the line: the grandparents take, in equal shares.',
  'JM-OTHERS-D': 'With no grandparent: uncles and aunts who share both parents with a parent of the dead person take.',
  'JM-OTHERS-E': 'With none of those: uncles and aunts who share one parent with a parent of the dead person take.',
  'JM-CROWN': 'With no relative at all, the land goes to the Crown.',
  'JM-SPOUSE-DEF': 'A partner of five years or more, both single, counts as a spouse, once a Court says so.',
  'JM-ISSUE-DEF': 'An adopted child counts as a child.',
  'JM-MINOR': 'A share of someone under 18 is held for them until they are 18.',
};
const ORDER = ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-SPOUSE-DEF', 'JM-ISSUE', 'JM-ISSUE-DEF', 'JM-PARENTS', 'JM-OTHERS-A', 'JM-OTHERS-B', 'JM-OTHERS-C', 'JM-OTHERS-D', 'JM-OTHERS-E', 'JM-CROWN', 'JM-S4-5'];
async function showWhy(person) {
  // The Why panel reads the shares on the bar now: today, a past year, or a what-if. Never a fixed list.
  const box = $('#tab-why');
  const h = S.view.find((x) => x.holder === person);
  const p = S.people[person];
  if (!h) {
    box.innerHTML = `<h3>${esc(fullName(person))}</h3><p>${esc(p ? p.body : '')}</p><p class="muted">Holds no share of the land ${esc(S.when.text)}.</p>`;
    drawTree([]);
    return;
  }
  const flows = [], blocks = [];
  for (const share of h.shares) {
    const steps = await ask('02-why-this-share', { share });
    const items = steps.map((s) => {
      if (!s.death_of) {
        return `<li><div class="when">${nice(s.on)}</div>
          <div class="what">${esc(fullName(s.holder))} held ${fr([s.num, s.den]) === '1' ? 'all' : fr([s.num, s.den])} of the land from ${nice(s.on)}: the first owner, by title.</div></li>`;
      }
      flows.push({ from: s.death_of, to: s.holder, label: fr([s.num, s.den]) });
      const rules = s.rules.map((r, i) => ({ r, sec: s.sections[i], w: s.words[i] }))
        .filter((x, i, all) => all.findIndex((y) => y.r === x.r) === i)
        .sort((a, b) => ORDER.indexOf(a.r) - ORDER.indexOf(b.r));
      return `<li><div class="when">${nice(s.on)}</div>
        <div class="what">${esc(fullName(s.death_of))} died. ${esc(fullName(s.holder))} took ${fr([s.num, s.den])} of the land.</div>
        ${rules.map((x) => `<p class="plain">${esc(PLAIN[x.r] || '')}</p><blockquote>"${esc(x.w)}"<cite>${esc(x.sec)}</cite></blockquote>`).join('')}</li>`;
    });
    blocks.push(`<ol class="steps">${items.join('')}</ol>`);
  }
  const marks = flags(h).map((f) => `<span class="chip warn">${esc(f.text)}</span>`).join('');
  box.innerHTML = `<h3>Why ${esc(fullName(person))} ${S.when.verb} ${fr(h.f)} (${pct(h.f)}) ${esc(S.when.text)}</h3>${marks}
    <p class="small muted">${h.shares.length > 1 ? 'Two lines of deaths lead to this person. ' : ''}Each step names the death, the share, and the words of the Act it follows.</p>
    ${blocks.join('')}`;
  drawTree(flows);
  scrollTreeTo(person);
}

function scrollTreeTo(person) {
  const p = S.layout.pos[person], box = $('.tree-scroll');
  if (p && box.scrollWidth > box.clientWidth) box.scrollTo({ left: Math.max(0, p.x - box.clientWidth / 2), behavior: 'smooth' });
}

// The Papers tab answers for the shares on the bar: today, a past year, or a what-if (query 17).
async function refreshPapers() {
  S.papers = await ask('17-papers-for-view', { shares: S.view.flatMap((h) => h.shares) });
  showPapers();
}
function showPapers() {
  const real = S.papers.filter((p) => !p.hypothetical), would = S.papers.filter((p) => p.hypothetical);
  const item = (p, word) => `<li><div class="miss">${word}: ${esc(paperLabel(p.paper))}</div>
    <div>Blocks ${p.blocked_shares.length} of the shares on the bar: ${[...new Set(p.holders)].map((h) => `<span class="chip">${esc(fullName(h))}</span>`).join('')}</div></li>`;
  $('#tab-papers').innerHTML = `<h3>${real.length} ${real.length === 1 ? 'paper' : 'papers'} missing ${esc(S.when.text)}</h3>
    <p class="small muted">A missing paper blocks every share that came through it. The striped part of the bar is the part it blocks.</p>
    <ul class="list">${real.map((p) => item(p, 'Missing')).join('')}${would.map((p) => item(p, 'Would be needed (this death has not happened)')).join('')}</ul>`;
}
function paperLabel(name) {
  const kinds = { 'death-certificate': 'death certificate of', 'birth-certificate': 'birth certificate of', 'marriage-certificate': 'marriage certificate of',
    'court-order-spouse': 'Court order naming the surviving spouse:', title: 'title for' };
  const k = Object.keys(kinds).find((x) => name.startsWith(x + '-'));
  const rest = name.slice(k.length + 1);
  const who = rest.split('-').reduce((acc, w, i, a) => (i % 2 ? acc : acc.concat([`${a[i]}-${a[i + 1]}`])), []).map(fullName).join(' and ');
  return `${kinds[k]} ${who}`;
}

function showHolders() {
  let run = [0, 1];
  let reached = false, group = [];
  const rows = S.today.map((h) => {
    run = add(run, h.f);
    if (!reached) group.push(h.holder);
    if (!reached && run[0] / run[1] > 0.5) reached = true;
    return `<li><div class="row"><span class="dot" style="background:${S.colors[h.holder]}"></span><span>${esc(fullName(h.holder))}
      ${flags(h).map((f) => `<br><span class="small ${f.kind === 'trust' || f.kind === 'other' ? 'muted' : 'flag ' + f.kind}">${f.kind in SIGN ? SIGN[f.kind] + ' ' : ''}${esc(f.text)}</span>`).join('')}</span>
      <span class="num">${fr(h.f)}<br><span class="small muted">${pct(h.f)}</span></span></div>
      <div class="run"><i style="width:${Math.min(100, (100 * h.f[0]) / h.f[1])}%"></i><b></b></div></li>`;
  });
  const gf = S.today.filter((h) => group.includes(h.holder)).reduce((a, h) => add(a, h.f), [0, 1]);
  $('#tab-holders').innerHTML = `<h3>${S.today.length} holders of modeled shares as of ${nice(S.asOf)}, biggest first</h3>
    <p class="big">The smallest group holding more than half: <b>${group.map(firstName).join(' and ')}</b>, together ${fr(gf)}.</p>
    <p class="small muted">Each bar is that holder's part of the whole land. The black tick is half the land. This page does not say who must sign a sale: the Act read here does not cover that.</p>
    <ul class="list">${rows.join('')}</ul>`;
}

function showWhatIf() {
  const living = S.today.filter((h) => S.scenarios[h.holder]);   // one what-if per holder known to be alive (build.py)
  $('#tab-whatif').innerHTML = `<h3>What if a holder dies on ${nice(S.asOf)} with no will?</h3>
    <label class="small muted" for="who">Pick a holder</label>
    <select id="who"><option value="">Nobody: show the record</option>${living.map((h) => `<option value="${esc(h.holder)}">${esc(fullName(h.holder))}</option>`).join('')}</select>
    <div id="whatif-out"></div>`;
  $('#who').onchange = (e) => runWhatIf(e.target.value);
}
async function runWhatIf(person) {
  S.scenario = person || null;
  $('#year').value = $('#year').max; setYearLabel();
  if (!person) { $('#whatif-out').innerHTML = ''; todayView(); return; }
  const refused = (S.scenarios[person] || {}).refused;
  if (refused) {
    S.when = { text: `if ${fullName(person)} dies on ${nice(S.asOf)}`, verb: 'would hold' };
    drawBar(S.today);
    $('#headline').innerHTML = `If ${esc(fullName(person))} dies on ${nice(S.asOf)}: <em>not worked out.</em>`;
    $('#status-line').textContent = '';
    $('#whatif-out').innerHTML = `<p class="big">Not worked out.</p>
      <p>${esc(refusalText(refused))}</p><p class="small muted">No share is shown rather than a wrong one. The bar shows the shares as of ${nice(S.asOf)}.</p>`;
    await refreshPapers();
    drawBar(S.today, { blocked: true });
    if (S.selected) await showWhy(S.selected);
    return;
  }
  const rows = await ask('06-what-if', { scenario: `${person} dies` });
  const replaced = new Set(rows.map((r) => r.replaces));
  const keep = S.todayRows.filter((r) => r.parcel === PARCEL && !replaced.has(r.share));
  const after = holdersOf([...keep, ...rows.filter((r) => r.parcel === PARCEL)]);   // scenario share ids kept: Why can follow them
  for (const h of after) if (!S.colors[h.holder]) S.colors[h.holder] = `var(--s${(Object.keys(S.colors).length % 16) + 1})`;
  const fresh = after.filter((h) => !S.today.find((t) => t.holder === h.holder)).map((h) => h.holder);
  S.when = { text: `if ${fullName(person)} dies on ${nice(S.asOf)}`, verb: 'would hold' };
  drawBar(after, { fresh });
  $('#headline').innerHTML = `If ${esc(fullName(person))} dies on ${nice(S.asOf)}: <em>${S.today.length} holders become ${after.length}.</em>`;
  statusLine(after);
  $('#whatif-out').innerHTML = `<p class="big">Holders before: <b>${S.today.length}</b>. After: <b>${after.length}</b>.</p>
    <ul class="list">${rows.filter((r) => r.parcel === PARCEL).map((r) => `<li><div class="row"><span class="dot" style="background:${S.colors[r.holder]}"></span>
      <span>${esc(fullName(r.holder))}${fresh.includes(r.holder) ? ' <span class="chip">new</span>' : ''}${(r.marks || []).map((m) => `<br><span class="small muted">${esc(m.replace(/ \(JM-[A-Z-]+\)/, ''))}</span>`).join('')}</span>
      <span class="num">+${fr([r.num, r.den])}</span></div></li>`).join('')}</ul>
    <p class="small muted">Worked out by the same law engine when the record was built. Nothing is saved. Tap a new holder on the bar to see the rule behind their share.</p>`;
  await refreshPapers();
  drawBar(after, { fresh, blocked: true });                // the stripes need the papers of this view
  if (S.selected) await showWhy(S.selected);
}
function refusalText(r) {
  if (/N3/.test(r)) return 'This person is under 18 and unmarried. A child who dies under 18 and unmarried is a case this tool does not handle (N3 in the rules file).';
  if (/N10/.test(r)) return 'One parent is not in the record, and a brother or sister exists. Whole and half blood cannot be told apart (N10 in the rules file).';
  return 'The engine does not split this death: ' + r;
}

// ---------- year slider ----------
function setYearLabel() {
  const y = +$('#year').value;
  $('#year-label').textContent = y >= +$('#year').max ? 'today' : `the end of ${y}`;
}
async function showYear() {
  setYearLabel();
  const y = +$('#year').value;
  if (S.scenario) { $('#who').value = ''; S.scenario = null; $('#whatif-out').innerHTML = ''; }
  if (y >= +$('#year').max) { todayView(); return; }
  const rows = await ask('05-held-in-year', { day: `${y}-12-31` });
  const list = holdersOf(rows);
  S.when = { text: `at the end of ${y}`, verb: 'held' };
  drawBar(list);
  await refreshPapers();
  drawBar(list, { blocked: true });
  $('#headline').innerHTML = `At the end of ${y}: <em>${list.length} ${list.length === 1 ? 'holder' : 'holders'} of modeled shares.</em> As of ${nice(S.asOf)}: ${S.today.length}.`;
  $('#status-line').textContent = '';
  if (S.selected) await showWhy(S.selected);
}
async function todayView() {
  S.when = { text: `as of ${nice(S.asOf)}`, verb: 'holds' };
  drawBar(S.today, { blocked: true });
  headline();
  await refreshPapers();
  drawBar(S.today, { blocked: true });
  if (S.selected) await showWhy(S.selected);
}
function headline() {
  $('#headline').innerHTML = `${S.firstCount} holder${S.firstCount === 1 ? '' : 's'} in ${S.firstYear}. <em>${S.today.length} holders of modeled shares as of ${nice(S.asOf)}.</em>`;
  statusLine(S.today);
}
function statusLine(list) {
  const n = (k) => list.filter((h) => flags(h).some((f) => f.text.startsWith(k))).length;
  const will = n('Not settled: a will'), news = n('Not settled: nobody'), court = n('Depends on a Court'), trust = n('Under 18');
  const parts = [];
  if (will) parts.push(`${will} waits on a will`);
  if (court) parts.push(`${court} ${court === 1 ? 'depends' : 'depend'} on a Court order`);
  if (news) parts.push(`${news} waits on news: nobody knows if the holder is alive`);
  const tail = trust ? ` ${trust} ${trust === 1 ? 'is' : 'are'} under 18: held on trust until 18.` : '';
  $('#status-line').textContent = parts.length ? `Not all of these are settled: ${parts.join(', ')}.${tail}` : tail.trim();
}

// ---------- selection and tabs ----------
function tab(name) {
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  for (const t of document.querySelectorAll('.tab')) t.hidden = t.id !== `tab-${name}`;
  drawBar(S.view, { blocked: true });
}
async function select(person) {
  S.selected = S.selected === person ? null : person;
  tab('why');
  if (!S.selected) { $('#tab-why').innerHTML = whyIntro(); drawTree([]); drawBar(S.view, { blocked: true }); return; }
  drawBar(S.view, { blocked: true });
  await showWhy(person);
}
const whyIntro = () => `<h3>Tap a share or a person</h3><p>You will see the chain of deaths behind their share, and the words of the Act at each step.</p>
  <p class="small muted">Try Sonia Reid: her share depends on a Court order that is missing.</p>`;

// ---------- start ----------
async function main() {
  const list = await (await fetch('queries/index.json')).json();
  await Promise.all(list.map(async (f) => { texts[f.replace('.cypher', '')] = await (await fetch(`queries/${f}`)).text(); }));
  seedText = await (await fetch('seed.cypher')).text();
  const t0 = performance.now();
  await startWorker();
  for (const p of await ask('11-people')) S.people[p.name] = p;
  S.tree = await ask('09-family-tree');
  S.couples = await ask('12-couples');
  S.asOf = (await ask('13-as-of'))[0].as_of;
  const parcels = await ask('14-parcels');
  for (const x of await ask('15-scenarios')) S.scenarios[x.person] = x;
  S.todayRows = await ask('01-holders-today');
  S.today = holdersOf(S.todayRows);
  const counts = await ask('07-counts');
  const rels = await ask('08-relationship-counts');
  const land = parcels.find((p) => p.name === PARCEL);
  // colours: every holder ever, in order of their first share
  const ever = await ask('05-held-in-year', { day: '9999-12-31' });
  const order = [];
  for (const y of [land.from.slice(0, 4), 2015, 2016, 2020, 2022, 2023, 2024, 2025, 2026]) {
    for (const r of await ask('05-held-in-year', { day: `${y}-12-31` })) if (r.parcel === PARCEL && !order.includes(r.holder)) order.push(r.holder);
  }
  for (const r of ever) if (!order.includes(r.holder)) order.push(r.holder);
  order.forEach((h, i) => { S.colors[h] = `var(--s${(i % 16) + 1})`; });

  const firstYear = 2014;
  S.firstYear = firstYear;
  S.firstCount = holdersOf(await ask('05-held-in-year', { day: `${firstYear}-12-31` })).length;
  $('#year').min = firstYear; $('#year').max = yearOf(S.asOf); $('#year').value = yearOf(S.asOf);
  S.when = { text: `as of ${nice(S.asOf)}`, verb: 'holds' };
  $('#value-line').textContent = `Assumption: the land is the whole estate, worth J$${Number(land.value).toLocaleString('en-US')} (invented), with no debts or costs. The spouse's first sum is worked out from this value.`;
  $('#parcel-line').textContent = `${land.title}, ${land.size}, ${land.district}, ${land.parish}. An invented family.`;
  $('#law-line').textContent = `Law: The Intestates' Estates and Property Charges Act (Jamaica), read 3 December 2026. Shares worked out as of ${nice(S.asOf)}.`;
  const nodes = counts.reduce((a, c) => a + c.n, 0), links = rels.reduce((a, c) => a + c.n, 0);
  $('#graph-line').textContent = `${nodes} nodes and ${links} relationships, in Relate running in your browser. Loading seed.cypher into Relate and the first questions took ${Math.round(performance.now() - t0)} ms on this computer, after the files downloaded. No server.`;

  const pen = parcels.filter((p) => p.name !== PARCEL);
  const penRows = S.todayRows.filter((r) => r.parcel !== PARCEL);
  $('#other').innerHTML = `<h2>Other land</h2>` + pen.map((p) => {
    const r = penRows.find((x) => x.parcel === p.name);
    return `<p><b>${esc(p.title)}</b>, ${esc(p.size)}. First held by ${esc(fullName(p.first))} from ${yearOf(p.from)}.
      ${r ? `Held today by ${esc(fullName(r.holder))}${S.people[r.holder].died ? `, who died ${nice(S.people[r.holder].died)}` : ''}. ${(r.marks || []).map((m) => `<span class="chip warn">${esc(m)}</span>`).join('')}` : ''}</p>`;
  }).join('');

  S.layout = layoutTree();
  headline();
  S.view = S.today;
  await refreshPapers();
  drawBar(S.today, { blocked: true });
  drawTree([]);
  $('#tab-why').innerHTML = whyIntro();
  showHolders(); showWhatIf();
  scrollTreeTo(parcels.find((p) => p.name === PARCEL).first);
  for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => tab(b.dataset.tab);
  $('#year').oninput = () => showYear();
  setupMine({ ask, loadMine, rules: await ask('16-rules'), plain: PLAIN, order: ORDER, nice, fr, pct });
  document.body.dataset.ready = '1';
}

main().catch((e) => { $('#headline').textContent = 'The record did not load: ' + e.message; document.body.dataset.ready = 'error'; });
