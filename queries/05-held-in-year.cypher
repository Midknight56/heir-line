// Who held the land on a past day? Param: day (YYYY-MM-DD)
MATCH (s:Share)-[:HELD_BY]->(p:Person), (s)-[:OF]->(l:Parcel)
WHERE s.scenario IS NULL AND s.from <= date($day) AND (s.until IS NULL OR s.until > date($day))
RETURN l.name AS parcel, p.name AS holder, s.num AS num, s.den AS den, s.name AS share
ORDER BY parcel, holder, share
