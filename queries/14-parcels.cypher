// What land does the family hold, and who held it first?
MATCH (p:Person)-[h:FIRST_HELD]->(l:Parcel)
RETURN l.name AS name, l.title AS title, l.parish AS parish, l.district AS district, l.size AS size,
       l.value AS value, p.name AS first, h.from AS from
ORDER BY from
