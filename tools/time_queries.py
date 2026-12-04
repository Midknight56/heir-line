"""Run every file in queries/ once on a store and print {file: ms} as JSON. Run it only under tools/guard.py."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from heir_line import ask, store

path = sys.argv[1]
out = {}
with store.connect(path, read_only=True) as conn:
    for f in ask.query_files():
        text = ask.query_text(f)
        t = time.perf_counter()
        store.q(conn, text, ask.params_for(text))
        out[f] = round(1000 * (time.perf_counter() - t), 2)
print(json.dumps(out))
