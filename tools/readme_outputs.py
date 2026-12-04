"""Run every README command that has an <!-- output --> mark (or a filled output block) and fill in, or check, its output.

usage: python tools/readme_outputs.py --write   (fill the README in place)
       python tools/readme_outputs.py --check   (exit 1 if any output differs)
Options: --root DIR (the copy to run in), --relate EXE, --python EXE.
"""
import argparse, os, re, subprocess, sys

BLOCK = re.compile(r'```bash\n(?P<cmd>[^\n]+)\n```\n\n(?:<!-- output -->|```text\n(?P<out>.*?)```)', re.S)


def run(cmd, root, relate, python):
    stdin = None
    if ' < ' in cmd:
        cmd, src = cmd.split(' < ')
        stdin = open(os.path.join(root, src.strip()), 'rb')
    words = cmd.split()
    if words[0] == 'relate':
        words[0] = relate
    elif words[0] == 'python':
        words[0] = python
    else:
        raise SystemExit(f'not a checked command: {cmd}')
    env = dict(os.environ, PYTHONIOENCODING='utf-8', RELATE_SNAPSHOT_FORMAT='markdown')
    out = subprocess.run(words, cwd=root, stdin=stdin, capture_output=True, timeout=60, env=env)
    text = out.stdout.decode('utf-8').replace('\r\n', '\n')
    return '\n'.join(line.rstrip() for line in text.strip('\n').split('\n')) + '\n', out.returncode


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--relate', default='relate')
    ap.add_argument('--python', default=sys.executable)
    a = ap.parse_args()
    path = os.path.join(a.root, 'README.md')
    text = open(path, encoding='utf-8').read()
    bad, n = [], 0

    def fill(m):
        nonlocal n
        n += 1
        got, code = run(m['cmd'], a.root, a.relate, a.python)
        if code != 0:
            bad.append(f'{m["cmd"]}: exit {code}')
        if m['out'] is not None and m['out'] != got:
            bad.append(f'{m["cmd"]}: output differs\n--- README\n{m["out"]}--- now\n{got}')
        return f'```bash\n{m["cmd"]}\n```\n\n```text\n{got}```'

    new = BLOCK.sub(fill, text)
    if a.write:
        open(path, 'w', encoding='utf-8', newline='\n').write(new)
    for b in bad:
        print('FAIL', b)
    print(f'{n} commands, {len(bad)} failed')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
