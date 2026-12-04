"""Spike a and c: make a .rl store from Python; write links with properties through Cypher into a notes store."""
import os, shutil
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
shutil.rmtree(WORK, ignore_errors=True)
os.makedirs(WORK)
os.environ['RELATE_SNAPSHOT_FORMAT'] = 'markdown'
import relate

SEED = ("CREATE (a:Person {name: 'ada', born: date('1920-01-02'), died: date('1990-05-06')}), "
        "(b:Person {name: 'ben', born: date('1945-03-04')}), (b)-[:CHILD_OF {kind: 'birth'}]->(a), "
        "(l:Parcel {name: 'plot-1'}), (a)-[:FIRST_HELD {from: date('1958-01-01')}]->(l)")
rl = os.path.join(WORK, 'tiny.rl')
with relate.connect(rl) as c:
    c.execute(SEED)
print('rl bytes', os.path.getsize(rl))

vault = os.path.join(WORK, 'family')
with relate.connect(vault) as c:
    c.execute(SEED)
for d, _, fs in os.walk(vault):
    if '.relate' in d:
        continue
    for f in fs:
        if f.endswith('.md') and f not in ('index.md', 'log.md'):
            p = os.path.join(d, f)
            print('---', os.path.relpath(p, vault)); print(open(p, encoding='utf-8').read())
with relate.connect(vault, read_only=True) as c:
    print('read back', c.execute("MATCH (c)-[r:CHILD_OF]->(p) MATCH (p)-[h:FIRST_HELD]->(l) "
                                 "RETURN c.name AS child, r.kind AS kind, p.name AS parent, p.died AS died, h.from AS since").fetchall())
