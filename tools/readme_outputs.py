"""Run every README command that has an <!-- output --> mark (or a filled output block) and fill in, or check, its output.
A ```powershell block just above the ```bash block is the Windows form of the same command. On Windows it is run too,
in Windows PowerShell, and must print the same output.

usage: python tools/readme_outputs.py --write   (fill the README in place)
       python tools/readme_outputs.py --check   (exit 1 if any output differs)
Options: --root DIR (the copy to run in), --relate EXE (default: relate on the PATH), --python EXE.
"""
import argparse, os, re, shutil, subprocess, sys

BLOCK = re.compile(r'(?:```powershell\n(?P<ps>[^\n]+)\n```\n\n)?```bash\n(?P<cmd>[^\n]+)\n```\n\n(?:<!-- output -->|```text\n(?P<out>.*?)```)', re.S)
ENV = dict(os.environ, PYTHONIOENCODING='utf-8', RELATE_SNAPSHOT_FORMAT='markdown')


def tidy(raw):
    text = raw.decode('utf-8').replace('\r\n', '\n')
    return '\n'.join(line.rstrip() for line in text.strip('\n').split('\n')) + '\n'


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
    out = subprocess.run(words, cwd=root, stdin=stdin, capture_output=True, timeout=60, env=ENV)
    return tidy(out.stdout), out.returncode


def run_ps(cmd, root, relate, python):
    """The PowerShell form, run by Windows PowerShell with `relate` and `python` pointed at the given programs."""
    pre = (f"[Console]::OutputEncoding = [Text.Encoding]::UTF8; Set-Alias relate '{relate}'; "
           f"Set-Alias python '{python}'; ")
    out = subprocess.run(['powershell', '-NoProfile', '-Command', pre + cmd], cwd=root, capture_output=True, timeout=60, env=ENV)
    return tidy(out.stdout), out.returncode


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--relate', default=shutil.which('relate') or 'relate')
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
        head = ''
        if m['ps']:
            head = f'```powershell\n{m["ps"]}\n```\n\n'
            if os.name == 'nt':
                n += 1
                ps, pcode = run_ps(m['ps'], a.root, a.relate, a.python)
                if pcode != 0 or ps != got:
                    bad.append(f'{m["ps"]}: PowerShell output differs (exit {pcode})\n--- bash\n{got}--- PowerShell\n{ps}')
        return f'{head}```bash\n{m["cmd"]}\n```\n\n```text\n{got}```'

    new = BLOCK.sub(fill, text)
    if a.write:
        open(path, 'w', encoding='utf-8', newline='\n').write(new)
    for b in bad:
        print('FAIL', b)
    print(f'{n} commands, {len(bad)} failed')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
