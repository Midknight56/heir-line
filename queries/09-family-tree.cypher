// The family tree: every child and parent link, with its kind (birth or adopted)
MATCH (c:Person)-[r:CHILD_OF]->(p:Person)
RETURN c.name AS child, p.name AS parent, r.kind AS kind
ORDER BY child, parent
