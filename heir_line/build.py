"""seed: make the notes store from the demo family. build: read the facts from the store, run the engine, write the
shares, papers and rules back, then export the same graph as store/family.rl and web/public/seed.cypher."""
import os
import shutil
from datetime import date as Date

from . import engine, store, timeline


def seed(path, family):
    if os.path.exists(path):
        shutil.rmtree(path)
    with store.connect(path) as conn:
        store.write_facts(conn, family)
        shares = timeline.run(family)
        papers = timeline.all_papers(family, shares)
        store.write_papers(conn, papers, about_rows(papers))


def about_rows(papers):
    rows = []
    for p in papers:
        rest = timeline.about(p['name'])
        if p['kind'] == 'marriage-certificate':
            a, b = split_pair(rest)
            rows += [[p['name'], a], [p['name'], b]]
        else:
            rows.append([p['name'], rest])
    return rows


def split_pair(rest):
    """'josiah-ellery-iris-pennant' -> the two person names (each name has exactly one dash)."""
    parts = rest.split('-')
    return '-'.join(parts[:2]), '-'.join(parts[2:])


def scenarios(family):
    """For each living holder of a share today: the shares their death today would make (a what-if)."""
    base = timeline.run(family)
    holders = sorted({s['holder'] for s in base if s['until'] is None and s['holder'] in family['people']
                      and not family['people'][s['holder']].get('died')})
    out = []
    for h in holders:
        label = f'{h} dies'
        after = timeline.run(family, (h, family['as_of']))
        new = [s for s in after if s['on_death_of'] == h]
        for s in new:
            s['name'] = f"{s['name']}-if-{h}"
            s['came_from'] = s['came_from']  # points at a base share: the base names are the same in both runs
        out.append((label, new))
    return out


def build(path, rl_path, seed_path):
    with store.connect(path) as conn:
        family = store.read_facts(conn)
        store.write_rules(conn, engine.RULESET)
        store.clear_shares(conn)
        shares = timeline.run(family)
        papers = timeline.all_papers(family, shares)
        store.write_papers(conn, papers, about_rows(papers))
        store.write_shares(conn, shares)
        for label, new in scenarios(family):
            store.write_shares(conn, new, scenario=label)
        set_bodies(conn, family, shares)
        nodes, rels = dump(conn)
    text = cypher_script(nodes, rels)
    os.makedirs(os.path.dirname(seed_path), exist_ok=True)
    open(seed_path, 'w', encoding='utf-8', newline='\n').write(text)
    if os.path.exists(rl_path):
        os.remove(rl_path)
    with store.connect(rl_path) as conn:
        for stmt in statements(text):
            conn.execute(stmt)
    return {'nodes': len(nodes), 'relationships': len(rels), 'shares': len(shares)}


def dump(conn):
    nodes = store.q(conn, "MATCH (n) RETURN labels(n)[0] AS label, properties(n) AS props ORDER BY label, n.name")
    rels = store.q(conn, "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS a, type(r) AS t, properties(r) AS props, "
                         "labels(b)[0] AS bl, b.name AS b ORDER BY t, a, b")
    return nodes, rels


def lit(v):
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, int):
        return str(v)
    if isinstance(v, Date):
        return f"date('{v.isoformat()}')"
    if isinstance(v, list):
        return '[' + ', '.join(lit(x) for x in v) + ']'
    s = str(v).replace('\\', '\\\\').replace("'", "\\'")
    return f"'{s}'"


def props(p):
    return '{' + ', '.join(f'`{k}`: {lit(v)}' for k, v in sorted(p.items()) if v is not None) + '}'


def cypher_script(nodes, rels):
    out = ['// Heir Line demo store as a Cypher script. Made by `python -m heir_line build`. Invented family.']
    for n in nodes:
        out.append(f"CREATE (:{n['label']} {props(n['props'])});")
    for r in rels:
        out.append(f"MATCH (a:{r['al']} {{name: {lit(r['a'])}}}), (b:{r['bl']} {{name: {lit(r['b'])}}}) "
                   f"CREATE (a)-[:{r['t']} {props(r['props'])}]->(b);")
    return '\n'.join(out) + '\n'


def statements(text):
    return [line.rstrip(';') for line in text.splitlines() if line and not line.startswith('//')]


MONTHS = 'January February March April May June July August September October November December'.split()


def nice(day):
    if not day:
        return ''
    y, m, dd = str(day).split('-')
    return f'{int(dd)} {MONTHS[int(m) - 1]} {y}'


def set_bodies(conn, family, shares):
    """A short line of plain words in each note, so a family can read its own record (the note body)."""
    full = lambda n: f"{family['people'][n]['given']} {family['people'][n]['family']}" if n in family['people'] else 'The Crown'
    rows = []
    for n, p in family['people'].items():
        line = f"{full(n)}. Born {nice(p['born'])}."
        if p.get('died'):
            line += f" Died {nice(p['died'])}."
        if p.get('will'):
            line += ' Left a will.'
        if p.get('note'):
            line += ' ' + p['note']
        rows.append({'label': 'Person', 'name': n, 'body': line})
    for s in shares:
        title = family['parcels'][s['parcel']]['title']
        line = f"{full(s['holder'])} holds {s['num']}/{s['den']} of {title} from {nice(s['from'])}"
        line += f", on the death of {full(s['on_death_of'])}." if s['on_death_of'] else ' (first owner).'
        if s['until']:
            line += f" Held until {nice(s['until'])}."
        rows.append({'label': 'Share', 'name': s['name'], 'body': line})
    store.q(conn, "UNWIND $rows AS r MATCH (n {name: r.name}) WHERE r.label IN labels(n) SET n.body = r.body", {'rows': rows})
