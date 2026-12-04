// Why does this share exist? Every death and rule up its chain, back to the first owner. Param: share
MATCH (s:Share {name: $share})-[:CAME_FROM*0..]->(up:Share)
WITH collect(DISTINCT up) AS chain
UNWIND chain AS up
MATCH (up)-[:ON_DEATH_OF]->(d:Person), (up)-[:HELD_BY]->(h:Person), (up)-[:BY_RULE]->(r:Rule)
RETURN up.name AS share, up.from AS on, d.name AS death_of, h.name AS holder, up.num AS num, up.den AS den,
       collect(r.name) AS rules, collect(r.section) AS sections, collect(r.words) AS words
ORDER BY on
