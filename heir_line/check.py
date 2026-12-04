"""check: the family facts and the shares must make sense. Each finding is one line. No finding = exit 0."""
from datetime import date as Date
from fractions import Fraction

from . import ask, store
from .engine import years_before


def findings(conn):
    out = []
    q = lambda t, p=None: store.q(conn, t, p)
    for r in q("MATCH (c:Person)-[:CHILD_OF]->(p:Person) WHERE c.born < p.born RETURN c.name AS c, p.name AS p ORDER BY c, p"):
        out.append(f"born before a parent: {r['c']} (parent {r['p']})")
    for r in q("MATCH (p:Person) WHERE p.died IS NOT NULL AND p.died < p.born RETURN p.name AS p ORDER BY p"):
        out.append(f"died before birth: {r['p']}")
    for r in q(ask.query_text('10')):
        out.append(f"own ancestor: {r['person']}")
    days = {}
    for r in q("MATCH (p:Person) WHERE p.died IS NOT NULL RETURN p.name AS p, p.died AS d, p.born AS b, "
               "EXISTS { MATCH (p)-[m:MARRIED_TO]-() WHERE m.from <= p.died } AS wed ORDER BY p"):
        days.setdefault(r['d'], []).append(r['p'])
        if r['b'] and r['b'] <= r['d'] and years_before(r['d'], 18) < r['b'] and not r['wed']:   # a death before birth is its own finding
            out.append(f"died under 18 and unmarried (N3, not handled): {r['p']}")
    for day, names in sorted(days.items()):
        if len(names) > 1:
            out.append(f"same day deaths (N6, not handled): {', '.join(names)} on {day}")
    # every parcel: the shares held on each day a share starts or ends sum to exactly 1
    rows = q("MATCH (s:Share)-[:OF]->(l:Parcel) WHERE s.scenario IS NULL "
             "RETURN l.name AS l, s.num AS n, s.den AS d, s.from AS f, s.until AS u")
    for parcel in sorted({r['l'] for r in rows}):
        mine = [r for r in rows if r['l'] == parcel]
        for day in sorted({r['f'] for r in mine} | {r['u'] for r in mine if r['u']}):
            total = sum((Fraction(r['n'], r['d']) for r in mine if r['f'] <= day and (r['u'] is None or r['u'] > day)),
                        Fraction(0))
            if total != 1:
                out.append(f"shares do not sum to 1: {parcel} on {day} sums to {total}")
    if not rows:
        out.append('no shares: run build')
    return out
