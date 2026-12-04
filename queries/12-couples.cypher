// Who was married, or lived together as partners, and from when?
MATCH (a:Person)-[m:MARRIED_TO|LIVED_WITH]->(b:Person)
RETURN a.name AS a, b.name AS b, type(m) AS kind, m.from AS from, m.to AS to
ORDER BY from
