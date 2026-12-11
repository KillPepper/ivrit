// API мини-аппа «Тренировка». Прогресс общий с ботом (тот же пользователь u:<id> в D1).
// Пользователь определяется по подписанным Telegram данным (initData) в заголовке X-Init-Data.
import { BASE_ITEMS, SETS } from '../../app/content.js';
import { bestMatch, diffWords, hasHebrew } from './match.js';
import { grade, buildLesson, shuffle, DAY } from './srs.js';
import { itemText } from './i18n.js';
import { verifyInitData } from './webapp.js';

const byId = new Map(BASE_ITEMS.map((i) => [i.id, i]));
const AUDIO_VER = 1;

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function createApi({ store, speech, env, now = () => Date.now(), cache = null }) {
  const TZ = env.TZ_NAME || 'Asia/Jerusalem';
  const FREE_VOICE = +env.FREE_VOICE_PER_DAY || 20;
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const local = (ts) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
  };
  const streak = (u) => {
    let s = 0;
    let t = now();
    if (!u.stats.days[local(t).day]) t -= DAY;
    while (u.stats.days[local(t).day]) { s++; t -= DAY; }
    return s;
  };

  async function auth(req) {
    const tgUser = await verifyInitData(req.headers.get('x-init-data'), env.TELEGRAM_TOKEN, now() / 1000);
    if (!tgUser) return { error: json({ error: 'auth' }, 401) };
    const u = await store.get(`u:${tgUser.id}`);
    if (!u) return { error: json({ error: 'nouser' }, 403) };
    u.stats ||= { days: {}, tasks: 0, firstTry: 0, lessons: 0 };
    u.srs ||= {};
    u.usage ||= { day: '', voice: 0 };
    const owner = env.OWNER_ID ? String(env.OWNER_ID) : await store.get('owner');
    u._owner = String(u.id) === String(owner);
    return { u };
  }
  const save = (u) => { const { _owner, ...rest } = u; return store.put(`u:${u.id}`, rest); };
  const isPro = (u) => u._owner || u.plan === 'pro' || (u.trialUntil || 0) > now();
  const lang = (u) => u.lang || u.langGuess || 'ru';

  function taskPayload(item, step, phase, l) {
    const { q, note } = itemText(item, l);
    return { id: item.id, step, phase, kind: item.kind, q, src: item.src || '', he: item.he, note };
  }

  // Новый урок: повторение → новые фразы (показ) → новые фразы вразброс (вспомнить).
  async function session(u) {
    const { fresh, reviews } = buildLesson(u, BASE_ITEMS, SETS, now());
    const l = lang(u);
    const tasks = [
      ...shuffle(reviews).map((i) => taskPayload(i, 'ask', 'review', l)),
      ...fresh.map((i) => taskPayload(i, 'intro', 'new', l)),
      ...shuffle(fresh).map((i) => taskPayload(i, 'ask', 'new', l)),
    ];
    await save(u);
    return json({
      lang: l,
      name: u.name || '',
      streak: streak(u),
      pro: isPro(u),
      voiceLeft: isPro(u) ? null : Math.max(0, FREE_VOICE - (u.usage.day === local(now()).day ? u.usage.voice : 0)),
      learned: Object.values(u.srs).filter((r) => r.lvl >= 2).length,
      phrases: BASE_ITEMS.length,
      tasks,
    });
  }

  // Проверка ответа: аудио (распознаём) или текст. Оценку не ставим — её присылает клиент при переходе дальше.
  async function check(u, req) {
    const fd = await req.formData();
    const item = byId.get(String(fd.get('id')));
    if (!item) return json({ error: 'item' }, 400);
    let heard = String(fd.get('text') || '').trim();
    const audio = fd.get('audio');
    if (audio && typeof audio !== 'string') {
      if (!speech) return json({ error: 'nospeech' }, 503);
      const d = local(now()).day;
      if (u.usage.day !== d) u.usage = { day: d, voice: 0 };
      if (!isPro(u) && u.usage.voice >= FREE_VOICE) return json({ error: 'limit', limit: FREE_VOICE }, 429);
      u.usage.voice++;
      await save(u);
      const name = /mp4|m4a|aac/.test(audio.type) ? 'voice.mp4' : /webm/.test(audio.type) ? 'voice.webm' : /ogg/.test(audio.type) ? 'voice.ogg' : 'voice.wav';
      heard = (await speech.transcribe(audio, name)).trim();
    }
    if (!heard) return json({ heard: '', score: 0, empty: true });
    if (!hasHebrew(heard)) return json({ heard, score: 0, notHebrew: true, target: item.he, diff: { answer: '', target: item.he } });
    const best = bestMatch(heard, item);
    return json({ heard, score: Math.round(best.score * 1000) / 1000, target: best.target, diff: diffWords(heard, best.target) });
  }

  // Итог по фразе: g = good | hard | again | seen (новая фраза показана) | known (уже знаю).
  async function gradeTask(u, body) {
    const item = byId.get(String(body.id));
    if (!item) return json({ error: 'item' }, 400);
    const t = now();
    if (body.g === 'seen') {
      if (!u.srs[item.id]) u.srs[item.id] = { lvl: 0, due: t, lapses: 0, seen: 0, introduced: t };
    } else if (body.g === 'known') {
      u.srs[item.id] = { lvl: 3, due: t + 7 * DAY, lapses: 0, seen: 1, last: t };
    } else if (['good', 'hard', 'again'].includes(body.g)) {
      if (body.counted) {
        u.stats.tasks++;
        if (body.g === 'good') u.stats.firstTry++;
      }
      grade(u, item.id, body.g, t);
      const d = local(t).day;
      u.stats.days[d] = (u.stats.days[d] || 0) + 1;
    }
    u.lastActive = t;
    await save(u);
    return json({ ok: true });
  }

  async function done(u) {
    u.stats.lessons++;
    u.lastActive = now();
    await save(u);
    return json({ streak: streak(u), learned: Object.values(u.srs).filter((r) => r.lvl >= 2).length, phrases: BASE_ITEMS.length });
  }

  // Озвучка для мини-аппа: mp3, генерируется один раз и хранится в D1; дальше — из кеша.
  // v = he (иврит) | slow (иврит медленно) | q (задание на языке пользователя, lang=ru|en)
  async function audio(url) {
    const item = byId.get(url.searchParams.get('id') || '');
    const v = url.searchParams.get('v') || 'he';
    const l = url.searchParams.get('lang') === 'en' ? 'en' : 'ru';
    if (!item || !['he', 'slow', 'q'].includes(v)) return new Response('not found', { status: 404 });
    const key = `mp3:${AUDIO_VER}:${v}:${v === 'q' ? l : 'he'}:${item.id}`;
    let b64 = await store.get(key);
    if (!b64) {
      if (!speech) return new Response('no speech', { status: 503 });
      let text = item.he;
      if (v === 'q') {
        const { q } = itemText(item, l);
        text = item.kind === 'transform' ? `${q}: ${item.src}` : q;
      }
      const buf = await speech.speakMp3(text, v === 'q' ? l : v);
      b64 = toB64(buf);
      await store.put(key, b64);
    }
    return new Response(fromB64(b64), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
  }

  return {
    async handle(req, url) {
      if (url.pathname === '/api/audio' && req.method === 'GET') {
        if (cache) {
          const hit = await cache.match(req);
          if (hit) return hit;
        }
        const res = await audio(url);
        if (cache && res.ok) await cache.put(req, res.clone());
        return res;
      }
      if (req.method !== 'POST') return json({ error: 'method' }, 405);
      const a = await auth(req);
      if (a.error) return a.error;
      const u = a.u;
      try {
        switch (url.pathname) {
          case '/api/session': return await session(u);
          case '/api/check': return await check(u, req);
          case '/api/grade': return await gradeTask(u, await req.json());
          case '/api/done': return await done(u);
        }
      } catch (e) {
        console.error('api', e);
        return json({ error: 'server', message: String(e.message || e).slice(0, 200) }, 500);
      }
      return json({ error: 'not found' }, 404);
    },
  };
}

function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
