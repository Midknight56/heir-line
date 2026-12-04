"""Read and write the family graph in Relate, through Cypher only. The markdown codec writes the note files.

The store is the source of truth: the family can edit a note by hand (a paper now held, a death date) and the next
`build` reads it back.
"""
import os
from datetime import date as Date

DATE_PROPS = {'born', 'died', 'from', 'until', 'to'}


def connect(path, read_only=False):
    """Open a store. A folder is a notes store (markdown codec); a .rl path is one file."""
    if not path.endswith('.rl') and path != ':memory:':
        os.environ['RELATE_SNAPSHOT_FORMAT'] = 'markdown'
    import relate
    return relate.connect(path, read_only=read_only) if read_only else relate.connect(path)


def q(conn, text, params=None):
    return conn.execute(text, params or {}).fetchall()


def iso(x):
    return x.isoformat() if isinstance(x, Date) else x


# ---------- facts ----------

def write_facts(conn, family):
    people = [{'name': n, **{k: p.get(k) for k in ('given', 'family', 'born', 'died', 'note')},
               'died_unknown': bool(p.get('died_unknown')), 'will': bool(p.get('will'))}
              for n, p in family['people'].items()]
    q(conn, "UNWIND $rows AS r CREATE (p:Person {name: r.name, given: r.given, family: r.family, born: date(r.born), "
            "died_unknown: r.died_unknown, will: r.will}) "
            "SET p.died = CASE WHEN r.died IS NULL THEN null ELSE date(r.died) END, p.note = r.note", {'rows': people})
    q(conn, "UNWIND $rows AS r MATCH (c:Person {name: r[0]}), (p:Person {name: r[1]}) CREATE (c)-[:CHILD_OF {kind: r[2]}]->(p)",
      {'rows': family['children']})
    q(conn, "UNWIND $rows AS r MATCH (a:Person {name: r[0]}), (b:Person {name: r[1]}) "
            "CREATE (a)-[m:MARRIED_TO {from: date(r[2])}]->(b) SET m.to = CASE WHEN r[3] IS NULL THEN null ELSE date(r[3]) END",
      {'rows': family['marriages']})
    q(conn, "UNWIND $rows AS r MATCH (a:Person {name: r[0]}), (b:Person {name: r[1]}) "
            "CREATE (a)-[m:LIVED_WITH {from: date(r[2])}]->(b) SET m.to = CASE WHEN r[3] IS NULL THEN null ELSE date(r[3]) END",
      {'rows': [list(p) + [None] * (4 - len(p)) for p in family['partners']]})
    q(conn, "UNWIND $rows AS r CREATE (:Parcel {name: r.name, title: r.title, parish: r.parish, district: r.district, "
            "size: r.size, value: r.value})", {'rows': [{'name': n, **p} for n, p in family['parcels'].items()]})
    q(conn, "UNWIND $rows AS r MATCH (p:Person {name: r[0]}), (l:Parcel {name: r[1]}) CREATE (p)-[:FIRST_HELD {from: date(r[2])}]->(l)",
      {'rows': family['first_held']})
    q(conn, "MERGE (m:Meta {name: 'family'}) SET m.as_of = date($d)", {'d': family['as_of']})


def read_facts(conn):
    """The family as the engine wants it, read from the store."""
    people = {}
    for r in q(conn, "MATCH (p:Person) WHERE p.name <> 'the-crown' RETURN p.name AS name, p.given AS given, p.family AS family, p.born AS born, "
                     "p.died AS died, p.died_unknown AS died_unknown, p.will AS will, p.note AS note"):
        people[r['name']] = {k: iso(r[k]) for k in ('given', 'family', 'born', 'died', 'note')}
        people[r['name']].update(died_unknown=bool(r['died_unknown']), will=bool(r['will']))
    rows = lambda t: q(conn, t)
    children = [[r['c'], r['p'], r['k']] for r in rows("MATCH (c:Person)-[r:CHILD_OF]->(p:Person) RETURN c.name AS c, p.name AS p, r.kind AS k ORDER BY c, p")]
    marriages = [[r['a'], r['b'], iso(r['f']), iso(r['t'])] for r in rows("MATCH (a:Person)-[m:MARRIED_TO]->(b:Person) RETURN a.name AS a, b.name AS b, m.from AS f, m.to AS t ORDER BY a, b")]
    partners = [[r['a'], r['b'], iso(r['f']), iso(r['t'])] for r in rows("MATCH (a:Person)-[m:LIVED_WITH]->(b:Person) RETURN a.name AS a, b.name AS b, m.from AS f, m.to AS t ORDER BY a, b")]
    parcels = {r['name']: {'title': r['title'], 'parish': r['parish'], 'district': r['district'], 'size': r['size'], 'value': r['value']}
               for r in rows("MATCH (l:Parcel) RETURN l.name AS name, l.title AS title, l.parish AS parish, l.district AS district, l.size AS size, l.value AS value")}
    first = [[r['p'], r['l'], iso(r['f'])] for r in rows("MATCH (p:Person)-[h:FIRST_HELD]->(l:Parcel) RETURN p.name AS p, l.name AS l, h.from AS f ORDER BY l")]
    missing = sorted(r['n'] for r in rows("MATCH (x:Paper) WHERE x.held = false AND x.hypothetical IS NULL RETURN x.name AS n"))
    meta = rows("MATCH (m:Meta {name: 'family'}) RETURN m.as_of AS d")
    return {'as_of': iso(meta[0]['d']), 'people': people, 'children': children, 'marriages': marriages,
            'partners': partners, 'parcels': parcels, 'first_held': first, 'missing': missing}


# ---------- what the engine makes ----------

def write_rules(conn, ruleset):
    rows = [{**r, 'jurisdiction': ruleset['jurisdiction']} for r in ruleset['rules']]
    q(conn, "UNWIND $rows AS r MERGE (x:Rule {name: r.name}) SET x.jurisdiction = r.jurisdiction, x.section = r.section, "
            "x.words = r.words, x.source = r.source", {'rows': rows})
    # A rule that left the rules file leaves the graph too (JM-OTHERS became JM-OTHERS-A to E in fix round 2).
    q(conn, "MATCH (x:Rule) WHERE NOT x.name IN $names DETACH DELETE x", {'names': [r['name'] for r in rows]})


def write_papers(conn, papers, about):
    """MERGE every paper; a paper that already exists keeps its `held` (a hand edit wins)."""
    q(conn, "UNWIND $rows AS r MERGE (x:Paper {name: r.name}) ON CREATE SET x.held = r.held SET x.kind = r.kind",
      {'rows': papers})
    q(conn, "UNWIND $rows AS r MATCH (x:Paper {name: r.name}) SET x.hypothetical = true, x.held = false",
      {'rows': [p for p in papers if p.get('hypothetical')]})
    q(conn, "UNWIND $rows AS r MATCH (x:Paper {name: r[0]}) MATCH (t {name: r[1]}) WHERE t:Person OR t:Parcel "
            "MERGE (x)-[:ABOUT]->(t)", {'rows': about})


def clear_shares(conn):
    q(conn, "MATCH (s:Share) DETACH DELETE s")


def write_shares(conn, shares, scenario=None):
    rows = [{**s, 'scenario': scenario} for s in shares]
    if any(r['holder'] == 'the-crown' for r in rows):
        q(conn, "MERGE (p:Person {name: 'the-crown'}) SET p.given = 'The Crown', p.family = '', p.died_unknown = false, p.will = false")
    q(conn, "UNWIND $rows AS r CREATE (s:Share {name: r.name, num: r.num, den: r.den, from: date(r.from), marks: r.marks}) "
            "SET s.until = CASE WHEN r.until IS NULL THEN null ELSE date(r.until) END, s.scenario = r.scenario", {'rows': rows})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r.name}), (l:Parcel {name: r.parcel}) CREATE (s)-[:OF]->(l)", {'rows': rows})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r.name}), (p:Person {name: r.holder}) CREATE (s)-[:HELD_BY]->(p)", {'rows': rows})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r.name}), (u:Share {name: r.came_from}) CREATE (s)-[:CAME_FROM]->(u)",
      {'rows': [r for r in rows if r['came_from']]})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r.name}), (p:Person {name: r.on_death_of}) CREATE (s)-[:ON_DEATH_OF]->(p)",
      {'rows': [r for r in rows if r['on_death_of']]})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r[0]}), (x:Rule {name: r[1]}) CREATE (s)-[:BY_RULE]->(x)",
      {'rows': [[r['name'], x] for r in rows for x in r['rules']]})
    q(conn, "UNWIND $rows AS r MATCH (s:Share {name: r[0]}), (x:Paper {name: r[1]}) CREATE (s)-[:NEEDS]->(x)",
      {'rows': [[r['name'], x] for r in rows for x in r['needs']]})


def write_scenarios(conn, rows):
    """One Scenario node per what-if, linked to the person who dies in it. `refused` holds the reason when the engine
    will not split that death (for example N3, a child under 18); it is null when the shares were worked out."""
    q(conn, "MATCH (x:Scenario) DETACH DELETE x")
    q(conn, "UNWIND $rows AS r MATCH (p:Person {name: r.person}) CREATE (x:Scenario {name: r.name})-[:DEATH_OF]->(p) "
            "SET x.refused = r.refused", {'rows': rows})
