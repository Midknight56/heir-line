// Every what-if the record holds: whose death, and the reason when the engine refused to split it (else null).
MATCH (x:Scenario)-[:DEATH_OF]->(p:Person)
RETURN x.name AS scenario, p.name AS person, x.refused AS refused
ORDER BY person
