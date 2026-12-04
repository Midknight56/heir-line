// Which papers are missing, and which of today's shares does each gap block? (a gap blocks every share below it)
MATCH (x:Paper {held: false})<-[:NEEDS]-(s:Share)
WHERE s.scenario IS NULL
WITH DISTINCT x, s
MATCH (s)<-[:CAME_FROM*0..]-(t:Share)
WITH x, collect(DISTINCT t) AS below
UNWIND below AS t
WITH x, t
WHERE t.until IS NULL AND t.scenario IS NULL
MATCH (t)-[:HELD_BY]->(h:Person)
RETURN x.name AS paper, x.kind AS kind, collect(t.name) AS blocked_shares, collect(h.name) AS holders
ORDER BY paper
