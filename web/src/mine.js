// "Your family land": a form for one parcel, the family links, the deaths and the papers. It stays in this browser
// (localStorage). Nothing is sent anywhere. engine.js works out the shares; the result is loaded into a second
// Relate graph in the worker, and the same query files as the demo answer from it (01 holders, 02 why, 03 papers).
import { run, allPapers, kindOf, CROWN } from './engine.js';

const KEY = 'heir-line-mine-v1';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const todayIso = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ asOf: todayIso(), parcel: { title: '', value: '', first: '', from: '' }, people: [], links: [], marriages: [], partners: [], papers: {} });

// An invented example, so a visitor can see the form work before typing their own family.
const EXAMPLE = {
  parcel: { title: 'Bailey yard (example)', value: '2000000', first: 'p1', from: '1980-01-01' },
  people: [
    { id: 'p1', name: 'Grace Bailey', born: '1940-05-01', died: '2021-03-03', will: false, unknown: false },
    { id: 'p2', name: 'Paul Bailey', born: '1938-02-02', died: '', will: false, unknown: false },
    { id: 'p3', name: 'Ruth Bailey', born: '1963-04-04', died: '', will: false, unknown: false },
    { id: 'p4', name: 'Mark Bailey', born: '1966-08-08', died: '2019-09-09', will: false, unknown: false },
    { id: 'p5', name: 'Kim Bailey', born: '1990-10-10', died: '', will: false, unknown: false },
  ],
  links: [{ child: 'p3', parent: 'p1', kind: 'birth' }, { child: 'p4', parent: 'p1', kind: 'birth' }, { child: 'p5', parent: 'p4', kind: 'birth' }],
  marriages: [{ a: 'p1', b: 'p2', from: '1962-06-01', to: '' }],
  partners: [],
  papers: { 'death-certificate-p1': 'held', 'marriage-certificate-p1-p2': 'held', 'title-land': 'held', 'birth-certificate-p4': 'missing' },
};

let M = blank(), ctx = null;

function load() {
  try { const s = localStorage.getItem(KEY); if (s) M = { ...blank(), ...JSON.parse(s) }; } catch { M = blank(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(M)); $('#mine-saved').textContent = 'Kept in this browser only.'; }
  catch { $('#mine-saved').textContent = 'This browser will not keep it: it is lost when the page closes.'; }
}

const nameOf = (id) => (id === CROWN ? 'The Crown' : (M.people.find((p) => p.id === id) || {}).name || id);
const newId = () => 'p' + (Math.max(0, ...M.people.map((p) => +p.id.slice(1) || 0)) + 1);
const personSelect = (val, field, i, list) => `<select data-list="${list}" data-i="${i}" data-f="${field}" aria-label="${field}">
  <option value="">pick</option>${M.people.map((p) => `<option value="${p.id}"${p.id === val ? ' selected' : ''}>${esc(p.name || p.id)}</option>`).join('')}</select>`;
const input = (list, i, f, val, type = 'text', label = f) => type === 'checkbox'
  ? `<input type="checkbox" data-list="${list}" data-i="${i}" data-f="${f}" aria-label="${label}"${val ? ' checked' : ''}>`
  : `<input type="${type}" data-list="${list}" data-i="${i}" data-f="${f}" value="${esc(val)}" aria-label="${label}">`;
const del = (list, i) => `<button class="x" data-del="${list}" data-i="${i}" aria-label="remove">✕</button>`;

function drawForm() {
  const P = M.parcel;
  $('#mine-form').innerHTML = `
    <fieldset><legend>The land</legend>
      <div class="grid2">
        <label>Name of the land ${input('parcel', 0, 'title', P.title, 'text', 'name of the land')}</label>
        <label>Value in J$ ${input('parcel', 0, 'value', P.value, 'number', 'value')}</label>
        <label>First owner ${personSelect(P.first, 'first', 0, 'parcel')}</label>
        <label>Owned from ${input('parcel', 0, 'from', P.from, 'date', 'owned from')}</label>
        <label>Work out shares as of ${input('asOf', 0, 'asOf', M.asOf, 'date', 'as of')}</label>
      </div></fieldset>
    <fieldset><legend>People</legend>
      <table class="ft"><thead><tr><th>Name</th><th>Born</th><th>Died</th><th>Left a will</th><th>Nobody knows if alive</th><th></th></tr></thead><tbody>
      ${M.people.map((p, i) => `<tr><td>${input('people', i, 'name', p.name, 'text', 'name')}</td><td>${input('people', i, 'born', p.born, 'date', 'born')}</td>
        <td>${input('people', i, 'died', p.died, 'date', 'died')}</td><td>${input('people', i, 'will', p.will, 'checkbox', 'left a will')}</td>
        <td>${input('people', i, 'unknown', p.unknown, 'checkbox', 'nobody knows if alive')}</td><td>${del('people', i)}</td></tr>`).join('')}
      </tbody></table><button class="add" data-add="people">Add a person</button></fieldset>
    <fieldset><legend>Children</legend>
      <table class="ft"><thead><tr><th>Child</th><th>Parent</th><th>Kind</th><th></th></tr></thead><tbody>
      ${M.links.map((l, i) => `<tr><td>${personSelect(l.child, 'child', i, 'links')}</td><td>${personSelect(l.parent, 'parent', i, 'links')}</td>
        <td><select data-list="links" data-i="${i}" data-f="kind" aria-label="kind"><option value="birth"${l.kind !== 'adopted' ? ' selected' : ''}>birth</option><option value="adopted"${l.kind === 'adopted' ? ' selected' : ''}>adopted</option></select></td><td>${del('links', i)}</td></tr>`).join('')}
      </tbody></table><button class="add" data-add="links">Add a child link</button></fieldset>
    <fieldset><legend>Marriages</legend>
      <table class="ft"><thead><tr><th>Person</th><th>Person</th><th>Married</th><th>Divorced</th><th></th></tr></thead><tbody>
      ${M.marriages.map((m, i) => `<tr><td>${personSelect(m.a, 'a', i, 'marriages')}</td><td>${personSelect(m.b, 'b', i, 'marriages')}</td>
        <td>${input('marriages', i, 'from', m.from, 'date', 'married')}</td><td>${input('marriages', i, 'to', m.to, 'date', 'divorced')}</td><td>${del('marriages', i)}</td></tr>`).join('')}
      </tbody></table><button class="add" data-add="marriages">Add a marriage</button></fieldset>
    <fieldset><legend>Lived together, not married</legend>
      <table class="ft"><thead><tr><th>Person</th><th>Person</th><th>Since</th><th></th></tr></thead><tbody>
      ${M.partners.map((m, i) => `<tr><td>${personSelect(m.a, 'a', i, 'partners')}</td><td>${personSelect(m.b, 'b', i, 'partners')}</td>
        <td>${input('partners', i, 'from', m.from, 'date', 'since')}</td><td>${del('partners', i)}</td></tr>`).join('')}
      </tbody></table><button class="add" data-add="partners">Add a couple</button></fieldset>
    <div class="actions"><button class="go" id="mine-go">Work out the shares</button>
      <button class="add" id="mine-example">Fill in an invented example</button>
      <button class="add" id="mine-clear">Clear</button> <span class="small muted" id="mine-saved"></span></div>`;
  for (const el of document.querySelectorAll('#mine-form [data-f]')) {
    el.onchange = () => {
      const { list, i, f } = el.dataset, v = el.type === 'checkbox' ? el.checked : el.value;
      if (list === 'asOf') M.asOf = v; else if (list === 'parcel') M.parcel[f] = v; else M[list][+i][f] = v;
      save();
      if (list === 'people' && f === 'name') drawForm();
    };
  }
  for (const b of document.querySelectorAll('#mine-form [data-add]')) {
    b.onclick = () => {
      const l = b.dataset.add;
      M[l].push(l === 'people' ? { id: newId(), name: '', born: '', died: '', will: false, unknown: false }
        : l === 'links' ? { child: '', parent: '', kind: 'birth' } : l === 'marriages' ? { a: '', b: '', from: '', to: '' } : { a: '', b: '', from: '' });
      save(); drawForm();
    };
  }
  for (const b of document.querySelectorAll('#mine-form [data-del]')) b.onclick = () => { M[b.dataset.del].splice(+b.dataset.i, 1); save(); drawForm(); };
  $('#mine-go').onclick = () => work();
  $('#mine-example').onclick = () => { M = { ...blank(), ...JSON.parse(JSON.stringify(EXAMPLE)) }; save(); drawForm(); work(); };
  $('#mine-clear').onclick = () => { M = blank(); save(); drawForm(); $('#mine-out').innerHTML = ''; };
}

// The checks a person can fix in the form. Each problem is said once, in plain words.
function problems() {
  const out = [], P = M.parcel, ids = new Set(M.people.map((p) => p.id));
  if (!P.first || !ids.has(P.first)) out.push('Pick the first owner of the land.');
  if (!P.from) out.push('Give the day the first owner got the land.');
  if (!(+P.value > 0)) out.push('Give the value of the land in J$.');
  if (!M.asOf) out.push('Give the day to work the shares out for.');
  for (const p of M.people) {
    if (!p.name) out.push('A person has no name.');
    if (!p.born) out.push(`Give the birth date of ${p.name || 'each person'}.`);
    if (p.died && p.born && p.died < p.born) out.push(`${p.name} died before being born.`);
  }
  for (const l of M.links) if (!ids.has(l.child) || !ids.has(l.parent) || l.child === l.parent) out.push('A child link needs a child and a different parent.');
  for (const m of M.marriages.concat(M.partners)) if (!ids.has(m.a) || !ids.has(m.b) || m.a === m.b || !m.from) out.push('A couple needs two people and a start date.');
  return [...new Set(out)];
}

function family() {
  const people = {};
  for (const p of M.people) {
    // A death after the "as of" day has not happened yet on that day.
    const died = p.died && p.died <= M.asOf ? p.died : null;
    people[p.id] = { given: p.name, family: '', born: p.born, died, will: !!p.will, died_unknown: !!p.unknown && !died };
  }
  return { as_of: M.asOf, people, children: M.links.map((l) => [l.child, l.parent, l.kind]),
    marriages: M.marriages.map((m) => [m.a, m.b, m.from, m.to || null]), partners: M.partners.map((m) => [m.a, m.b, m.from]),
    parcels: { land: { value: +M.parcel.value } }, first_held: [[M.parcel.first, 'land', M.parcel.from]] };
}

// The same graph shape as the demo record (store.py), as a Cypher script for the worker's second graph.
function lit(v) {
  if (v === null || v === undefined || v === '') return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (Array.isArray(v)) return `[${v.map(lit).join(', ')}]`;
  return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}
const dt = (v) => (v ? `date('${v}')` : 'null');
function script(fam, shares, papers) {
  const s = [];
  for (const r of ctx.rules) s.push(`CREATE (:Rule {name: ${lit(r.name)}, section: ${lit(r.section)}, words: ${lit(r.words)}, source: ${lit(r.source)}})`);
  for (const [id, p] of Object.entries(fam.people)) s.push(`CREATE (:Person {name: ${lit(id)}, given: ${lit(p.given)}, family: '', born: ${dt(p.born)}, died: ${dt(p.died)}, will: ${p.will}, died_unknown: ${p.died_unknown}})`);
  if (shares.some((x) => x.holder === CROWN)) s.push(`CREATE (:Person {name: '${CROWN}', given: 'The Crown', family: '', will: false, died_unknown: false})`);
  s.push(`CREATE (:Parcel {name: 'land', title: ${lit(M.parcel.title || 'The land')}, value: ${+M.parcel.value}})`);
  s.push(`CREATE (:Meta {name: 'family', as_of: ${dt(fam.as_of)}})`);
  for (const p of papers) s.push(`CREATE (:Paper {name: ${lit(p.name)}, kind: ${lit(p.kind)}, held: ${status(p.name) === 'held'}, status: ${lit(status(p.name))}})`);
  for (const x of shares) s.push(`CREATE (:Share {name: ${lit(x.name)}, num: ${x.num}, den: ${x.den}, from: ${dt(x.from)}, until: ${dt(x.until)}, marks: ${lit(x.marks)}})`);
  const rel = (a, al, t, b, bl, props = '') => s.push(`MATCH (a:${al} {name: ${lit(a)}}), (b:${bl} {name: ${lit(b)}}) CREATE (a)-[:${t}${props}]->(b)`);
  for (const [c, p, k] of fam.children) rel(c, 'Person', 'CHILD_OF', p, 'Person', ` {kind: ${lit(k)}}`);
  for (const [a, b, f, t] of fam.marriages) rel(a, 'Person', 'MARRIED_TO', b, 'Person', ` {from: ${dt(f)}, to: ${dt(t)}}`);
  for (const [a, b, f] of fam.partners) rel(a, 'Person', 'LIVED_WITH', b, 'Person', ` {from: ${dt(f)}}`);
  rel(M.parcel.first, 'Person', 'FIRST_HELD', 'land', 'Parcel', ` {from: ${dt(M.parcel.from)}}`);
  for (const x of shares) {
    rel(x.name, 'Share', 'OF', 'land', 'Parcel');
    rel(x.name, 'Share', 'HELD_BY', x.holder, 'Person');
    if (x.came_from) rel(x.name, 'Share', 'CAME_FROM', x.came_from, 'Share');
    if (x.on_death_of) rel(x.name, 'Share', 'ON_DEATH_OF', x.on_death_of, 'Person');
    for (const r of x.rules) rel(x.name, 'Share', 'BY_RULE', r, 'Rule');
    for (const n of x.needs) rel(x.name, 'Share', 'NEEDS', n, 'Paper');
  }
  return s.join(';\n') + ';\n';
}

const status = (name) => M.papers[name] || 'unknown';
const KIND_WORDS = { 'death-certificate': 'Death certificate of', 'birth-certificate': 'Birth certificate of', 'marriage-certificate': 'Marriage certificate of',
  'court-order-spouse': 'Court order naming the surviving spouse:', title: 'Title for' };
function paperWords(name) {
  const k = kindOf(name), rest = name.slice(k.length + 1);
  return `${KIND_WORDS[k]} ${k === 'title' ? esc(M.parcel.title || 'the land') : rest.split('-').map((id) => esc(nameOf(id))).join(' and ')}`;
}

async function work() {
  const out = $('#mine-out');
  const bad = problems();
  if (bad.length) { out.innerHTML = `<div class="problems"><b>Fix these first:</b><ul>${bad.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`; return; }
  const fam = family();
  const shares = run(fam);
  const papers = allPapers(shares);
  await ctx.loadMine(script(fam, shares, papers));
  const today = await ctx.ask('01-holders-today', null, 'mine');
  const gaps = await ctx.ask('03-missing-papers', null, 'mine');
  const rows = [];
  for (const r of today) {
    const steps = await ctx.ask('02-why-this-share', { share: r.share }, 'mine');
    rows.push({ ...r, steps });
  }
  const { nice, fr, pct, plain, order } = ctx;
  const ruleWords = (s) => [...new Set(s.rules)].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((r) => plain[r]).filter(Boolean).join(' ');
  const sections = (s) => [...new Set(s.sections)].join(', ');
  const total = rows.reduce((a, r) => a + r.num / r.den, 0);
  const blocks = (name) => (gaps.find((g) => g.paper === name) || { holders: [] }).holders;
  const groups = { held: [], missing: [], unknown: [] };
  for (const p of papers) groups[status(p.name)].push(p);
  const paperRow = (p) => `<li><span>${paperWords(p.name)}</span>
    <select data-paper="${esc(p.name)}" aria-label="status">${['held', 'missing', 'unknown'].map((s) => `<option value="${s}"${status(p.name) === s ? ' selected' : ''}>${{ held: 'we have it', missing: 'missing', unknown: 'not sure' }[s]}</option>`).join('')}</select>
    ${p.name.startsWith('title') || status(p.name) === 'held' || !blocks(p.name).length ? '' : `<br><span class="small muted">Blocks the shares of ${[...new Set(blocks(p.name))].map((h) => esc(nameOf(h))).join(', ')}</span>`}</li>`;
  out.innerHTML = `
    <h3>Modeled shares of ${esc(M.parcel.title || 'the land')} as of ${nice(M.asOf)}</h3>
    <p class="small muted">Assumption: the land is the whole estate, worth J$${Number(M.parcel.value).toLocaleString('en-US')}, with no debts or costs.
      Worked out by the rules in this page, from what you typed. Information to help you prepare. Not legal advice.</p>
    <table class="shares"><thead><tr><th>Holder</th><th>Share</th><th>Since</th><th>How it came</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${esc(nameOf(r.holder))}${(r.marks || []).map((m) => `<br><span class="chip warn">${esc(m.replace(/ \(JM-[A-Z-]+\)/, ''))}</span>`).join('')}</td>
      <td class="num">${fr([r.num, r.den])}<br><span class="small muted">${pct([r.num, r.den])}</span></td>
      <td>${nice((r.steps[r.steps.length - 1] || {}).on)}</td>
      <td>${r.steps.map((s) => s.death_of ? `<div><b>${esc(nameOf(s.death_of))} died ${nice(s.on)}.</b> ${esc(nameOf(s.holder))} took ${fr([s.num, s.den])}. ${esc(ruleWords(s))} <span class="small muted">(${esc(sections(s))})</span></div>`
        : `<div>${esc(nameOf(s.holder))} owned the land from ${nice(s.on)}.</div>`).join('')}</td></tr>`).join('')}
    </tbody></table>
    <p class="small muted">${rows.length} ${rows.length === 1 ? 'share' : 'shares'}, adding up to ${Math.abs(total - 1) < 1e-9 ? 'the whole land' : (100 * total).toFixed(2) + '% of the land'}.
      A share with a mark is not split further: the mark says why.</p>
    <div class="print-list" id="mine-papers">
      <h3>Papers to bring</h3>
      <p class="small muted">The Administrator-General's Department asks for certified copies. Mark each paper as you find it: the list and the blocked shares change.</p>
      <h4>Bring these (${groups.held.length})</h4><ul class="list papers">${groups.held.map(paperRow).join('') || '<li class="muted">None yet.</li>'}</ul>
      <h4>Get these first: missing (${groups.missing.length})</h4><ul class="list papers">${groups.missing.map(paperRow).join('') || '<li class="muted">None.</li>'}</ul>
      <h4>Check these: not sure (${groups.unknown.length})</h4><ul class="list papers">${groups.unknown.map(paperRow).join('') || '<li class="muted">None.</li>'}</ul>
    </div>
    <div class="actions"><button class="go" id="mine-print">Print the shares and the list</button></div>`;
  for (const s of document.querySelectorAll('#mine-out [data-paper]')) s.onchange = () => { M.papers[s.dataset.paper] = s.value; save(); work(); };
  $('#mine-print').onclick = () => { document.body.classList.add('printing-mine'); window.print(); document.body.classList.remove('printing-mine'); };
  out.dataset.done = String(Date.now());
}

export function setupMine(c) {
  ctx = c;
  load();
  drawForm();
  save();
  if (M.people.length) work().catch(() => {});
}
