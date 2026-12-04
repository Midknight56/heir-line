// Is anyone their own ancestor? (a loop in the family tree is a data error)
MATCH (p:Person)-[:CHILD_OF*1..]->(a:Person)
WITH collect(DISTINCT [p.name, a.name]) AS pairs
UNWIND pairs AS pair
WITH pair
WHERE pair[0] = pair[1]
RETURN DISTINCT pair[0] AS person
ORDER BY person
