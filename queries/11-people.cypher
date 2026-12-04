// Who is in the family record? Every person with dates, and the note line written for them.
MATCH (p:Person)
WHERE p.name <> 'the-crown'
RETURN p.name AS name, p.given AS given, p.family AS family, p.born AS born, p.died AS died,
       p.died_unknown AS died_unknown, p.will AS will, p.body AS body
ORDER BY born, name
