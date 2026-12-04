// Who holds the land on the record's date (Meta.as_of), and what fraction each? One row per share, and a person can hold
// more than one. A share counts only from its start date and until its end date, never before or after.
MATCH (m:Meta), (s:Share)-[:HELD_BY]->(p:Person), (s)-[:OF]->(l:Parcel)
WHERE s.scenario IS NULL AND s.from <= m.as_of AND (s.until IS NULL OR s.until > m.as_of)
RETURN l.name AS parcel, p.name AS holder, s.num AS num, s.den AS den, s.name AS share, s.marks AS marks
ORDER BY parcel, holder, share
