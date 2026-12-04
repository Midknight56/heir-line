"""The walk over deaths (timeline.run): one estate per death, and refusals made before any split.

Each case is worked by hand from docs/law/RULES.md. The working is in the comment above it.
"""
from fractions import Fraction

from heir_line import build, demo, engine, timeline


def P(born='1950-01-01', died=None, will=False):
    return {'given': 'X', 'family': 'Y', 'born': born, 'died': died, 'will': will, 'died_unknown': False, 'note': None}


def family(people, children=(), marriages=(), parcels=None, first=()):
    return {'as_of': '2026-12-01', 'people': people, 'children': [list(c) for c in children],
            'marriages': [list(m) for m in marriages], 'partners': [], 'parcels': parcels or {},
            'first_held': [list(f) for f in first], 'missing': []}


def held(shares, parcel=None):
    out = {}
    for s in shares:
        if s['until'] is None and (parcel is None or s['parcel'] == parcel):
            out[s['holder']] = out.get(s['holder'], Fraction(0)) + Fraction(s['num'], s['den'])
    return out


def test_spouse_sum_once_per_estate_across_two_parcels():
    # x holds all of parcel A (J$40,000) and all of parcel B (J$40,000). x dies in 2020: wife s, children a and b.
    # Item 1(b) counts "the net value of the estate": one estate of J$80,000. 1/10 is J$8,000, less than J$10,000,
    # so the first sum is 10,000/80,000 = 1/8. Then 1/2 of the 7/8 left (Item 1(d)(ii)(B)): s holds 1/8 + 7/16 = 9/16.
    # a and b: 7/32 each. Counted per share, the floor would be taken twice (1/4 of each J$40,000): s would hold 5/8.
    f = family({'x': P(died='2020-06-01'), 's': P(), 'a': P('1975-01-01'), 'b': P('1977-01-01')},
               [('a', 'x'), ('b', 'x')], [('x', 's', '1970-01-01', None)],
               {'A': {'value': 40000}, 'B': {'value': 40000}}, [('x', 'A', '1990-01-01'), ('x', 'B', '1990-01-01')])
    shares = timeline.run(f)
    for parcel in ('A', 'B'):
        assert held(shares, parcel) == {'s': Fraction(9, 16), 'a': Fraction(7, 32), 'b': Fraction(7, 32)}, parcel


def test_spouse_sum_once_when_one_person_holds_two_shares_of_one_parcel():
    # p holds the land (J$160,000). p dies 2016, no spouse: children x and z take 1/2 each (Item 2(a)).
    # z dies 2017: no spouse, no issue, both parents dead: whole blood brother x takes z's 1/2 (Item 4(1)(a)).
    # x now holds two shares of 1/2. x dies 2020: wife s, children a and b. x's estate is J$160,000 in all:
    # 1/10 is J$16,000, more than J$10,000, so the first sum is 1/10. s: 1/10 + 1/2 of 9/10 = 11/20 of x's land.
    # Counted per share (J$80,000 each) the floor of J$10,000 would win twice: s would hold 9/16 instead of 11/20.
    f = family({'q': P('1945-01-01', '2010-01-01'), 'p': P('1945-01-01', '2016-03-01'),
                'x': P('1970-01-01', '2020-06-01'), 'z': P('1972-01-01', '2017-03-01'),
                's': P('1970-01-01'), 'a': P('1995-01-01'), 'b': P('1997-01-01')},
               [('x', 'p'), ('x', 'q'), ('z', 'p'), ('z', 'q'), ('a', 'x'), ('b', 'x')],
               [('x', 's', '1993-01-01', None)], {'L': {'value': 160000}}, [('p', 'L', '1980-01-01')])
    shares = timeline.run(f)
    assert held(shares) == {'s': Fraction(11, 20), 'a': Fraction(9, 40), 'b': Fraction(9, 40)}
    # Each of x's two shares is cut by the same fractions, so each new share still traces to the share it came from.
    xs = [s['name'] for s in shares if s['holder'] == 'x']
    assert len(xs) == 2
    for name in xs:
        got = {s['holder']: Fraction(s['num'], s['den']) for s in shares if s['came_from'] == name}
        assert got == {'s': Fraction(11, 40), 'a': Fraction(9, 80), 'b': Fraction(9, 80)}, name


def test_a_child_who_dies_under_18_and_unmarried_is_refused_before_any_split():
    # N3 (s.5(1)(i), s.5(2)): a child's share under the statutory trusts depends on reaching 18 or marrying.
    # The engine does not handle a child who dies before that. It must refuse, not split.
    f = family({'x': P(died='2020-06-01'), 'k': P('2010-01-01', '2022-01-01'), 'j': P('2012-01-01')},
               [('k', 'x'), ('j', 'x')], (), {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    shares = timeline.run(f)
    k = [s for s in shares if s['holder'] == 'k']
    assert k and all(s['until'] is None for s in k)
    assert any('under 18 and unmarried' in m for s in k for m in s['marks'])
    assert held(shares) == {'k': Fraction(1, 2), 'j': Fraction(1, 2)}


def test_half_blood_with_one_parent_unknown_is_refused_before_any_split():
    # N10: with one parent missing from the record, whole and half blood (Item 4(1)(a), (b)) cannot be told apart.
    f = family({'m': P('1920-01-01', '2000-01-01'), 'x': P('1950-01-01', '2020-06-01'), 'h': P('1955-01-01')},
               [('x', 'm'), ('h', 'm')], (), {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    got = engine.split_estate(timeline.Family(f), 'x', '2020-06-01', 1000000)
    assert got.parts == {}
    assert any('N10' in m for m in got.marks)


def test_andre_what_if_is_refused():
    # Andre Ellery (born 2012) is 14 on 1 Dec 2026. His death is N3: no shares may be made for it.
    out = dict(build.scenarios(demo.FAMILY))
    assert out['andre-ellery dies'] == []
    assert 'andre-ellery dies' in build.refused(demo.FAMILY)
    assert 'under 18 and unmarried' in build.refused(demo.FAMILY)['andre-ellery dies']


def test_a_court_order_for_a_partner_marks_every_branch_it_changes():
    # x lived with p from 2010 (both single), x dies 2020 with child a: p takes as spouse only with a Court order
    # (JM-SPOUSE-DEF). Without it, a takes all, so a's share depends on the same order. a dies 2022 leaving c:
    # c's share came through a's, so it depends on the order too. Each of them needs the order as a paper.
    f = family({'x': P('1950-01-01', '2020-06-01'), 'p': P('1955-01-01'), 'a': P('1975-01-01', '2022-06-01'),
                'c': P('2000-01-01')}, [('a', 'x'), ('c', 'a')], (), {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    f['partners'] = [['x', 'p', '2010-01-01']]
    shares = timeline.run(f)
    now = {s['holder']: s for s in shares if s['until'] is None}
    assert set(now) == {'p', 'c'}
    for who in ('p', 'c'):
        assert any('Court order' in m for m in now[who]['marks']), (who, now[who]['marks'])
    a = next(s for s in shares if s['holder'] == 'a')
    assert any('Court order' in m for m in a['marks']), a['marks']
    assert 'court-order-spouse-p' in a['needs']


def test_cohabitation_that_ended_before_the_death_does_not_count():
    # s.2(1): five years "immediately preceding the date of his death". They lived together 2010 to 2019; x dies 2020.
    f = family({'x': P('1950-01-01', '2020-06-01'), 'p': P('1955-01-01'), 'a': P('1975-01-01')}, [('a', 'x')], (),
               {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    f['partners'] = [['x', 'p', '2010-01-01', '2019-01-01']]
    assert held(timeline.run(f)) == {'a': Fraction(1)}


def test_a_partner_given_twice_counts_once():
    # The same couple typed twice is one partner. x dies 2020 (estate J$1,000,000), partner p since 2010, children a, b.
    # Item 1(b): p takes J$100,000 = 1/10, then half of the rest (9/20) as there is more than one child: p 11/20.
    f = family({'x': P('1950-01-01', '2020-06-01'), 'p': P('1955-01-01'), 'a': P('1975-01-01'), 'b': P('1977-01-01')},
               [('a', 'x'), ('b', 'x')], (), {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    f['partners'] = [['x', 'p', '2010-01-01', None], ['p', 'x', '2010-01-01', None]]
    assert held(timeline.run(f))['p'] == Fraction(11, 20)


def test_two_partners_who_could_each_count_as_spouse_are_refused():
    # s.2(2)(a): "only one such person shall be so regarded". The engine cannot pick one, so it does not split (N12).
    f = family({'x': P('1950-01-01', '2020-06-01'), 'p': P('1955-01-01'), 'q': P('1956-01-01'), 'a': P('1975-01-01')},
               [('a', 'x')], (), {'L': {'value': 1000000}}, [('x', 'L', '1990-01-01')])
    f['partners'] = [['x', 'p', '2010-01-01', None], ['x', 'q', '2012-01-01', None]]
    shares = timeline.run(f)
    assert held(shares) == {'x': Fraction(1)}
    assert any('N12' in m for s in shares for m in s['marks'])
