// How many relationships of each type?
MATCH ()-[r]->()
RETURN type(r) AS type, count(r) AS n
ORDER BY type
