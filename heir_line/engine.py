"""The law engine. The ONE place where shares are worked out. Every rule here is quoted in docs/law/RULES.md.

Fractions are exact (fractions.Fraction). Never a float.
"""
from collections import namedtuple
from datetime import date as Date
from fractions import Fraction
import json
import os

Split = namedtuple('Split', 'parts rules marks')

RULES_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rules_jm.json')
RULESET = json.load(open(RULES_FILE, encoding='utf-8'))
APPLIES_FROM = Date.fromisoformat(RULESET['applies_from'])   # JM-TEXT-DATE
ACT_START = Date(1937, 6, 1)                                # s.3(1): "dying after the 1st June, 1937"
SPOUSE_FLOOR = Fraction(10000)                              # Item 1(b): "ten thousand dollars"
CROWN = 'the-crown'                                         # Item 5

MARK_OLD = 'the law in force then was not read'
MARK_WILL = 'follows a will: read the will'
MARK_COURT = 'needs a Court order declaring the surviving spouse'
MARK_COURT_OTHER = 'depends on a Court order declaring the surviving spouse: without it, this share is larger'
MARK_COURT_LINE = 'came through a share that depends on a Court order declaring the surviving spouse'
MARK_CHILD_DIED = 'died under 18 and unmarried: not handled (N3); not split'
MARK_TWO_PARTNERS = 'more than one partner could count as the spouse, and the Act regards only one (s.2(2)(a), N12); not split'
MARK_ONE_PARENT = 'one parent is not in this record: whole and half blood cannot be told apart (N10); not split'


def d(x):
    if x is None or isinstance(x, Date):
        return x
    return Date.fromisoformat(str(x))


def years_before(day, n):
    try:
        return day.replace(year=day.year - n)
    except ValueError:  # 29 February
        return day.replace(year=day.year - n, day=28)


class Family:
    """Read-only view of the family facts: people, child links, marriages, partners."""

    def __init__(self, f):
        self.people = f['people']
        self.parents, self.kids, self.kind = {}, {}, {}
        for link in f.get('children', []):
            child, parent = link[0], link[1]
            self.kind[(child, parent)] = link[2] if len(link) > 2 else 'birth'
            self.parents.setdefault(child, []).append(parent)
            self.kids.setdefault(parent, []).append(child)
        self.marriages = [(m[0], m[1], d(m[2]), d(m[3]) if len(m) > 3 else None) for m in f.get('marriages', [])]
        self.partners = [(p[0], p[1], d(p[2]), d(p[3]) if len(p) > 3 else None) for p in f.get('partners', [])]

    def born(self, p):
        return d(self.people[p].get('born'))

    def died(self, p):
        return d(self.people[p].get('died'))

    def alive(self, p, day):
        b, x = self.born(p), self.died(p)
        return (b is None or b <= day) and (x is None or x > day)

    def married_on(self, p, day):
        out = []
        for a, b, start, end in self.marriages:
            if p in (a, b) and (start is None or start <= day) and (end is None or end > day):
                out.append(b if a == p else a)
        return out

    def spouse(self, p, day):
        """JM-SPOUSE-DEF. Returns (person or None, came from a partner link)."""
        wed = [s for s in self.married_on(p, day) if self.alive(s, day)]
        if wed:
            return wed[0], False
        # A widow or widower counts as "single" (s.2(1)), so a marriage to someone who died first does not block.
        found = []
        for a, b, start, end in self.partners:
            if p not in (a, b):
                continue
            q = b if a == p else a
            if not self.alive(q, day) or start is None or start > years_before(day, 5):
                continue
            if end is not None and end < day:
                continue                       # s.2(1): the five years must be "immediately preceding" the death
            if [s for s in self.married_on(q, day) if self.alive(s, day)]:
                continue                       # q is married to a living person: not "single"
            if q not in found:                 # the same couple given twice is one partner
                found.append(q)
        if len(found) == 1:                    # s.2(2)(a): "only one such person shall be so regarded"
            return found[0], True
        return (None, 'many') if found else (None, False)

    def has_line_alive(self, p, day):
        return any(self.alive(c, day) or self.has_line_alive(c, day) for c in self.kids.get(p, []))

    def stocks(self, members, day):
        """The members who count as a stock on `day`: alive, or dead first with a line alive (s.5(1)(i), s.5(3))."""
        return [m for m in members if self.alive(m, day) or (self.died(m) and self.died(m) <= day and self.has_line_alive(m, day))]

    def down_the_line(self, member, part, day, out):
        """Give `part` to a stock: the member if alive, else their own stocks, equal shares, through all degrees."""
        if self.alive(member, day):
            out[member] = out.get(member, Fraction(0)) + part
            return
        kids = self.stocks(self.kids.get(member, []), day)
        for k in kids:
            self.down_the_line(k, part / len(kids), day, out)

    def siblings(self, p, whole):
        mine = set(self.parents.get(p, []))
        out = []
        for parent in mine:
            for s in self.kids.get(parent, []):
                if s == p or s in out:
                    continue
                shared = mine & set(self.parents.get(s, []))
                if (len(shared) == 2) == whole and len(mine) == 2:
                    out.append(s)
        return sorted(out)


def split_estate(family, dead, day, value):
    """Split one dead person's estate among the heirs. `value` is the whole estate in J$: every share of land the
    person held on the day, added up (Assumption A1). Item 1(b) is counted once on that total, never per share.

    Returns Split(parts {heir: Fraction of the estate}, rules {heir: [rule ids]}, marks [text]).
    """
    f = family if isinstance(family, Family) else Family(family)
    day = d(day)
    if f.people[dead].get('will'):
        return Split({}, {}, [MARK_WILL])
    if day <= ACT_START or day < APPLIES_FROM:
        return Split({}, {}, [MARK_OLD])
    born = f.born(dead)
    if born and years_before(day, 18) < born and not any(dead in (m[0], m[1]) and (m[2] is None or m[2] <= day)
                                                         for m in f.marriages):
        return Split({}, {}, [MARK_CHILD_DIED])                       # N3: refused before any split
    parts, rules, marks = {}, {}, []

    def give(heir, part, ids):
        if part == 0:
            return
        parts[heir] = parts.get(heir, Fraction(0)) + part
        rules.setdefault(heir, [])
        for r in ids:
            if r not in rules[heir]:
                rules[heir].append(r)

    def give_stocks(members, part, ids):
        for m in members:
            got = {}
            f.down_the_line(m, part / len(members), day, got)
            own = ids + (['JM-ISSUE-DEF'] if f.kind.get((m, dead)) == 'adopted' else [])  # only the adopted child's line
            for heir, p in got.items():
                give(heir, p, own)

    spouse, by_partner = f.spouse(dead, day)
    if by_partner == 'many':
        return Split({}, {}, [MARK_TWO_PARTNERS])                     # N12: refused before any split
    kids = f.kids.get(dead, [])
    issue = f.stocks(kids, day)                                     # JM-ISSUE, JM-ISSUE-DEF (adopted links count)
    parents = [p for p in f.parents.get(dead, []) if f.alive(p, day)]
    issue_ids = ['JM-ISSUE']

    if spouse:
        sp_ids = ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE'] + (['JM-SPOUSE-DEF'] if by_partner else [])
        first = min(Fraction(1), max(SPOUSE_FLOOR, Fraction(value) / 10) / Fraction(value))  # Item 1(b)
        residue = 1 - first
        if issue:
            dead_first = any(not f.alive(k, day) for k in issue)
            # Item 1(d)(ii), counted per s.4(5): a child who died first with a line alive counts as a child
            mine = Fraction(2, 3) if len(issue) == 1 else Fraction(1, 2)
            give(spouse, first + residue * mine, sp_ids + (['JM-S4-5'] if dead_first else []))
            give_stocks(issue, residue * (1 - mine), issue_ids + (['JM-S4-5'] if dead_first else []))
        elif parents:
            give(spouse, first + residue * Fraction(2, 3), sp_ids)   # Item 1(d)(iii)
            for p in parents:                                          # Item 3(b)
                give(p, residue * Fraction(1, 3) / len(parents), ['JM-PARENTS'])
        else:
            give(spouse, Fraction(1), sp_ids)                          # Item 1(d)(i)
        if by_partner:
            marks.append(f'{spouse}: {MARK_COURT}')
            # Without the order the partner is not a spouse and every other share of this death changes.
            marks += [f'{h}: {MARK_COURT_OTHER}' for h in sorted(parts) if h != spouse]
    elif issue:
        give_stocks(issue, Fraction(1), issue_ids)                     # Item 2(a)
    elif parents:
        for p in parents:                                              # Item 3(a)
            give(p, Fraction(1, len(parents)), ['JM-PARENTS'])
    elif len(f.parents.get(dead, [])) == 1 and [k for k in f.kids.get(f.parents[dead][0], []) if k != dead]:
        return Split({}, {}, [MARK_ONE_PARENT])                       # N10: a brother or sister exists; refused
    else:
        others(f, dead, day, give, give_stocks, marks)

    for heir in parts:
        b = f.born(heir) if heir in f.people else None
        if b and years_before(day, 18) < b:
            marks.append(f'{heir}: under 18 at the death: held on trust until 18 (JM-MINOR)')
    return Split(parts, rules, marks)


def others(f, dead, day, give, give_stocks, marks):
    """Item 4(1) in its order, then Item 5. Not called when one parent is unknown and a brother or sister exists."""
    for whole in (True, False):                                        # (a), (b)
        s = f.stocks(f.siblings(dead, whole), day)
        if s:
            give_stocks(s, Fraction(1), ['JM-OTHERS-A' if whole else 'JM-OTHERS-B'])
            return
    grand = sorted({g for p in f.parents.get(dead, []) for g in f.parents.get(p, []) if f.alive(g, day)})
    if grand:                                                          # (c)
        for g in grand:
            give(g, Fraction(1, len(grand)), ['JM-OTHERS-C'])
        return
    for whole in (True, False):                                        # (d), (e)
        uncles = sorted({u for p in f.parents.get(dead, []) for u in f.siblings(p, whole)})
        s = f.stocks(uncles, day)
        if s:
            give_stocks(s, Fraction(1), ['JM-OTHERS-D' if whole else 'JM-OTHERS-E'])
            return
    give(CROWN, Fraction(1), ['JM-CROWN'])                            # Item 5
    marks.append(f'{CROWN}: no relative of {dead} is in this record; the Crown takes only if none exists (Item 5)')
