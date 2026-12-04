// On what day was this record last worked out? (the page calls this day "today")
MATCH (m:Meta {name: 'family'})
RETURN m.as_of AS as_of
