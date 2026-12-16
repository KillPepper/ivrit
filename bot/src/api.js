// API мини-аппа: тренировка, аудиоурок, разговор с ИИ. Прогресс общий с ботом (u:<id> в D1).
// Пользователь определяется по подписанным Telegram данным (initData) в заголовке X-Init-Data.
import { grade, buildLesson, lessonOrder, DAY } from './srs.js';
import { verifyInitData, audioSig } from './webapp.js';
import { createAccess, createBudget } from './access.js';
import { similarity, diffWords } from './match.js';
import { LEARN, ALL_ITEMS, pairOf, itemsFor, setsFor, answerOf, promptOf, noteOf, switchPair, validPair, levelOf, setLevel, levelsInfo, levelName, cefrOf } from './langs.js';
import { checkAnswer, REPEAT_OK } from './check.js';
import { talkTurn, SCENES } from './ai.js';

const byId = new Map(ALL_ITEMS.map((i) => [i.id, i]));
const TTS_PER_DAY = 400;
const SEND_PER_DAY = 10;

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const mp3 = (bytes, cacheable) => new Response(bytes, { headers: { 'content-type': 'audio/mpeg', 'cache-control': cacheable ? 'public, max-age=31536000, immutable' : 'no-store' } });

export function createApi({ store, speech, ai = null, tg = null, env, now = () => Date.now(), cache = null }) {
  const TZ = env.TZ_NAME || 'Asia/Jerusalem';
  const FREE_VOICE = +env.FREE_VOICE_PER_DAY || 20;
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const local = (ts) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
  };
  const access = createAccess(env, store);
  const budget = createBudget(env, () => local(now()).day);
  const aiLimit = () => json({ error: 'ailimit', limit: budget.LIMIT }, 429);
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
    if (!(await access.allowed(tgUser.id))) return { error: json({ error: 'nouser' }, 403) };
    const u = await store.get(`u:${tgUser.id}`);
    if (!u) return { error: json({ error: 'nouser' }, 403) };
    u.stats ||= { days: {}, tasks: 0, firstTry: 0, lessons: 0 };
    u.srs ||= {};
    u.settings ||= {};
    u.settings.perLesson ||= 4;
    u.settings.newPerLesson ||= 3;
    const d = local(now()).day;
    if (!u.usage || u.usage.day !== d) u.usage = { day: d, voice: 0 };
    const owner = await access.ownerId();
    u._owner = String(u.id) === String(owner);
    return { u };
  }
  const save = (u) => { const { _owner, ...rest } = u; return store.put(`u:${u.id}`, rest); };
  const isPro = (u) => u._owner || u.plan === 'pro' || (u.trialUntil || 0) > now();
  const voiceLeft = (u) => (isPro(u) ? null : Math.max(0, FREE_VOICE - u.usage.voice));
  // Голосовые ответы и реплики разговора считаются в дневной лимит бесплатного тарифа.
  function spend(u) {
    if (!isPro(u) && u.usage.voice >= FREE_VOICE) return false;
    u.usage.voice++;
    return true;
  }
  // Что не ставить в начало урока: чем начинался прошлый, и что проходил последние 20 минут.
  const recentIds = (u) => new Set([...(u.lastStart || []), ...Object.entries(u.srs).filter(([, r]) => now() - (r.last || r.introduced || 0) < 20 * 60e3).map(([id]) => id)]);
  const learned = (u) => Object.values(u.srs).filter((r) => r.lvl >= 2).length;

  function taskPayload(item, step, phase, P) {
    const { q, src } = promptOf(item, P.from);
    return { id: item.id, step, phase, kind: item.kind, q, src, a: answerOf(item, P.learn), note: noteOf(item, P.learn, P.ui) };
  }

  // Новый урок: повторение → новые фразы (показ) → новые фразы вразброс (вспомнить).
  async function session(u) {
    const P = pairOf(u);
    const items = itemsFor(P.learn, P.from);
    const level = levelOf(u, P.learn);
    const sets = setsFor(P.learn, P.from, level);
    if (!sets.some((s) => s.id === u.settings.activeSet)) u.settings.activeSet = sets[0]?.id;
    const { fresh, reviews } = buildLesson(u, items, sets, now(), level);
    const order = lessonOrder(fresh, reviews, { srs: u.srs, avoid: recentIds(u) });
    u.lastStart = order.slice(0, 2).map((x) => x.item.id);
    const tasks = order.map((x) => taskPayload(x.item, x.step, x.phase, P));
    u.learn = P.learn;
    u.from = P.from;
    await save(u);
    return json({
      lang: P.ui,
      learn: P.learn,
      from: P.from,
      name: u.name || '',
      streak: streak(u),
      pro: isPro(u),
      voiceLeft: voiceLeft(u),
      learned: learned(u),
      phrases: items.length,
      level,
      levelName: levelName(P.learn, level, P.ui),
      week: Array.from({ length: 7 }, (_, k) => { const d = local(now() - (6 - k) * DAY).day; return { wd: new Date(`${d}T12:00:00Z`).getUTCDay(), n: u.stats.days?.[d] || 0 }; }),
      levels: levelsInfo(u, P),
      ai: !!ai,
      uid: u.id,
      audioKey: await audioSig(env.TELEGRAM_TOKEN, u.id),
      scenes: Object.entries(SCENES).map(([id, s]) => ({ id, e: s.e, title: P.ui === 'en' ? s.en : s.ru })),
      tasks,
    });
  }

  async function transcribeForm(u, fd, learn) {
    const audio = fd.get('audio');
    if (!audio || typeof audio === 'string') return { text: String(fd.get('text') || '').trim().slice(0, 300) };
    if (!speech) return { error: json({ error: 'nospeech' }, 503) };
    if (audio.size > 1.5e6) return { error: json({ error: 'size' }, 413) }; // ~1.5 МБ — больше минуты речи
    if (!spend(u)) return { error: json({ error: 'limit', limit: FREE_VOICE }, 429) };
    if (!budget.take(u)) return { error: aiLimit() };
    await save(u);
    const name = /mp4|m4a|aac/.test(audio.type) ? 'voice.mp4' : /webm/.test(audio.type) ? 'voice.webm' : /ogg/.test(audio.type) ? 'voice.ogg' : 'voice.wav';
    return { text: (await speech.transcribe(audio, name, learn)).trim(), voice: true };
  }

  // Проверка ответа: аудио (распознаём) или текст. Оценку ставит клиент при переходе дальше.
  // repeat — повтор после ошибки: сверяем с тем, что надо было повторить, без ИИ.
  async function check(u, req) {
    const fd = await req.formData();
    const item = byId.get(String(fd.get('id')));
    if (!item) return json({ error: 'item' }, 400);
    const P = pairOf(u);
    const repeatOf = String(fd.get('repeat') || '').slice(0, 300);
    const t = await transcribeForm(u, fd, P.learn);
    if (t.error) return t.error;
    if (!t.text) return json({ heard: '', score: 0, empty: true });
    const r = await checkAnswer({ item, heard: t.text, pair: P, ai: repeatOf ? null : budget.meter(ai, u) });
    if (!repeatOf && ai) await save(u); // списали лимит ИИ
    if (repeatOf && !r.wrongLang) {
      const sc = Math.max(r.score, similarity(t.text, repeatOf));
      return json({ ...r, score: sc, verdict: sc >= REPEAT_OK ? 'correct' : r.verdict, target: repeatOf, diff: diffWords(t.text, repeatOf) });
    }
    return json(r);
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

  async function done(u, body) {
    if (body?.kind === 'talk') {
      u.stats.talks = (u.stats.talks || 0) + 1;
      const d = local(now()).day;
      u.stats.days[d] = (u.stats.days[d] || 0) + 1;
    } else u.stats.lessons++;
    u.lastActive = now();
    await save(u);
    const P = pairOf(u);
    return json({ streak: streak(u), learned: learned(u), phrases: itemsFor(P.learn, P.from).length });
  }

  async function settings(u, body) {
    if (!validPair(body.learn, body.from)) return json({ error: 'pair' }, 400);
    switchPair(u, body.learn, body.from);
    if (body.level != null && !setLevel(u, +body.level)) return json({ error: 'level' }, 400);
    return session(u);
  }

  // ---------- разговор ----------
  async function talk(u, req) {
    if (!ai) return json({ error: 'noai' }, 503);
    const P = pairOf(u);
    const ct = req.headers.get('content-type') || '';
    let body, heard = '';
    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      try { body = JSON.parse(String(fd.get('meta') || '{}')); } catch { body = {}; }
      const t = await transcribeForm(u, fd, P.learn);
      if (t.error) return t.error;
      heard = t.text;
      if (!heard) return json({ empty: true });
      if (!t.voice) {
        if (!spend(u)) return json({ error: 'limit', limit: FREE_VOICE }, 429);
        await save(u);
      }
    } else {
      body = await req.json();
      if (!body.start) return json({ error: 'text' }, 400);
    }
    if (!budget.take(u)) return aiLimit();
    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((h) => h && (h.who === 'ai' || h.who === 'me'))
      .map((h) => ({ who: h.who, text: String(h.text || '').slice(0, 300) }))
      .slice(-16);
    const r = await talkTurn(ai, { scene: String(body.scene || 'free'), history, learn: P.learn, from: P.from, ui: P.ui, cefr: cefrOf(levelOf(u, P.learn)), heard, start: !!body.start });
    u.lastActive = now();
    await save(u);
    return json({ heard, ...r, voiceLeft: voiceLeft(u) });
  }

  // Озвучка любой фразы (реплики разговора, исправления). Не кешируется — тексты каждый раз разные.
  async function tts(u, body) {
    if (!speech) return json({ error: 'nospeech' }, 503);
    const text = String(body.text || '').trim().slice(0, 400);
    const l = LEARN.includes(body.l) ? body.l : 'he';
    if (!text) return json({ error: 'text' }, 400);
    u.usage.tts = (u.usage.tts || 0) + 1;
    if (u.usage.tts > TTS_PER_DAY) return json({ error: 'limit' }, 429);
    if (!budget.take(u)) return aiLimit();
    await save(u);
    return mp3(await speech.speakMp3(text, body.slow ? `${l}-slow` : l), false);
  }

  // Аудиоурок одним mp3 — в чат с ботом, чтобы слушать с выключенным экраном, в машине, на прогулке.
  async function sendAudio(u, req, url) {
    if (!tg) return json({ error: 'notg' }, 503);
    u.usage.send = (u.usage.send || 0) + 1;
    if (u.usage.send > SEND_PER_DAY) return json({ error: 'limit' }, 429);
    const buf = await req.arrayBuffer();
    if (buf.byteLength < 1000 || buf.byteLength > 30e6) return json({ error: 'size' }, 400);
    await save(u);
    const title = String(url.searchParams.get('title') || 'Tagid Li').slice(0, 60);
    const caption = String(url.searchParams.get('caption') || '').slice(0, 900);
    const dur = Math.round(+url.searchParams.get('dur') || 0);
    await tg.upload('sendAudio', { chat_id: u.id, title, performer: 'Tagid Li', ...(dur ? { duration: dur } : {}), ...(caption ? { caption } : {}) },
      'audio', new Blob([buf], { type: 'audio/mpeg' }), 'tagidli-lesson.mp3');
    return json({ ok: true });
  }

  // Озвучка фраз: mp3, генерируется один раз и хранится в D1; дальше — из кеша.
  // k = q (задание на языке l) | a (ответ на языке l); s=1 — медленно.
  async function audio(url) {
    const item = byId.get(url.searchParams.get('id') || '');
    const k = url.searchParams.get('k') === 'q' ? 'q' : 'a';
    const l = url.searchParams.get('l') || '';
    const slow = url.searchParams.get('s') === '1';
    if (!item || !LEARN.includes(l)) return new Response('not found', { status: 404 });
    let text;
    if (k === 'q') {
      const p = promptOf(item, l);
      text = p.src ? `${p.q}: ${p.src}` : p.q;
    } else text = answerOf(item, l);
    if (!text) return new Response('not found', { status: 404 });
    const style = slow ? `${l}-slow` : l;
    const key = `mp3:2:${style}:${await sha(text)}`;
    let b64 = await store.get(key);
    if (!b64) {
      if (!speech) return new Response('no speech', { status: 503 });
      b64 = toB64(await speech.speakMp3(text, style));
      await store.put(key, b64);
    }
    return mp3(fromB64(b64), true);
  }

  return {
    async handle(req, url) {
      if (url.pathname === '/api/audio' && req.method === 'GET') {
        // Ссылка подписана для конкретного ученика (u + t из /api/session) — чужие получают 403.
        const uid = url.searchParams.get('u') || '';
        const sig = url.searchParams.get('t') || '';
        if (!/^\d+$/.test(uid) || !sig || sig !== (await audioSig(env.TELEGRAM_TOKEN, uid)) || !(await access.allowed(uid))) {
          return new Response('forbidden', { status: 403 });
        }
        // Кеш общий для всех учеников: ключ — ссылка без u и t.
        const key = new URL(url);
        key.searchParams.delete('u');
        key.searchParams.delete('t');
        const keyReq = new Request(key.toString(), { method: 'GET' });
        if (cache) {
          const hit = await cache.match(keyReq);
          if (hit) return hit;
        }
        const res = await audio(url);
        if (cache && res.ok) await cache.put(keyReq, res.clone());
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
          case '/api/done': return await done(u, await req.json().catch(() => ({})));
          case '/api/settings': return await settings(u, await req.json());
          case '/api/talk': return await talk(u, req);
          case '/api/tts': return await tts(u, await req.json());
          case '/api/sendaudio': return await sendAudio(u, req, url);
        }
      } catch (e) {
        console.error('api', e);
        return json({ error: 'server', message: String(e.message || e).slice(0, 200) }, 500);
      }
      return json({ error: 'not found' }, 404);
    },
  };
}

async function sha(text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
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
