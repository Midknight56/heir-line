// Every rule of law the engine can use: id, section and the words of the Act or the AGD page.
MATCH (r:Rule)
RETURN r.name AS name, r.section AS section, r.words AS words, r.source AS source
ORDER BY name
