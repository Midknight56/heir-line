"""The page's form uses web/src/engine.js. It must give the same answer as the Python engine on every worked law case,
on the demo family, on every what-if of the demo family, and on a death that holds land on two parcels."""
import json, os, shutil, subprocess, tempfile

from heir_line import build, demo, engine, timeline

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CASES = json.load(open(os.path.join(HERE, 'law_cases.json'), encoding='utf-8'))['cases']


def two_parcels():
    p = lambda born, died=None: {'given': 'X', 'family': 'Y', 'born': born, 'died': died, 'will': False, 'died_unknown': False}
    return {'as_of': '2026-12-01', 'people': {'x': p('1950-01-01', '2020-06-01'), 's': p('1950-01-01'), 'a': p('1975-01-01'),
            'b': p('2012-01-01')}, 'children': [['a', 'x'], ['b', 'x', 'adopted']], 'marriages': [['x', 's', '1970-01-01', None]],
            'partners': [], 'parcels': {'A': {'value': 40000}, 'B': {'value': 40000}},
            'first_held': [['x', 'A', '1990-01-01'], ['x', 'B', '1990-01-01']], 'missing': []}


def partner_line():
    # A partner who needs a Court order, a child's branch that depends on it, and that child's own heir later.
    p = lambda born, died=None: {'given': 'X', 'family': 'Y', 'born': born, 'died': died, 'will': False, 'died_unknown': False}
    return {'as_of': '2026-12-01', 'people': {'x': p('1950-01-01', '2020-06-01'), 'q': p('1955-01-01'), 'r': p('1956-01-01'),
            'a': p('1975-01-01', '2022-06-01'), 'c': p('2000-01-01')}, 'children': [['a', 'x'], ['c', 'a']], 'marriages': [],
            'partners': [['x', 'q', '2010-01-01', None], ['x', 'r', '2001-01-01', '2009-01-01']], 'parcels': {'L': {'value': 1000000}},
            'first_held': [['x', 'L', '1990-01-01']], 'missing': []}


def partner_twice(second):
    # One partner given twice (counts once), or two different partners (refused: N12).
    f = partner_line()
    f['partners'] = [['x', 'q', '2010-01-01', None], ['q', 'x', '2010-01-01', None] if not second else ['x', 'r', '2012-01-01', None]]
    return f


def families():
    out = [demo.FAMILY, two_parcels(), partner_line(), partner_twice(False), partner_twice(True)]
    base = timeline.run(demo.FAMILY)
    for h in build.living_holders(demo.FAMILY, base):
        f = {**demo.FAMILY, 'people': {**demo.FAMILY['people']}}
        f['people'][h] = {**f['people'][h], 'died': demo.AS_OF, 'died_unknown': False}
        out.append(f)
    return out


def norm(shares):
    return [{**s, 'num': str(s['num']), 'den': str(s['den'])} for s in shares]


def test_js_engine_matches_python():
    fams = families()
    d = tempfile.mkdtemp(prefix='heir-line-parity-')
    try:
        src = os.path.join(d, 'in.json')
        json.dump({'cases': CASES, 'families': fams}, open(src, 'w', encoding='utf-8'))
        out = subprocess.run([shutil.which('node'), os.path.join(ROOT, 'web', 'tools', 'engine_parity.mjs'), src],
                             capture_output=True, text=True, timeout=60)
        assert out.returncode == 0, out.stderr
        got = json.loads(out.stdout)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    assert len(got['cases']) == len(CASES) == 30
    for c, g in zip(CASES, got['cases']):
        py = engine.split_estate(c['family'], c['dead'], c['date'], c['value'])
        assert g['parts'] == {k: str(v) for k, v in py.parts.items()}, c['name']
        assert g['rules'] == py.rules, c['name']
        assert g['marks'] == py.marks, c['name']
    assert len(got['families']) == len(fams) >= 12
    for f, g in zip(fams, got['families']):
        assert g == norm(timeline.run(f))
