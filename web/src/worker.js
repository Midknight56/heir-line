// Runs Relate (WebAssembly) in its own thread. The page ends this worker when a query gives no answer in 2 seconds.
import init, { RelateDb } from './wasm/relate.js';

let db = null;
self.onmessage = async (e) => {
  const { id, op, q, params, seed } = e.data;
  try {
    if (op === 'init') {
      await init();
      db = new RelateDb();
      db.executeScript(seed, null);
      self.postMessage({ id, ok: true });
    } else {
      const env = JSON.parse(db.execute(q, params ? JSON.stringify(params) : null));
      self.postMessage({ id, ok: !env.error, env });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });
  }
};
