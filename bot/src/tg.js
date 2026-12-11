// Тонкая обёртка над Telegram Bot API. Токен никогда не попадает в тексты ошибок.
export function telegram(token) {
  const base = `https://api.telegram.org/bot${token}/`;
  async function parse(method, r) {
    const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
    if (!j.ok) throw new Error(`${method}: ${j.description}`);
    return j.result;
  }
  return {
    async call(method, params = {}) {
      const r = await fetch(base + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params) });
      return parse(method, r);
    },
    async upload(method, params, field, blob, filename) {
      const fd = new FormData();
      for (const [k, v] of Object.entries(params)) if (v !== undefined) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      fd.append(field, blob, filename);
      const r = await fetch(base + method, { method: 'POST', body: fd });
      return parse(method, r);
    },
    async download(fileId) {
      const f = await this.call('getFile', { file_id: fileId });
      const r = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`);
      if (!r.ok) throw new Error(`download: HTTP ${r.status}`);
      return r.blob();
    },
  };
}
