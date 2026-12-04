import json, os, re
from fractions import Fraction
import pytest
from heir_line import engine

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CASES = json.load(open(os.path.join(HERE, 'law_cases.json'), encoding='utf-8'))['cases']
RULES = json.load(open(os.path.join(ROOT, 'heir_line', 'rules_jm.json'), encoding='utf-8'))


@pytest.mark.parametrize('c', CASES, ids=[c['name'] for c in CASES])
def test_law_case(c):
    got = engine.split_estate(c['family'], c['dead'], c['date'], c['value'])
    parts = {k: str(v) for k, v in got.parts.items()}
    assert parts == c['expect'], c['why']
    assert sum(got.parts.values(), Fraction(0)) in (Fraction(0), Fraction(1))
    for m in c['marks']:
        assert any(m in x for x in got.marks), (m, got.marks)
    for heir in c['expect']:
        assert got.rules[heir], heir
        # A relative group's own rule (Item 4(1)(a) to (e)) is the one quoted to its heirs, never another group's words.
        for r in c['rules']:
            if r.startswith('JM-OTHERS'):
                assert r in got.rules[heir], (heir, r, got.rules[heir])


def _flat(s):
    return re.sub(r'\s+', ' ', s.replace('\u2019', "'").replace('"', "'"))


def test_every_rule_has_a_source():
    text = _flat(open(os.path.join(ROOT, 'docs', 'law', 'RULES.md'), encoding='utf-8').read())
    names = [r['name'] for r in RULES['rules']]
    assert len(names) == len(set(names))
    for r in RULES['rules']:
        assert r['section'] and r['words'] and r['source'].startswith('https://'), r['name']
        assert _flat(r['words']) in text, ('words not quoted in RULES.md', r['name'])
        assert f"### {r['name']}:" in open(os.path.join(ROOT, 'docs', 'law', 'RULES.md'), encoding='utf-8').read(), r['name']


def test_cases_name_known_rules():
    names = {r['name'] for r in RULES['rules']}
    for c in CASES:
        for r in c['rules']:
            assert r in names or re.fullmatch(r'N\d+', r), (c['name'], r)


def test_rule_words_are_in_the_checked_sources():
    # Each rule's words must sit inside a source checked by hand: the Act quotes read on the PDF page pictures
    # (docs/law/act-quoted-sections.md) or the saved Ministry of Justice statute page. Letters and digits only.
    import html, json, os, re
    law = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'law')
    norm = lambda t: re.sub(r'[^a-z0-9]', '', t.lower())
    act = norm(open(os.path.join(law, 'act-quoted-sections.md'), encoding='utf-8').read())
    moj = norm(html.unescape(re.sub(r'<[^>]+>', ' ', open(os.path.join(law, 'moj-statute-page.html'), encoding='utf-8').read())))
    rules = json.load(open(os.path.join(law, '..', '..', 'heir_line', 'rules_jm.json'), encoding='utf-8'))['rules']
    missing = [r['name'] for r in rules if norm(r['words']) not in act and norm(r['words']) not in moj]
    assert missing == [], missing
