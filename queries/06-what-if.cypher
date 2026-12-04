// What if this holder dies today with no will? The shares their death would make (worked out by the engine at build).
// Param: scenario, in the form '<person> dies'
MATCH (s:Share {scenario: $scenario})-[:HELD_BY]->(p:Person), (s)-[:CAME_FROM]->(u:Share), (s)-[:OF]->(l:Parcel)
RETURN l.name AS parcel, p.name AS holder, s.num AS num, s.den AS den, u.name AS replaces, s.marks AS marks, s.name AS share
ORDER BY parcel, holder
