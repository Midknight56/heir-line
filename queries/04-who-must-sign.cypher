// Who must sign? Every holder today, biggest share first. (The package adds the running total.)
MATCH (s:Share)-[:HELD_BY]->(p:Person), (s)-[:OF]->(l:Parcel {name: $parcel})
WHERE s.until IS NULL AND s.scenario IS NULL
RETURN p.name AS holder, p.given AS given, p.family AS family, collect(s.num) AS nums, collect(s.den) AS dens
ORDER BY holder
