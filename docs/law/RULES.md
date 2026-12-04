# Rules the engine applies (Jamaica)

Information to help you prepare. Not legal advice.

Read on 3 Dec 2026 by lane B. Nobody with legal training checked this file. Every rule below quotes the words it
comes from. A rule with no quote here is not in the engine.

## Sources

| Id | Source | URL | File |
| --- | --- | --- | --- |
| ACT | The Intestates' Estates and Property Charges Act, revised text. Pages authorized by L.N. 104A/2019 and L.N. 17/1989. The official statute page says "Operational Date: June 1, 1937" and "Last Amendment: January 1, 2015". | https://laws.moj.gov.jm/library/statute/the-intestates-estates-and-property-charges-act/download | `intestates-estates-act.pdf` (19 pages, a scan; read as pictures, page by page) |
| AGD | Administrator-General's Department, "Administration of Estates", section "Table of Distribution" | https://agd.gov.jm/agd-services/administration-of-estates/ | `agd-agd-services-administration-of-estates.html` |

Each Act quote below names its PDF page and printed page. All 15 were read on the page pictures and matched word for
word on 4 Dec 2026; the clean text is in `act-quoted-sections.md`. `intestates-estates-act.txt` is machine text from
the scan, kept as downloaded, and has many errors: do not use it to check a quote. JM-TEXT-DATE quotes the Ministry of
Justice statute web page (`moj-statute-page.html`), not the PDF. Every other rule's words come from the Act PDF; the
AGD lines are the AGD pages.
| FAQ | Administrator-General's Department, "Faqs", section "How do I prove my relationship to the deceased?" | https://agd.gov.jm/about-us/faqs/ | `agd-about-us-faqs.html` |

## The rules

Each rule has an id. The engine stores each one as a `Rule` node with the same id, section, words and source.

### JM-S3: who the Act covers
- ACT s.3(1) (PDF page 4 to 5, printed page 4.01 to 4.02): "With regard to the real estate and personal inheritance of every person dying after the 1st June, 1937,
  there shall be abolished— (a) all existing modes, rules and canons of descent ..."
- ACT s.4(1) (PDF page 5, printed page 4.02): "The residuary estate of an intestate shall be distributed in the manner or held on the trusts specified
  in the following Table of Distribution—"
- Engine: a death on or before 1 June 1937 is not split. It is marked "before this Act".

### JM-TEXT-DATE: which deaths these rules cover
- Official statute page: "Operational Date : June 1, 1937" and "Last Amendment : January 1, 2015".
- Engine: a death on or after 1 January 2015 is split by the rules in this file. A death before it is marked "the law
  in force then was not read" and is not split (A4).

### JM-SPOUSE-SUM: the spouse's first sum
- ACT s.4(1), Item 1(b) (PDF page 6, printed page 5): "ten thousand dollars or a sum equal to ten per cent of the net value of the estate (excluding
  personal chattels), whichever is greater, free of death duties and costs;"
- AGD: "The spouse is further entitled to $10,000.00 or 1/10 of the net estate (whichever is greater), as an absolute
  interest, with interest thereon at a rate of 10% until paid."
- Engine: the spouse first takes the greater of J$10,000 and 1/10 of the dead person's estate, counted as part of
  the land's value (see Assumption A1). The estate is ONE sum per death: every share of land the dead person held on
  that day, on every parcel, added up. The first sum is worked out once on that total. Each share the person held is
  then cut by the same fractions, so every new share still points back to the share it came from. The rest is "the
  residue". Worked tests: `tests/test_timeline.py` (two parcels; two shares of one parcel).

### JM-SPOUSE-RESIDUE: the spouse's part of the residue
- ACT s.4(1), Item 1(d) (PDF page 6 to 7, printed page 5 to 6): "the whole or a proportion of the residue of the residuary estate (after making provisions
  pursuant to paragraphs (a), (b) and (c) apportioned on the following principles—
  (i) if there is no child or other issue and no parent surviving the intestate, the whole of the residue aforesaid,
  absolutely;
  (ii) subject to subsection (5)— (A) if there is only one child of the intestate, two-thirds of such residue,
  absolutely; (B) if there is more than one child of the intestate, one-half of such residue, absolutely;
  (iii) if there is no child or other issue surviving the intestate but a surviving parent or parents, as the case
  may be, two-thirds of such residue, absolutely."
- AGD table: "Spouse, children and parents: ½ to Spouse ½ to children in equal shares If only 1 child, 2/3 to the
  spouse 1/3 to the Child. (Parents do not share in the estate)" and "Spouse and parents only: 2/3 to spouse & 1/3 to
  parents (in equal share if both alive)".

### JM-ISSUE: children and their lines
- ACT s.4(1), Item 2 (PDF page 7, printed page 6): "There shall be held upon the statutory trusts for the issue of the intestate— (a) if the
  intestate leaves no surviving spouse, the residuary estate; (b) if the intestate leaves a surviving spouse, the
  residuary estate after taking account of all entitlements of the surviving spouse under Item 1."
- ACT s.5(1)(i) (PDF page 10, printed page 9): "in trust, in equal shares if more than one, for all or any the children or child of the intestate,
  living at the death of the intestate, who attain the age of eighteen years or marry under that age, and for all or
  any of the issue living at the death of the intestate who attain the age of eighteen years or marry under that age
  of any child of the intestate who predeceases the intestate, such issue to take through all degrees, according to
  their stocks, in equal shares if more than one, the share which their parent would have taken if living at the
  death of the intestate, and so that no issue shall take whose parent is living at the death of the intestate and
  so capable of taking;"
- AGD table: "Children and parents only: Children take absolutely in equal shares (Parents do not share in the
  estate)".
- Engine: each child alive at the death takes one equal part. A child who died first, and left a line alive at the
  death, is one part too; that part goes down the line the same way. A child who died first with no line alive is
  not counted.

### JM-S4-5: a child who died first still counts against the spouse
- ACT s.4(5) (PDF page 9, printed page 8): "Where a child of an intestate predeceases the intestate and is survived by issue who survives the
  intestate the issue shall take the share to which that child would have been entitled, so, however, that the
  apportionment of the estate between the spouse and issue shall be on such basis as would apply if the child of the
  intestate had survived the intestate."
- Engine: when it picks 2/3 (one child) or 1/2 (more than one child) for the spouse, it counts such a child as alive.

### JM-PARENTS: parents
- ACT s.4(1), Item 3 (PDF page 7 to 8, printed page 6 to 7): "If the intestate leaves a parent or parents and— (a) leaves no surviving spouse or issue, the
  parents or surviving parent, as the case may be, shall take (where more than one survive the intestate, in equal
  shares) the residuary estate, absolutely; (b) leaves a surviving spouse but no issue, the parents or surviving
  parent, as the case may be, shall take (where more than one survive the intestate, in equal shares) the residue of
  the residuary estate after payment or appropriation of all entitlements of the surviving spouse under Item 1,
  absolutely."
- AGD table: "Parents survive, but no spouse or children: Parents take absolutely in equal shares. Single surviving
  parent takes absolutely."

### Item 4(1): brothers, sisters, grandparents, uncles and aunts (rules JM-OTHERS-A to JM-OTHERS-E)
- ACT s.4(1), Item 4(1) (PDF page 8, printed page 7): "If the intestate leaves no surviving spouse, issue or parents, the residuary estate shall
  devolve on the other relatives entitled under this Item who survive the intestate, in the following order and
  manner, namely— (a) firstly, be held under the statutory trusts for the brothers and sisters of the whole blood of
  the intestate; but if no person takes an absolutely vested interest under such trusts; then (b) secondly, be held
  under the statutory trusts for the brothers and sisters of the half blood of the intestate; but if no person takes
  an absolutely vested interest under such trusts; then (c) thirdly, on the grandparents of the intestate and, if more
  than one survive the intestate, in equal shares; but if there is no member of this class; then (d) fourthly, be held
  under the statutory trusts for the uncles and aunts of the intestate (being brothers and sisters of the whole blood
  of a parent of the intestate); but if no person takes an absolutely vested interest under such trusts; then
  (e) fifthly, be held under the statutory trusts for the uncles and aunts of the intestate (being brothers and sisters
  of the half blood of a parent of the intestate)."
- ACT s.5(3) (PDF page 12, printed page 11): "Where under this Part the residuary estate of an intestate or any part thereof is directed to be held
  on the statutory trusts for any class of relatives of the intestate, other than issue of the intestate, the same
  shall be held on trusts corresponding to the statutory trusts for the issue of the intestate (other than the
  provision for bringing any money or property into account) as if such trusts (other than as aforesaid) were repeated
  with the substitution of references to the members or member of that class for references to the children or child
  of the intestate."
- Engine: the first class with someone who takes gets all of it. Inside classes (a), (b), (d) and (e), a member who
  died first is replaced by their own line, as in JM-ISSUE. Class (c) has no lines: "on the grandparents".
- Whole blood means both parents shared. Half blood means one parent shared.
- Each class has its own rule id, so a share quotes only its own class's words (fix round 2: a grandparent's share
  quoted the brothers and sisters clause before).

### JM-OTHERS-A: brothers and sisters of the whole blood
- ACT s.4(1), Item 4(a) (PDF page 8, printed page 7): "(a) firstly, be held under the statutory trusts for the brothers and sisters of the whole blood of the intestate;"

### JM-OTHERS-B: brothers and sisters of the half blood
- ACT s.4(1), Item 4(b) (PDF page 8, printed page 7): "(b) secondly, be held under the statutory trusts for the brothers and sisters of the half blood of the intestate;"

### JM-OTHERS-C: grandparents
- ACT s.4(1), Item 4(c) (PDF page 8, printed page 7): "(c) thirdly, on the grandparents of the intestate and, if more than one survive the intestate, in equal shares;"

### JM-OTHERS-D: uncles and aunts of the whole blood
- ACT s.4(1), Item 4(d) (PDF page 8, printed page 7): "(d) fourthly, be held under the statutory trusts for the uncles and aunts of the intestate (being brothers and sisters of the whole blood of a parent of the intestate);"

### JM-OTHERS-E: uncles and aunts of the half blood
- ACT s.4(1), Item 4(e) (PDF page 8, printed page 7): "(e) fifthly, be held under the statutory trusts for the uncles and aunts of the intestate (being brothers and sisters of the half blood of a parent of the intestate)."

### JM-CROWN: nobody left
- ACT s.4(1), Item 5 (PDF page 9, printed page 8): "If— (a) the intestate leaves no surviving spouse, issue, parents or other eligible relatives;
  or (b) for any other reason there is default of any person taking an absolute interest under the preceding Items
  of this Table, then, subject to subsection (2) the residuary estate of the intestate shall devolve on the Crown as
  bona vacantia."
- Engine: the share goes to a holder named "The Crown". Subsection (2) (the Crown "may provide for dependants", PDF page 9, printed page 8) is
  not handled.

### JM-SPOUSE-DEF: who is a spouse
- ACT s.2(1) (PDF page 4, printed page 4.01): "'spouse' includes— (a) a single woman who has lived and cohabited with a single man as if she were in
  law his wife for a period of not less than five years immediately preceding the date of his death; and (b) a single
  man who has lived and cohabited with a single woman as if he were in law her husband for a period of not less than
  five years immediately preceding the date of her death."
- ACT s.2(1) (PDF page 4, printed page 4.01): "'single woman' and 'single man' used with reference to the definition of 'spouse' include a widow or
  widower, as the case may be, or a divorcee;"
- ACT s.2(2) (PDF page 4, printed page 4.01): "For the purposes of this Act where a person who is a single woman or single man may be regarded as a
  spouse of an intestate then as respects such intestate— (a) only one such person shall be so regarded; and (b) to
  be identified as the surviving spouse, that single man or woman, as the case may be, shall make an application to
  the Court for an order declaring that person to be the surviving spouse of the intestate."
- Engine: a spouse is a person married to the dead person on the day of death (the marriage has no end date before
  it). Else, a partner who lived with them for 5 years or more up to the death, when neither was married to someone
  else. Such a partner needs the Court order: the papers list asks for it.

### JM-ISSUE-DEF: adopted children count
- ACT s.2(1) (PDF page 3, printed page 4): "'issue' includes an adopted child or a child en ventre sa mere at the death of the intestate;"
- Engine: a `CHILD_OF` link of kind `adopted` counts like kind `birth`. A child not yet born at the death is not
  handled (see N8).

### JM-MINOR: a share held by someone under 18 is held on trust
- ACT s.5(1)(i), quoted above: children and issue take if they "attain the age of eighteen years or marry under that
  age".
- AGD: "If an individual dies intestate and there are minor beneficiaries the Administrator-General is mandated by the
  Intestate's Estates and Property Charges Act to administer the estate."
- Engine: a holder under 18 today is shown with the mark "under 18: held on trust until 18; the Administrator-General
  acts". The engine does not take the share away.

### JM-PAPERS: papers that prove each link
- FAQ: "A widow/widower of the deceased needs to furnish proof of the marriage. This is done by submitting to the AGD
  a certified copy of the Marriage Certificate."
- FAQ: "It is necessary that a Common Law Spouse make an application to the Court for a Declaration that he or she be
  considered the spouse of the deceased."
- FAQ: "A child of the deceased needs to prove paternity. This is done by submitting to the AGD a certified copy of
  the Birth Certificate of the child."
- FAQ: "A grandchild has to forward to the AGD the Death Certificate of their deceased parent and their Birth
  Certificate with the name of the deceased parent endorsed thereon."
- FAQ: "The Death Certificate of the deceased is a very important document and a certified copy of same must be
  submitted to the AGD as soon as possible after the matter has been reported to the Department."
- Engine: every death in a chain needs a death certificate. Every child link a share passes through needs that
  child's birth certificate. Every spouse share needs a marriage certificate, or the Court order for a partner.

## Assumptions (my picks, written down; he can change them)

- A1. The land is the whole estate. There are no debts, costs or other assets. So "the net value of the estate" is the
  dead person's share of the land times the land's value, and the spouse's first sum is a part of the land. The demo
  land's value is invented and fixed for every year. Debts, the 6% commission and the 1.5% transfer tax named on the
  AGD page are not taken off.
- A2. Item 1(c) (interest on the first sum) is money, not land. It is not handled.
- A3. Item 1(a) (personal chattels) is not land. It is not handled.
- A4. TEXT IN FORCE (lead decision, 3 Dec 2026). I read the revised text. The official statute page
  (`moj-statute-page.html`) says "Last Amendment : January 1, 2015". So this text is the law for deaths on or after
  1 January 2015, and the engine applies these rules ONLY to those deaths (rule JM-TEXT-DATE). I did not read the
  text in force before that date. The Act does not say how a death before an amendment is treated (I searched the 19
  pages for it). So a share whose holder died before 1 January 2015 gets the mark "the law in force then was not read"
  and is not split.
- A5. Two deaths on the same day: the engine refuses to split (see N6). The demo has none.

## What the Act covers that the engine does NOT handle

| # | Case | Where | What the engine does |
| --- | --- | --- | --- |
| N1 | A death with a will, or a will that covers only part of the estate | s.2 "intestate", s.8 | Marks the share "follows a will: read the will". Not split. |
| N2 | Gifts made in life brought into account | s.5(1)(iii) | Not handled. Shares assume none. |
| N3 | A child who dies under 18 and unmarried, after the parent | s.5(1)(i), s.5(2) | Refused before any split: the share stays with the mark "died under 18 and unmarried: not handled". `check` fails if the data has one. A what-if for such a person says "not worked out". |
| N4 | The Crown's power to provide for dependants | Item 5(2) | Not handled. |
| N5 | Disclaimer of a share | s.13A | Not handled. |
| N6 | Who survived whom when two die together | not in this Act | Refused. `check` fails. |
| N7 | Entailed interests, settlements, powers of appointment | s.3(2), s.6, s.10, s.13 | Not handled. |
| N8 | A child born after the death ("en ventre sa mere") | s.2 | Not handled. |
| N9 | Spouse sum interest, chattels, debts, costs, taxes | Item 1(a), 1(c); AGD page | Not handled (A1 to A3). |
| N10 | Half blood when one parent is unknown | Item 4(1)(a), (b) | Refused before any split when the one known parent has another child: the share stays with a mark. |
| N11 | A death before 1 January 2015 | A4 | Marked "the law in force then was not read". Not split. |
| N12 | More than one partner who could count as the spouse at one death | s.2(2)(a) | Refused before any split. The form names the rows first. |

## Worked cases

`tests/law_cases.json` holds cases built straight from the quoted words above and from the AGD table, each with its
rule ids. `test_law_cases` runs them.
