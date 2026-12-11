// Хранилище: одна таблица ключ → JSON в Cloudflare D1.
let ready = null;
function init(db) {
  ready ||= db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run().catch((e) => { ready = null; throw e; });
  return ready;
}
export function d1Store(db) {
  return {
    async get(k) {
      await init(db);
      const r = await db.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first();
      return r ? JSON.parse(r.v) : null;
    },
    async put(k, v) {
      await init(db);
      await db.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();
    },
  };
}
export function memoryStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
    async put(k, v) { m.set(k, JSON.stringify(v)); },
  };
}
