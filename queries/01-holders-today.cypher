// Who holds the land today, and what fraction each? (one row per share, and a person can hold more than one)
MATCH (s:Share)-[:HELD_BY]->(p:Person), (s)-[:OF]->(l:Parcel)
WHERE s.until IS NULL AND s.scenario IS NULL
RETURN l.name AS parcel, p.name AS holder, s.num AS num, s.den AS den, s.name AS share, s.marks AS marks
ORDER BY parcel, holder, share
