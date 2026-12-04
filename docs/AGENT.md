# Heir Line for agents

> Information to help you prepare. Not legal advice.

An agent can ask the Heir Line graph questions through Relate's MCP server. The store opens read only, so an agent cannot change it.

## Start the server

From the repo folder:

```bash
relate serve --mcp stdio --database store/family.rl --read-only
```

In an MCP host's config:

```json
{
  "mcpServers": {
    "heir-line": {
      "command": "relate",
      "args": ["serve", "--mcp", "stdio", "--database", "store/family.rl", "--read-only"],
      "cwd": "/path/to/heir-line"
    }
  }
}
```

Its tool list includes these two (the test checks both are there, not that there are no others):

| Tool | What it does |
| --- | --- |
| `get_schema` | the labels, link types and properties in the store |
| `read_cypher` | runs one read only Cypher statement and returns the rows. A write is refused. |

`tests/test_readme.py` starts this server on a fresh copy of the repo, lists the tools, reads Sonia Reid's share (33/800) and checks that a write is refused.

## The graph in one screen

```
(:Person)-[:CHILD_OF {kind: 'birth' | 'adopted'}]->(:Person)
(:Person)-[:MARRIED_TO {from, to}]->(:Person)
(:Person)-[:LIVED_WITH {from, to}]->(:Person)
(:Person)-[:FIRST_HELD {from}]->(:Parcel)
(:Share)-[:OF]->(:Parcel)
(:Share)-[:HELD_BY]->(:Person)
(:Share)-[:CAME_FROM]->(:Share)          the share it was split from
(:Share)-[:ON_DEATH_OF]->(:Person)       the death that made it
(:Share)-[:BY_RULE]->(:Rule)             each rule of the Act it followed
(:Share)-[:NEEDS]->(:Paper {held})       a paper the holder must show
(:Scenario {refused})-[:DEATH_OF]->(:Person)   one what if; refused holds the reason when it is not split
```

A `Share` has `num` and `den` (the exact fraction), `from`, `until` (empty while it is held), `marks` (things a person must look at) and `scenario` (set only on what if shares). A `Rule` has `name`, `section` and `words` (the Act's words, or for JM-TEXT-DATE the statute page's). A first owner's share has no `CAME_FROM`, `ON_DEATH_OF` or `BY_RULE`: it starts from the title. People are named by slug, such as `sonia-reid`.

## Questions to start with

Use the files in `queries/`. Each one starts with a comment that says what it answers and which parameters it takes.

| Question | File | Parameter |
| --- | --- | --- |
| Who holds a modeled share on the record's date (the `Meta` node's `as_of`)? | `01-holders-today.cypher` | none |
| Why does this share exist? | `02-why-this-share.cypher` | `share`, such as `family-land-013` |
| Which papers are missing, and which of today's shares do they block? | `03-missing-papers.cypher` | none |
| The same for any set of shares (a past year, a what if) | `17-papers-for-view.cypher` | `shares`, a list of share names |
| Who held the land on a day? | `05-held-in-year.cypher` | `day`, a string such as `"2016-01-01"` |
| Who would hold what if this person died today? | `06-what-if.cypher` | `scenario`, such as `pearl-shaw dies` |
| Which what ifs exist, and which were refused (and why)? | `15-scenarios.cypher` | none |

Today's shares only: `WHERE s.until IS NULL AND s.scenario IS NULL`.

From the command line, a parameter goes after `--param`. A date must be a quoted string:

```bash
relate query -d store/family.rl --read-only --mode table --param 'day="2016-01-01"' < queries/05-held-in-year.cypher
relate query -d store/family.rl --read-only --mode table --param 'scenario=pearl-shaw dies' < queries/06-what-if.cypher
```

What if shares are worked out ahead of time, at build, for every holder known to be alive. Their papers are in the graph too: the death certificate of the person in the what if is a `Paper` with `hypothetical: true`. A death the engine does not handle (a child under 18 and unmarried, N3) has no shares: its `Scenario` node says why. The live what if (`python -m heir_line whatif <person>`) works them out again inside a transaction and rolls back.

## Rules for an agent

- Say "Information to help you prepare. Not legal advice." with any answer about who holds the land.
- Quote the Act from `Rule.words`. Do not write the law in your own words as if it were the Act.
- Pass on every mark on a share. A mark means a person must look at something (a will, a Court order, a holder under 18, a death before 2015). A Court order for a partner changes every share of that death, so all of them carry a mark. Call these shares modeled, not settled.
- The family is invented. Do not present it as a real family.
