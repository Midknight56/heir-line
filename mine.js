// "Your family land": a form for one parcel, the family links, the deaths and the papers. It stays in this browser
// (localStorage). Nothing is sent anywhere. engine.js works out the shares; the result is loaded into a second
// Relate graph in the worker, and the same query files as the demo answer from it (01 holders, 02 why, 03 papers).
import { run, allPapers, kindOf, CROWN, Fr, yearsBefore } from './engine.js';

const KEY = 'heir-line-mine-v1';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const todayIso = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ asOf: todayIso(), parcel: { title: '', value: '', first: '', from: '' }, people: [], links: [], marriages: [], partners: [], papers: {},
  scope: { gifts: false, afterborn: false, more: false } });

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

// Facts the rules in this page do not handle. Asked first, so nobody fills in the form for nothing.
const SCOPE = [
  ['gifts', 'Someone gave land, money or property to a child while alive, to be counted against that child\'s share'],
  ['afterborn', 'A child was born after their parent died'],
  ['more', 'Someone who died left other property or money, or debts, besides this land'],
];
function drawForm() {
  const P = M.parcel;
  M.scope = { ...blank().scope, ...(M.scope || {}) };
  $('#mine-form').innerHTML = `
    <fieldset data-where="scope"><legend>Before you start: tick any that are true</legend>
      ${SCOPE.map(([k, words]) => `<label class="tick">${input('scope', 0, k, M.scope[k], 'checkbox', words)} ${esc(words)}</label>`).join('')}
    </fieldset>
    <fieldset data-where="parcel"><legend>The land</legend>
      <div class="grid2">
        <label>Name of the land ${input('parcel', 0, 'title', P.title, 'text', 'name of the land')}</label>
        <label>Value in J$ ${input('parcel', 0, 'value', P.value, 'text', 'value')}</label>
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
      <table class="ft"><thead><tr><th>Person</th><th>Person</th><th>Since</th><th>Until (empty if still together)</th><th></th></tr></thead><tbody>
      ${M.partners.map((m, i) => `<tr><td>${personSelect(m.a, 'a', i, 'partners')}</td><td>${personSelect(m.b, 'b', i, 'partners')}</td>
        <td>${input('partners', i, 'from', m.from, 'date', 'since')}</td><td>${input('partners', i, 'to', m.to || '', 'date', 'until')}</td><td>${del('partners', i)}</td></tr>`).join('')}
      </tbody></table><button class="add" data-add="partners">Add a couple</button></fieldset>
    <div class="actions"><button class="go" id="mine-go">Work out the shares</button>
      <button class="add" id="mine-example">Fill in an invented example</button>
      <button class="add" id="mine-clear">Clear</button> <span class="small muted" id="mine-saved"></span></div>`;
  for (const el of document.querySelectorAll('#mine-form [data-f]')) {
    el.onchange = () => {
      const { list, i, f } = el.dataset, v = el.type === 'checkbox' ? el.checked : el.value;
      if (list === 'asOf') M.asOf = v; else if (list === 'parcel') M.parcel[f] = v; else if (list === 'scope') M.scope[f] = v; else M[list][+i][f] = v;
      save();
      if (list === 'people' && f === 'name') drawForm();
    };
  }
  for (const b of document.querySelectorAll('#mine-form [data-add]')) {
    b.onclick = () => {
      const l = b.dataset.add;
      M[l].push(l === 'people' ? { id: newId(), name: '', born: '', died: '', will: false, unknown: false }
        : l === 'links' ? { child: '', parent: '', kind: 'birth' } : { a: '', b: '', from: '', to: '' });
      save(); drawForm();
    };
  }
  for (const b of document.querySelectorAll('#mine-form [data-del]')) b.onclick = () => { M[b.dataset.del].splice(+b.dataset.i, 1); save(); drawForm(); };
  $('#mine-go').onclick = () => work();
  $('#mine-example').onclick = () => { M = { ...blank(), ...JSON.parse(JSON.stringify(EXAMPLE)) }; save(); drawForm(); work(); };
  $('#mine-clear').onclick = () => { M = blank(); save(); drawForm(); $('#mine-out').innerHTML = ''; };
}

// The checks a person can fix in the form. Each problem names the entry to fix: the section, the row and the person.
const LIST_WORDS = { people: 'People', links: 'Children', marriages: 'Marriages', partners: 'Lived together' };
const CENTS = /^\d+(\.\d{1,2})?$/;
function problems() {
  const out = [], P = M.parcel, ids = new Set(M.people.map((p) => p.id));
  const person = (id) => M.people.find((p) => p.id === id) || {};
  const say = (where, i, text) => out.push({ where, i, text });
  for (const [k] of SCOPE.filter(([k]) => k !== 'more')) {
    if (M.scope && M.scope[k]) say('scope', 0, k === 'gifts'
      ? 'Gifts made in life and counted against a share are not handled here (N2 in the rules file). These shares cannot be worked out with this page.'
      : 'A child born after a parent died is not handled here (N8 in the rules file). These shares cannot be worked out with this page.');
  }
  if (!P.first || !ids.has(P.first)) say('parcel', 0, 'Pick the first owner of the land.');
  if (!P.from) say('parcel', 0, 'Give the day the first owner got the land.');
  if (!CENTS.test(String(P.value).trim()) || !(+P.value > 0)) say('parcel', 0, 'Give the value of the land in J$, such as 2000000 or 2000000.50.');
  if (!M.asOf) say('parcel', 0, 'Give the day to work the shares out for.');
  if (P.from && M.asOf && P.from > M.asOf) say('parcel', 0, 'The day the first owner got the land is after the day to work the shares out for.');
  const fo = person(P.first);
  if (P.from && fo.died && fo.died < P.from) say('parcel', 0, `${fo.name} died ${ctx.nice(fo.died)}, before the day the land was got (${ctx.nice(P.from)}).`);
  if (P.from && fo.born && fo.born > P.from) say('parcel', 0, `${fo.name} was born after the day the land was got.`);
  M.people.forEach((p, i) => {
    if (!p.name) say('people', i, 'This person has no name.');
    if (!p.born) say('people', i, 'Give the birth date.');
    if (p.died && p.born && p.died < p.born) say('people', i, 'The death date is before the birth date.');
  });
  const seen = new Set(), parents = {};
  const up = (x, goal, guard = 0) => guard < 99 && (parents[x] || []).some((q) => q === goal || up(q, goal, guard + 1));
  M.links.forEach((l, i) => {
    if (!ids.has(l.child) || !ids.has(l.parent) || l.child === l.parent) { say('links', i, 'Pick a child and a different parent.'); return; }
    const key = `${l.child}|${l.parent}`;
    if (seen.has(key)) { say('links', i, `This link is given twice: ${person(l.child).name}, child of ${person(l.parent).name}.`); return; }
    seen.add(key);
    if (up(l.parent, l.child)) say('links', i, `This makes ${person(l.child).name} their own ancestor.`);
    (parents[l.child] ||= []).push(l.parent);
    if (parents[l.child].length > 2) say('links', i, `${person(l.child).name} has more than two parents.`);
    const c = person(l.child), q = person(l.parent);
    if (c.born && q.born && c.born <= q.born) say('links', i, `${c.name} is born before their parent ${q.name}.`);
  });
  // A marriage or a couple must start inside both lives. A marriage ends at a divorce or at the first death.
  const inLives = (where, m, i) => {
    for (const x of [person(m.a), person(m.b)]) {
      if (x.born && m.from < x.born) say(where, i, `${x.name} was born ${ctx.nice(x.born)}, after this starts.`);
      if (x.died && m.from > x.died) say(where, i, `${x.name} died ${ctx.nice(x.died)}, before this starts.`);
    }
  };
  const endOf = (m) => [m.to, person(m.a).died, person(m.b).died].filter(Boolean).sort()[0] || '';
  M.marriages.forEach((m, i) => {
    if (!ids.has(m.a) || !ids.has(m.b) || m.a === m.b || !m.from) { say('marriages', i, 'A marriage needs two people and a start date.'); return; }
    if (m.to && m.to < m.from) say('marriages', i, 'The divorce is before the marriage.');
    inLives('marriages', m, i);
    M.marriages.slice(0, i).forEach((o, j) => {
      const both = [m.a, m.b].filter((x) => x === o.a || x === o.b);
      const eo = endOf(o), em = endOf(m);
      const overlap = (!eo || eo > m.from) && (!em || em > o.from);
      if (both.length === 2) say('marriages', i, `The same marriage is given twice (rows ${j + 1} and ${i + 1}).`);
      else if (both.length === 1 && overlap) say('marriages', i, `${person(both[0]).name} is married to two people at once (rows ${j + 1} and ${i + 1}).`);
    });
  });
  M.partners.forEach((m, i) => {
    if (!ids.has(m.a) || !ids.has(m.b) || m.a === m.b || !m.from) { say('partners', i, 'A couple needs two people and a start date.'); return; }
    if (m.to && m.to < m.from) say('partners', i, 'It ends before it starts.');
    inLives('partners', m, i);
    M.partners.slice(0, i).forEach((o, j) => {
      if ([m.a, m.b].every((x) => x === o.a || x === o.b)) say('partners', i, `The same couple is given twice (rows ${j + 1} and ${i + 1}).`);
    });
  });
  // s.2(2)(a): "only one such person shall be so regarded". With more than one partner who could count, this page cannot choose.
  const aliveOn = (x, day) => (!x.born || x.born <= day) && (!x.died || x.died > day);
  for (const d of M.people.filter((x) => x.died)) {
    const day = d.died;
    const wed = M.marriages.some((m) => (m.a === d.id || m.b === d.id) && m.from && m.from <= day && (!endOf(m) || endOf(m) >= day)
      && aliveOn(person(m.a === d.id ? m.b : m.a), day));
    if (wed) continue;
    const rows = M.partners.map((m, i) => ({ m, i, q: m.a === d.id ? m.b : m.b === d.id ? m.a : null }))
      .filter(({ m, q }) => q && aliveOn(person(q), day) && m.from && m.from <= yearsBefore(day, 5) && (!m.to || m.to >= day));
    const who = [...new Set(rows.map((r) => r.q))];
    if (who.length > 1) say('partners', rows[rows.length - 1].i, `${d.name} had more than one partner who could count as the spouse at the death (${who.map((q) => person(q).name).join(', ')}). The Act regards only one (s.2(2)(a)), and this page cannot choose: not handled (N12).`);
  }
  const keys = new Set();
  return out.filter((p) => { const k = `${p.where}|${p.i}|${p.text}`; return !keys.has(k) && keys.add(k); });
}
function problemWhere(p) {
  if (p.where === 'scope') return 'Before you start';
  if (p.where === 'parcel') return 'The land';
  const row = M[p.where][p.i] || {};
  const who = p.where === 'people' ? row.name : p.where === 'links' ? nameOf(row.child) : '';
  return `${LIST_WORDS[p.where]}, row ${p.i + 1}${who ? ` (${who})` : ''}`;
}
function markProblems(list) {
  for (const el of document.querySelectorAll('#mine-form .bad')) el.classList.remove('bad');
  for (const p of list) {
    const el = p.where === 'scope' || p.where === 'parcel' ? $(`#mine-form [data-where="${p.where}"]`)
      : ($(`#mine-form [data-list="${p.where}"][data-i="${p.i}"]`) || {}).closest?.('tr');
    if (el) el.classList.add('bad');
  }
}
const toMoney = (v) => { const [w, c = ''] = String(v).trim().split('.'); return new Fr(BigInt(w + c.padEnd(2, '0')), 100n); };

function family() {
  const people = {};
  for (const p of M.people) {
    // A death after the "as of" day has not happened yet on that day.
    const died = p.died && p.died <= M.asOf ? p.died : null;
    people[p.id] = { given: p.name, family: '', born: p.born, died, will: !!p.will, died_unknown: !!p.unknown && !died };
  }
  return { as_of: M.asOf, people, children: M.links.map((l) => [l.child, l.parent, l.kind]),
    marriages: M.marriages.map((m) => [m.a, m.b, m.from, m.to || null]), partners: M.partners.map((m) => [m.a, m.b, m.from, m.to || null]),
    parcels: { land: { value: toMoney(M.parcel.value) } }, first_held: [[M.parcel.first, 'land', M.parcel.from]] };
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
  for (const [a, b, f, u] of fam.partners) rel(a, 'Person', 'LIVED_WITH', b, 'Person', ` {from: ${dt(f)}, to: ${dt(u)}}`);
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

// What can prove each paper, and where it comes from: from the saved AGD pages in docs/law (read 3 Dec 2026).
const PROOF = {
  'death-certificate': 'Proof of death: a certified copy of the Death Certificate, or an Affidavit in Proof of Death made by a person who knew the deceased and attended the funeral. Death, birth and marriage certificates come from the Registrar General\'s Department, Twickenham Park, St. Catherine. A photocopy signed by a Justice of the Peace is not accepted.',
  'birth-certificate': 'Proof of the parent: a certified copy of the Birth Certificate with the parent\'s name on it. If the father\'s name is not on it: a Declaration of Paternity, an Affiliation Order or a Maintenance Order from the Court. Certificates come from the Registrar General\'s Department.',
  'marriage-certificate': 'A certified copy of the Marriage Certificate, from the Registrar General\'s Department.',
  'court-order-spouse': 'A Declaration from the Court that this person is the spouse. It needs five years living together right before the death, both single. Until then, every share of that death can change.',
  title: 'The Original Duplicate Certificate of Title for registered land. Where no title was issued: purchase receipts and the agreement for sale, a conveyance, a deed of gift or an indenture.',
};
const AGD_ESTATES = 'https://agd.gov.jm/agd-services/administration-of-estates/';
const jd = (f) => { const c = f.n * 100n / f.d; return 'J$' + (Number(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100n ? 2 : 0 }); };
// Each death that split the land is its own estate. Its value here is the part of this land the person held, times the land's value.
function whereToGo(shares, value) {
  const dead = [...new Set(shares.map((s) => s.on_death_of).filter(Boolean))];
  const items = dead.map((d) => {
    const died = (M.people.find((p) => p.id === d) || {}).died;
    const part = shares.filter((s) => s.holder === d && s.until === died).reduce((a, s) => a.add(new Fr(s.num, s.den)), new Fr(0));
    const v = part.mul(value);
    const court = v.cmp(new Fr(1500000)) <= 0 ? 'the Resident Magistrate\'s Court of the parish where the deceased last lived (estates of J$1,500,000 or less)'
      : v.cmp(new Fr(3000000)) > 0 ? 'the Supreme Court (estates over J$3,000,000)'
      : `court needs confirmation: the saved page names no court for an estate between J$1,500,000 and J$3,000,000 (<a href="${AGD_ESTATES}">${AGD_ESTATES.replace('https://', '')}</a>)`;
    return { died, html: `<li>Estate of ${esc(nameOf(d))} (died ${ctx.nice(died)}), ${jd(v)} of this land: ${court}.</li>` };
  }).sort((a, b) => (a.died < b.died ? -1 : 1));
  return `<h4>Where to go</h4><p class="small">A grant of Letters of Administration is needed for each estate. Each value below is only the part of this
    land that person held, with no other property, debts or costs.</p><ul class="small">${items.map((x) => x.html).join('') || '<li>No death has split this land yet.</li>'}</ul>
    <p class="small">When a beneficiary is under 18, the Administrator-General's Department (agd.gov.jm) is the one named to run the estate, and anyone
    else needs an Order of the Court to do it. These words are from the Department's own pages, saved with this page (<a href="${AGD_ESTATES}">${AGD_ESTATES.replace('https://', '')}</a>).</p>`;
}

async function work() {
  const out = $('#mine-out');
  try { await workInner(out); } catch (e) {
    out.innerHTML = `<div class="problems"><b>This could not be worked out.</b> ${esc(e.message || e)}. Check the entries above. Nothing was sent anywhere.</div>`;
    out.dataset.done = String(Date.now());
  }
}
async function workInner(out) {
  const bad = problems();
  markProblems(bad);
  if (bad.length) {
    out.innerHTML = `<div class="problems"><b>Fix these first:</b><ul>${bad.map((b) => `<li><b>${esc(problemWhere(b))}:</b> ${esc(b.text)}</li>`).join('')}</ul></div>`;
    out.dataset.done = String(Date.now());
    return;
  }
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
  const rank = (id) => M.people.findIndex((p) => p.id === id);
  const blocks = (name) => {
    const g = gaps.find((x) => x.paper === name) || { holders: [], blocked_shares: [] };
    const by = new Map();
    g.blocked_shares.forEach((sh, k) => {
      const r = rows.find((x) => x.share === sh);
      if (r) by.set(g.holders[k], (by.get(g.holders[k]) || new Fr(0)).add(new Fr(r.num, r.den)));
    });
    return [...by].sort((a, b) => rank(a[0]) - rank(b[0]));
  };
  const groups = { held: [], missing: [], unknown: [] };
  for (const p of papers) groups[status(p.name)].push(p);
  const paperRow = (p) => `<li><span>${paperWords(p.name)}</span>
    <select data-paper="${esc(p.name)}" aria-label="status">${['held', 'missing', 'unknown'].map((s) => `<option value="${s}"${status(p.name) === s ? ' selected' : ''}>${{ held: 'we have it', missing: 'missing', unknown: 'not sure' }[s]}</option>`).join('')}</select>
    ${status(p.name) === 'held' || !blocks(p.name).length ? '' : `<br><span class="small muted">Blocks: ${blocks(p.name).map(([h, f]) => `${esc(nameOf(h))} ${f}`).join(', ')}</span>`}
    ${status(p.name) === 'held' ? '' : `<br><span class="small proof">${esc(PROOF[kindOf(p.name)])}</span>`}</li>`;
  out.innerHTML = `
    <h3>Modeled shares of ${esc(M.parcel.title || 'the land')} as of ${nice(M.asOf)}</h3>
    <p class="small muted">Assumption: the land is the whole estate, worth J$${Number(M.parcel.value).toLocaleString('en-US', { minimumFractionDigits: +M.parcel.value % 1 ? 2 : 0 })}, with no debts or costs.
      Worked out by the rules in this page, from what you typed. Information to help you prepare. Not legal advice.</p>
    ${M.scope && M.scope.more ? '<p class="problems small">You said a person who died left other property, money or debts. The spouse\'s first sum is counted on the whole net estate, so these shares can be wrong for that death.</p>' : ''}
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
      ${whereToGo(shares, toMoney(M.parcel.value))}
    </div>
    <div class="actions"><button class="go" id="mine-print">Print the shares and the list</button></div>`;
  for (const s of document.querySelectorAll('#mine-out [data-paper]')) s.onchange = () => { M.papers[s.dataset.paper] = s.value; save(); work(); };
  $('#mine-print').onclick = () => { document.body.classList.add('printing-mine'); window.print(); document.body.classList.remove('printing-mine'); };
  out.dataset.done = String(Date.now());
}

export function setupMine(c) {
  ctx = c;
  // Used by the page tests: fill the form with a family, work it out, and read what the page says.
  window.heir.example = () => ({ ...blank(), ...JSON.parse(JSON.stringify(EXAMPLE)) });
  window.heir.mine = async (m) => {
    M = { ...blank(), ...JSON.parse(JSON.stringify(m)) }; drawForm(); await work();
    return { text: $('#mine-out').textContent.replace(/\s+/g, ' '), marked: document.querySelectorAll('#mine-form .bad').length };
  };
  load();
  drawForm();
  save();
  if (M.people.length) work().catch(() => {});
}
