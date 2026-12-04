// Runs Relate (WebAssembly) in its own thread. The page ends this worker when a query gives no answer in 2 seconds.
// Two graphs: the demo family record, and "mine", the family a visitor types into the form (made in this browser).
import init, { RelateDb } from './wasm/relate.js';

let db = null, mine = null;
self.onmessage = async (e) => {
  const { id, op, q, params, seed, graph } = e.data;
  try {
    if (op === 'init') {
      await init();
      db = new RelateDb();
      db.executeScript(seed, null);
      self.postMessage({ id, ok: true });
    } else if (op === 'mine') {
      mine = new RelateDb();
      mine.executeScript(seed, null);
      self.postMessage({ id, ok: true });
    } else {
      const target = graph === 'mine' ? mine : db;
      const env = JSON.parse(target.execute(q, params ? JSON.stringify(params) : null));
      self.postMessage({ id, ok: !env.error, env });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });
  }
};
