"""Master plan test 8: the page, headless, one browser, under the guard, only with 8 GB free."""
import os, shutil, subprocess, sys
import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')


def free_gb():
    out = subprocess.run(['powershell', '-NoProfile', '-Command',
                          '(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'], capture_output=True, text=True)
    return int(out.stdout.strip()) / 1024 / 1024


WINDOWS_ONLY = pytest.mark.skipif(os.name != 'nt', reason='tools/guard.py uses a Windows Job Object for its memory cap')


@WINDOWS_ONLY
def test_page():
    if free_gb() < 8:
        pytest.skip('less than 8 GB free: the browser test waits for memory')
    node = shutil.which('node')
    assert subprocess.run([node, 'tools/build.mjs'], cwd=WEB).returncode == 0
    out = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', 'guard.py'), '--mem-mb', '3000', '--secs', '120', '--',
                          node, 'tools/page_test.mjs'], cwd=WEB, capture_output=True, text=True, timeout=180)
    print(out.stdout)
    assert out.returncode == 0, out.stdout + out.stderr
    assert out.stdout.count('PASS') == 43 and 'FAIL' not in out.stdout
