// The law engine for the page's own form, line for line the same as heir_line/engine.py and heir_line/timeline.py.
// tests/test_engine_js.py runs every worked law case and the whole demo family through both and needs the same
// answer from each. Fractions are exact (BigInt). Never a float. Rules: docs/law/RULES.md.

// ---------- exact fractions ----------
const big = (x) => BigInt(x);
const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
export class Fr {
  constructor(n, d = 1n) {
    n = big(n); d = big(d);
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d) || 1n;
    this.n = n / g; this.d = d / g;
  }
  add(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Fr(this.n * o.n, this.d * o.d); }
  div(o) { return new Fr(this.n * o.d, this.d * o.n); }
  divInt(k) { return new Fr(this.n, this.d * big(k)); }
  cmp(o) { const x = this.n * o.d - o.n * this.d; return x < 0n ? -1 : x > 0n ? 1 : 0; }
  isZero() { return this.n === 0n; }
  toString() { return this.d === 1n ? String(this.n) : `${this.n}/${this.d}`; }
}
const ZERO = new Fr(0), ONE = new Fr(1);
// A value in J$: a whole number, or an exact fraction (the form passes cents as n/100).
export const money = (v) => (v instanceof Fr ? v : new Fr(v));

// ---------- the rule set (the same constants as engine.py) ----------
export const APPLIES_FROM = '2015-01-01';     // JM-TEXT-DATE
const ACT_START = '1937-06-01';               // s.3(1)
const SPOUSE_FLOOR = new Fr(10000);           // Item 1(b)
export const CROWN = 'the-crown';             // Item 5
export const MARK_OLD = 'the law in force then was not read';
export const MARK_WILL = 'follows a will: read the will';
export const MARK_COURT = 'needs a Court order declaring the surviving spouse';
export const MARK_COURT_OTHER = 'depends on a Court order declaring the surviving spouse: without it, this share is larger';
export const MARK_COURT_LINE = 'came through a share that depends on a Court order declaring the surviving spouse';
export const MARK_CHILD_DIED = 'died under 18 and unmarried: not handled (N3); not split';
export const MARK_TWO_PARTNERS = 'more than one partner could count as the spouse, and the Act regards only one (s.2(2)(a), N12); not split';
export const MARK_ONE_PARENT = 'one parent is not in this record: whole and half blood cannot be told apart (N10); not split';
export const MARK_UNKNOWN = 'no known death date: nobody knows if this person is alive';

export function yearsBefore(day, n) {
  const [y, m, d] = day.split('-');
  const out = `${String(+y - n).padStart(4, '0')}-${m}-${d}`;
  return m === '02' && d === '29' ? out.slice(0, 8) + '28' : out;
}

export class Family {
  constructor(f) {
    this.people = f.people;
    this.parents = {}; this.kids = {}; this.kind = {};
    for (const link of f.children || []) {
      const [child, parent] = link;
      this.kind[`${child}|${parent}`] = link.length > 2 && link[2] ? link[2] : 'birth';
      (this.parents[child] ||= []).push(parent);
      (this.kids[parent] ||= []).push(child);
    }
    this.marriages = (f.marriages || []).map((m) => [m[0], m[1], m[2] || null, m.length > 3 ? m[3] || null : null]);
    this.partners = (f.partners || []).map((p) => [p[0], p[1], p[2] || null, p.length > 3 ? p[3] || null : null]);
  }
  born(p) { return this.people[p].born || null; }
  died(p) { return this.people[p].died || null; }
  alive(p, day) { const b = this.born(p), x = this.died(p); return (b === null || b <= day) && (x === null || x > day); }
  marriedOn(p, day) {
    const out = [];
    for (const [a, b, start, end] of this.marriages) {
      if ((p === a || p === b) && (start === null || start <= day) && (end === null || end > day)) out.push(a === p ? b : a);
    }
    return out;
  }
  spouse(p, day) {                                   // JM-SPOUSE-DEF
    const wed = this.marriedOn(p, day).filter((s) => this.alive(s, day));
    if (wed.length) return [wed[0], false];
    const found = [];
    for (const [a, b, start, end] of this.partners) {
      if (p !== a && p !== b) continue;
      const q = a === p ? b : a;
      if (!this.alive(q, day) || start === null || start > yearsBefore(day, 5)) continue;
      if (end !== null && end < day) continue;       // s.2(1): "immediately preceding the date of his death"
      if (this.marriedOn(q, day).filter((s) => this.alive(s, day)).length) continue;
      if (!found.includes(q)) found.push(q);        // the same couple given twice is one partner
    }
    if (found.length === 1) return [found[0], true];
    return [null, found.length ? 'many' : false];   // s.2(2)(a): "only one such person shall be so regarded
  }
  hasLineAlive(p, day) { return (this.kids[p] || []).some((c) => this.alive(c, day) || this.hasLineAlive(c, day)); }
  stocks(members, day) {
    return members.filter((m) => this.alive(m, day) || (this.died(m) && this.died(m) <= day && this.hasLineAlive(m, day)));
  }
  downTheLine(member, part, day, out) {
    if (this.alive(member, day)) { out.set(member, (out.get(member) || ZERO).add(part)); return; }
    const kids = this.stocks(this.kids[member] || [], day);
    for (const k of kids) this.downTheLine(k, part.divInt(kids.length), day, out);
  }
  siblings(p, whole) {
    const mine = new Set(this.parents[p] || []);
    const out = [];
    for (const parent of mine) {
      for (const s of this.kids[parent] || []) {
        if (s === p || out.includes(s)) continue;
        const shared = (this.parents[s] || []).filter((x) => mine.has(x));
        if ((shared.length === 2) === whole && mine.size === 2) out.push(s);
      }
    }
    return out.sort();
  }
}

const sortedUnique = (xs) => [...new Set(xs)].sort();

// Split one dead person's estate (worth `value` J$ in all) among the heirs: {parts: Map, rules: Map, marks: []}.
export function splitEstate(family, dead, day, value) {
  const f = family instanceof Family ? family : new Family(family);
  if (f.people[dead].will) return { parts: new Map(), rules: new Map(), marks: [MARK_WILL] };
  if (day <= ACT_START || day < APPLIES_FROM) return { parts: new Map(), rules: new Map(), marks: [MARK_OLD] };
  const born = f.born(dead);
  if (born && yearsBefore(day, 18) < born && !f.marriages.some((m) => (m[0] === dead || m[1] === dead) && (m[2] === null || m[2] <= day))) {
    return { parts: new Map(), rules: new Map(), marks: [MARK_CHILD_DIED] };
  }
  const parts = new Map(), rules = new Map(), marks = [];
  const give = (heir, part, ids) => {
    if (part.isZero()) return;
    parts.set(heir, (parts.get(heir) || ZERO).add(part));
    if (!rules.has(heir)) rules.set(heir, []);
    for (const r of ids) if (!rules.get(heir).includes(r)) rules.get(heir).push(r);
  };
  const giveStocks = (members, part, ids) => {
    for (const m of members) {
      const got = new Map();
      f.downTheLine(m, part.divInt(members.length), day, got);
      const own = ids.concat(f.kind[`${m}|${dead}`] === 'adopted' ? ['JM-ISSUE-DEF'] : []);
      for (const [heir, p] of got) give(heir, p, own);
    }
  };
  const [spouse, byPartner] = f.spouse(dead, day);
  if (byPartner === 'many') return { parts: new Map(), rules: new Map(), marks: [MARK_TWO_PARTNERS] };   // N12
  const issue = f.stocks(f.kids[dead] || [], day);
  const parents = (f.parents[dead] || []).filter((p) => f.alive(p, day));
  const issueIds = ['JM-ISSUE'];
  if (spouse) {
    const spIds = ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE'].concat(byPartner ? ['JM-SPOUSE-DEF'] : []);
    const v = new Fr(value.n, value.d);
    const tenth = v.divInt(10);
    let first = (SPOUSE_FLOOR.cmp(tenth) >= 0 ? SPOUSE_FLOOR : tenth).div(v);      // Item 1(b)
    if (first.cmp(ONE) > 0) first = ONE;
    const residue = ONE.sub(first);
    if (issue.length) {
      const deadFirst = issue.some((k) => !f.alive(k, day));
      const mine = issue.length === 1 ? new Fr(2, 3) : new Fr(1, 2);             // Item 1(d)(ii), s.4(5)
      give(spouse, first.add(residue.mul(mine)), spIds.concat(deadFirst ? ['JM-S4-5'] : []));
      giveStocks(issue, residue.mul(ONE.sub(mine)), issueIds.concat(deadFirst ? ['JM-S4-5'] : []));
    } else if (parents.length) {
      give(spouse, first.add(residue.mul(new Fr(2, 3))), spIds);                    // Item 1(d)(iii)
      for (const p of parents) give(p, residue.mul(new Fr(1, 3)).divInt(parents.length), ['JM-PARENTS']);
    } else {
      give(spouse, ONE, spIds);                                                     // Item 1(d)(i)
    }
    if (byPartner) {
      marks.push(`${spouse}: ${MARK_COURT}`);
      for (const h of [...parts.keys()].sort()) if (h !== spouse) marks.push(`${h}: ${MARK_COURT_OTHER}`);
    }
  } else if (issue.length) {
    giveStocks(issue, ONE, issueIds);                                               // Item 2(a)
  } else if (parents.length) {
    for (const p of parents) give(p, new Fr(1, parents.length), ['JM-PARENTS']);   // Item 3(a)
  } else if ((f.parents[dead] || []).length === 1 && (f.kids[f.parents[dead][0]] || []).some((k) => k !== dead)) {
    return { parts: new Map(), rules: new Map(), marks: [MARK_ONE_PARENT] };       // N10
  } else {
    others(f, dead, day, give, giveStocks, marks);
  }
  for (const heir of parts.keys()) {
    const b = f.people[heir] ? f.born(heir) : null;
    if (b && yearsBefore(day, 18) < b) marks.push(`${heir}: under 18 at the death: held on trust until 18 (JM-MINOR)`);
  }
  return { parts, rules, marks };
}

function others(f, dead, day, give, giveStocks, marks) {
  for (const whole of [true, false]) {                                              // Item 4(1)(a), (b)
    const s = f.stocks(f.siblings(dead, whole), day);
    if (s.length) { giveStocks(s, ONE, [whole ? 'JM-OTHERS-A' : 'JM-OTHERS-B']); return; }
  }
  const grand = sortedUnique((f.parents[dead] || []).flatMap((p) => f.parents[p] || [])).filter((g) => f.alive(g, day));
  if (grand.length) { for (const g of grand) give(g, new Fr(1, grand.length), ['JM-OTHERS-C']); return; }   // (c)
  for (const whole of [true, false]) {                                              // (d), (e)
    const uncles = sortedUnique((f.parents[dead] || []).flatMap((p) => f.siblings(p, whole)));
    const s = f.stocks(uncles, day);
    if (s.length) { giveStocks(s, ONE, [whole ? 'JM-OTHERS-D' : 'JM-OTHERS-E']); return; }
  }
  give(CROWN, ONE, ['JM-CROWN']);                                                   // Item 5
  marks.push(`${CROWN}: no relative of ${dead} is in this record; the Crown takes only if none exists (Item 5)`);
}

// ---------- the walk over deaths (timeline.py) ----------
export const paperName = (kind, ...who) => `${kind}-${who.join('-')}`;

function kinPath(f, a, b) {
  const seen = new Map([[a, null]]), queue = [a];
  while (queue.length) {
    const x = queue.shift();
    if (x === b) break;
    for (const y of (f.parents[x] || []).concat(f.kids[x] || [])) if (!seen.has(y)) { seen.set(y, x); queue.push(y); }
  }
  if (!seen.has(b)) return [];
  const path = [];
  let x = seen.get(b);
  while (x !== null && x !== a) { path.push(x); x = seen.get(x); }
  return path.reverse();
}

function papersFor(f, family, dead, heir, ruleIds) {
  const need = [paperName('death-certificate', dead)];
  if (heir === CROWN) return need;
  if (ruleIds.includes('JM-SPOUSE-SUM')) {
    if (ruleIds.includes('JM-SPOUSE-DEF')) need.push(paperName('court-order-spouse', heir));
    else {
      const pair = family.marriages.find((m) => new Set([m[0], m[1]]).has(dead) && new Set([m[0], m[1]]).has(heir));
      need.push(paperName('marriage-certificate', pair[0], pair[1]));
    }
    return need;
  }
  if (ruleIds.includes('JM-PARENTS')) return need.concat([paperName('birth-certificate', dead)]);
  for (const x of kinPath(f, dead, heir)) {
    if (f.died(x) || f.people[x].died_unknown) need.push(paperName('death-certificate', x));
    need.push(paperName('birth-certificate', x));
  }
  need.push(paperName('birth-certificate', heir));
  if (ruleIds.some((r) => r.startsWith('JM-OTHERS'))) need.push(paperName('birth-certificate', dead));
  return [...new Set(need)];
}

// Every share, past and present: plain rows like timeline.run's.
export function run(family) {
  const f = new Family(family);
  const shares = [];
  let n = 0;
  const add = (parcel, holder, frac, start, cameFrom = null, onDeathOf = null, rules = [], marks = [], needs = []) => {
    n += 1;
    const s = { name: `${parcel}-${String(n).padStart(3, '0')}`, parcel, holder, num: frac.n, den: frac.d, from: start, until: null,
      came_from: cameFrom, on_death_of: onDeathOf, rules: [...rules], marks: [...marks], needs: [...needs] };
    shares.push(s);
    return s;
  };
  for (const [person, parcel, start] of family.first_held) add(parcel, person, ONE, start, null, null, [], [], [paperName('title', parcel)]);
  const deaths = Object.entries(family.people).filter(([, p]) => p.died).map(([name, p]) => [p.died, name])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const days = deaths.map((x) => x[0]);
  for (const [day, dead] of deaths) {
    const mine = shares.filter((s) => s.holder === dead && s.until === null);
    if (!mine.length) continue;
    if (days.filter((x) => x === day).length > 1) {
      for (const s of mine) s.marks.push('two deaths on the same day: who survived whom is not handled (N6)');
      continue;
    }
    // One estate per death (Item 1(b), "the net value of the estate"): add up every share first, split once.
    const value = mine.reduce((a, s) => a.add(money(family.parcels[s.parcel].value).mul(new Fr(s.num, s.den))), ZERO);
    const cut = splitEstate(f, dead, day, value);
    if (!cut.parts.size) {
      for (const s of mine) for (const m of cut.marks) if (!s.marks.includes(m)) s.marks.push(m);
      continue;
    }
    // A partner's spouse share needs a Court order; every other share of this death depends on the same order.
    const order = [...cut.parts.keys()].sort().filter((h) => cut.rules.get(h).includes('JM-SPOUSE-DEF')).map((h) => paperName('court-order-spouse', h));
    for (const s of mine) {
      const frac = new Fr(s.num, s.den);
      s.until = day;
      const line = s.marks.some((m) => m.includes('Court order')) ? [MARK_COURT_LINE] : [];
      for (const heir of [...cut.parts.keys()].sort()) {
        const marks = cut.marks.filter((m) => m.startsWith(heir + ': ') && !m.includes('under 18 at the death')).map((m) => m.split(': ').slice(1).join(': '));
        if (!marks.some((x) => x.includes('Court order'))) marks.push(...line);
        const needs = [...new Set(papersFor(f, family, dead, heir, cut.rules.get(heir)).concat(order))];
        add(s.parcel, heir, frac.mul(cut.parts.get(heir)), day, s.name, dead, cut.rules.get(heir), marks, needs);
      }
    }
  }
  const asOf = family.as_of;
  for (const s of shares) {
    if (s.until === null && family.people[s.holder]) {
      const p = family.people[s.holder];
      if (p.died_unknown && !s.marks.includes(MARK_UNKNOWN)) s.marks.push(MARK_UNKNOWN);
      const b = p.born || null;
      if (b && !p.died && yearsBefore(asOf, 18) < b) s.marks.push('under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)');
    }
  }
  return shares;
}

export const KINDS = ['death-certificate', 'birth-certificate', 'marriage-certificate', 'court-order-spouse', 'title'];
export const kindOf = (name) => KINDS.find((k) => name.startsWith(k + '-'));
export function allPapers(shares) { return [...new Set(shares.flatMap((s) => s.needs))].sort().map((name) => ({ name, kind: kindOf(name) })); }
