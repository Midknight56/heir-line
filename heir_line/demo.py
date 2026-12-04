"""The demo family. Every person, place and paper here is INVENTED (see docs/DATA.md).

St. Elizabeth is a real parish. Cedar Rise is an invented district. No real parcel, person or address.
"""

AS_OF = '2026-12-01'


def _p(given, family, born, died=None, will=False, unknown=False, note=None):
    return {'given': given, 'family': family, 'born': born, 'died': died, 'will': will, 'died_unknown': unknown,
            'note': note}


PEOPLE = {
    # generation 0 and 1
    'obadiah-ellery': _p('Obadiah', 'Ellery', '1900-02-11', '1970-09-30'),
    'louisa-ellery': _p('Louisa', 'Ellery', '1903-06-21', '1975-12-02'),
    'josiah-ellery': _p('Josiah', 'Ellery', '1928-03-14', '2015-06-10'),
    'hyacinth-ellery': _p('Hyacinth', 'Ellery', '1930-05-05', '2011-07-07'),
    'myrtle-ellery': _p('Myrtle', 'Ellery', '1932-11-02', '2012-01-20'),
    'iris-pennant': _p('Iris', 'Pennant', '1950-09-09', '2023-03-03'),
    'victor-pennant': _p('Victor', 'Pennant', '1945-01-15', '2005-04-18'),
    # generation 2
    'winston-ellery': _p('Winston', 'Ellery', '1952-02-02', '2020-09-15', will=True),
    'gloria-ellery': _p('Gloria', 'Ellery', '1955-10-01'),
    'daphne-grant': _p('Daphne', 'Grant', '1954-06-06', '2010-04-04'),
    'errol-grant': _p('Errol', 'Grant', '1950-01-01', '2016-05-05'),
    'yvonne-small': _p('Yvonne', 'Small', '1958-03-30'),
    'lloyd-ellery': _p('Lloyd', 'Ellery', '1957-01-12', '2022-08-08'),
    'beverley-brown': _p('Beverley', 'Brown', '1958-02-02'),
    'sonia-reid': _p('Sonia', 'Reid', '1965-04-04'),
    'clive-ellery': _p('Clive', 'Ellery', '1960-10-10', unknown=True,
                       note='Went to England in 1985. No word since. Nobody knows if he is alive.'),
    'pearl-shaw': _p('Pearl', 'Shaw', '1963-03-03'),
    'neville-shaw': _p('Neville', 'Shaw', '1961-07-19'),
    'simone-pennant': _p('Simone', 'Pennant', '1975-07-07'),
    'andre-ellery': _p('Andre', 'Ellery', '2012-02-01'),
    # generation 3
    'marlon-ellery': _p('Marlon', 'Ellery', '1978-05-12'),
    'sharon-ellery': _p('Sharon', 'Ellery', '1981-01-25'),
    'marcia-francis': _p('Marcia', 'Francis', '1977-08-08'),
    'trevor-francis': _p('Trevor', 'Francis', '1975-11-11'),
    'desmond-grant': _p('Desmond', 'Grant', '1980-02-02', '2024-11-11'),
    'delroy-grant': _p('Delroy', 'Grant', '1985-05-05'),
    'kemar-ellery': _p('Kemar', 'Ellery', '1980-03-03', '2019-01-05'),
    'tanya-ellery': _p('Tanya', 'Ellery', '1983-09-09'),
    'rohan-ellery': _p('Rohan', 'Ellery', '1986-12-12', '2025-06-06'),
    'keisha-ellery': _p('Keisha', 'Ellery', '1988-08-08'),
    'kerry-shaw': _p('Kerry', 'Shaw', '1992-04-14'),
    'dane-shaw': _p('Dane', 'Shaw', '1995-09-03'),
    # generation 4
    'jaden-ellery': _p('Jaden', 'Ellery', '2005-05-05'),
    'zara-francis': _p('Zara', 'Francis', '2005-12-20'),
    'brianna-ellery': _p('Brianna', 'Ellery', '2010-06-30'),
    'ava-ellery': _p('Ava', 'Ellery', '2012-04-04'),
    'liam-ellery': _p('Liam', 'Ellery', '2016-01-01'),
}

# (child, parent, kind)
CHILDREN = [
    ('josiah-ellery', 'obadiah-ellery', 'birth'), ('josiah-ellery', 'louisa-ellery', 'birth'),
    ('hyacinth-ellery', 'obadiah-ellery', 'birth'), ('hyacinth-ellery', 'louisa-ellery', 'birth'),
    *[(c, p, 'birth') for c in ('winston-ellery', 'daphne-grant', 'lloyd-ellery', 'clive-ellery', 'pearl-shaw')
      for p in ('josiah-ellery', 'myrtle-ellery')],
    ('andre-ellery', 'josiah-ellery', 'adopted'), ('andre-ellery', 'iris-pennant', 'adopted'),
    ('simone-pennant', 'iris-pennant', 'birth'), ('simone-pennant', 'victor-pennant', 'birth'),
    ('marlon-ellery', 'winston-ellery', 'birth'), ('marlon-ellery', 'gloria-ellery', 'birth'),
    ('sharon-ellery', 'winston-ellery', 'birth'), ('sharon-ellery', 'gloria-ellery', 'birth'),
    ('marcia-francis', 'daphne-grant', 'birth'), ('marcia-francis', 'errol-grant', 'birth'),
    ('desmond-grant', 'daphne-grant', 'birth'), ('desmond-grant', 'errol-grant', 'birth'),
    ('delroy-grant', 'errol-grant', 'birth'), ('delroy-grant', 'yvonne-small', 'birth'),
    *[(c, p, 'birth') for c in ('kemar-ellery', 'tanya-ellery', 'rohan-ellery') for p in ('lloyd-ellery', 'beverley-brown')],
    ('kerry-shaw', 'pearl-shaw', 'birth'), ('kerry-shaw', 'neville-shaw', 'birth'),
    ('dane-shaw', 'pearl-shaw', 'adopted'), ('dane-shaw', 'neville-shaw', 'adopted'),
    ('jaden-ellery', 'kemar-ellery', 'birth'),
    ('zara-francis', 'marcia-francis', 'birth'), ('zara-francis', 'trevor-francis', 'birth'),
    ('brianna-ellery', 'tanya-ellery', 'birth'),
    ('ava-ellery', 'rohan-ellery', 'birth'), ('ava-ellery', 'keisha-ellery', 'birth'),
    ('liam-ellery', 'rohan-ellery', 'birth'), ('liam-ellery', 'keisha-ellery', 'birth'),
]

# (a, b, from, to) ; to is the end of the marriage by divorce. A death ends it by itself.
MARRIAGES = [
    ('obadiah-ellery', 'louisa-ellery', '1926-01-09', None),
    ('josiah-ellery', 'myrtle-ellery', '1951-04-07', None),
    ('iris-pennant', 'victor-pennant', '1972-05-06', '1990-10-01'),
    ('josiah-ellery', 'iris-pennant', '2014-02-14', None),           # his second marriage
    ('winston-ellery', 'gloria-ellery', '1976-12-18', None),
    ('daphne-grant', 'errol-grant', '1976-03-03', None),
    ('pearl-shaw', 'neville-shaw', '1990-12-12', None),
    ('marcia-francis', 'trevor-francis', '2003-02-22', None),
    ('rohan-ellery', 'keisha-ellery', '2010-10-10', None),
]

# (a, b, lived together from) ; a partner who may count as a spouse (s.2(1))
PARTNERS = [
    ('lloyd-ellery', 'sonia-reid', '2010-06-01'),
]

PARCELS = {
    'family-land': {'title': 'Ellery family land', 'parish': 'St. Elizabeth', 'district': 'Cedar Rise (invented)',
                    'size': '4 acres', 'value': 6000000},
    'pen-lot': {'title': 'Pen lot', 'parish': 'St. Elizabeth', 'district': 'Cedar Rise (invented)',
                'size': 'half an acre', 'value': 900000},
}

# (person, parcel, from)
FIRST_HELD = [
    ('josiah-ellery', 'family-land', '1961-08-01'),
    ('hyacinth-ellery', 'pen-lot', '1966-02-01'),
]

# Papers the family does NOT hold. Every other paper the chains need is held.
MISSING = {
    'death-certificate-lloyd-ellery',
    'death-certificate-kemar-ellery',
    'court-order-spouse-sonia-reid',
}

FAMILY = {'as_of': AS_OF, 'people': PEOPLE, 'children': [list(c) for c in CHILDREN],
          'marriages': [list(m) for m in MARRIAGES], 'partners': [list(p) for p in PARTNERS],
          'parcels': PARCELS, 'first_held': [list(f) for f in FIRST_HELD], 'missing': sorted(MISSING)}
