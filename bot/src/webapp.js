// Проверка подписи Telegram Mini App (initData): данные пришли от Telegram и не подделаны.
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
const enc = new TextEncoder();
const hmac = async (key, data) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
};
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function verifyInitData(initData, botToken, nowSec = Date.now() / 1000, maxAgeSec = 7 * 86400) {
  if (!initData || !botToken) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac('WebAppData', botToken);
  if (hex(await hmac(secret, check)) !== hash) return null;
  const authDate = +p.get('auth_date');
  if (!authDate || nowSec - authDate > maxAgeSec) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}

// Подпись ссылок на озвучку для ученика: <audio src> не умеет слать заголовки, поэтому ключ — в ссылке.
// Ключ выводится из токена бота и сам токен не раскрывает.
export async function audioSig(botToken, uid) {
  if (!botToken) return '';
  return hex(await hmac(await hmac('TagidLiAudio', botToken), String(uid))).slice(0, 32);
}

// Для тестов: подписать initData так же, как это делает Telegram.
export async function signInitData(fields, botToken) {
  const p = new URLSearchParams(fields);
  const check = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  p.set('hash', hex(await hmac(await hmac('WebAppData', botToken), check)));
  return p.toString();
}
