import os, shutil, sys
import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ['RELATE_SNAPSHOT_FORMAT'] = 'markdown'


@pytest.fixture(scope='session')
def built(tmp_path_factory):
    """A fresh demo store: notes folder, .rl file and seed script, made the way `seed` then `build` make them."""
    from heir_line import build, demo
    d = tmp_path_factory.mktemp('store')
    notes, rl, seed = str(d / 'family'), str(d / 'family.rl'), str(d / 'seed.cypher')
    build.seed(notes, demo.FAMILY)
    build.build(notes, rl, seed)
    return {'dir': d, 'notes': notes, 'rl': rl, 'seed': seed}


@pytest.fixture
def copy_of(built, tmp_path):
    def make():
        dst = str(tmp_path / 'family')
        shutil.copytree(built['notes'], dst)
        return dst
    return make
