// Who holds the most? Every holder on the record's date (Meta.as_of), biggest share first. (The package adds the running
// total.) A share counts only from its start date and until its end date, as in query 01.
MATCH (m:Meta), (s:Share)-[:HELD_BY]->(p:Person), (s)-[:OF]->(l:Parcel {name: $parcel})
WHERE s.scenario IS NULL AND s.from <= m.as_of AND (s.until IS NULL OR s.until > m.as_of)
RETURN p.name AS holder, p.given AS given, p.family AS family, collect(s.num) AS nums, collect(s.den) AS dens
ORDER BY holder
