"""The questions, answered from the store with the files in queries/. The package adds only sums and sorting."""
import os
from datetime import date as Date
from fractions import Fraction

from . import store

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUERIES = os.environ.get('HEIR_LINE_QUERIES') or os.path.join(ROOT, 'queries')
DEFAULTS = {'share': 'family-land-013', 'parcel': 'family-land', 'day': '2016-01-01', 'scenario': 'pearl-shaw dies',
            'shares': ['family-land-013', 'family-land-014']}


def query_text(name):
    path = next(os.path.join(QUERIES, f) for f in sorted(os.listdir(QUERIES)) if f.startswith(name))
    return open(path, encoding='utf-8').read()


def query_files():
    return sorted(f for f in os.listdir(QUERIES) if f.endswith('.cypher'))


def params_for(text):
    """The demo values for the parameters a query file uses."""
    import re
    return {k: DEFAULTS[k] for k in sorted(set(re.findall(r'\$(\w+)', text)))}


def run(conn, name, **params):
    return store.q(conn, query_text(name), params)


def frac(num, den):
    return Fraction(num, den)


def show(f):
    f = Fraction(f)
    return f'{f.numerator}/{f.denominator}' if f.denominator != 1 else str(f.numerator)


def pct(f):
    return f'{float(f) * 100:.2f}%'


def holders(conn, parcel=None):
    """{parcel: {holder: (Fraction, [share names], [marks])}}"""
    out = {}
    for r in run(conn, '01'):
        if parcel and r['parcel'] != parcel:
            continue
        h = out.setdefault(r['parcel'], {}).setdefault(r['holder'], [Fraction(0), [], []])
        h[0] += frac(r['num'], r['den'])
        h[1].append(r['share'])
        h[2] += [m for m in (r['marks'] or []) if m not in h[2]]
    return out


def held_on(conn, day):
    out = {}
    for r in run(conn, '05', day=day):
        p = out.setdefault(r['parcel'], {})
        p[r['holder']] = p.get(r['holder'], Fraction(0)) + frac(r['num'], r['den'])
    return out


def why(conn, share):
    return run(conn, '02', share=share)


def papers(conn):
    return run(conn, '03')


def who_must_sign(conn, parcel):
    """Holders biggest first, and the smallest group from the top that holds more than half."""
    rows = []
    for r in run(conn, '04', parcel=parcel):
        rows.append((sum((frac(n, d) for n, d in zip(r['nums'], r['dens'])), Fraction(0)), r['holder']))
    rows.sort(key=lambda x: (-x[0], x[1]))
    total, group = Fraction(0), []
    for f, h in rows:
        if total > Fraction(1, 2):
            break
        total += f
        group.append(h)
    return rows, group, total


def what_if(conn, person):
    return run(conn, '06', scenario=f'{person} dies')


def as_of(conn):
    r = store.q(conn, "MATCH (m:Meta {name: 'family'}) RETURN m.as_of AS d")
    return r[0]['d'] if r else Date.today()
