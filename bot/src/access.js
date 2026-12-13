// Кто может пользоваться ботом и мини-аппом, и сколько ИИ в день на человека.
//
// ACCESS = "open" — все. Иначе (по умолчанию) — только белый список:
//   владелец (OWNER_ID или первый, кто написал боту) + Telegram ID из ALLOWED_USERS.
// ALLOWED_USERS задаётся секретом Cloudflare (`wrangler secret put ALLOWED_USERS`),
// чтобы ID не попали в открытый репозиторий: «111,222,333» через запятую или пробел.
// Чужие сообщения бот молча игнорирует, API отвечает 403.

export const idList = (s) => String(s || '').split(/[\s,;]+/).filter((x) => /^\d+$/.test(x));

export function createAccess(env, store) {
  const open = env.ACCESS === 'open';
  const list = new Set([...idList(env.ALLOWED_USERS), ...idList(env.ALLOWED_IDS), ...idList(env.OWNER_ID)]);
  let owner;
  async function ownerId() {
    if (owner === undefined) owner = env.OWNER_ID ? String(env.OWNER_ID).trim() : (await store.get('owner')) || null;
    return owner;
  }
  async function allowed(id) {
    id = String(id);
    if (open || list.has(id)) return true;
    const o = await ownerId();
    if (o) return id === o;
    // Самый первый запуск: владельца ещё нет и список пуст — владельцем становится первый написавший.
    if (list.size === 0) {
      owner = id;
      await store.put('owner', id);
      return true;
    }
    return false;
  }
  // Последние попытки чужих (только ID, имя и время) — владелец видит их в /admin и может добавить друга.
  async function noteDenied(from, now) {
    const id = String(from.id);
    const list2 = (await store.get('denied')) || [];
    const hit = list2.find((x) => x.id === id);
    if (hit && now - hit.at < 3600e3) return; // не пишем в базу на каждое сообщение
    const rest = list2.filter((x) => x.id !== id);
    rest.unshift({ id, name: String(from.first_name || '').slice(0, 30), at: now, n: (hit?.n || 0) + 1 });
    await store.put('denied', rest.slice(0, 20));
  }
  return { open, size: list.size, ownerId, allowed, noteDenied };
}

// Дневной лимит платных вызовов ИИ на человека: распознавание голоса, проверка по смыслу,
// реплика разговора, озвучка нового текста. Готовая (закешированная) озвучка фраз — бесплатно.
export function createBudget(env, today) {
  const LIMIT = Math.max(1, +env.AI_PER_DAY || 300);
  function fresh(u) {
    const d = today();
    if (!u.ai || u.ai.day !== d) u.ai = { day: d, n: 0 };
    return u.ai;
  }
  return {
    LIMIT,
    left: (u) => Math.max(0, LIMIT - fresh(u).n),
    take(u, n = 1) {
      const a = fresh(u);
      if (a.n + n > LIMIT) return false;
      a.n += n;
      return true;
    },
    // Обёртка над ИИ, которая списывает лимит на каждый вызов; при исчерпании — ошибка (проверка уйдёт в простое сравнение).
    meter(ai, u) {
      if (!ai) return null;
      return { ...ai, ask: (...args) => (this.take(u) ? ai.ask(...args) : Promise.reject(new Error('ailimit'))) };
    },
  };
}
