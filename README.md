# Heir Line

See how family land in Jamaica splits when nobody left a will.

**Try it:** https://midknight56.github.io/heir-line/ (the page runs in your browser: no install, no sign-in). Tap Sonia Reid on the bar to see why she holds 33/800.

## Use case

See how family land in Jamaica is shared out when nobody made a will: the modeled shares on a date, the chain of deaths and rules behind each share, and the papers that are missing. Type in your own family land and get a dated list of shares and a printable list of papers to bring.

> Information to help you prepare. Not legal advice.

An invented family, the Ellerys, holds 4 acres in St. Elizabeth. Josiah Ellery held the land and died in 2015 with no will. Since then 5 more holders have died. Four left no will. One left a will, which Heir Line marks for someone to read. As of 1 December 2026 the model has 12 holders and 14 shares. The biggest holding is Andre's 7/20, in two shares (3/40 and 11/40). The smallest share is 23/9600. Not all are settled: Winston Ellery's share waits on his will, and nobody knows if Clive Ellery is alive. Sonia Reid takes as Lloyd Ellery's spouse only with a Court order, and without it the 5 other shares that came through Lloyd's death would be larger, so all 6 depend on that order. Two death certificates are missing. Three holders are under 18.

Heir Line shows:

| Question | Where |
| --- | --- |
| Who holds a modeled share on the record's date, and how much? | the land bar, `holders`, `queries/01-holders-today.cypher` |
| Why does this person hold this share? | the Why tab (for the year or what if on the bar), `why <person>`, `queries/02-why-this-share.cypher` |
| Which papers are missing, and which shares do they block? | the Papers tab (for the year or what if on the bar, `queries/17-papers-for-view.cypher`), `papers` (`queries/03-missing-papers.cypher`) |
| Who held the land in a past year? | the year slider, `history <day>`, `queries/05-held-in-year.cypher` |
| What if a holder dies on the record's date with no will? | the What if tab (`queries/06-what-if.cypher`), `whatif <person>` (live, rolled back) |
| Shares, reasons and papers for my own family land | the "Your family land" form in the page |

The rules come from the Intestates' Estates and Property Charges Act of Jamaica. Each rule is quoted, with its section, in [docs/law/RULES.md](docs/law/RULES.md), together with what Heir Line assumes and what it does not handle (a will, gifts made in life, a child born after the death, deaths before 1 January 2015, and more). The cutoff date is a modeling choice: it is the last amendment date on the statute page, and Heir Line does not claim it is the law for every death since then. The value used is an assumption: the land is taken as the whole estate, with no debts or costs (A1 in RULES.md). The page says so beside the result. The family is invented. No real person is in the data ([docs/DATA.md](docs/DATA.md)).

## How it uses Relate

- Mode: directory. The record is `store/family/`, a folder of markdown notes (one note per node) that the Python package (`relate-db`) opens.
- Why this mode: the notes folder is the record a family or a helper can read and change in any text editor, and git shows each change. The `.rl` file is one file a judge can open with one command. The browser build cannot open either, so `python -m heir_line build` writes the same graph as a Cypher script, and the page loads it into Relate (the footer prints how long loading it and the first questions took, after the files downloaded). A test loads each of the three into Relate (the script through the Python package) and compares the counts.
- What the graph models: the nodes and links below.

| Node | Count | What it is |
| --- | --- | --- |
| `Person` | 38 | 37 invented people, and the Crown |
| `Share` | 33 | a fraction of one parcel held by one person from one day: 20 in the record, 13 in the saved what ifs |
| `Paper` | 42 | a birth, death or marriage certificate, a title or a Court order: 35 for the record (32 held, 3 missing), and 7 death certificates a what if would need (`hypothetical`) |
| `Scenario` | 10 | one what if per holder known to be alive, with the reason when the engine refuses it (3 are refused) |
| `Rule` | 15 | one rule, with its section and its words |
| `Parcel` | 2 | the family land and a half acre pen lot |
| `Meta` | 1 | the day the shares are worked out to |

| Link | From, to | Meaning |
| --- | --- | --- |
| `CHILD_OF {kind}` | Person, Person | birth or adopted |
| `MARRIED_TO {from, to}`, `LIVED_WITH {from, to}` | Person, Person | a marriage, or living together |
| `FIRST_HELD {from}` | Person, Parcel | the first owner on the title |
| `OF`, `HELD_BY` | Share, Parcel and Person | which land, who holds it |
| `CAME_FROM` | Share, Share | the share it was split from |
| `ON_DEATH_OF` | Share, Person | the death that made it |
| `BY_RULE` | Share, Rule | each rule the split followed |
| `NEEDS` | Share, Paper | a paper the holder must show |
| `DEATH_OF` | Scenario, Person | whose death the what if is about |

In all: 141 nodes and 376 relationships. Python works out the fractions exactly (no rounding) from the facts in the store, then writes the shares back as nodes and links. One death is one estate: the spouse's first sum (Item 1(b)) is worked out once on everything the person held, then each share is cut by the same fractions. The questions in the table above are the Cypher files in `queries/`. The package's own reads and writes of the store (`store.py`, `check.py`) are Cypher too. The page's form uses `web/src/engine.js`, a copy of the same rules, and a test runs every worked law case and every demo what if through both and needs the same answer.

`python -m heir_line build` also writes two copies of the same graph: `store/family.rl` (one file, for the `relate` command, read only) and `web/public/seed.cypher` (a Cypher script the page loads into Relate in memory, in a web worker). The family typed into the form becomes a second graph in the same worker. The table shows what opens each one:

| Where | Mode | What opens it |
| --- | --- | --- |
| `store/family/` | directory, markdown notes (one note per node) | the Python package (`relate-db`) |
| `store/family.rl` | single file | the `relate` command, read only |
| `web/public/seed.cypher` | in memory, in a web worker | `@relate/relate-wasm` in the page |
| the family typed into the form | in memory, a second graph in the same worker | `@relate/relate-wasm` in the page |

## Setup and run

**Quick start on Windows (one PowerShell block, run in the repo folder).** It downloads Relate 1.5.0, asks the store with the `relate` command, then installs the Python package and prints Sonia's chain:

```powershell
New-Item -ItemType Directory -Force "$HOME\relate-1.5.0" | Out-Null
Invoke-WebRequest https://github.com/relatedb/relate/releases/download/v1.5.0/relate-windows-amd64.exe -OutFile "$HOME\relate-1.5.0\relate.exe"
$env:Path = "$HOME\relate-1.5.0;$env:Path"
relate query -d store/family.rl --read-only --mode table (Get-Content queries/01-holders-today.cypher -Raw)
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m heir_line why sonia-reid
```

You need Python 3.12 and Relate 1.5.0 (the `relate` command). Node 20 or newer is needed for the page, its browser test and the test that compares the Python and JavaScript engines. The README test needs Git (it copies the files git tracks).

### Install Relate 1.5.0

The official install script (https://relatedb.ai/docs/get-started/install/) always installs the newest release. To get exactly 1.5.0, download it from the release page. Each release also has a `SHA256SUMS` file to check the download against.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$HOME\relate-1.5.0" | Out-Null
Invoke-WebRequest https://github.com/relatedb/relate/releases/download/v1.5.0/relate-windows-amd64.exe -OutFile "$HOME\relate-1.5.0\relate.exe"
$env:Path = "$HOME\relate-1.5.0;$env:Path"
relate --version
```

Bash (Linux on x86 shown; on a Mac with Apple silicon use `relate-darwin-arm64`):

```bash
mkdir -p ~/relate-1.5.0
curl -sSfL -o ~/relate-1.5.0/relate https://github.com/relatedb/relate/releases/download/v1.5.0/relate-linux-amd64
chmod +x ~/relate-1.5.0/relate
export PATH="$HOME/relate-1.5.0:$PATH"
relate --version
```

Both print `Relate v1.5.0`.

### 1. Ask the graph with the relate command

Who holds a modeled share as of 1 December 2026. The store opens read only, so nothing changes. Windows PowerShell passes the query as text; Bash feeds the file in with `<`. Both print the same table.

```powershell
relate query -d store/family.rl --read-only --mode table (Get-Content queries/01-holders-today.cypher -Raw)
```

```bash
relate query -d store/family.rl --read-only --mode table < queries/01-holders-today.cypher
```

```text
+---------------+-------------------+-----+------+-------------------+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| parcel        | holder            | num | den  | share             | marks                                                                                                                                                                      |
+---------------+-------------------+-----+------+-------------------+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| "family-land" | "andre-ellery"    | 3   | 40   | "family-land-003" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"]                                                                                      |
| "family-land" | "andre-ellery"    | 11  | 40   | "family-land-015" | ["under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"]                                                                                      |
| "family-land" | "ava-ellery"      | 23  | 9600 | "family-land-018" | ["came through a share that depends on a Court order declaring the surviving spouse", "under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "clive-ellery"    | 3   | 40   | "family-land-004" | ["no known death date: nobody knows if this person is alive"]                                                                                                              |
| "family-land" | "jaden-ellery"    | 9   | 800  | "family-land-011" | ["depends on a Court order declaring the surviving spouse: without it, this share is larger"]                                                                              |
| "family-land" | "keisha-ellery"   | 31  | 4800 | "family-land-019" | ["came through a share that depends on a Court order declaring the surviving spouse"]                                                                                      |
| "family-land" | "liam-ellery"     | 23  | 9600 | "family-land-020" | ["came through a share that depends on a Court order declaring the surviving spouse", "under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)"] |
| "family-land" | "marcia-francis"  | 3   | 80   | "family-land-008" | []                                                                                                                                                                         |
| "family-land" | "marcia-francis"  | 3   | 80   | "family-land-017" | []                                                                                                                                                                         |
| "family-land" | "pearl-shaw"      | 3   | 40   | "family-land-009" | []                                                                                                                                                                         |
| "family-land" | "simone-pennant"  | 11  | 40   | "family-land-016" | []                                                                                                                                                                         |
| "family-land" | "sonia-reid"      | 33  | 800  | "family-land-013" | ["needs a Court order declaring the surviving spouse"]                                                                                                                     |
| "family-land" | "tanya-ellery"    | 9   | 800  | "family-land-014" | ["depends on a Court order declaring the surviving spouse: without it, this share is larger"]                                                                              |
| "family-land" | "winston-ellery"  | 3   | 40   | "family-land-010" | ["follows a will: read the will"]                                                                                                                                          |
| "pen-lot"     | "hyacinth-ellery" | 1   | 1    | "pen-lot-002"     | ["the law in force then was not read"]                                                                                                                                     |
+---------------+-------------------+-----+------+-------------------+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
```

How big the graph is:

```powershell
relate query -d store/family.rl --read-only --mode table (Get-Content queries/07-counts.cypher -Raw)
```

```bash
relate query -d store/family.rl --read-only --mode table < queries/07-counts.cypher
```

```text
+------------+----+
| label      | n  |
+------------+----+
| "Meta"     | 1  |
| "Paper"    | 42 |
| "Parcel"   | 2  |
| "Person"   | 38 |
| "Rule"     | 15 |
| "Scenario" | 10 |
| "Share"    | 33 |
+------------+----+
```

### 2. Use the Python package

Make a virtual environment and install the one package (`relate-db==1.5.0`).

Windows PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Bash:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

The `python -m heir_line` commands below are the same in both shells.

Who holds a modeled share of each parcel as of 1 December 2026, with the marks that say a share is not settled:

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
  Jaden Ellery              9/800    1.12%  [depends on a Court order declaring the surviving spouse: without it, this share is larger]
  Tanya Ellery              9/800    1.12%  [depends on a Court order declaring the surviving spouse: without it, this share is larger]
  Keisha Ellery           31/4800    0.65%  [came through a share that depends on a Court order declaring the surviving spouse]
  Ava Ellery              23/9600    0.24%  [came through a share that depends on a Court order declaring the surviving spouse; under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)]
  Liam Ellery             23/9600    0.24%  [came through a share that depends on a Court order declaring the surviving spouse; under 18 today: held on trust until 18; the Administrator-General acts (JM-MINOR)]
pen-lot: 1 holder
  Hyacinth Ellery               1  100.00%  [the law in force then was not read]
```

Why Sonia Reid holds her share. Each line is one step up `CAME_FROM`, back to the first owner, with the death and the rules it followed:

```bash
python -m heir_line why sonia-reid
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
share family-land-013:
  1961-08-01  first owner: Josiah Ellery 1  by title
  2015-06-10  Josiah Ellery died -> Lloyd Ellery 3/40  by JM-ISSUE (s.5(1)(i)), JM-S4-5 (s.4(5))
  2022-08-08  Lloyd Ellery died -> Sonia Reid 33/800  by JM-S4-5 (s.4(5)), JM-SPOUSE-DEF (s.2(1), s.2(2)), JM-SPOUSE-RESIDUE (s.4(1) Item 1(d)), JM-SPOUSE-SUM (s.4(1) Item 1(b))
```

Which papers are missing, and the shares each one blocks:

```bash
python -m heir_line papers
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
MISSING court-order-spouse-sonia-reid: blocks 6 shares held today by Ava Ellery, Jaden Ellery, Keisha Ellery, Liam Ellery, Sonia Reid, Tanya Ellery
MISSING death-certificate-kemar-ellery: blocks 1 share held today by Jaden Ellery
MISSING death-certificate-lloyd-ellery: blocks 6 shares held today by Ava Ellery, Jaden Ellery, Keisha Ellery, Liam Ellery, Sonia Reid, Tanya Ellery
3 missing papers
```

What if Pearl Shaw dies on the record's date (1 December 2026) with no will. This works the shares out live in a transaction and rolls it back. A death the engine does not handle (for example `whatif andre-ellery`, a child under 18) prints "not worked out", leaves the store as it was, and exits with code 1:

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

The checks on the facts (a child born before a parent, a death before a birth, a person who is their own ancestor, a child who died under 18 with no marriage before the death, shares that do not add up to 1):

```bash
python -m heir_line check
```

```text
Information to help you prepare. Not legal advice. Law: The Intestates' Estates and Property Charges Act (Jamaica), read 2026-12-03.
0 findings
```

To change the family, edit the notes in `store/family/` (or run `python -m heir_line seed` to start again from the demo), then run `python -m heir_line build`. It works out every share again and writes `store/family.rl` and `web/public/seed.cypher`.

### 3. Open the page

The same four commands work in Windows PowerShell and in Bash:

```bash
cd web
npm ci
node tools/build.mjs
node tools/serve.mjs dist 8080
```

Then open http://127.0.0.1:8080/ (or the try-it link at the top). Tap a share or a person to see the chain. Move the year slider or pick a holder in What if: the Why tab and the Papers tab follow the shares on the bar. Further down, "Your family land" takes one parcel, the family, the deaths and the paper status, keeps them in your browser only, and gives the dated shares and a printable list of papers to bring ("Fill in an invented example" shows it working). Relate runs inside the page; it needs only a static file server like the one above.

### 4. Ask it from an agent

`relate serve --mcp stdio --database store/family.rl --read-only` starts Relate's agent server on this store. Its tool list includes `read_cypher` and `get_schema`, and writes are refused. See [docs/AGENT.md](docs/AGENT.md).

### Tests

The tests need the dev packages, Relate 1.5.0 on the PATH (or its path in `RELATE_EXE`), and, for the browser test, Node with the page packages and the Chromium build Playwright uses.

Windows PowerShell:

```powershell
pip install -r requirements-dev.txt
cd web; npm ci; npx playwright install chromium; cd ..
python -m pytest -q tests
```

Bash:

```bash
pip install -r requirements-dev.txt
(cd web && npm ci && npx playwright install chromium)
python -m pytest -q tests
```

Which tests run where:

| Tests | Windows | Linux and macOS |
| --- | --- | --- |
| law cases, timeline, engine match, store, README commands | run | run (the README test runs 8 commands there, 10 on Windows) |
| `test_guard`, the timed part of the query lint | run | `test_guard` skips itself and the query lint leaves out its timed run: `tools/guard.py` uses a Windows Job Object for its memory cap |
| `test_page` (the browser test, 52 checks) | run with 8 GB or more free memory | skips itself (it runs under the same guard) |

The full suite was run on Windows only. On Linux and macOS the browser checks can be run by hand with `cd web && node tools/build.mjs && node tools/page_test.mjs`.

## Where the data lives

| Path | What |
| --- | --- |
| `store/family/` | the graph as markdown notes, one per node, plus Relate's own `.relate` folder |
| `store/family.rl` | the same graph as one Relate file |
| `web/public/seed.cypher` | the same graph as a Cypher script, for the page |
| `queries/` | the question queries the CLI, the package and the page use |
| `heir_line/rules_jm.json` | the 15 rules, with their words (14 from the Act, 1 from the statute page) |
| `web/src/engine.js` | the same rules for the page's form, tested against the Python engine |
| `docs/law/` | the Act and the Administrator General's pages, as downloaded, and `RULES.md` (each quote with its PDF page) |
| `docs/DATA.md` | every invented person, and the cases each one shows |

No key, no account and no paid service is used. `.env.example` holds only a comment that says so.

## Judging criteria at a glance

**Relate and connected context.** The answer lives in the graph's links. Each share is a node. A share made by a death is linked to the share it `CAME_FROM`, the death it came `ON_DEATH_OF`, the person it is `HELD_BY` and each rule of the Act it follows `BY_RULE`. A first owner's share starts from the title, so it has no earlier share and no death. "Why does Sonia hold 33/800?" is one walk up `CAME_FROM`. "Which shares does a missing death certificate block?" is one walk down. The Papers tab asks one more walk down for the shares on the bar, so it follows the year slider and the what if. The store ships in the repo as a folder of notes and as one `.rl` file. The same graph runs in the browser, and the family you type into the page becomes a second graph there, asked with the holders, why and papers query files.

**Functionality and completeness.** For the demo family five things work: who holds a modeled share on a date, why each share exists, which papers are missing and what they block, who held the land in a past year, and what happens if a holder dies on the record's date. The form does the first three for a family you type in: dated shares, the deaths and rule sections behind each, and the papers (it has no year slider and no what if). Before it works anything out, the form runs these checks and names the entry to fix: a title dated after the report day or after the first owner's death, a parent link given twice or in a circle, a death before a birth, a marriage or a couple that starts before a birth or after a death, two marriages at once (a marriage ends at a divorce or a death), the same couple given twice, a couple that ends before it starts, and more than one partner who could count as the spouse at one death. The command line what if works the shares out live inside a Relate transaction and rolls it back. The page shows what if shares worked out by the same engine when the record was built. These cases are refused before any split: a will, two deaths on one day, a child who dies under 18 with no marriage before the death, brothers or sisters when one parent is not in the record, and more than one partner who could count as the spouse (s.2(2)(a)). Gifts made in life and a child born after the death are outside the model: the form asks about both first and stops. 62 tests pass on Windows, among them 30 law cases worked from the quoted rules and the browser test with 52 checks.

**Usefulness.** When someone in Jamaica dies with no will, the Act decides who takes the land, and each later death splits the shares that person held. The Administrator General's page says a Court grant needs proof of death (a certified Death Certificate or an Affidavit in Proof of Death), and that where a beneficiary is under 18 the Administrator General is named to run the estate, while anyone else needs an Order of the Court ([docs/law/](docs/law/)). A family preparing for that has to know who holds what and which papers to find. Heir Line shows every modeled share, the words of the Act behind it, which shares are not settled, and the part of the land each missing paper holds up. The form in the page does the same for a family's own land. Its list of papers names, for each paper not in hand, the holders it blocks and the fraction of each. Under each one it gives the other proof the Department's pages accept, and the office where those pages name one. It names a court for each estate from that estate's own value.

**Documentation and reproducibility.** Each command below that has an output block is run again by a test (`tests/test_readme.py`) on a fresh copy of the files git tracks. The test starts each command as a program with its input file, the way `<` does in Bash, and on Windows it also runs the 2 PowerShell forms of the `relate` commands in Windows PowerShell. It does not open a Bash shell. The install, page build and test steps are not in that check: the page has its own browser test (`tests/test_page.py`, 52 checks). Which tests run where is listed under Tests.

**Creativity.** The law becomes data. The 15 rules are nodes with their own words: 14 quote the Act, and one (JM-TEXT-DATE) quotes the Ministry of Justice statute page for the date the text was last amended. Each class of relative in Item 4(1) has its own rule, so a grandparent's share quotes the grandparents clause. The reason for each share is a path through the graph, not a sentence someone typed.

## Licence

MIT. See [LICENSE](LICENSE).

> Information to help you prepare. Not legal advice.
