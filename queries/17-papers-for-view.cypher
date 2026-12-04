// Which missing papers block the shares on view, and which of those shares? Param: shares (a list of share names:
// today's, a past year's, or a what-if's). A gap blocks every share below the share that needs it.
MATCH (x:Paper {held: false})<-[:NEEDS]-(s:Share)
WITH DISTINCT x, s
MATCH (s)<-[:CAME_FROM*0..]-(t:Share)
WITH x, collect(DISTINCT t) AS below
UNWIND below AS t
WITH x, t
WHERE t.name IN $shares
MATCH (t)-[:HELD_BY]->(h:Person)
RETURN x.name AS paper, x.kind AS kind, x.hypothetical AS hypothetical, collect(t.name) AS blocked_shares, collect(h.name) AS holders
ORDER BY paper
