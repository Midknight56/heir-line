# Heir Line

See who holds family land today when nobody made a will, the chain of deaths behind each share, and the papers that are missing.

> Information to help you prepare. Not legal advice.

## Judging criteria at a glance

**Relate and connected context.** The answer lives in the graph's links. Each share is a node. It is linked to the share it `CAME_FROM`, the death it came `ON_DEATH_OF`, the person it is `HELD_BY` and every rule of the Act it follows `BY_RULE`. "Why does Sonia hold 33/800?" is one walk up `CAME_FROM`. "Which shares does a missing death certificate block?" is one walk down. The store ships in the repo as a folder of notes and as one `.rl` file. The same graph runs in the browser.

**Functionality and completeness.** Four questions work end to end, from the command line, from Python and in the page: who holds the land today, why each share exists, which papers are missing and what they block, and what happens if a holder dies today. The what if runs inside a Relate transaction and rolls back, so the store does not change. 44 tests pass, among them 26 law cases worked by hand.

**Usefulness.** When someone in Jamaica dies with no will, the Act decides who takes the land, and each later death splits every share again. The Administrator General's page says a Court grant needs proof of each death, and that where a beneficiary is under 18 the Administrator General must run the estate until the last minor comes of age ([docs/law/](docs/law/)). A family has to work all of this out before it can sell or transfer. Heir Line gives them the picture on one screen: every holder, the fraction each holds, the words of the Act behind it, and the 3 papers that hold up 6 shares.

**Documentation and reproducibility.** Every command below is shown with its real output. A test (`tests/test_readme.py`) copies only the files git tracks to a new folder, runs every command again and compares the output, so what you see here is what you get.

**Creativity.** The law becomes data. The 11 rules of the Act are nodes with the Act's own words, and the reason for each share is a path through the graph, not a sentence someone typed.

## Use case

An invented family, the Ellerys, holds 4 acres in St. Elizabeth. Josiah Ellery held the land and died in 2015 with no will. Since then 5 more holders have died. Four left no will. One left a will, which Heir Line marks for someone to read. Today 12 people hold a share, from 7/20 down to 23/9600. One share needs a Court order. Two death certificates are missing. Three holders are under 18.

Heir Line shows:

| Question | Where |
| --- | --- |
| Who holds the land today, and how much? | the land bar, `holders`, `queries/01-holders-today.cypher` |
| Why does this person hold this share? | the Why tab, `why <person>`, `queries/02-why-this-share.cypher` |
| Which papers are missing, and which shares do they block? | the Papers tab, `papers`, `queries/03-missing-papers.cypher` |
| Who held the land in a past year? | the year slider, `history <day>`, `queries/05-held-in-year.cypher` |
| What if a holder dies today with no will? | the What if tab, `whatif <person>` |

The rules come from the Intestates' Estates and Property Charges Act of Jamaica. Each rule is quoted, with its section, in [docs/law/RULES.md](docs/law/RULES.md), together with what Heir Line assumes and what it does not handle (a will, gifts, deaths before 1 January 2015, and more). The family is invented. No real person is in the data ([docs/DATA.md](docs/DATA.md)).

## How it uses Relate

**Mode: directory and single file, and in memory in the browser.**

| Where | Mode | What opens it |
| --- | --- | --- |
| `store/family/` | directory, markdown notes (one note per node) | the Python package (`relate-db`) |
| `store/family.rl` | single file | the `relate` command, read only |
| `web/public/seed.cypher` | in memory, in a web worker | `@relate/relate-wasm` in the page |

**Why this mode.** The notes folder is the record a family or a helper can read and change in any text editor, and git shows each change. The `.rl` file is one file a judge can open with one command. The browser build cannot open either, so `python -m heir_line build` writes the same graph as a Cypher script and the page loads it into Relate in about 0.3 seconds. A test checks that all three give the same counts.

**What the graph models.**

| Node | Count | What it is |
| --- | --- | --- |
| `Person` | 38 | 37 invented people, and the Crown |
| `Share` | 63 | a fraction of one parcel held by one person from one day, including the what if shares |
| `Paper` | 27 | a birth, death or marriage certificate, a title or a Court order, held or missing |
| `Rule` | 11 | one rule of the Act, with its section and its words |
| `Parcel` | 2 | the family land and a half acre pen lot |
| `Meta` | 1 | the day the shares are worked out to |

| Link | From, to | Meaning |
| --- | --- | --- |
| `CHILD_OF {kind}` | Person, Person | birth or adopted |
| `MARRIED_TO {from, to}`, `LIVED_WITH {from}` | Person, Person | a marriage, or living together |
| `FIRST_HELD {from}` | Person, Parcel | the first owner on the title |
| `OF`, `HELD_BY` | Share, Parcel and Person | which land, who holds it |
| `CAME_FROM` | Share, Share | the share it was split from |
| `ON_DEATH_OF` | Share, Person | the death that made it |
| `BY_RULE` | Share, Rule | each rule the split followed |
| `NEEDS` | Share, Paper | a paper the holder must show |

In all: 142 nodes and 607 relationships. Python works out the fractions exactly (no rounding) from the facts in the store, then writes the shares back as nodes and links. Every question after that is a Cypher query in `queries/`.

## Setup and run

You need Python 3.12 and the `relate` command. Node is only needed to build the page.

Install `relate` (official steps: https://relatedb.ai/docs/get-started/install/). On Windows, in PowerShell:

```bash
irm https://relatedb.ai/install.ps1 | iex
```

On macOS or Linux:

```bash
curl -sSfL https://relatedb.ai/install.sh | bash
```

### 1. Ask the graph with the relate command

Who holds the land today. The store opens read only, so nothing changes.

```bash
relate query -d store/family.rl --read-only --mode table < queries/01-holders-today.cypher
```

```text
+---------------+-------------------+-----+------+-------------------+---------------------------------------------------------------------------------------+
| parcel        | holder            | num | den  | share             | marks                                                                                 |
+---------------+-------------------+-----+------+-------------------+---------------------------------------------------------------------------------------+
| "family-land" | "andre-ellery"    | 3   | 40   | "family-land-003" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "andre-ellery"    | 11  | 40   | "family-land-015" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "ava-ellery"      | 23  | 9600 | "family-land-018" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "clive-ellery"    | 3   | 40   | "family-land-004" | ["no known death date: nobody knows if this person is alive"]                         |
| "family-land" | "jaden-ellery"    | 9   | 800  | "family-land-011" | []                                                                                    |
| "family-land" | "keisha-ellery"   | 31  | 4800 | "family-land-019" | []                                                                                    |
| "family-land" | "liam-ellery"     | 23  | 9600 | "family-land-020" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "marcia-francis"  | 3   | 80   | "family-land-008" | []                                                                                    |
| "family-land" | "marcia-francis"  | 3   | 80   | "family-land-017" | []                                                                                    |
| "family-land" | "pearl-shaw"      | 3   | 40   | "family-land-009" | []                                                                                    |
| "family-land" | "simone-pennant"  | 11  | 40   | "family-land-016" | []                                                                                    |
| "family-land" | "sonia-reid"      | 33  | 800  | "family-land-013" | ["needs a Court order declaring the surviving spouse"]                                |
| "family-land" | "tanya-ellery"    | 9   | 800  | "family-land-014" | []                                                                                    |
| "family-land" | "winston-ellery"  | 3   | 40   | "family-land-010" | ["follows a will: read the will"]                                                     |
| "pen-lot"     | "hyacinth-ellery" | 1   | 1    | "pen-lot-002"     | ["the law in force then was not read"]                                                |
+---------------+-------------------+-----+------+-------------------+---------------------------------------------------------------------------------------+
```

How big the graph is:

```bash
relate query -d store/family.rl --read-only --mode table < queries/07-counts.cypher
```

```text
+----------+----+
| label    | n  |
+----------+----+
| "Meta"   | 1  |
| "Paper"  | 27 |
| "Parcel" | 2  |
| "Person" | 38 |
| "Rule"   | 11 |
| "Share"  | 63 |
+----------+----+
```

### 2. Use the Python package

```bash
pip install -r requirements.txt
```

Who holds each parcel, with the marks that need attention:

```bash
python -m heir_line holders
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
family-land: 12 holders
  Andre Ellery               7/20   35.00%  [under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)]
  Simone Pennant            11/40   27.50%
  Clive Ellery               3/40    7.50%  [no known death date: nobody knows if this person is alive]
  Marcia Francis             3/40    7.50%
  Pearl Shaw                 3/40    7.50%
  Winston Ellery             3/40    7.50%  [follows a will: read the will]
  Sonia Reid               33/800    4.12%  [needs a Court order declaring the surviving spouse]
  Jaden Ellery              9/800    1.12%
  Tanya Ellery              9/800    1.12%
  Keisha Ellery           31/4800    0.65%
  Ava Ellery              23/9600    0.24%  [under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)]
  Liam Ellery             23/9600    0.24%  [under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)]
pen-lot: 1 holder
  Hyacinth Ellery               1  100.00%  [the law in force then was not read]
```

Why Sonia Reid holds her share. Each line is one step up `CAME_FROM`, with the death and the rules it followed:

```bash
python -m heir_line why sonia-reid
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
share family-land-013:
  2015-06-10  Josiah Ellery died -> Lloyd Ellery 3/40  by JM-ISSUE (s.5(1)(i)), JM-S4-5 (s.4(5))
  2022-08-08  Lloyd Ellery died -> Sonia Reid 33/800  by JM-S4-5 (s.4(5)), JM-SPOUSE-DEF (s.2(1), s.2(2)), JM-SPOUSE-RESIDUE (s.4(1) Item 1(d)), JM-SPOUSE-SUM (s.4(1) Item 1(b))
```

Which papers are missing, and the shares each one blocks:

```bash
python -m heir_line papers
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
MISSING court-order-spouse-sonia-reid: blocks 1 shares held today by Sonia Reid
MISSING death-certificate-kemar-ellery: blocks 1 shares held today by Jaden Ellery
MISSING death-certificate-lloyd-ellery: blocks 6 shares held today by Ava Ellery, Jaden Ellery, Keisha Ellery, Liam Ellery, Sonia Reid, Tanya Ellery
3 missing papers
```

What if Pearl Shaw dies today with no will. This runs in a transaction and rolls back:

```bash
python -m heir_line whatif pearl-shaw
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
what if Pearl Shaw dies on 2026-12-01 with no will:
  holders before: 12   holders after: 14
  Andre Ellery               7/20   35.00%
  Simone Pennant            11/40   27.50%
  Clive Ellery               3/40    7.50%
  Marcia Francis             3/40    7.50%
  Winston Ellery             3/40    7.50%
  Neville Shaw             33/800    4.12%  new
  Sonia Reid               33/800    4.12%
  Dane Shaw               27/1600    1.69%  new
  Kerry Shaw              27/1600    1.69%  new
  Jaden Ellery              9/800    1.12%
  Tanya Ellery              9/800    1.12%
  Keisha Ellery           31/4800    0.65%
  Ava Ellery              23/9600    0.24%
  Liam Ellery             23/9600    0.24%
rolled back: the store is unchanged
```

Who held the land at the start of 2016:

```bash
python -m heir_line history 2016-01-01
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
family-land on 2016-01-01: 8 holders
  Iris Pennant              11/20   55.00%
  Andre Ellery               3/40    7.50%
  Clive Ellery               3/40    7.50%
  Lloyd Ellery               3/40    7.50%
  Pearl Shaw                 3/40    7.50%
  Winston Ellery             3/40    7.50%
  Desmond Grant              3/80    3.75%
  Marcia Francis             3/80    3.75%
pen-lot on 2016-01-01: 1 holder
  Hyacinth Ellery               1  100.00%
```

The checks on the facts (a child born before a parent, a death before a birth, a person who is their own ancestor, shares that do not add up to 1):

```bash
python -m heir_line check
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
0 findings
```

To change the family, edit the notes in `store/family/` (or run `python -m heir_line seed` to start again from the demo), then run `python -m heir_line build`. It works out every share again and writes `store/family.rl` and `web/public/seed.cypher`.

### 3. Open the page

```bash
cd web
npm ci
node tools/build.mjs
node tools/serve.mjs dist 8080
```

Then open http://127.0.0.1:8080/. Tap a share or a person to see the chain. The page runs Relate in your browser. It needs no server of its own.

### 4. Ask it from an agent

`relate serve --mcp stdio --database store/family.rl --read-only` gives an agent two tools, `read_cypher` and `get_schema`, on this store. See [docs/AGENT.md](docs/AGENT.md).

### Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q tests
```

## Where the data lives

| Path | What |
| --- | --- |
| `store/family/` | the graph as markdown notes, one per node, plus Relate's own `.relate` folder |
| `store/family.rl` | the same graph as one Relate file |
| `web/public/seed.cypher` | the same graph as a Cypher script, for the page |
| `queries/` | every query the CLI, the package and the page use |
| `heir_line/rules_jm.json` | the 11 rules, with the Act's words |
| `docs/law/` | the Act and the Administrator General's pages, as downloaded, and `RULES.md` |
| `docs/DATA.md` | every invented person, and the cases each one shows |

No key, no account and no paid service is used. `.env.example` is empty for that reason.

## Licence

MIT. See [LICENSE](LICENSE).

> Information to help you prepare. Not legal advice.
