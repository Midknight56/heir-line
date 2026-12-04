"""Master plan tests 1 to 6 and 9, and the entry's own tests (plan section 10). Run under tools/guard.py."""
import hashlib, json, os, re, subprocess, sys
from fractions import Fraction
import pytest

from heir_line import ask, build, check, demo, store, timeline

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = sys.executable
GUARD = os.path.join(ROOT, 'tools', 'guard.py')
PLANTED = json.load(open(os.path.join(ROOT, 'tests', 'planted.json'), encoding='utf-8'))
VARLEN = re.compile(r'\[:?\w*\*[\d.]*\]')
BANNED = [r'ALL\s+SHORTEST', r'SHORTEST\s+\d', r'\(\s*\(\s*\)\s*-\[[^\]]*\]->\s*\([^)]*WHERE', r'nodes\(\w+\)']


def strs(d):
    return {k: str(v) for k, v in d.items()}


WINDOWS_ONLY = pytest.mark.skipif(os.name != 'nt', reason='tools/guard.py uses a Windows Job Object for its memory cap')


@WINDOWS_ONLY
def test_guard():
    out = subprocess.run([sys.executable, '-I', GUARD, '--selftest', PY], capture_output=True, text=True, timeout=120)
    assert out.stdout.count('PASS') == 4, out.stdout + out.stderr


def test_findings_exact(built):
    with store.connect(built['notes'], read_only=True) as c:
        today = {h: v[0] for h, v in ask.holders(c, 'family-land')['family-land'].items()}
        assert strs(today) == PLANTED['today']
        for day, want in PLANTED['held_on'].items():
            assert strs(ask.held_on(c, day)['family-land']) == want, day
        pen = ask.holders(c, 'pen-lot')['pen-lot']['hyacinth-ellery']
        assert str(pen[0]) == '1' and PLANTED['pen_lot_today']['hyacinth-ellery']['mark'] in pen[2]
        papers = {r['paper']: sorted(set(r['holders'])) for r in ask.papers(c)}
        assert papers == PLANTED['missing_papers']
        assert check.findings(c) == []


def test_clean_copy_is_clean(copy_of):
    path = copy_of()
    with store.connect(path) as c:
        store.q(c, 'MATCH (x:Paper) SET x.held = true')
    with store.connect(path, read_only=True) as c:
        assert ask.papers(c) == []
        assert check.findings(c) == []


def test_bad_copy_is_caught(copy_of):
    path = copy_of()
    with store.connect(path) as c:
        store.q(c, "MATCH (p:Person {name: 'tanya-ellery'}) SET p.born = date('1950-01-01')")
        store.q(c, "MATCH (p:Person {name: 'pearl-shaw'}) SET p.died = date('1960-01-01')")
    with store.connect(path, read_only=True) as c:
        assert check.findings(c) == ['born before a parent: tanya-ellery (parent beverley-brown)',
                                     'born before a parent: tanya-ellery (parent lloyd-ellery)',
                                     'died before birth: pearl-shaw']


def counts(conn):
    n = {r['label']: r['n'] for r in store.q(conn, ask.query_text('07'))}
    r = {x['type']: x['n'] for x in store.q(conn, ask.query_text('08'))}
    h = {k: str(v[0]) for k, v in ask.holders(conn)['family-land'].items()}
    p = {x['paper']: sorted(x['blocked_shares']) for x in ask.papers(conn)}
    return n, r, h, p


def test_three_stores_agree(built):
    with store.connect(built['notes'], read_only=True) as c:
        a = counts(c)
    with store.connect(built['rl'], read_only=True) as c:
        b = counts(c)
    import relate
    with relate.connect(':memory:') as c:
        for stmt in build.statements(open(built['seed'], encoding='utf-8').read()):
            c.execute(stmt)
        s = counts(c)
    assert a == b == s
    assert a[0]['Person'] == len(demo.PEOPLE) + 1   # + the-crown, made by a what-if


def test_queries_are_safe(built):
    files = ask.query_files()
    assert len(files) >= 9
    for f in files:
        text = ask.query_text(f)
        assert text.count(';') == 0, f'{f}: one statement per file'
        assert text.startswith('// '), f'{f}: first line must say the question'
        for b in BANNED:
            assert not re.search(b, text, re.I), f'{f}: banned shape {b}'
        assert len(VARLEN.findall(text)) <= 1, f'{f}: two variable-length patterns'
        m = VARLEN.search(text)
        if m and 'shortestPath' not in text:
            after = text[m.end():]
            after = after[after.index(')') + 1:].lstrip()
            assert re.match(r'WITH (\w+, )*collect\(DISTINCT |WITH DISTINCT \w+ SET ', after), f'{f}: unsafe clause after the walk: {after[:40]}'
    if os.name != 'nt':
        return                                   # the timed run below needs the Windows memory guard
    out = subprocess.run([PY, '-I', GUARD, '--mem-mb', '300', '--secs', '30', '--', PY,
                          os.path.join(ROOT, 'tools', 'time_queries.py'), built['rl']], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stdout + out.stderr
    times = json.loads(out.stdout.splitlines()[0])
    assert set(times) == set(files) and max(times.values()) < 2000, times


def files_hash(folder):
    h = hashlib.sha256()
    for d, dirs, fs in sorted(os.walk(folder)):
        dirs.sort()
        for f in sorted(fs):
            if d.endswith('wal') or f.endswith('.lock') or f in ('manifest.json', 'log.md'):
                continue  # Relate rewrites these views at each checkpoint (manifest: file times; log: "No changes")
            p = os.path.join(d, f)
            h.update(os.path.relpath(p, folder).encode())
            h.update(open(p, 'rb').read())
    return h.hexdigest()


def test_whatif_leaves_no_trace(copy_of):
    path = copy_of()
    with store.connect(path, read_only=True) as c:
        before = build.dump(c)
    fh = files_hash(path)
    from heir_line.__main__ import main
    assert main(['whatif', 'pearl-shaw', '--store', path]) == 0
    with store.connect(path, read_only=True) as c:
        after = build.dump(c)
    assert json.dumps(before, default=str) == json.dumps(after, default=str)
    assert files_hash(path) == fh


def test_whatif_answer(built):
    with store.connect(built['notes'], read_only=True) as c:
        rows = ask.what_if(c, 'pearl-shaw')
    assert {r['holder']: f"{r['num']}/{r['den']}" for r in rows} == {
        'neville-shaw': '33/800', 'kerry-shaw': '27/1600', 'dane-shaw': '27/1600'}


def test_shares_sum_to_one():
    shares = timeline.run(demo.FAMILY)
    for parcel in demo.PARCELS:
        for year in range(1962, 2027):
            held = timeline.held_on(shares, parcel, f'{year}-01-01')
            if year < 1967 and parcel == 'pen-lot':
                continue
            assert sum((Fraction(s['num'], s['den']) for s in held), Fraction(0)) == 1, (parcel, year)


def test_scope_marks():
    shares = timeline.run(demo.FAMILY)
    w = [s for s in shares if s['holder'] == 'winston-ellery']
    assert len(w) == 1 and w[0]['until'] is None and 'follows a will: read the will' in w[0]['marks']
    assert not [s for s in shares if s['on_death_of'] == 'winston-ellery']
    h = [s for s in shares if s['holder'] == 'hyacinth-ellery']
    assert h[0]['until'] is None and 'the law in force then was not read' in h[0]['marks']


def test_no_real_people(built):
    text = open(os.path.join(ROOT, 'docs', 'DATA.md'), encoding='utf-8').read()
    listed = set(re.findall(r'^\| `([a-z]+-[a-z]+)` \|', text, re.M))
    with store.connect(built['notes'], read_only=True) as c:
        names = {r['n'] for r in store.q(c, 'MATCH (p:Person) RETURN p.name AS n')}
    assert names <= listed, names - listed


def test_adoption_rule_only_on_the_adopted_line(built):
    # Andre is adopted. Josiah's death gives him a share by JM-ISSUE-DEF. Lloyd, born to Josiah, gets none of it.
    with store.connect(built['notes'], read_only=True) as c:
        rows = store.q(c, "MATCH (s:Share)-[:ON_DEATH_OF]->(:Person {name: 'josiah-ellery'}), (s)-[:HELD_BY]->(h:Person), "
                          "(s)-[:BY_RULE]->(r:Rule) WHERE s.scenario IS NULL RETURN h.name AS h, collect(r.name) AS rules")
    rules = {r['h']: set(r['rules']) for r in rows}
    assert 'JM-ISSUE-DEF' in rules['andre-ellery']
    assert all('JM-ISSUE-DEF' not in v for h, v in rules.items() if h != 'andre-ellery'), rules


def test_holders_query_keeps_only_shares_held_on_the_record_date():
    # Judge round 2: query 01 had no start date filter, so a share that starts after the record's date showed as held.
    # Here the title starts in 2021 and the record's date is 2020: nobody holds the land on that day.
    with store.connect(':memory:') as c:
        for stmt in ["CREATE (:Meta {name: 'family', as_of: date('2020-06-01')})",
                     "CREATE (:Parcel {name: 'land'})", "CREATE (:Person {name: 'a'})", "CREATE (:Person {name: 'b'})",
                     "CREATE (:Share {name: 's1', num: 1, den: 1, from: date('2021-01-01'), marks: []})",
                     "CREATE (:Share {name: 's0', num: 1, den: 1, from: date('2010-01-01'), until: date('2015-01-01'), marks: []})",
                     "MATCH (s:Share {name: 's1'}), (p:Person {name: 'a'}), (l:Parcel) CREATE (s)-[:HELD_BY]->(p), (s)-[:OF]->(l)",
                     "MATCH (s:Share {name: 's0'}), (p:Person {name: 'b'}), (l:Parcel) CREATE (s)-[:HELD_BY]->(p), (s)-[:OF]->(l)"]:
            c.execute(stmt)
        assert ask.run(c, '01-holders-today') == []
        assert ask.run(c, '04-who-must-sign', parcel='land') == []      # round 3: query 04 needs the same filter


def test_the_graph_holds_exactly_the_rules_in_the_rules_file(built):
    want = sorted(r['name'] for r in build.engine.RULESET['rules'])
    for path in (built['notes'], os.path.join(ROOT, 'store', 'family.rl')):   # a fresh build, and the store in the repo
        with store.connect(path, read_only=True) as c:
            assert sorted(r['n'] for r in store.q(c, "MATCH (x:Rule) RETURN x.name AS n")) == want, path


def test_check_counts_only_a_marriage_made_before_the_death(copy_of):
    # N3 is a child who dies under 18 AND unmarried. A marriage that starts after the death does not make them married.
    path = copy_of()
    with store.connect(path) as c:
        store.q(c, "MATCH (p:Person {name: 'ava-ellery'}) SET p.died = date('2026-06-01')")
        store.q(c, "MATCH (a:Person {name: 'ava-ellery'}), (b:Person {name: 'liam-ellery'}) "
                   "CREATE (a)-[:MARRIED_TO {from: date('2026-07-01')}]->(b)")
    with store.connect(path, read_only=True) as c:
        assert 'died under 18 and unmarried (N3, not handled): ava-ellery' in check.findings(c)
