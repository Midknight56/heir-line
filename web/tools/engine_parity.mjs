// Reads a JSON file of law cases and families, runs them through web/src/engine.js, prints the answers as JSON.
// tests/test_engine_js.py compares them with the Python engine's answers.
import fs from 'node:fs';
import { splitEstate, run, Fr } from '../src/engine.js';
const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf-8'));
const str = (m) => Object.fromEntries([...m].map(([k, v]) => [k, v.toString()]));
const out = {
  cases: input.cases.map((c) => {
    const got = splitEstate(c.family, c.dead, c.date, new Fr(c.value));
    return { parts: str(got.parts), rules: Object.fromEntries(got.rules), marks: got.marks };
  }),
  families: input.families.map((f) => run(f).map((s) => ({ ...s, num: String(s.num), den: String(s.den) }))),
};
process.stdout.write(JSON.stringify(out));
