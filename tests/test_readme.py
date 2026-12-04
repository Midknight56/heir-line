"""Master plan test 7: every README command, run again on a fresh copy of the files git tracks, gives the output shown."""
import json, os, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELATE = os.environ.get('RELATE_EXE') or shutil.which('relate')   # the README's pinned Relate 1.5.0, found on the PATH


def tracked_copy():
    out = tempfile.mkdtemp(prefix='heir-line-readme-')
    files = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\0')
    for f in filter(None, files):
        if not os.path.exists(os.path.join(ROOT, f)):
            continue                      # deleted in the working tree, not yet committed
        dst = os.path.join(out, f)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(ROOT, f), dst)
    return out


def test_readme_commands():
    copy = tracked_copy()
    try:
        assert 'relate-db==1.5.0' in open(os.path.join(copy, 'requirements.txt')).read()
        out = subprocess.run([sys.executable, 'tools/readme_outputs.py', '--check', '--root', copy, '--relate', RELATE],
                             cwd=copy, capture_output=True, text=True, timeout=300)
        print(out.stdout)
        assert out.returncode == 0, out.stdout + out.stderr
        # 8 Bash or Python commands everywhere; on Windows the 2 PowerShell forms of the relate commands run too
        assert ('10' if os.name == 'nt' else '8') + ' commands, 0 failed' in out.stdout
    finally:
        shutil.rmtree(copy, ignore_errors=True)


def test_relate_is_the_pinned_version():
    out = subprocess.run([RELATE, '--version'], capture_output=True, text=True, timeout=30)
    assert out.stdout.startswith('Relate v1.5.0'), out.stdout


def test_mcp_server_answers():
    copy = tracked_copy()
    try:
        p = subprocess.Popen([RELATE, 'serve', '--mcp', 'stdio', '--database', 'store/family.rl', '--read-only'], cwd=copy,
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        def call(i, method, params):
            p.stdin.write(json.dumps({'jsonrpc': '2.0', 'id': i, 'method': method, 'params': params}) + '\n')
            p.stdin.flush()
            return json.loads(p.stdout.readline())
        try:
            call(1, 'initialize', {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 'test', 'version': '0'}})
            p.stdin.write(json.dumps({'jsonrpc': '2.0', 'method': 'notifications/initialized'}) + '\n')
            p.stdin.flush()
            tools = {t['name'] for t in call(2, 'tools/list', {})['result']['tools']}
            assert {'read_cypher', 'get_schema'} <= tools
            r = call(3, 'tools/call', {'name': 'read_cypher', 'arguments': {
                'statement': "MATCH (s:Share)-[:HELD_BY]->(:Person {name: 'sonia-reid'}) WHERE s.until IS NULL AND s.scenario IS NULL "
                             "RETURN s.num AS num, s.den AS den"}})
            assert '33' in json.dumps(r['result']) and '800' in json.dumps(r['result']), r
            w = call(4, 'tools/call', {'name': 'read_cypher', 'arguments': {'statement': "CREATE (:Person {name: 'x'})"}})
            assert 'error' in w or w['result'].get('isError'), w
        finally:
            p.kill()
            p.wait()
    finally:
        shutil.rmtree(copy, ignore_errors=True)
