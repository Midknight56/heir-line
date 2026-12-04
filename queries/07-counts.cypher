// How big is the graph? Nodes by label and relationships, for the store checks.
MATCH (n)
WITH labels(n)[0] AS label, count(n) AS n
RETURN label, n
ORDER BY label
