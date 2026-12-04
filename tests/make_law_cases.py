"""Writes tests/law_cases.json. Each case is built straight from the quoted words in docs/law/RULES.md.
Expected parts are fractions of the dead person's estate. Worked by hand; the working is in 'why'."""
import json, os

def P(born='1950-01-01', died=None, will=False, unknown=False):
    return {'born': born, 'died': died, 'will': will, 'died_unknown': unknown}

D = '2020-06-01'   # the death in most cases
BIG = 1000000      # J$; 1/10 of it is more than J$10,000

def fam(people, children=(), marriages=(), partners=()):
    return {'people': people, 'children': [list(c) for c in children],
            'marriages': [list(m) for m in marriages], 'partners': [list(p) for p in partners]}

cases = []
def case(name, rules, why, family, expect, value=BIG, dead='x', date=D, marks=None):
    family['people'][dead]['died'] = date
    cases.append({'name': name, 'rules': rules, 'why': why, 'dead': dead, 'date': date, 'value': value,
                  'family': family, 'expect': expect, 'marks': marks or []})

kids2 = lambda: {'x': P(), 's': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01')}
case('spouse and two children', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     'spouse 1/10 first, then 1/2 of the 9/10 left = 11/20; the other 9/20 in 2 equal parts = 9/40 each. AGD: "½ to Spouse ½ to children in equal shares"',
     fam(kids2(), [('a', 'x'), ('b', 'x')], [('x', 's', '1970-01-01', None)]),
     {'s': '11/20', 'a': '9/40', 'b': '9/40'})
case('spouse and one child', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     '1/10 + 2/3 of 9/10 = 7/10; the child 3/10. AGD: "If only 1 child, 2/3 to the spouse 1/3 to the Child"',
     fam({'x': P(), 's': P(), 'a': P('1975-01-01')}, [('a', 'x')], [('x', 's', '1970-01-01', None)]),
     {'s': '7/10', 'a': '3/10'})
case('spouse, two children and both parents', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     'as the first case; AGD: "(Parents do not share in the estate)"',
     fam({**kids2(), 'm': P('1925-01-01'), 'f': P('1924-01-01')}, [('a', 'x'), ('b', 'x'), ('x', 'm'), ('x', 'f')], [('x', 's', '1970-01-01', None)]),
     {'s': '11/20', 'a': '9/40', 'b': '9/40'})
case('two children and a parent, no spouse', ['JM-ISSUE'],
     'Item 2(a): all to the issue, equal. AGD: "Children take absolutely in equal shares (Parents do not share in the estate)"',
     fam({'x': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01'), 'm': P('1925-01-01')}, [('a', 'x'), ('b', 'x'), ('x', 'm')]),
     {'a': '1/2', 'b': '1/2'})
case('spouse and both parents, no issue', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-PARENTS'],
     '1/10 + 2/3 of 9/10 = 7/10; Item 3(b): parents share the other 3/10 equally = 3/20 each',
     fam({'x': P(), 's': P(), 'm': P('1925-01-01'), 'f': P('1924-01-01')}, [('x', 'm'), ('x', 'f')], [('x', 's', '1970-01-01', None)]),
     {'s': '7/10', 'm': '3/20', 'f': '3/20'})
case('spouse only', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE'],
     'Item 1(d)(i): "the whole of the residue"; with the first sum the spouse holds all',
     fam({'x': P(), 's': P()}, marriages=[('x', 's', '1970-01-01', None)]), {'s': '1'})
case('both parents only', ['JM-PARENTS'], 'Item 3(a): equal shares',
     fam({'x': P(), 'm': P('1925-01-01'), 'f': P('1924-01-01')}, [('x', 'm'), ('x', 'f')]), {'m': '1/2', 'f': '1/2'})
case('one parent only', ['JM-PARENTS'], 'Item 3(a): "surviving parent ... the residuary estate"',
     fam({'x': P(), 'm': P('1925-01-01'), 'f': P('1924-01-01', '2000-01-01')}, [('x', 'm'), ('x', 'f')]), {'m': '1'})
case('a child died first and left two children', ['JM-ISSUE'],
     's.5(1)(i): 2 stocks; the dead child\'s 1/2 goes to her 2 children "according to their stocks" = 1/4 each',
     fam({'x': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01', '2010-01-01'), 'b1': P('2000-01-01'), 'b2': P('2002-01-01')},
         [('a', 'x'), ('b', 'x'), ('b1', 'b'), ('b2', 'b')]),
     {'a': '1/2', 'b1': '1/4', 'b2': '1/4'})
case('s.4(5): a child who died first still counts against the spouse', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE', 'JM-S4-5'],
     'one living child and one dead child with a child alive: count 2 children, so the spouse takes 1/10 + 1/2 of 9/10 = 11/20, not 7/10; the two stocks get 9/40 each',
     fam({'x': P(), 's': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01', '2010-01-01'), 'b1': P('2000-01-01')},
         [('a', 'x'), ('b', 'x'), ('b1', 'b')], [('x', 's', '1970-01-01', None)]),
     {'s': '11/20', 'a': '9/40', 'b1': '9/40'})
case('a child who died first with no line is not counted', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     'only one child counts: 7/10 and 3/10',
     fam({'x': P(), 's': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01', '2010-01-01')}, [('a', 'x'), ('b', 'x')], [('x', 's', '1970-01-01', None)]),
     {'s': '7/10', 'a': '3/10'})
case('no issue takes whose parent is living', ['JM-ISSUE'],
     's.5(1)(i): "no issue shall take whose parent is living at the death"',
     fam({'x': P(), 'a': P('1975-01-01'), 'a1': P('2000-01-01')}, [('a', 'x'), ('a1', 'a')]), {'a': '1'})
case('adopted child counts', ['JM-ISSUE', 'JM-ISSUE-DEF'], 's.2: "issue" includes an adopted child',
     fam({'x': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01')}, [('a', 'x'), ('b', 'x', 'adopted')]), {'a': '1/2', 'b': '1/2'})
sib = lambda extra=None: {'x': P(), 'm': P('1920-01-01', '2000-01-01'), 'f': P('1920-01-01', '2001-01-01'), 'f2': P('1930-01-01'), **(extra or {})}
case('a whole blood brother comes before a half blood sister', ['JM-OTHERS-A'],
     'Item 4(1)(a) before (b): the whole blood class takes all',
     fam(sib({'w': P('1952-01-01'), 'h': P('1960-01-01')}), [('x', 'm'), ('x', 'f'), ('w', 'm'), ('w', 'f'), ('h', 'f'), ('h', 'f2')]),
     {'w': '1'})
case('only a half blood sister', ['JM-OTHERS-B'], 'Item 4(1)(b)',
     fam(sib({'h': P('1960-01-01')}), [('x', 'm'), ('x', 'f'), ('h', 'f'), ('h', 'f2')]), {'h': '1'})
case('a brother died first and left two children', ['JM-OTHERS-A'],
     's.5(3) repeats the issue trusts for brothers and sisters: 1/2 to the living sister, 1/4 to each child of the dead brother',
     fam(sib({'w': P('1952-01-01'), 'v': P('1954-01-01', '2010-01-01'), 'v1': P('1980-01-01'), 'v2': P('1982-01-01')}),
         [('x', 'm'), ('x', 'f'), ('w', 'm'), ('w', 'f'), ('v', 'm'), ('v', 'f'), ('v1', 'v'), ('v2', 'v')]),
     {'w': '1/2', 'v1': '1/4', 'v2': '1/4'})
case('grandparents', ['JM-OTHERS-C'], 'Item 4(1)(c): "on the grandparents ... in equal shares"',
     fam({'x': P('1990-01-01'), 'm': P('1960-01-01', '2015-01-01'), 'g1': P('1930-01-01'), 'g2': P('1932-01-01')},
         [('x', 'm'), ('m', 'g1'), ('m', 'g2')]), {'g1': '1/2', 'g2': '1/2'})
case('an aunt of the whole blood', ['JM-OTHERS-D'], 'Item 4(1)(d)',
     fam({'x': P('1990-01-01'), 'm': P('1960-01-01', '2015-01-01'), 'g1': P('1930-01-01', '2010-01-01'), 'g2': P('1932-01-01', '2011-01-01'), 'u': P('1962-01-01')},
         [('x', 'm'), ('m', 'g1'), ('m', 'g2'), ('u', 'g1'), ('u', 'g2')]), {'u': '1'})
case('nobody left: the Crown', ['JM-CROWN'], 'Item 5(a)', fam({'x': P()}), {'the-crown': '1'})
case('a small estate: the J$10,000 floor', ['JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     'value J$50,000: 1/10 is J$5,000, less than J$10,000, so the first sum is 10,000/50,000 = 1/5; then 1/2 of 4/5 = 2/5; spouse 3/5; children 1/5 each',
     fam(kids2(), [('a', 'x'), ('b', 'x')], [('x', 's', '1970-01-01', None)]), {'s': '3/5', 'a': '1/5', 'b': '1/5'}, value=50000)
case('a partner of 6 years is a spouse', ['JM-SPOUSE-DEF', 'JM-SPOUSE-SUM', 'JM-SPOUSE-RESIDUE', 'JM-ISSUE'],
     's.2(1): lived together "not less than five years immediately preceding" the death, both single',
     fam({'x': P(), 'p': P(), 'a': P('1975-01-01')}, [('a', 'x')], partners=[('x', 'p', '2014-01-01')]), {'p': '7/10', 'a': '3/10'},
     marks=['p: needs a Court order declaring the surviving spouse', 'a: depends on a Court order declaring the surviving spouse'])
case('a partner of 4 years is not a spouse', ['JM-SPOUSE-DEF', 'JM-ISSUE'], 's.2(1): less than five years',
     fam({'x': P(), 'p': P(), 'a': P('1975-01-01')}, [('a', 'x')], partners=[('x', 'p', '2016-06-02')]), {'a': '1'})
case('a partner who stopped living with the dead person before the death is not a spouse', ['JM-SPOUSE-DEF', 'JM-ISSUE'],
     's.2(1): the five years must be "immediately preceding the date of his death"; they lived together 2010 to 2019',
     fam({'x': P(), 'p': P(), 'a': P('1975-01-01')}, [('a', 'x')], partners=[('x', 'p', '2010-01-01', '2019-01-01')]), {'a': '1'})
case('an uncle of the half blood', ['JM-OTHERS-E'], 'Item 4(1)(e): no whole blood uncle or aunt; the half brother of the dead mother takes',
     fam({'x': P('1990-01-01'), 'm': P('1960-01-01', '2015-01-01'), 'g1': P('1930-01-01', '2010-01-01'), 'g2': P('1932-01-01', '2011-01-01'),
          'g3': P('1935-01-01', '2012-01-01'), 'u': P('1965-01-01')},
         [('x', 'm'), ('m', 'g1'), ('m', 'g2'), ('u', 'g1'), ('u', 'g3')]), {'u': '1'})
case('a partner who is still married to someone else is not a spouse', ['JM-SPOUSE-DEF', 'JM-ISSUE'], 's.2(1): "a single man" / "a single woman"',
     fam({'x': P(), 'p': P(), 'q': P(), 'a': P('1975-01-01')}, [('a', 'x')], [('p', 'q', '1990-01-01', None)], [('x', 'p', '2010-01-01')]), {'a': '1'})
case('a divorced spouse is not a spouse', ['JM-ISSUE'], 'the marriage ended before the death',
     fam({'x': P(), 's': P(), 'a': P('1975-01-01')}, [('a', 'x')], [('x', 's', '1970-01-01', '1999-01-01')]), {'a': '1'})
case('a death before 1 January 2015 is not split', ['JM-TEXT-DATE'], 'A4: the law in force then was not read',
     fam({'x': P(), 'a': P('1975-01-01')}, [('a', 'x')]), {}, date='2010-06-01', marks=['the law in force then was not read'])
case('a death with a will is not split', ['N1'], 'N1: follows a will: read the will',
     fam({'x': P(will=True), 'a': P('1975-01-01')}, [('a', 'x')]), {}, marks=['follows a will: read the will'])

case('a child who dies under 18 and unmarried is not split', ['N3'],
     'N3: s.5(1)(i) gives issue a share only if they "attain the age of eighteen years or marry under that age"; the engine does not handle a death before that, so it refuses before any split',
     fam({'x': P('2010-01-01'), 'm': P('1980-01-01'), 'f': P('1980-01-01')}, [('x', 'm'), ('x', 'f')]), {},
     marks=['died under 18 and unmarried'])
case('one parent unknown and a half or whole sister: not split', ['N10'],
     'N10: Item 4(1)(a) and (b) need whole and half blood told apart; with one parent missing from the record they cannot be, so the engine refuses',
     fam({'x': P(), 'm': P('1920-01-01', '2000-01-01'), 'h': P('1955-01-01')}, [('x', 'm'), ('h', 'm')]), {},
     marks=['whole and half blood cannot be told apart'])

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'law_cases.json')
json.dump({'source': 'docs/law/RULES.md (quotes from the Act and the AGD Table of Distribution, read 3 Dec 2026)',
           'cases': cases}, open(out, 'w', encoding='utf-8'), indent=1)
print(len(cases), 'cases')
