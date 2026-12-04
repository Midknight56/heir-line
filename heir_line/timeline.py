"""Walk the deaths in date order and cut each held share by the law engine. Also work out the papers each share needs.

The output is plain data. store.py writes it into the graph as Share nodes.
"""
from datetime import date as Date
from fractions import Fraction

from . import engine
from .engine import Family, d, years_before

MARK_UNKNOWN = 'no known death date: nobody knows if this person is alive'


def paper_name(kind, *who):
    return f'{kind}-' + '-'.join(who)


def kin_path(f, a, b):
    """People strictly between a and b on the shortest parent or child path (both ways). Empty if direct."""
    seen, queue = {a: None}, [a]
    while queue:
        x = queue.pop(0)
        if x == b:
            break
        for y in f.parents.get(x, []) + f.kids.get(x, []):
            if y not in seen:
                seen[y] = x
                queue.append(y)
    if b not in seen:
        return []
    path, x = [], seen[b]
    while x is not None and x != a:
        path.append(x)
        x = seen[x]
    return list(reversed(path))


def papers_for(f, family, dead, heir, rule_ids):
    """The papers that prove one step: `heir` took from `dead` (docs/law/RULES.md, JM-PAPERS)."""
    need = [paper_name('death-certificate', dead)]
    if heir == engine.CROWN:
        return need
    if 'JM-SPOUSE-SUM' in rule_ids:
        if 'JM-SPOUSE-DEF' in rule_ids:
            need.append(paper_name('court-order-spouse', heir))
        else:
            pair = next((m for m in family['marriages'] if {m[0], m[1]} == {dead, heir}), None)
            need.append(paper_name('marriage-certificate', pair[0], pair[1]))
        return need
    if 'JM-PARENTS' in rule_ids:
        return need + [paper_name('birth-certificate', dead)]
    for x in kin_path(f, dead, heir):
        if f.died(x) or f.people[x].get('died_unknown'):
            need.append(paper_name('death-certificate', x))
        need.append(paper_name('birth-certificate', x))
    need.append(paper_name('birth-certificate', heir))
    if any(r.startswith('JM-OTHERS') for r in rule_ids):
        need.append(paper_name('birth-certificate', dead))
    return list(dict.fromkeys(need))


def run(family, extra_death=None):
    """All shares, past and present. extra_death = (person, 'YYYY-MM-DD') for a what-if."""
    if extra_death:
        family = {**family, 'people': {**family['people']}}
        who, day = extra_death
        family['people'][who] = {**family['people'][who], 'died': day, 'died_unknown': False}
    f = Family(family)
    shares, n = [], [0]

    def new(parcel, holder, frac, start, came_from=None, on_death_of=None, rules=(), marks=(), needs=()):
        n[0] += 1
        s = {'name': f'{parcel}-{n[0]:03d}', 'parcel': parcel, 'holder': holder, 'num': frac.numerator,
             'den': frac.denominator, 'from': str(start), 'until': None, 'came_from': came_from,
             'on_death_of': on_death_of, 'rules': list(rules), 'marks': list(marks), 'needs': list(needs)}
        shares.append(s)
        return s

    for person, parcel, start in family['first_held']:
        new(parcel, person, Fraction(1), start, needs=[paper_name('title', parcel)])

    deaths = sorted((d(p['died']), name) for name, p in family['people'].items() if p.get('died'))
    days = [x for x, _ in deaths]
    for day, dead in deaths:
        mine = [s for s in shares if s['holder'] == dead and s['until'] is None]
        if not mine:
            continue
        if days.count(day) > 1:
            for s in mine:
                s['marks'].append('two deaths on the same day: who survived whom is not handled (N6)')
            continue
        # One estate per death: Item 1(b) speaks of "the net value of the estate". Every share the dead person held,
        # on every parcel, is added up first; the split is worked out once and each share is cut by it.
        value = sum((Fraction(family['parcels'][s['parcel']]['value']) * Fraction(s['num'], s['den']) for s in mine),
                    Fraction(0))
        cut = engine.split_estate(f, dead, day, value)
        if not cut.parts:
            for s in mine:
                s['marks'] += [m for m in cut.marks if m not in s['marks']]
            continue
        # A partner's spouse share needs a Court order; every other share of this death depends on the same order.
        order = [paper_name('court-order-spouse', h) for h in sorted(cut.parts) if 'JM-SPOUSE-DEF' in cut.rules[h]]
        for s in mine:
            frac = Fraction(s['num'], s['den'])
            s['until'] = str(day)
            line = [engine.MARK_COURT_LINE] if any('Court order' in m for m in s['marks']) else []
            for heir in sorted(cut.parts):
                marks = [m.split(': ', 1)[1] for m in cut.marks if m.startswith(heir + ': ') and 'under 18 at the death' not in m]
                marks += [m for m in line if not any('Court order' in x for x in marks)]
                needs = papers_for(f, family, dead, heir, cut.rules[heir])
                new(s['parcel'], heir, frac * cut.parts[heir], day, s['name'], dead, cut.rules[heir], marks,
                    list(dict.fromkeys(needs + order)))

    as_of = d(family['as_of'])
    for s in shares:
        if s['until'] is None and s['holder'] in family['people']:
            p = family['people'][s['holder']]
            if p.get('died_unknown') and MARK_UNKNOWN not in s['marks']:
                s['marks'].append(MARK_UNKNOWN)
            b = d(p.get('born'))
            if b and not p.get('died') and years_before(as_of, 18) < b:
                s['marks'].append('under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)')
    return shares


def held_on(shares, parcel, day):
    day = d(day)
    return [s for s in shares if s['parcel'] == parcel and d(s['from']) <= day
            and (s['until'] is None or d(s['until']) > day)]


def all_papers(family, shares):
    """Every paper any share needs, with held true or false."""
    names = sorted({p for s in shares for p in s['needs']})
    missing = set(family.get('missing', []))
    return [{'name': n, 'kind': kind_of(n), 'held': n not in missing}
            for n in names]


KINDS = ('death-certificate', 'birth-certificate', 'marriage-certificate', 'court-order-spouse', 'title')


def kind_of(name):
    return next(k for k in KINDS if name.startswith(k + '-'))


def about(name):
    """The people or parcel a paper is about."""
    rest = name[len(kind_of(name)) + 1:]
    return rest
