"""python -m heir_line <command> [store]   Information to help you prepare. Not legal advice.

  seed     make store/family from the invented demo family
  build    read the facts in the store, work out every share, write store/family.rl and web/public/seed.cypher
  check    the facts and shares make sense (exit 1 on a finding)
  holders  who holds the land today, and what fraction each
  why      why a person holds their share: every death and rule up the chain   (why <person>)
  papers   missing papers, and the shares each one blocks
  sign     every holder, biggest first, and the smallest group that holds more than half
  history  who held the land on a past day                                      (history <YYYY-MM-DD>)
  whatif   what if a holder dies today with no will: worked out live, then rolled back   (whatif <person>)
"""
import argparse
import os
import sys

from . import ask, build, check, demo, engine, store, timeline

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STORE = os.path.join('store', 'family')
NOTE = 'Information to help you prepare. Not legal advice. Law: ' + engine.RULESET['law'] + \
       f" (Jamaica), read {engine.RULESET['read_on']}."


def name_of(conn, person):
    r = store.q(conn, "MATCH (p:Person {name: $n}) RETURN p.given AS g, p.family AS f", {'n': person})
    return f"{r[0]['g']} {r[0]['f']}".strip() if r else person


def print_holders(conn, table):
    for parcel, hs in table.items():
        print(f'{parcel}: {len(hs)} holder' + ('s' if len(hs) != 1 else ''))
        for h, (f, shares, marks) in sorted(hs.items(), key=lambda x: (-x[1][0], x[0])):
            line = f'  {name_of(conn, h):<20} {ask.show(f):>10}  {ask.pct(f):>7}'
            if marks:
                line += '  [' + '; '.join(marks) + ']'
            print(line)


def main(argv=None):
    ap = argparse.ArgumentParser(prog='python -m heir_line', description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=['seed', 'build', 'check', 'holders', 'why', 'papers', 'sign', 'history', 'whatif'])
    ap.add_argument('arg', nargs='?')
    ap.add_argument('--store', default=STORE)
    ap.add_argument('--parcel', default='family-land')
    a = ap.parse_args(argv)
    path = a.store

    if a.command == 'seed':
        build.seed(path, demo.FAMILY)
        print(f'seeded {path} with the invented demo family ({len(demo.PEOPLE)} people)')
        return 0
    if a.command == 'build':
        rl = path + '.rl' if not path.endswith('.rl') else path
        out = build.build(path, rl, os.path.join('web', 'public', 'seed.cypher'))
        print(f"built: {out['nodes']} nodes, {out['relationships']} relationships, {out['shares']} shares; wrote {rl} and web/public/seed.cypher")
        return 0
    if a.command == 'whatif':
        if not a.arg:
            ap.error('whatif needs a person, for example: whatif pearl-shaw')
        return whatif(path, a.arg, a.parcel)

    print(NOTE)
    with store.connect(path, read_only=True) as conn:
        if a.command == 'check':
            found = check.findings(conn)
            for f in found:
                print('FINDING', f)
            print(f'{len(found)} findings')
            return 1 if found else 0
        if a.command == 'holders':
            print_holders(conn, ask.holders(conn))
        elif a.command == 'history':
            day = a.arg or '2016-01-01'
            for parcel, hs in ask.held_on(conn, day).items():
                print(f'{parcel} on {day}: {len(hs)} holder' + ('s' if len(hs) != 1 else ''))
                for h, f in sorted(hs.items(), key=lambda x: (-x[1], x[0])):
                    print(f'  {name_of(conn, h):<20} {ask.show(f):>10}  {ask.pct(f):>7}')
        elif a.command == 'why':
            if not a.arg:
                ap.error('why needs a person, for example: why sonia-reid')
            table = ask.holders(conn)
            shares = [s for hs in table.values() for h, (f, ss, m) in hs.items() if h == a.arg for s in ss]
            if not shares:
                print(f'{a.arg} holds no share today')
                return 1
            for s in shares:
                print(f'share {s}:')
                for r in ask.why(conn, s):
                    if not r['death_of']:
                        print(f"  {r['on']}  first owner: {name_of(conn, r['holder'])} "
                              f"{ask.show(ask.frac(r['num'], r['den']))}  by title")
                        continue
                    rules = ', '.join(f'{n} ({sec})' for n, sec in sorted(zip(r['rules'], r['sections'])))
                    print(f"  {r['on']}  {name_of(conn, r['death_of'])} died -> {name_of(conn, r['holder'])} "
                          f"{ask.show(ask.frac(r['num'], r['den']))}  by {rules}")
        elif a.command == 'papers':
            rows = ask.papers(conn)
            for r in rows:
                print(f"MISSING {r['paper']}: blocks {len(r['blocked_shares'])} {'share' if len(r['blocked_shares']) == 1 else 'shares'} held today by "
                      + ', '.join(name_of(conn, h) for h in sorted(set(r['holders']))))
            print(f'{len(rows)} missing papers')
        elif a.command == 'sign':
            rows, group, total = ask.who_must_sign(conn, a.parcel)
            print(f'{a.parcel}: {len(rows)} holders today, biggest share first')
            for f, h in rows:
                print(f'  {name_of(conn, h):<20} {ask.show(f):>10}  {ask.pct(f):>7}')
            print(f'smallest group holding more than half: {len(group)} people, together {ask.show(total)} ({ask.pct(total)}): '
                  + ', '.join(name_of(conn, h) for h in group))
    return 0


def store_names(path):
    with store.connect(path, read_only=True) as conn:
        return {r['n']: f"{r['g']} {r['f']}".strip()
                for r in store.q(conn, "MATCH (p:Person) RETURN p.name AS n, p.given AS g, p.family AS f")}


def whatif(path, person, parcel):
    """Opens a transaction, sets the death, runs the engine on the facts in the store, prints, and rolls back."""
    print(NOTE)
    with store.connect(path) as conn:
        day = ask.as_of(conn)
        before = ask.holders(conn, parcel).get(parcel, {})
        if person not in before:
            print(f'{person} holds no share of {parcel} today')
            return 1
        conn.autocommit = False
        try:
            store.q(conn, "MATCH (p:Person {name: $n}) SET p.died = $d, p.died_unknown = false", {'n': person, 'd': day})
            family = store.read_facts(conn)
            shares = timeline.run(family)
            left = [s for s in shares if s['holder'] == person and s['until'] is None]
            if left:
                refused = sorted({m for s in left for m in s['marks'] if 'not split' in m or 'not handled' in m})
                print(f'not worked out: {"; ".join(refused) or "the engine did not split this death"}')
                print('rolled back: the store is unchanged')
                return 1
            store.clear_shares(conn)
            store.write_shares(conn, shares)
            after = ask.holders(conn, parcel).get(parcel, {})
        finally:
            conn.rollback()
            conn.autocommit = True
    names = store_names(path)
    print(f'what if {names.get(person, person)} dies on {day} with no will:')
    print(f'  holders before: {len(before)}   holders after: {len(after)}')
    for h, (f, _, _) in sorted(after.items(), key=lambda x: (-x[1][0], x[0])):
        old = before.get(h, [0])[0]
        tag = 'new' if h not in before else ('more' if f > old else '')
        print(f'  {names.get(h, h):<20} {ask.show(f):>10}  {ask.pct(f):>7}  {tag}'.rstrip())
    print('rolled back: the store is unchanged')
    return 0


if __name__ == '__main__':
    sys.exit(main())
